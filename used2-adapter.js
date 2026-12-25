/* 중고관리앱 새 앱 · 연결 부품 (2026-12-01 중고앱 담당 Claude)
 * 화면(index V44)은 그대로 두고 google.script.run 자리만 슈퍼베이스로 연결.
 * - 읽기: 시험 표(used_t2_*) 전체를 가져와 서버 계산(server_v43.js, Code V43 원문)으로 같은 응답을 만듦
 * - 저장: 시험 표 저장 함수(used_t2_save · used_t2_cash_save)로. 운영 표·운영 시트는 안 씀.
 * 로그인: 게시판과 같은 계정·같은 저장 키(yes-ai-board-auth)라 게시판에 로그인돼 있으면 그대로 씀.
 */
(function () {
  'use strict';
  const SB_URL = 'https://mveldownctofvhwcgnzz.supabase.co';
  const SB_KEY = 'sb_publishable_FLXtDN6cTA-blmsQU78B-Q_YbEYapeO';
  const AUTH_KEY = 'yes-ai-board-auth';
  let APP_MODE = 'TEST'; // DB 설정(used_t2_settings.write_mode)에서 읽음: TEST 시험 · LIVE 실사용 · LOCKED 저장 막힘

  function readSession() { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null'); } catch (e) { return null; } }
  function saveSession(s) {
    if (!s || !s.access_token) return;
    if (!s.expires_at && s.expires_in) s.expires_at = Math.floor(Date.now() / 1000) + Number(s.expires_in);
    localStorage.setItem(AUTH_KEY, JSON.stringify(s));
  }
  async function authFetch(path, body) {
    const r = await fetch(SB_URL + '/auth/v1/' + path, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.msg || j.message || ('로그인 오류 ' + r.status));
    return j;
  }
  let loginPromise = null;
  function showLogin() {
    if (loginPromise) return loginPromise;
    loginPromise = new Promise(resolve => {
      const box = document.createElement('div');
      box.id = 'used2-login';
      box.innerHTML = '<div style="position:fixed;inset:0;background:#f5f6f8;z-index:99999;display:flex;align-items:center;justify-content:center;font-family:inherit">' +
        '<form style="background:#fff;padding:24px;border-radius:14px;box-shadow:0 4px 20px rgba(0,0,0,.08);width:300px;display:flex;flex-direction:column;gap:10px">' +
        '<img src="assets/yes-stock.svg" alt="YES STOCK" style="width:178px;max-width:100%;height:auto;margin:2px auto 12px">' +
        '<input name="e" type="email" placeholder="이메일" autocomplete="username" style="padding:10px;border:1px solid #ddd;border-radius:8px">' +
        '<input name="p" type="password" placeholder="비밀번호" autocomplete="current-password" style="padding:10px;border:1px solid #ddd;border-radius:8px">' +
        '<button style="padding:11px;border:0;border-radius:8px;background:#183457;color:#fff;font-weight:700">로그인</button>' +
        '<span class="msg" style="color:#c00;font-size:13px"></span></form></div>';
      document.body.appendChild(box);
      const form = box.querySelector('form');
      form.addEventListener('submit', async ev => {
        ev.preventDefault();
        try {
          const s = await authFetch('token?grant_type=password', { email: form.e.value.trim(), password: form.p.value });
          saveSession(s); box.remove(); loginPromise = null; resolve(s.access_token);
        } catch (e) { box.querySelector('.msg').textContent = e.message; }
      });
    });
    return loginPromise;
  }
  async function token() {
    let s = readSession();
    if (s && s.access_token && (s.expires_at || 0) * 1000 > Date.now() + 60000) return s.access_token;
    if (s && s.refresh_token) {
      try { const n = await authFetch('token?grant_type=refresh_token', { refresh_token: s.refresh_token }); saveSession(n); return n.access_token; } catch (e) { /* 로그인 다시 */ }
    }
    return showLogin();
  }
  async function rpc(fn, body) {
    const t = await token();
    const r = await fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
    const txt = await r.text();
    let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { j = txt; }
    if (!r.ok) throw new Error((j && (j.message || j.hint)) || ('서버 오류 ' + r.status));
    return j;
  }

  // 12-25 종훈: 판매 탭 교환 목록용 읽기 전용 조회(교환 요청 기록 used_t2_requests, 로그인·RLS 그대로)
  async function rest(path) {
    const t = await token();
    const r = await fetch(SB_URL + '/rest/v1/' + path, { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + t } });
    const j = await r.json().catch(() => null);
    if (!r.ok) throw new Error((j && (j.message || j.hint)) || ('서버 오류 ' + r.status));
    return j;
  }

  // ── 데이터 ──
  let DATA = { items: [], cash: [], returns: [] };
  let loadedAt = 0, syncAt=0, fullAt = 0, loadSeq = 0, appliedSeq = 0;
  // 속도(12/18 종훈): 전체 표(약 770KB)는 처음·10분마다·캐시 초기화 때만 받고, 그 사이엔 바뀐 줄만(used_t2_changes) 받아 합침.
  // 화면 이동은 20초 안이면 들고 있는 데이터를 그대로 씀. 바뀐 줄 읽기가 실패하거나 개수가 안 맞으면 전체로 다시 받음.
  const FRESH_MS = 20000, FULL_MS = 10 * 60 * 1000, OVERLAP_MS = 120000;
  function mergeBy(list, add, key) {
    if (!add || !add.length) return list;
    const out = list.slice(); const idx = new Map(); out.forEach((r, i) => idx.set(key(r), i));
    add.forEach(r => { const k = key(r); if (idx.has(k)) out[idx.get(k)] = r; else { idx.set(k, out.length); out.push(r); } });
    return out;
  }
  const byRow = (a, b) => Number(a._rowNum) - Number(b._rowNum);
  async function fetchFull() {
    const j = await rpc('used_t2_all', {});
    return { data: { items: j.items || [], cash: j.cash || [], returns: j.returns || [] }, at: j.at, full: true };
  }
  async function fetchDelta() {
    const j = await rpc('used_t2_changes', { p_since: new Date(syncAt - OVERLAP_MS).toISOString() });
    const items = mergeBy(DATA.items, j.items, r => String(r['관리번호']).toUpperCase());
    const cash = mergeBy(DATA.cash, j.cash, r => String(r['ID']));
    const returns = mergeBy(DATA.returns, j.returns, r => String(r.id));
    const c = j.counts || {};
    if (items.length !== Number(c.items) || cash.length !== Number(c.cash) || returns.length !== Number(c.returns)) return fetchFull();
    if (j.items && j.items.length) items.sort(byRow);
    if (j.cash && j.cash.length) cash.sort(byRow);
    if (j.returns && j.returns.length) returns.sort((a, b) => Number(a.id) - Number(b.id));
    return { data: { items, cash, returns }, at: j.at, full: false };
  }
  async function load(force, full) {
    const now = Date.now();
    if (!force && now - loadedAt < FRESH_MS) return DATA;
    const seq = ++loadSeq;
    let r;
    if (full || !loadedAt || now - fullAt > FULL_MS) r = await fetchFull();
    else { try { r = await fetchDelta(); } catch (e) { console.warn('[used2] 바뀐 줄 읽기 실패, 전체로 다시 받음', e); r = await fetchFull(); } }
    if (seq < appliedSeq) return DATA; // 늦게 도착한 옛 응답은 버림
    appliedSeq = seq;
    DATA = r.data; loadedAt = Date.now(); if (r.full) fullAt = loadedAt; syncAt = Date.parse(r.at) || loadedAt;
    return DATA;
  }
  // 반품 규칙(종훈 확정 12/1): 판매취소·판매완료 반품처리 때 원래 판매는 판매월에 그대로 남고, 반품한 달에만 환수.
  // 원래 판매를 계산에 넣으려고 반품 기록마다 "원래 판매" 행을 하나씩 붙여서 서버 계산에 넘김(_returned 표시, 수정 불가).
  function returnSaleRows() {
    const byId = {}; DATA.items.forEach(r => { byId[String(r['관리번호']).toUpperCase()] = r; });
    return (DATA.returns || []).map(t => {
      const base = byId[String(t.manage_id).toUpperCase()] || {};
      const sp = Number(t.sold_price || 0), bp = Number(t.buy_price || 0);
      return Object.assign({}, base, {
        '판매상태': '판매완료', '판매일': t.orig_sold_date || '', '판매가': sp, '매입가': bp, '마진': sp - bp,
        '입고일': '', // 입고는 실제 기기 행에서만 셈(이 행은 원래 판매 기록용)
        '판매처': t.sold_to || '', '결제방식': t.pay_method || '',
        '메모': ((base['메모'] ? base['메모'] + ' ' : '') + '(' + t.kind + ' ' + t.return_date + ')').trim(),
        _rowNum: 'R' + t.id, _returned: true, _returnId: t.id, _returnKind: t.kind, _returnDate: t.return_date
      });
    });
  }
  function monthKeyOf(v) { const s = String(v || ''); return /^\d{4}-\d{2}/.test(s) ? s.slice(0, 7) : ''; }
  function returnsInMonth(ym) {
    const rows = (DATA.returns || []).filter(t => monthKeyOf(t.return_date) === ym);
    return { count: rows.length, recovered: rows.reduce((a, t) => a + Number(t.recovered || 0), 0) };
  }
  const server = window.USED_SERVER_FACTORY({ getItems: () => DATA.items.concat(returnSaleRows()), getCash: () => DATA.cash, debug: false });
  function ymFromParam(v) { const s = String(v || ''); if (/^\d{4}-\d{2}/.test(s)) return s.slice(0, 7); const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  // 손익 응답에 반품 2칸(반품건수·반품환수) 붙이고 합계마진(중고수익)에서 환수만 뺌. 판매대수·판매금액·순마진은 그대로.
  // 월간 연동용 월 합계: 반품 2칸 추가, 중고통합수익 = 순마진 + 현금성 − 반품환수 (순마진·판매 숫자는 그대로)
  function applyReturnsToMonthly(res) {
    if (!res || res.status !== 'success' || !res.summary) return res;
    const r = returnsInMonth(ymFromParam(res.month));
    const s = res.summary;
    s.returnCount = r.count; s.returnRecovered = r.recovered; s['반품건수'] = r.count; s['반품환수'] = r.recovered;
    s['중고통합수익'] = Number(s.margin || 0) + Number(s['현금성수익'] || 0) - r.recovered;
    return res;
  }
  function applyReturnsToProfit(res, params) {
    if (!res || res.status !== 'success') return res;
    const ym = res.month ? ymFromParam(res.month) : ymFromParam(params && params.month);
    if (res.monthMetrics) {
      const r = returnsInMonth(ym);
      res.monthMetrics.returnCount = r.count; res.monthMetrics.returnRecovered = r.recovered;
      res.monthMetrics.totalIncome = Number(res.monthMetrics.totalIncome !== undefined ? res.monthMetrics.totalIncome : (res.monthMetrics.margin || 0) + (res.monthMetrics.cashIncome || 0)) - r.recovered;
    }
    if (Array.isArray(res.yearRows)) {
      const y = ym.slice(0, 4);
      res.yearRows.forEach(row => {
        const r = returnsInMonth(y + '-' + String(row.month).padStart(2, '0'));
        row.returnCount = r.count; row.returnRecovered = r.recovered;
        row.totalIncome = Number(row.totalIncome !== undefined ? row.totalIncome : (row.margin || 0) + (row.cashIncome || 0)) - r.recovered;
      });
    }
    return res;
  }
  window.__USED2 = { load, rpc, rest, syncAt:()=>syncAt, data: () => DATA, server, mode: () => APP_MODE, returnsInMonth: ym => returnsInMonth(ym) };


  function findManageId(rowNum, opts) {
    if (String(rowNum).charAt(0) === 'R') throw new Error('반품된 판매 기록이라 여기서 바꿀 수 없습니다. 기기는 재고 목록에서 찾아 주세요.');
    if (opts && opts.expectedManageId) return String(opts.expectedManageId).trim().toUpperCase();
    const r = DATA.items.find(x => String(x._rowNum) === String(rowNum));
    if (!r) throw new Error('해당 기기를 찾지 못했습니다. 새로고침 후 다시 선택해 주세요.');
    return String(r['관리번호']).toUpperCase();
  }
  async function withInitial(res) { await load(true); res.initial = server.appGetInitialData(); return res; }
  function reqId(opts) { return (opts && opts.requestId) || ('u2-' + Date.now() + '-' + Math.random().toString(36).slice(2)); }

  const MUTATIONS = {
    async appAdd(data, opts) {
      data = Object.assign({}, data || {});
      if (!String(data['관리번호'] || '').trim()) throw new Error('관리번호가 없습니다. 다시 등록해 주세요.');
      const j = await rpc('used_t2_save', { p: { request_id: reqId(opts), action: 'add', manage_id: data['관리번호'], fields: data } });
      return withInitial({ status: 'success', rowNum: j.row && j.row._rowNum, manageId: j.row && j.row['관리번호'], requestId: reqId(opts), duplicate: !!j.duplicate });
    },
    async appUpdate(data, rowNum, opts) {
      const mid = findManageId(rowNum, opts);
      // 두 창 동시 처리 방지: 화면에서 열어 둔 기기의 상태를 같이 보내고, DB 상태가 다르면 저장 거부
      let expectedStatus = '';
      try { if (typeof currentItem !== 'undefined' && currentItem && String(currentItem['관리번호'] || '').toUpperCase() === mid) expectedStatus = String(currentItem['판매상태'] || '재고중'); } catch (e) { expectedStatus = ''; }
      const j = await rpc('used_t2_save', { p: { request_id: reqId(opts), action: 'update', manage_id: mid, expected_manage_id: (opts && opts.expectedManageId) || '', expected_status: opts?.ysExpected || expectedStatus, fields: data || {} } });
      return withInitial({ status: 'success', rowNum: j.row && j.row._rowNum, manageId: mid, data: j.row, event: j.event, requestId: reqId(opts), duplicate: !!j.duplicate });
    },
    async appRestoreStatus(rowNum, targetStatus, opts) {
      if (targetStatus && targetStatus !== '재고중') throw new Error('현재는 재고중 복구만 지원합니다.');
      const updates = { '판매상태': '재고중', '판매일': '', '판매가': '', '판매처': '', '결제방식': '', '마진': '' };
      return MUTATIONS.appUpdate(updates, rowNum, opts);
    },
    // 교환(12/3 종훈 ⑫): 반품 1건 + 판매 1건 한 묶음
    async appExchange(data, opts) {
      data = data || {};
      const j = await rpc('used_t2_exchange', { p: { request_id: reqId(opts), return_manage_id: data.return_manage_id, new_manage_id: data.new_manage_id, diff: data.diff } });
      return withInitial(Object.assign({ status: 'success', requestId: reqId(opts) }, j));
    },
    async appAddCashIncome(data, opts) {
      const j = await rpc('used_t2_cash_save', { p: { request_id: reqId(opts), action: 'cash_add', fields: data || {} } });
      return withInitial({ status: 'success', id: j.cash_id, requestId: reqId(opts) });
    },
    async appUpdateCashIncome(data, opts) {
      const j = await rpc('used_t2_cash_save', { p: { request_id: reqId(opts), action: 'cash_update', cash_id: (data && (data['ID'] || data.id)) || '', fields: data || {} } });
      return withInitial({ status: 'success', id: j.cash_id, requestId: reqId(opts) });
    },
    async appCancelCashIncome(data, opts) {
      const j = await rpc('used_t2_cash_save', { p: { request_id: reqId(opts), action: 'cash_cancel', cash_id: (data && (data['ID'] || data.id)) || '', fields: {} } });
      return withInitial({ status: 'success', id: j.cash_id, cancelled: true, requestId: reqId(opts) });
    },
    async appClearServerCache() { await load(true, true); return { status: 'success', message: '새로 불러왔습니다' }; }
  };

  // 지금 앱 서버처럼: 저장이 확실히 안 된 업무 거부(다른 창에서 먼저 바뀜·관리번호 불일치 등)는 retrySafe로 돌려줘서
  // 화면이 "이전 저장 결과 확인" 대기에 걸리지 않게 함. 네트워크 오류·요청번호 충돌은 지금처럼 오류(대기 유지, 같은 요청번호로 재시도 안전).
  const SAFE_REJECT = /다른 창에서 먼저 바뀌었습니다|관리번호 불일치|없는 관리번호|관리번호 중복|없는 현금성 ID|관리번호가 없습니다|반품된 판매 기록|새 폰 판매가가 0원 이하|교환할 두 기기/;
  // 되돌리기(DB write_mode=LOCKED) 때: 저장 안 됨이 확실하니 대기 없이 안내만 (12/2 종훈: 표시 대신 저장 누를 때 알림)
  const LOCKED_RE = /새 앱 저장이 막혀/;
  const LOCKED_MSG = '저장 막힘 · 지금은 예전 앱(구글 앱)에서 저장해 주세요';
  async function call(name, args) {
    if (MUTATIONS[name]) {
      try { return await MUTATIONS[name].apply(null, args); }
      catch (e) { const msg = String((e && e.message) || e); if (LOCKED_RE.test(msg)) return { status: 'error', retrySafe: true, message: LOCKED_MSG }; if (SAFE_REJECT.test(msg)) return { status: 'error', retrySafe: true, message: msg }; throw e; }
    }
    if (typeof server[name] !== 'function') throw new Error('새 앱에서 아직 준비 안 된 기능: ' + name);
    await load(name === 'appGetInitialData'); // 시작·로고 새로고침은 항상 최신(바뀐 줄만), 다른 화면은 20초 안이면 그대로
    const res = server[name].apply(null, args);
    if (name === 'appGetProfitData') return applyReturnsToProfit(res, args[0]);
    if (name === 'appGetMonthlySummary') return applyReturnsToMonthly(res);
    return res;
  }

  function makeRunner(ok, fail) {
    return new Proxy({}, {
      get(_, prop) {
        if (prop === 'withSuccessHandler') return fn => makeRunner(fn, fail);
        if (prop === 'withFailureHandler') return fn => makeRunner(ok, fn);
        if (prop === 'withUserObject') return () => makeRunner(ok, fail);
        return (...args) => {
          call(String(prop), args).then(r => { if (ok) ok(r); }).catch(e => { console.error('[used2]', prop, e); if (fail) fail(e); });
        };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = { run: makeRunner(null, null), host: { close() {} } };
})();
