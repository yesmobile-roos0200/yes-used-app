/* 새 앱 입고 창 다시 배치 (종훈 요청 12/1)
 * 저장(submitAdd)·필수칸 검사·모델명 자동 채움은 지금 앱 그대로. 화면 배치만 바꿈:
 * 위: 모델명(+자주 입고 모델 버튼) → 매입가(+자주 쓰는 금액·더하기 버튼) → 입고 등록
 * 아래 "더 입력"에 접기: 입고일(오늘)·브랜드·등급·용량·색상·IMEI·매입처·상태·메모
 * 자주 모델·금액은 최근 90일 실제 입고에서 계산. */
(function () {
  'use strict';
  function el(id) { return document.getElementById(id); }
  function grp(id) { const e = el(id); return e ? e.closest('.form-group') : null; }
  function recent(days) {
    try {
      const d = (window.__USED2 && window.__USED2.data().items) || [];
      const cut = new Date(Date.now() - days * 864e5); const ymd = cut.getFullYear() + '-' + String(cut.getMonth() + 1).padStart(2, '0') + '-' + String(cut.getDate()).padStart(2, '0');
      return d.filter(x => !x._returned && String(x['입고일'] || '') >= ymd);
    } catch (e) { return []; }
  }
  function top(list, key, n) {
    const m = {}; list.forEach(x => { const v = String(x[key] || '').trim(); if (v) m[v] = (m[v] || 0) + 1; });
    return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n).map(e => e[0]);
  }
  function setModel(v) { const m = el('f-모델명'); m.value = v; m.dispatchEvent(new Event('input', { bubbles: true })); try { applyModelSuggestion('f', false); } catch (e) {} markActive(); }
  function setPrice(v) { const p = el('f-매입가'); p.value = String(v); try { formatMoneyInputV371(p); } catch (e) {} markActive(); }
  function addPrice(v) { const p = el('f-매입가'); let cur = 0; try { cur = Number(moneyValueV371('f-매입가')) || 0; } catch (e) {} setPrice(cur + v); }
  function markActive() {
    const mv = (el('f-모델명') || {}).value || ''; let pv = 0; try { pv = Number(moneyValueV371('f-매입가')) || 0; } catch (e) {}
    document.querySelectorAll('#u2-model-chips button').forEach(b => b.classList.toggle('active', b.dataset.v === mv));
    document.querySelectorAll('#u2-price-chips button').forEach(b => b.classList.toggle('active', Number(b.dataset.v) === pv));
  }
  function chipsHtml(id, vals, label) { return '<div class="u2-chips" id="' + id + '">' + vals.map(v => '<button type="button" class="u2-chip" data-v="' + String(v).replace(/"/g, '&quot;') + '">' + label(v) + '</button>').join('') + '</div>'; }
  function won(v) { v = Number(v); return v >= 10000 && v % 10000 === 0 ? (v / 10000) + '만' : v.toLocaleString(); }

  function build() {
    const body = document.querySelector('#modal-add .modal-body');
    if (!body || body.dataset.u2) return;
    body.dataset.u2 = '1';
    const gModel = grp('f-모델명'), gPrice = grp('f-매입가'), btn = body.querySelector('button.btn-primary');
    const rest = [...body.children].filter(c => c !== gModel && c !== gPrice && c !== btn);
    const more = document.createElement('div'); more.id = 'u2-more'; more.className = 'u2-more';
    rest.forEach(c => more.appendChild(c));
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.id = 'u2-more-toggle'; toggle.className = 'u2-more-toggle'; toggle.textContent = '더 입력 ▾';
    toggle.onclick = () => { const open = more.classList.toggle('open'); toggle.textContent = open ? '접기 ▴' : '더 입력 ▾'; };
    gPrice.classList.remove('inline-field');
    const modelBox = document.createElement('div'); modelBox.id = 'u2-model-box';
    const priceBox = document.createElement('div'); priceBox.id = 'u2-price-box';
    body.innerHTML = '';
    body.appendChild(gModel); body.appendChild(modelBox);
    body.appendChild(gPrice); body.appendChild(priceBox);
    body.appendChild(btn); body.appendChild(toggle); body.appendChild(more);
    el('f-모델명').addEventListener('input', markActive);
    el('f-매입가').addEventListener('input', markActive);
    body.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.closest('#u2-model-chips')) setModel(b.dataset.v);
      else if (b.closest('#u2-price-chips')) setPrice(Number(b.dataset.v));
      else if (b.dataset.add) addPrice(Number(b.dataset.add));
      else if (b.dataset.clear) { setPrice(''); el('f-매입가').value = ''; markActive(); }
    });
  }
  function fill() {
    build();
    const r = recent(90);
    const models = top(r, '모델명', 8);
    const prices = top(r, '매입가', 6).map(Number).filter(v => v > 0).sort((a, b) => a - b);
    el('u2-model-box').innerHTML = models.length ? chipsHtml('u2-model-chips', models, v => v) : '';
    el('u2-price-box').innerHTML = (prices.length ? chipsHtml('u2-price-chips', prices, won) : '') +
      '<div class="u2-add">' + [10000, 50000, 100000].map(v => '<button type="button" class="u2-addbtn" data-add="' + v + '">+' + won(v) + '</button>').join('') + '<button type="button" class="u2-addbtn clear" data-clear="1">지우기</button></div>';
    const more = el('u2-more'), tg = el('u2-more-toggle'); if (more) { more.classList.remove('open'); tg.textContent = '더 입력 ▾'; }
    markActive();
  }
  // 입고 창 열 때마다 버튼 새로 계산(지금 앱 openAddModal 그대로 부른 뒤)
  const origOpen = window.openAddModal;
  if (typeof origOpen === 'function') window.openAddModal = function () { const r = origOpen.apply(this, arguments); try { fill(); } catch (e) { console.error('[u2 addform]', e); } return r; };
  const css = document.createElement('style'); css.textContent =
    '#modal-add .u2-chips{display:flex;flex-wrap:wrap;gap:10px;margin:-6px 0 22px}' +
    '#modal-add .u2-chip{height:58px;padding:0 22px;border:1px solid #C9DAFF;background:var(--blue2);color:var(--blue);border-radius:999px;font-size:24px;font-weight:900;white-space:nowrap;cursor:pointer}' +
    '#modal-add .u2-chip.active{background:var(--blue);border-color:var(--blue);color:#fff}' +
    '#modal-add .u2-add{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:0 0 26px}' +
    '#modal-add .u2-addbtn{height:62px;border:1px solid var(--line);background:var(--surface);color:var(--text2);border-radius:18px;font-size:24px;font-weight:900;cursor:pointer}' +
    '#modal-add .u2-addbtn.clear{color:#98A2B3;font-size:20px}' +
    '#modal-add .u2-chip:active,#modal-add .u2-addbtn:active{transform:scale(.97)}' +
    '#modal-add .u2-more-toggle{display:block;width:100%;margin:18px 0 6px;height:64px;border:0;background:transparent;color:var(--text2);font-size:24px;font-weight:800;cursor:pointer}' +
    '#modal-add .u2-more{display:none}#modal-add .u2-more.open{display:block}' +
    '#modal-add #f-모델명,#modal-add #f-매입가{font-size:30px;font-weight:800}';
  document.head.appendChild(css);
})();
