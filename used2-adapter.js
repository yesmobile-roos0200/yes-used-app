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
  const APP_MODE = 'TEST'; // 시험 단계: 시험 표만 사용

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
        '<b style="font-size:17px">중고관리 (새 앱 · 시험)</b>' +
        '<input name="e" type="email" placeholder="이메일" autocomplete="username" style="padding:10px;border:1px solid #ddd;border-radius:8px">' +
        '<input name="p" type="password" placeholder="비밀번호" autocomplete="current-password" style="padding:10px;border:1px solid #ddd;border-radius:8px">' +
        '<button style="padding:11px;border:0;border-radius:8px;background:#2563eb;color:#fff;font-weight:700">로그인</button>' +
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

  // ── 데이터 ──
  let DATA = { items: [], cash: [], returns: [] };
  let loadedAt = 0;
  async function load(force) {
    if (!force && Date.now() - loadedAt < 1500) return DATA;
    const j = await rpc('used_t2_all', {});
    DATA = { items: j.items || [], cash: j.cash || [], returns: j.returns || [] };
    loadedAt = Date.now();
    return DATA;
  }
  const server = window.USED_SERVER_FACTORY({ getItems: () => DATA.items, getCash: () => DATA.cash, debug: false });
  window.__USED2 = { load, rpc, data: () => DATA, server, mode: APP_MODE };

  function findManageId(rowNum, opts) {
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
      const j = await rpc('used_t2_save', { p: { request_id: reqId(opts), action: 'update', manage_id: mid, expected_manage_id: (opts && opts.expectedManageId) || '', fields: data || {} } });
      return withInitial({ status: 'success', rowNum: j.row && j.row._rowNum, manageId: mid, data: j.row, event: j.event, requestId: reqId(opts), duplicate: !!j.duplicate });
    },
    async appRestoreStatus(rowNum, targetStatus, opts) {
      if (targetStatus && targetStatus !== '재고중') throw new Error('현재는 재고중 복구만 지원합니다.');
      const updates = { '판매상태': '재고중', '판매일': '', '판매가': '', '판매처': '', '결제방식': '', '마진': '' };
      return MUTATIONS.appUpdate(updates, rowNum, opts);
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
    async appClearServerCache() { await load(true); return { status: 'success', message: '새로 불러왔습니다' }; }
  };

  async function call(name, args) {
    if (MUTATIONS[name]) return MUTATIONS[name].apply(null, args);
    if (typeof server[name] !== 'function') throw new Error('새 앱에서 아직 준비 안 된 기능: ' + name);
    await load(false);
    return server[name].apply(null, args);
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
