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
      list.innerHTML=rows.map(x=>'<button type="button" class="ex-it'+(pick===x?' on':'')+'" data-id="'+escapeHtml(String(x['관리번호']))+'"><span>'+escapeHtml([x['모델명'],x['용량'],x['색상'],'#'+ysSuffix(x,stock)].filter(Boolean).join(' '))+'</span><span>'+won(x['매입가'])+'</span></button>').join('')||'검색 결과 없음';
      upd();
    }
    function upd() {
      const v = String(diffEl.value).replace(/[^0-9]/g, '');
      if (diffEl.value !== (v ? Number(v).toLocaleString('ko-KR') : '')) diffEl.value = v ? Number(v).toLocaleString('ko-KR') : '';
      const price = Number(back['판매가'] || 0) + diff();
      const m=price-Number(pick?.['매입가']||0);
      sum.innerHTML=pick?'기존 판매가 '+won(back['판매가'])+' · 차액 '+ysSigned(diff())+'<br>'+escapeHtml(pick['모델명']||'')+' 판매가 '+won(price)+'<br>새 기기 마진 <b style="color:'+ysTone(m)+'">'+ysSigned(m)+'</b> · 기존 마진 환수 반영 시 '+ysSigned(m-Number(back['판매가'])+Number(back['매입가'])):'';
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
  window.__USED2_EXCHANGE = { openExchange };
})();
