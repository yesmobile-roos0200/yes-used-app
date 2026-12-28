/* 중고관리앱 새 앱 · 판매 탭 '따로 보기' (12-27 종훈 "여기에 교환모델이나 반품 매입취소 나오게해줘")
 * 판매 탭 정렬 목록(최신판매순 필터) 아래에 '교환' · '반품·매입취소' 두 항목을 붙임.
 * - 교환: 판매완료 목록을 숨기고 기존 교환 목록(used2-exchange.js)만 보여 줌.
 * - 반품·매입취소: 반품·판매취소 기록(used_t2_returns, 교환 제외) + 지금 상태가 반품·매입취소인 기기를 한 목록으로.
 *   날짜 = 반품·판매취소는 처리한 날, 매입취소·반품 기기는 상태를 바꾼 날(used_t2_events). 기록이 없는 옛 기기는 입고일.
 * 기간(오늘·이번 주·월·전체)은 지금 고른 것 그대로 따라감.
 * 12-28 종훈 "셋 다 고쳐 줘"(뮤즈 #573): 따로 보기일 때 위 요약 3칸을 그 목록 숫자로(판매 보기로 돌아오면 원래대로),
 *   상자 위 라벨도 '따로 보기 · 교환'처럼, 종류별 건수는 + 버튼에 안 가리게 제목 아래 왼쪽 줄로.
 * 12-28 3차 종훈 "둘 다 고쳐 줘"(#573 924): 취소일 기록을 다 받기 전엔 건수·금액을 '-'로 두고 받으면 한 번에(입고일로 임시로 세지 않음),
 *   못 받으면 '다시 불러오기' 버튼. 판매 탭을 열 때 미리 받아 둠. 판매 탭 월 이동 › 를 + 버튼 자리에서 비켜 둠.
 * 12-28 4차 종훈: '교환'·'반품·매입취소' 두 항목을 '교환' 하나로 합침. 고르면 교환 목록이 위, 그 아래 반품·판매취소·매입취소 목록.
 *   '따로 보기' 문구 뺌. 요약 3칸 = 교환·취소 건수 · 환수(교환+반품·판매취소) · 교환 순마진. 매입취소액은 아래 제목 밑 줄에.
 * 읽기만 함. 저장·계산은 안 건드림. 정렬값(currentSort)·판매 캐시도 안 건드림.
 */
(function () {
  'use strict';
  const VIEWS = { view_exchange: '교환' };
  let soldView = '';
  const css = document.createElement('style');
  css.textContent = '#screen-sold.ysv-on .ysv-hide{display:none!important}' +
    '#ysv-ret-head[hidden],#ysv-ret-list[hidden]{display:none!important}' +
    '.ysv-tag{display:inline-block;margin-left:10px;padding:1px 10px;border:1.5px solid #D0D5DD;border-radius:999px;color:#667085;font-size:.72em;font-weight:900;vertical-align:middle;background:#fff}' +
    '.ysv-tag.is-cancel{border-color:#FFD0D4;color:#E5484D}' +
    '#screen-sold .ysv-row .sale-row-price.ysv-neg{color:#E5484D}' +
    '#screen-sold .ysv-row .sale-row-price.ysv-zero{color:#667085}' +
    '#screen-sold .ysv-sub{margin:2px 4px 14px;color:#667085;font-size:22px;font-weight:800}' +
    '#screen-sold .ysv-retry{display:block;margin:14px auto 0;padding:12px 26px;border:2px solid #ff761d;border-radius:14px;background:#fff;color:#c2410c;font:inherit;font-weight:900}' +
    // 3차: + 버튼(오른쪽 아래 고정, 폭 94px) 세로줄에 › 가 오지 않게 오른쪽 여백
    '#screen-sold .profit-top .month-btn:last-child{margin-right:84px}';
  document.head.appendChild(css);

  function el(id) { return document.getElementById(id); }
  function p2(n) { return String(n).padStart(2, '0'); }
  function kst(at) { try { return formatDateKST(new Date(at)); } catch (e) { return String(at || '').slice(0, 10); } }

  // ── 정렬 목록에 두 항목 붙이기 ──
  function addOptions() {
    const sel = el('sort-sold');
    if (!sel || sel.querySelector('option[data-ysv]')) return;
    Object.keys(VIEWS).forEach(v => { const o = document.createElement('option'); o.value = v; o.textContent = VIEWS[v]; o.dataset.ysv = '1'; sel.appendChild(o); });
    // 4차: 교환 목록 바로 아래에 반품·매입취소 칸(제목 + 목록)을 만들어 둠. 교환 보기일 때만 보임
    const exList = el('list-exchange');
    if (exList && !el('ysv-ret-head')) {
      exList.insertAdjacentHTML('afterend', '<div class="section-header" id="ysv-ret-head" hidden><span class="section-title" id="ysv-ret-title">반품·매입취소</span><span class="section-count" id="ysv-ret-count"></span></div><div id="ysv-ret-list" hidden></div>');
    }
    sel.removeAttribute('onchange');
    sel.onchange = function () {
      const v = this.value;
      if (VIEWS[v]) { soldView = v; apply(); try { renderSold(); } catch (e) { console.warn('[views]', e); } return; }
      soldView = ''; apply();
      syncSort(v);
    };
    // 숨길 자리 표시: 판매완료 제목·목록, 교환 제목·목록, 현금성수익 제목·목록
    [el('sold-section-title') && el('sold-section-title').parentElement, el('list-sold'), el('exchange-section-head'), el('list-exchange'),
      el('cash-section-title') && el('cash-section-title').parentElement, el('list-cash-income')].forEach(n => { if (n) n.dataset.ysvSlot = '1'; });
  }
  // 정렬을 다른 곳(재고 탭 등)에서 바꿔도, 따로 보기 중이면 판매 탭 목록 칸은 그 항목으로 둠
  const origSync = window.syncSort;
  if (typeof origSync === 'function') {
    window.syncSort = function () {
      const r = origSync.apply(this, arguments);
      const sel = el('sort-sold'); if (sel && soldView) sel.value = soldView;
      return r;
    };
  }
  function apply() {
    const scr = el('screen-sold'); if (!scr) return;
    scr.classList.toggle('ysv-on', !!soldView);
    const soldHead = el('sold-section-title') && el('sold-section-title').parentElement;
    const cashHead = el('cash-section-title') && el('cash-section-title').parentElement;
    const hide = soldView === 'view_exchange' ? [soldHead, el('list-sold'), cashHead, el('list-cash-income')] : [];
    ['ysv-ret-head', 'ysv-ret-list'].forEach(id => { const n = el(id); if (n) n.hidden = !soldView; });
    document.querySelectorAll('#screen-sold [data-ysv-slot]').forEach(n => n.classList.toggle('ysv-hide', hide.includes(n)));
    const lab = document.querySelector('#screen-sold .sold-filter-title');
    if (lab) { if (!lab.dataset.ysvOrig) lab.dataset.ysvOrig = lab.textContent; lab.textContent = soldView ? '교환 · 반품 · 매입취소' : lab.dataset.ysvOrig; }
  }

  // ── 따로 보기일 때 위 요약 3칸 ──
  function amt(v) { v = Number(v) || 0; return Math.abs(v) >= 10000 ? fmtShort(v) : v.toLocaleString('ko-KR') + '원'; }
  function signedAmt(v) { v = Number(v) || 0; return (v > 0 ? '+' : '') + amt(v); }
  function stat(label, val, tone) {
    const cls = tone === undefined ? ' money' : ' margin ' + (tone > 0 ? 'pos' : tone < 0 ? 'neg' : 'zero');
    return '<div class="sales-stat"><div class="sales-stat-label">' + escapeHtml(label) + '</div><div class="sales-stat-value' + cls + '">' + val + '</div></div>';
  }
  function renderStats(cards) { const st = el('stats-sold'); if (st) st.innerHTML = cards.join(''); }
  // 4차: 교환 + 반품·매입취소 합친 요약. 건수는 취소한 날 기록(evMap)까지 받아야, 순마진은 새 폰 정보까지 받아야 숫자를 냄(그 전엔 '-')
  let lastRet = null;
  function exchangeStats() {
    if (soldView !== 'view_exchange') return;
    const p = period(), X = window.__USED2_EXCHANGE;
    const sm = X && X.summary ? X.summary(p.start, p.end) : null;
    const ret = lastRet;
    const cnt = sm && ret ? (sm.count + ret.rows.length) + '건' : '-';
    const rec = sm && ret ? sm.recovered + ret.rec : null;
    renderStats([stat('교환·취소', cnt), stat('환수', rec === null ? '-' : signedAmt(-rec), rec === null ? 0 : -rec), stat('교환 순마진', sm && sm.ok ? signedAmt(sm.net) : '-', sm && sm.ok ? sm.net : 0)]);
  }

  // ── 기간 ──
  function period() {
    const q = (el('search-sold') && el('search-sold').value || '').trim();
    if (q) return { start: '0000-00-00', end: '9999-99-99', label: '전체 기간', q: q.toLowerCase() };
    if (soldMode === 'month') {
      const ym = soldMonth.getFullYear() + '-' + p2(soldMonth.getMonth() + 1);
      return { start: ym + '-01', end: ym + '-31', label: (soldMonth.getMonth() + 1) + '월' };
    }
    if (ysPeriod === 'today' || ysPeriod === 'week') {
      const end = today(), dt = new Date(end + 'T00:00:00Z');
      if (ysPeriod === 'week') dt.setUTCDate(dt.getUTCDate() - (dt.getUTCDay() + 6) % 7);
      return { start: dt.toISOString().slice(0, 10), end, label: ysPeriod === 'week' ? '이번 주' : '오늘' };
    }
    return { start: '0000-00-00', end: '9999-99-99', label: '전체' };
  }

  // ── 상태 바꾼 날(매입취소·반품) 읽기: used_t2_events, 읽기만 ──
  let evMap = null, evAt = 0, evBusy = false, evFail = 0;
  async function fetchEvents() {
    if (evBusy || !window.__USED2 || !window.__USED2.rest) return;
    evBusy = true;
    try {
      const rows = await window.__USED2.rest('used_t2_events?kind=in.(' + encodeURIComponent('상태변경') + ',' + encodeURIComponent('수정') + ')&select=manage_id,at,changes&order=at.asc&limit=5000');
      const m = new Map();
      (rows || []).forEach(r => {
        const ch = Array.isArray(r.changes) ? r.changes : [];
        const hit = ch.find(c => c && c.field === '판매상태' && (c.after === '매입취소' || c.after === '반품'));
        if (hit) m.set(String(r.manage_id).toUpperCase() + '|' + hit.after, kst(r.at));
      });
      evMap = m; evFail = 0;
    } catch (e) { console.warn('[views] 상태 기록 읽기 실패', e); evFail = Date.now(); }
    finally { evBusy = false; evAt = Date.now(); if (soldView || window.ysSoldDesktop) { try { renderSold(); } catch (e) {} } }
  }

  function tag(kind) { return '<span class="ysv-tag' + (kind === '매입취소' ? ' is-cancel' : '') + '">' + escapeHtml(kind) + '</span>'; }
  function line(k, v) { return '<div class="sale-row-meta-line"><span class="sale-row-key">' + k + '</span><span class="sale-row-val">' + escapeHtml(v) + '</span></div>'; }
  function rowHtml(r) {
    const d = r.item || {};
    const name = ((d['브랜드'] || '') + ' ' + (d['모델명'] || r.mid || '(모델명 없음)')).trim();
    const click = r.item && r.item['관리번호'] ? ' onclick="openDetail(\'' + encodeItem(r.item) + '\')"' : '';
    const cls = r.amount < 0 ? ' ysv-neg' : r.amount === 0 && r.amountIsMinus ? ' ysv-zero' : '';
    return '<div class="sale-row ysv-row"' + click + '><div class="sale-row-main"><div class="sale-row-model">' + escapeHtml(name) + tag(r.kind) + '</div>' +
      '<div class="sale-row-price' + cls + '">' + r.amountText + '</div></div>' +
      '<div class="sale-row-body"><div class="sale-row-meta">' + r.lines.join('') + '</div></div></div>';
  }

  function buildReturns(p) {
    const D = window.__USED2 && window.__USED2.data ? window.__USED2.data() : null;
    if (!D) return null;
    const byId = {}; (D.items || []).forEach(x => { byId[String(x['관리번호']).toUpperCase()] = x; });
    const inRange = d => d && d >= p.start && d <= p.end;
    const out = [];
    // 1) 판매완료 뒤 반품·판매취소 기록 (교환은 '교환' 보기에서)
    (D.returns || []).forEach(t => {
      if (t.kind === '교환') return;
      const day = String(t.return_date || '').slice(0, 10);
      if (!inRange(day)) return;
      const item = byId[String(t.manage_id).toUpperCase()];
      const rec = Number(t.recovered || 0);
      out.push({ day, kind: t.kind || '반품', mid: t.manage_id, item,
        amount: -rec, amountIsMinus: true, amountText: '환수 ' + ysSigned(-rec),
        lines: [line((t.kind || '반품') + '일', day), line('원판매', (String(t.orig_sold_date || '').slice(0, 10) || '-') + ' · ' + fmt(t.sold_price)), line('매입가', fmt(t.buy_price))] });
    });
    // 2) 지금 상태가 매입취소·반품인 기기
    (D.items || []).forEach(x => {
      const st = String(x['판매상태'] || '');
      if (st !== '매입취소' && st !== '반품') return;
      const ev = evMap && evMap.get(String(x['관리번호']).toUpperCase() + '|' + st);
      const day = ev || String(x['입고일'] || '').slice(0, 10);
      if (!inRange(day)) return;
      const lines = [line(st + '일', ev ? ev : '기록 없음 · 입고일 기준'), line('입고일', String(x['입고일'] || '-'))];
      if (x['매입처']) lines.push(line('매입처', x['매입처']));
      out.push({ day, noRecord: !ev, kind: st, mid: x['관리번호'], item: x, amount: 0, amountText: '매입가 ' + fmt(x['매입가']), lines });
    });
    const q = p.q;
    const list = q ? out.filter(r => { const d = r.item || {}; return [d['브랜드'], d['모델명'], d['색상'], d['용량'], r.mid].join(' ').toLowerCase().includes(q); }) : out;
    return list.sort((a, b) => a.day === b.day ? 0 : (a.day < b.day ? 1 : -1));
  }

  function renderReturns() {
    const p = period();
    const title = el('ysv-ret-title'), count = el('ysv-ret-count'), box = el('ysv-ret-list');
    if (!title || !count || !box) return;
    title.textContent = p.label + ' 반품·매입취소';
    lastRet = null;
    if (!evMap && !evBusy && !evFail) fetchEvents();
    else if (evMap && !evBusy && Date.now() - evAt > 60000) fetchEvents();
    // 3차: 취소일 기록(evMap)을 받기 전엔 숫자를 내지 않음. 입고일로 임시로 세면 12월에 취소한 옛 기기가 빠져 잠깐 틀린 숫자가 보였음
    if (!evMap) {
      count.textContent = '-';
      exchangeStats();
      box.innerHTML = (evFail && !evBusy) ? emptyState('!', '취소한 날 기록을 못 불러왔어요') + '<button type="button" class="ysv-retry" onclick="window.__USED2_VIEWS.retry()">다시 불러오기</button>' : emptyState('⏳', '반품·매입취소 내역을 불러오는 중');
      return;
    }
    const rows = buildReturns(p);
    if (!rows) { count.textContent = '-'; box.innerHTML = emptyState('⏳', '반품·매입취소 내역을 불러오는 중'); exchangeStats(); return; }
    const n = k => rows.filter(r => r.kind === k).length;
    const parts = ['매입취소', '반품', '판매취소'].filter(k => n(k)).map(k => k + ' ' + n(k));
    count.textContent = rows.length + '건';
    const rec = rows.reduce((a, r) => a + (r.amountIsMinus ? -r.amount : 0), 0);
    const cancelBuy = rows.reduce((a, r) => a + (r.amountIsMinus ? 0 : num(r.item && r.item['매입가'])), 0);
    if (cancelBuy) parts.push('매입취소액 ' + amt(cancelBuy));
    const sub = parts.length ? '<div class="ysv-sub">' + escapeHtml(parts.join(' · ')) + '</div>' : '';
    box.innerHTML = rows.length ? sub + '<div class="sales-list-native">' + rows.map(rowHtml).join('') + '</div>' : emptyState('0', p.label + ' 반품·매입취소 내역이 없습니다');
    lastRet = { rows, rec };
    exchangeStats();
  }

  // ── 판매 탭 그리기에 끼우기 ──
  const origRender = window.renderSold;
  if (typeof origRender === 'function') {
    window.renderSold = function () {
      const r = origRender.apply(this, arguments);
      try {
        addOptions(); apply();
        if (soldView) renderReturns();
        else if (!evMap && !evBusy && !evFail) fetchEvents(); // 판매 탭 열 때 미리 받아 둠(화면 변화 없음)
      } catch (e) { console.warn('[views]', e); }
      return r;
    };
  }
  addOptions();
  function retry() { evFail = 0; fetchEvents(); try { renderSold(); } catch (e) {} }
  // PC 판매 화면(sold-desktop.js)용: 지금 기간의 반품·매입취소 목록. 취소한 날 기록을 받기 전이면 rows = null (읽기만)
  function current() {
    if (!evMap && !evBusy && !evFail) fetchEvents();
    else if (evMap && !evBusy && Date.now() - evAt > 60000) fetchEvents();
    return { rows: evMap ? buildReturns(period()) : null, failed: !!evFail && !evBusy };
  }
  window.__USED2_VIEWS = { get: () => soldView, renderReturns, onExchanges: exchangeStats, retry, current };
})();
