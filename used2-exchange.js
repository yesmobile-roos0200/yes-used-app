/* 중고관리앱 새 앱 · 교환 (12/3 종훈 ⑫, 중고앱 담당 Claude)
 * 판매완료 기기 상세에 "교환" 버튼(반품처리 옆). 돌려받는 폰 = 지금 기기 → 새 폰(재고중) 고르기 → 차액(+받음/−돌려줌) → 저장.
 * 저장은 DB used_t2_exchange 한 묶음(반품 1건 + 판매 1건, 하나라도 실패면 둘 다 취소).
 */
(function () {
  'use strict';
  try { MUTATION_NAMES_V36.add('appExchange'); } catch (e) {}
  const css = document.createElement('style');
  css.textContent = '#ex-wrap{position:fixed;inset:0;z-index:100000;background:rgba(15,23,42,.45);display:flex;align-items:flex-end;justify-content:center}' +
    '#ex-box{background:#fff;width:100%;max-width:980px;max-height:92dvh;border-radius:22px 22px 0 0;padding:22px;display:flex;flex-direction:column;gap:14px;font-size:26px}' +
    '#ex-box h3{margin:0;font-size:32px}#ex-q{font-size:26px;padding:14px;border:1px solid #d1d5db;border-radius:14px}' +
    '#ex-list{overflow:auto;max-height:38dvh;border:1px solid #eef0f3;border-radius:14px}' +
    '.ex-it{padding:14px 16px;border-bottom:1px solid #f1f3f6;display:flex;justify-content:space-between;gap:10px}.ex-it.on{background:#eef2ff;font-weight:700}' +
    '.ex-row{display:flex;gap:10px;align-items:center}.ex-sg{padding:14px 18px;border-radius:14px;border:1px solid #d1d5db;background:#fff;font-size:26px}.ex-sg.on{background:#2563eb;color:#fff;border-color:#2563eb}' +
    '#ex-diff{flex:1;font-size:28px;padding:14px;border:1px solid #d1d5db;border-radius:14px;text-align:right}' +
    '#ex-sum{font-size:26px;color:#374151}.ex-btns{display:flex;gap:10px}.ex-btns button{flex:1;padding:18px;border-radius:16px;border:0;font-size:28px;font-weight:700}' +
    '#ex-save{background:#2563eb;color:#fff}#ex-save:disabled{opacity:.4}#ex-cancel{background:#f1f5f9}';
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
    const w = document.createElement('div'); w.id = 'ex-wrap';
    w.innerHTML = '<div id="ex-box"><h3>교환 · ' + (back['모델명'] || '') + ' ' + won(back['판매가']) + '</h3>' +
      '<input id="ex-q" placeholder="새 폰 검색">' + '<div id="ex-list"></div>' +
      '<div class="ex-row"><button class="ex-sg on" data-s="1">+받음</button><button class="ex-sg" data-s="-1">−돌려줌</button><input id="ex-diff" inputmode="numeric" placeholder="차액"></div>' +
      '<div id="ex-sum"></div><div class="ex-btns"><button id="ex-cancel">닫기</button><button id="ex-save" disabled>저장</button></div></div>';
    document.body.appendChild(w);
    const list = w.querySelector('#ex-list'), q = w.querySelector('#ex-q'), diffEl = w.querySelector('#ex-diff'), sum = w.querySelector('#ex-sum'), save = w.querySelector('#ex-save');
    const diff = () => sign * (parseInt(String(diffEl.value).replace(/[^0-9]/g, ''), 10) || 0);
    function render() {
      const k = q.value.trim().toLowerCase();
      list.innerHTML = stock.filter(x => !k || [x['모델명'], x['브랜드'], x['색상'], x['용량'], x['관리번호']].join(' ').toLowerCase().includes(k)).slice(0, 80)
        .map(x => '<div class="ex-it' + (pick && pick['관리번호'] === x['관리번호'] ? ' on' : '') + '" data-id="' + x['관리번호'] + '"><span>' + (x['모델명'] || '') + ' ' + (x['용량'] || '') + '</span><span>' + won(x['매입가']) + '</span></div>').join('');
      upd();
    }
    function upd() {
      const price = Number(back['판매가'] || 0) + diff();
      sum.textContent = pick ? ((pick['모델명'] || '') + ' 판매가 ' + won(price) + ' · 마진 ' + won(price - Number(pick['매입가'] || 0))) : '';
      save.disabled = !pick || price <= 0;
    }
    list.onclick = e => { const it = e.target.closest('.ex-it'); if (!it) return; pick = stock.find(x => x['관리번호'] === it.dataset.id); render(); };
    q.oninput = render; diffEl.oninput = upd;
    w.querySelectorAll('.ex-sg').forEach(b => b.onclick = () => { sign = Number(b.dataset.s); w.querySelectorAll('.ex-sg').forEach(x => x.classList.toggle('on', x === b)); upd(); });
    w.querySelector('#ex-cancel').onclick = () => w.remove();
    save.onclick = async () => {
      if (!pick) return;
      if (typeof beginAction === 'function' && !beginAction('sell', '교환 저장 중', save)) return;
      try {
        const json = await gsRun('appExchange', { return_manage_id: back['관리번호'], new_manage_id: pick['관리번호'], diff: diff() }, {});
        if (json && json.status === 'success') {
          w.remove();
          try { closeModal('modal-detail'); } catch (e) {}
          await refreshInitialAfterMutation('교환 완료', json);
        } else throw new Error((json && json.message) || '교환 실패');
      } catch (e) { if (typeof handleError === 'function') handleError('교환 실패', e); else alert(e.message); }
      finally { if (typeof endAction === 'function') endAction('sell', save); }
    };
    render();
  }
  window.__USED2_EXCHANGE = { openExchange };
})();
