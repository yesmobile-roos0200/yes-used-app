/* 중고관리앱 새 앱 · 교환 (12/3 종훈 ⑫, 중고앱 담당 Claude)
 * 판매완료 기기 상세에 "교환" 버튼(반품처리 옆). 돌려받는 폰 = 지금 기기 → 새 폰(재고중) 고르기 → 차액(+받음/−돌려줌) → 저장.
 * 저장은 DB used_t2_exchange 한 묶음(반품 1건 + 판매 1건, 하나라도 실패면 둘 다 취소).
 */
(function () {
  'use strict';
  try { MUTATION_NAMES_V36.add('appExchange'); } catch (e) {}
  // 12/3 종훈: 판매 처리 창과 같은 크기·여백·버튼 → 상세 창 안에 앱 기본 칸(form-label·form-input·btn-sell·btn-ghost)으로 그림
  const css = document.createElement('style');
  css.textContent = '#ex-list{display:flex;flex-direction:column;gap:12px;max-height:46dvh;overflow:auto;margin-bottom:8px}' +
    '.ex-it{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:88px;padding:0 22px;border:2px solid #e1e7f0;border-radius:25px;background:#fafbff;font-size:27px;font-weight:850;color:#101828;text-align:left;width:100%}' +
    '.ex-it span:last-child{color:#4b5563;font-weight:800}.ex-it.on{border-color:#2563eb;background:#eef2ff;color:#1d4ed8}' +
    '.ex-sgs{display:flex;gap:12px;margin-bottom:12px}.ex-sg{flex:1;height:88px;border-radius:25px;border:2px solid #e1e7f0;background:#fafbff;font-size:29px;font-weight:900;color:#4b5563}' +
    '.ex-sg.on{border-color:#2563eb;background:#2563eb;color:#fff}' +
    '#ex-sum{font-size:27px;font-weight:850;color:#101828;margin:18px 2px 22px;line-height:1.5}#ex-sum b{color:#00a875}' +
    '#ex-save:disabled{opacity:.4}';
  document.head.appendChild(css);
  const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';

  function addButton() {
    try {
      if (!currentItem || String(currentItem['판매상태']) !== '판매완료' || currentItem._returned) return;
      const ret = document.querySelector('#detail-body .btn-return');
      if (!ret || document.getElementById('btn-exchange')) return;
      const b = document.createElement('button');
      b.id = 'btn-exchange'; b.className = ret.className.replace('btn-return', 'btn-exchange'); b.textContent = '교환';
      b.onclick = () => { if (typeof blockIfSyncing === 'function' && blockIfSyncing()) return; openExchange(); };
      ret.insertAdjacentElement('afterend', b);
    } catch (e) { console.warn('[exchange]', e); }
  }
  const origOpen = window.openDetail;
  if (typeof origOpen === 'function') window.openDetail = function () { const r = origOpen.apply(this, arguments); setTimeout(addButton, 0); return r; };
  new MutationObserver(() => addButton()).observe(document.body, { childList: true, subtree: true });

  function openExchange() {
    const back = Object.assign({}, currentItem);
    const stock = (allData || []).filter(x => String(x['판매상태'] || '재고중') === '재고중' && x['관리번호'] !== back['관리번호']);
    let pick = null, sign = 1;
    const title = document.getElementById('detail-title'), body = document.getElementById('detail-body');
    if (title) title.textContent = '교환 · ' + (back['모델명'] || '');
    body.innerHTML = '<div class="form-divider">돌려받는 폰 ' + won(back['판매가']) + '</div>' +
      '<div class="form-group"><label class="form-label">새 폰</label><input class="form-input" id="ex-q" placeholder="검색" autocomplete="off"></div>' +
      '<div id="ex-list"></div>' +
      '<div class="form-group"><label class="form-label">차액</label><div class="ex-sgs"><button type="button" class="ex-sg on" data-s="1">+ 받음</button><button type="button" class="ex-sg" data-s="-1">− 돌려줌</button></div>' +
      '<input class="form-input" id="ex-diff" type="text" inputmode="numeric" placeholder="0" autocomplete="off"></div>' +
      '<div id="ex-sum"></div>' +
      '<button class="btn-sell" id="ex-save" disabled>교환 저장</button><button class="btn-ghost" id="ex-back">뒤로</button>';
    const list = body.querySelector('#ex-list'), q = body.querySelector('#ex-q'), diffEl = body.querySelector('#ex-diff'), sum = body.querySelector('#ex-sum'), save = body.querySelector('#ex-save');
    const diff = () => sign * (parseInt(String(diffEl.value).replace(/[^0-9]/g, ''), 10) || 0);
    function render() {
      const k = q.value.trim().toLowerCase();
      const rows = stock.filter(x => !k || [x['모델명'], x['브랜드'], x['색상'], x['용량'], x['관리번호']].join(' ').toLowerCase().includes(k));
      list.innerHTML=rows.map(x=>'<button type="button" class="ex-it'+(pick===x?' on':'')+'" data-id="'+escapeHtml(String(x['관리번호']))+'"><span>'+escapeHtml([x['모델명'],x['용량'],x['색상'],'#'+ysSuffix(x,stock)].filter(Boolean).join(' '))+'</span><span>'+ysHide(won(x['매입가']))+'</span></button>').join('')||'검색 결과 없음';
      upd();
    }
    function upd() {
      const v = String(diffEl.value).replace(/[^0-9]/g, '');
      if (diffEl.value !== (v ? Number(v).toLocaleString('ko-KR') : '')) diffEl.value = v ? Number(v).toLocaleString('ko-KR') : '';
      const price = Number(back['판매가'] || 0) + diff();
      const m=price-Number(pick?.['매입가']||0);
      sum.innerHTML=pick?'기존 판매가 '+won(back['판매가'])+' · 차액 '+ysSigned(diff())+'<br>'+escapeHtml(pick['모델명']||'')+' 판매가 '+won(price)+'<br>새 기기 마진 <b style="color:'+(ysMasked?'inherit':ysTone(m))+'">'+ysHide(ysSigned(m))+'</b> · 기존 마진 환수 반영 시 '+ysHide(ysSigned(m-Number(back['판매가'])+Number(back['매입가']))):'';
      save.disabled = !pick || price <= 0;
    }
    list.onclick = e => { const it = e.target.closest('.ex-it'); if (!it) return; pick = stock.find(x => x['관리번호'] === it.dataset.id); render(); };
    q.oninput = ()=>{pick=null;render()}; diffEl.oninput = upd;
    body.querySelectorAll('.ex-sg').forEach(b => b.onclick = () => { sign = Number(b.dataset.s); body.querySelectorAll('.ex-sg').forEach(x => x.classList.toggle('on', x === b)); upd(); });
    body.querySelector('#ex-back').onclick = () => { try { openDetail(encodeURIComponent(JSON.stringify(back))); } catch (e) { closeModal('modal-detail'); } };
    save.onclick = async () => {
      if (!pick||save.disabled||!ysCheck(pick,Number(back['판매가'])+diff(),today())) return;
      if (typeof beginAction === 'function' && !beginAction('sell', '교환 저장 중', save)) return;
      try {
        const json = await gsRun('appExchange', { return_manage_id: back['관리번호'], new_manage_id: pick['관리번호'], diff: diff() }, {});
        if (json && json.status === 'success') {
          try { closeModal('modal-detail'); } catch (e) {}
          await refreshInitialAfterMutation('교환 완료', json);
          // 12/4 첫 실제 교환: 판매 처리와 같게 판매·손익 탭 목록도 바로 다시 불러옴
          try { if (document.getElementById('screen-sold')?.classList.contains('active')) await loadSoldData(); } catch (e) { console.warn('[exchange] sold reload', e); }
          try { if (document.getElementById('screen-profit')?.classList.contains('active')) await loadProfitData(); } catch (e) {}
          try { prefetchScheduled = false; schedulePrefetch(); } catch (e) {}
        } else throw new Error((json && json.message) || '교환 실패');
      } catch (e) { if (typeof handleError === 'function') handleError('교환 실패', e); else alert(e.message); }
      finally { if (typeof endAction === 'function') endAction('sell', save); }
    };
    render();
    try { body.scrollTop = 0; } catch (e) {}
  }
  // 12/3 종훈: 판매 탭에서 반품·교환된 원래 판매 줄은 한눈에(흐리게 + 작은 표시 + 마진 옆 환수)
  const st2 = document.createElement('style');
  st2.textContent = '.sale-row.is-returned{opacity:.55;background:#f8fafc}.ret-badge{display:inline-block;margin-left:10px;padding:2px 12px;border-radius:999px;background:#fee2e2;color:#b91c1c;font-size:22px;font-weight:900;vertical-align:middle}.ret-minus{margin-left:10px;color:#b91c1c;font-weight:900}.ret-minus.ret-zero{color:#8B95A5;font-weight:700}';
  document.head.appendChild(st2);
  if (typeof window.saleListRow === 'function') {
    const saleListRowV2 = window.saleListRow;
    window.saleListRow = function (d) {
      let html = saleListRowV2(d);
      if (!d || !d._returned) return html;
      const label = d._returnKind === '교환' ? '교환됨' : d._returnKind==='판매취소'?'판매취소':'반품됨';
      const rec = Number(d['판매가'] || 0) - Number(d['매입가'] || 0);
      html = html.replace('class="sale-row"', 'class="sale-row is-returned"');
      html = html.replace(/(<div class="sale-row-model">[\s\S]*?)(<\/div>)/, '$1<span class="ret-badge">' + label + '</span>$2');
      html = html.replace(/(<div class="sale-row-margin[^"]*">[\s\S]*?)(<\/div>)/, '$1<span class="ret-minus' + (rec === 0 ? ' ret-zero' : '') + '">환수 반영 ' + ysSigned(-rec) + '</span>$2');
      return html;
    };
  }
  // 12-25 종훈 "오늘 교환한 것도 떴음 좋겠음": 판매 탭 기간(오늘·이번 주·월·전체)에 맞춰 교환 목록을 판매완료 아래에 보여 줌.
  // 교환일 = 반품 기록(used_t2_returns, kind 교환)의 return_date. 새 폰·차액은 교환 요청 기록(used_t2_requests)에서 읽음(읽기만).
  // 상단 판매건수·판매금액·합계마진 3칸은 그대로 둠.
  const st3 = document.createElement('style');
  st3.textContent = '#list-exchange .sale-row{cursor:pointer}#list-exchange .ex-one{min-height:0!important}#list-exchange .ex-one .sale-row-main{margin-bottom:0!important}#list-exchange .sale-row-price.ex-pos{color:#15803d!important}#list-exchange .sale-row-price.ex-neg{color:#E5484D!important}#list-exchange .sale-row-price.ex-zero{color:#667085!important}#list-exchange .ex-day{color:#8B95A5;font-weight:700;margin-right:18px}#list-exchange .ex-chev{color:#B0B8C4;font-weight:700;margin-left:14px}#count-exchange .ex-pos{color:#15803d}#count-exchange .ex-neg{color:#E5484D}';
  document.head.appendChild(st3);
  let exReq = null, exReqAt = 0, exReqBusy = false, exReqFail = 0;
  function exPeriod() {
    const q = (document.getElementById('search-sold')?.value || '').trim();
    if (q) return null;
    const p2 = n => String(n).padStart(2, '0');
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
  async function exFetchReq() {
    if (exReqBusy || !window.__USED2 || !window.__USED2.rest) return;
    exReqBusy = true;
    try {
      const rows = await window.__USED2.rest('used_t2_requests?action=eq.exchange&select=request_id,result&order=created_at.desc&limit=1000');
      const m = new Map();
      (rows || []).forEach(r => { if (r && r.request_id && r.result) m.set(String(r.request_id) + ':ret', r.result); });
      exReq = m; exReqFail = 0;
    } catch (e) { console.warn('[exchange list] 교환 기록 읽기 실패', e); exReqFail = Date.now(); }
    finally { exReqBusy = false; exReqAt = Date.now(); try { renderExchanges(); } catch (e) {} try { window.ysSoldDesktop?.refresh(); } catch (e) {} }
  }
  function exRow(t, info, byId) {
    const ret = byId[String(t.manage_id).toUpperCase()] || {};
    const nw = info ? byId[String(info.new_manage_id || '').toUpperCase()] : null;
    const name = x => (((x && x['브랜드']) || '') + ' ' + ((x && x['모델명']) || '')).trim();
    const rec = Number(t.recovered || 0);
    const diff = info ? Number(info.diff || 0) : null;
    const newPrice = info ? Number(info.new_price || 0) : null;
    const newMargin = nw && info ? newPrice - num(nw['매입가']) : null;
    const net = newMargin === null ? null : newMargin - rec;
    const cls = v => v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero';
    const sh = v => { v = Number(v) || 0; return (v > 0 ? '+' : '') + (Math.abs(v) >= 10000 ? fmtShort(v) : v.toLocaleString('ko-KR') + '원'); };
    const diffTxt = diff === null ? '-' : diff > 0 ? '받음 ' + fmt(diff) : diff < 0 ? '돌려줌 ' + fmt(-diff) : '없음';
    // 12-25 종훈 C안: 한 줄 = '새 폰 ← 돌려받은 폰' + 순마진(새 기기 마진 − 환수). 자세한 건 눌러서 새 폰 상세
    const m = x => (x && x['모델명']) || '';
    // 12-25 종훈: 원래 판 폰 → 새로 바꿔 간 폰 순서
    const title = (m(ret) || String(t.manage_id || '')) + ' → ' + (nw ? m(nw) : (info ? '새 폰' : (exReqFail ? '새 폰 확인 못 함' : '새 폰 불러오는 중')));
    const val = net === null ? null : net; // 12-28 3차: 새 폰 정보 오기 전엔 금액 '-' (환수만 잠깐 보이던 것)
    const click = nw ? ' onclick="openDetail(\'' + encodeItem(nw) + '\')"' : '';
    // 12-25 뮤즈 #518: 교환일(MM-DD) 앞에, 누르면 상세라는 › 뒤에
    const day = String(t.return_date || '').slice(5, 10);
    return '<div class="sale-row ex-one"' + click + '><div class="sale-row-main"><div class="sale-row-model">' + (day ? '<span class="ex-day">' + escapeHtml(day) + '</span>' : '') + escapeHtml(title) + '</div><div class="sale-row-price ex-' + (val === null ? 'zero' : cls(val)) + '">' + (val === null ? '-' : sh(val)) + (nw ? '<span class="ex-chev">›</span>' : '') + '</div></div></div>';
  }
  // 12-28 종훈 "셋 다 고쳐 줘"(뮤즈 #573): 따로 보기 '교환'일 때 위 요약 3칸에 쓸 숫자. 교환 목록이 다시 그려질 때마다 알려 줌
  function exSummary(start, end) {
    const D = window.__USED2 && window.__USED2.data ? window.__USED2.data() : null;
    if (!D) return null;
    const rows = (D.returns || []).filter(r => r.kind === '교환' && String(r.return_date || '').slice(0, 10) >= start && String(r.return_date || '').slice(0, 10) <= end);
    const byId = {}; (D.items || []).forEach(x => { byId[String(x['관리번호']).toUpperCase()] = x; });
    let rec = 0, net = 0, ok = true;
    rows.forEach(r => { rec += Number(r.recovered || 0); const inf = exReq && exReq.get(String(r.request_id || '')); const nw = inf && byId[String(inf.new_manage_id || '').toUpperCase()]; if (!nw) { ok = false; return; } net += Number(inf.new_price || 0) - num(nw['매입가']) - Number(r.recovered || 0); });
    return { count: rows.length, recovered: rec, net, ok };
  }
  function renderExchanges() {
    renderExchangesInner();
    try { if (window.__USED2_VIEWS && window.__USED2_VIEWS.onExchanges) window.__USED2_VIEWS.onExchanges(); } catch (e) {}
  }
  function renderExchangesInner() {
    const head = document.getElementById('exchange-section-head'), list = document.getElementById('list-exchange');
    if (!head || !list) return;
    const p = exPeriod();
    head.classList.toggle('ys-off', !p); list.classList.toggle('ys-off', !p);
    if (!p) return;
    const D = window.__USED2 && window.__USED2.data ? window.__USED2.data() : null;
    const t = document.getElementById('exchange-section-title'), c = document.getElementById('count-exchange');
    if (t) t.textContent = p.label + ' 교환';
    if (!D) { if (c) c.textContent = ''; list.innerHTML = emptyState('⏳', '교환 내역을 불러오는 중'); return; }
    const rows = (D.returns || []).filter(r => r.kind === '교환' && String(r.return_date || '').slice(0, 10) >= p.start && String(r.return_date || '').slice(0, 10) <= p.end)
      .sort((a, b) => Number(b.id) - Number(a.id));
    if (c) c.textContent = rows.length + '건';
    if (!rows.length) { list.innerHTML = emptyState('0', p.label + ' 교환 내역이 없습니다'); return; }
    const missing = rows.some(r => !exReq || !exReq.has(String(r.request_id || '')));
    if (missing && !exReqBusy && Date.now() - exReqAt > (exReq ? 20000 : 0) && Date.now() - exReqFail > 30000) exFetchReq();
    const byId = {}; (D.items || []).forEach(x => { byId[String(x['관리번호']).toUpperCase()] = x; });
    list.innerHTML = '<div class="sales-list-native">' + rows.map(r => exRow(r, exReq && exReq.get(String(r.request_id || '')), byId)).join('') + '</div>';
    // 제목 옆: 'N건 · 순마진 합계' (새 폰 정보가 다 있을 때만 합계)
    let tot = 0, ok = true;
    rows.forEach(r => { const inf = exReq && exReq.get(String(r.request_id || '')); const nw = inf && byId[String(inf.new_manage_id || '').toUpperCase()]; if (!nw) { ok = false; return; } tot += Number(inf.new_price || 0) - num(nw['매입가']) - Number(r.recovered || 0); });
    if (c && ok) { tot = Number(tot) || 0; c.innerHTML = rows.length + '건 · <span class="ex-' + (tot > 0 ? 'pos' : tot < 0 ? 'neg' : 'zero') + '">' + (tot > 0 ? '+' : '') + (Math.abs(tot) >= 10000 ? fmtShort(tot) : tot.toLocaleString('ko-KR') + '원') + '</span>'; }
  }
  // PC 판매 화면(sold-desktop.js)용: 지금 기간의 교환 목록. 검색 중이면 전체 기간 (읽기만)
  function currentRows() {
    const p = exPeriod() || { start: '0000-00-00', end: '9999-99-99' };
    const D = window.__USED2 && window.__USED2.data ? window.__USED2.data() : null;
    if (!D) return null;
    if (!exReq && !exReqBusy && Date.now() - exReqFail > 30000) exFetchReq();
    const byId = {}; (D.items || []).forEach(x => { byId[String(x['관리번호']).toUpperCase()] = x; });
    return (D.returns || []).filter(t => { const d = String(t.return_date || '').slice(0, 10); return t.kind === '교환' && d >= p.start && d <= p.end; })
      .sort((a, b) => Number(b.id) - Number(a.id)).map(t => {
        const info = exReq && exReq.get(String(t.request_id || '')), next = (info && byId[String(info.new_manage_id || '').toUpperCase()]) || null;
        const recovered = Number(t.recovered || 0), newPrice = info ? Number(info.new_price || 0) : null, newMargin = next ? newPrice - num(next['매입가']) : null;
        return { id: t.id, mid: t.manage_id, day: String(t.return_date || '').slice(0, 10), back: byId[String(t.manage_id).toUpperCase()] || null, next,
          soldPrice: t.sold_price, buyPrice: t.buy_price, soldDate: t.orig_sold_date, diff: info ? Number(info.diff || 0) : null, newPrice, newMargin, recovered, net: newMargin === null ? null : newMargin - recovered };
      });
  }
  window.ysRenderExchanges = renderExchanges;
  window.__USED2_EXCHANGE = { openExchange, renderExchanges, summary: exSummary, current: currentRows };
})();
