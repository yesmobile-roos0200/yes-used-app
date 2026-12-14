/* 새 앱 입고 창 다시 배치 v3 (종훈 요청 12/1) — v3: 매입처 버튼 6개(매장·고객폰·업자·당근·세티즌·기타), 기본 매장
 * 위: 브랜드(갤럭시·아이폰·기타 버튼) → 모델명 → 매입가(+고정 금액 큰 버튼, 더하기) → 매입처(기본 "매장") → 메모 → [입고 등록]
 * 아래 "더 입력": 입고일(오늘)·등급·용량·색상·IMEI·상태
 * 저장(submitAdd)·필수칸 검사·모델명 자동 채움·관리번호 규칙은 지금 앱 그대로. */
(function () {
  'use strict';
  const PRICES = [10000, 30000, 50000, 100000, 150000, 200000, 300000, 500000];
  const BRANDS = [['갤럭시', '삼성'], ['아이폰', '애플'], ['기타', '기타']];
  const SUPPLIERS = ['매장', '고객폰', '업자', '당근', '세티즌', '기타']; // 종훈 지정 12/1, 기본 매장
  function el(id) { return document.getElementById(id); }
  function grp(id) { const e = el(id); return e ? e.closest('.form-group') : null; }
  function won(v) { v = Number(v); return v >= 10000 && v % 10000 === 0 ? (v / 10000) + '만' : v.toLocaleString(); }
  function curPrice() { try { return Number(moneyValueV371('f-매입가')) || 0; } catch (e) { return 0; } }
  function setPrice(v) { const p = el('f-매입가'); p.value = v ? String(v) : ''; try { formatMoneyInputV371(p); } catch (e) {} mark(); }
  function setBrand(b) { const s = el('f-브랜드'); s.value = b; s.dispatchEvent(new Event('change', { bubbles: true })); mark(); }
  function setSup(v) { const s = el('f-매입처'); s.value = v; mark(); }
  function mark() {
    const b = (el('f-브랜드') || {}).value || '', pv = curPrice(), sv = (el('f-매입처') || {}).value || '';
    document.querySelectorAll('#u2-sup button').forEach(x => x.classList.toggle('active', x.dataset.s === sv));
    document.querySelectorAll('#u2-brand button').forEach(x => x.classList.toggle('active', x.dataset.b === b));
    document.querySelectorAll('#u2-price-chips button').forEach(x => x.classList.toggle('active', Number(x.dataset.v) === pv));
  }
  function build() {
    const body = document.querySelector('#modal-add .modal-body');
    if (!body || body.dataset.u2 === '2') return;
    body.dataset.u2 = '2';
    const gModel = grp('f-모델명'), gPrice = grp('f-매입가'), gSup = grp('f-매입처'), gMemo = grp('f-메모');
    const btn = body.querySelector('button.btn-primary');
    // 브랜드 select는 "더 입력"에 숨김 보관(버튼과 같은 값)
    const keep = [gModel, gPrice, gSup, gMemo, btn];
    const more = document.createElement('div'); more.id = 'u2-more'; more.className = 'u2-more';
    [...body.querySelectorAll(':scope > *')].forEach(c => { if (!keep.includes(c)) more.appendChild(c); });
    // 매입처·메모가 form-row 안에 있으면 꺼냄
    [gSup, gMemo].forEach(g => { if (g && g.parentElement && g.parentElement.classList.contains('form-row')) { const row = g.parentElement; row.parentElement && row.parentElement.insertBefore(g, row); } });
    more.querySelectorAll('.form-row').forEach(r => { if (!r.children.length) r.remove(); });
    gPrice.classList.remove('inline-field');
    const brandBox = document.createElement('div'); brandBox.className = 'form-group';
    brandBox.innerHTML = '<label class="form-label">브랜드</label><div class="u2-brand" id="u2-brand">' + BRANDS.map(x => '<button type="button" data-b="' + x[1] + '">' + x[0] + '</button>').join('') + '</div>';
    const priceBox = document.createElement('div'); priceBox.id = 'u2-price-box';
    priceBox.innerHTML = '<div class="u2-prices" id="u2-price-chips">' + PRICES.map(v => '<button type="button" data-v="' + v + '">' + won(v) + '</button>').join('') + '</div>' +
      '<div class="u2-add">' + [-10000,10000, 50000, 100000].map(v => '<button type="button" data-add="' + v + '">' + (v<0?'−':'+') + won(Math.abs(v)) + '</button>').join('') + '<button type="button" class="clear" data-clear="1">지우기</button></div>';
    // 매입처: 입력칸은 숨기고(저장은 그 칸 값 그대로) 버튼 6개로 고름
    const supInput = gSup.querySelector('input'); if (supInput) supInput.style.display = 'none';
    const supBtns = document.createElement('div'); supBtns.className = 'u2-sup'; supBtns.id = 'u2-sup';
    supBtns.innerHTML = SUPPLIERS.map(v => '<button type="button" data-s="' + v + '">' + v + '</button>').join('');
    gSup.appendChild(supBtns);
    const toggle = document.createElement('button'); toggle.type = 'button'; toggle.id = 'u2-more-toggle'; toggle.className = 'u2-more-toggle'; toggle.textContent = '더 입력 ▾';
    toggle.onclick = () => { const open = more.classList.toggle('open'); toggle.textContent = open ? '접기 ▴' : '더 입력 ▾'; };
    body.innerHTML = '';
    [brandBox, gModel, gPrice, priceBox, gSup, gMemo, btn, toggle, more].forEach(n => n && body.appendChild(n));
    el('f-매입가').addEventListener('input', mark);
    el('f-브랜드').addEventListener('change', mark);
    el('f-모델명').addEventListener('input', () => setTimeout(mark, 50));
    body.addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.closest('#u2-brand')) setBrand(b.dataset.b);
      else if (b.closest('#u2-sup')) setSup(b.dataset.s);
      else if (b.closest('#u2-price-chips')) setPrice(Number(b.dataset.v));
      else if (b.dataset.add) setPrice(Math.max(0,curPrice() + Number(b.dataset.add)));
      else if (b.dataset.clear) setPrice(0);
    });
  }
  function onOpen() {
    build();
    const recent=el('ys-recent')||document.createElement('div');recent.id='ys-recent';recent.replaceChildren();
    grp('f-모델명').after(recent);
    const names=new Set();
    for(const d of [...(window.__USED2?.data()?.items||[])].sort((x,y)=>String(y['입고일']).localeCompare(String(x['입고일']))||y._rowNum-x._rowNum)){
      const m=String(d['모델명']||'').trim();
      if(!m||names.has(m)||['숨김','매입취소','폐기'].includes(d['판매상태']))continue;
      names.add(m);const b=document.createElement('button');b.type='button';b.textContent=m;
      b.onclick=()=>{el('f-모델명').value=m;setBrand(d['브랜드']||'기타');applyModelSuggestion('f',false);mark()};
      recent.append(b);if(names.size>=5)break;
    }
    const sup = el('f-매입처'); if (sup) sup.value = '매장';
    const more = el('u2-more'), tg = el('u2-more-toggle'); if (more) { more.classList.remove('open'); tg.textContent = '더 입력 ▾'; }
    mark();
  }
  const origOpen = window.openAddModal;
  if (typeof origOpen === 'function') window.openAddModal = function () { const r = origOpen.apply(this, arguments); try { onOpen(); } catch (e) { console.error('[u2 addform]', e); } return r; };
  const css = document.createElement('style'); css.textContent =
    '#modal-add .u2-brand{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}' +
    '#modal-add .u2-brand button{height:84px;border:2px solid var(--line);background:var(--surface);color:var(--text);border-radius:22px;font-size:32px;font-weight:900;cursor:pointer}' +
    '#modal-add .u2-brand button.active{background:var(--blue);border-color:var(--blue);color:#fff}' +
    '#modal-add .u2-sup{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}' +
    '#modal-add .u2-sup button{height:80px;border:2px solid var(--line);background:var(--surface);color:var(--text);border-radius:22px;font-size:30px;font-weight:900;cursor:pointer}' +
    '#modal-add .u2-sup button.active{background:var(--blue);border-color:var(--blue);color:#fff}' +
    '#modal-add .u2-prices{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:-4px 0 12px}' +
    '#modal-add .u2-prices button{height:88px;border:2px solid #C9DAFF;background:var(--blue2);color:var(--blue);border-radius:22px;font-size:34px;font-weight:900;cursor:pointer}' +
    '#modal-add .u2-prices button.active{background:var(--blue);border-color:var(--blue);color:#fff}' +
    '#modal-add .u2-add{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin:0 0 26px}' +
    '#modal-add .u2-add button{height:80px;border:2px solid var(--line);background:var(--surface);color:var(--text2);border-radius:22px;font-size:30px;font-weight:900;cursor:pointer}' +
    '#modal-add .u2-add button.clear{color:#98A2B3;font-size:26px}' +
    '#modal-add .u2-brand button:active,#modal-add .u2-prices button:active,#modal-add .u2-add button:active{transform:scale(.97)}' +
    '#modal-add .u2-more-toggle{display:block;width:100%;margin:18px 0 6px;height:64px;border:0;background:transparent;color:var(--text2);font-size:26px;font-weight:800;cursor:pointer}' +
    '#modal-add .u2-more{display:none}#modal-add .u2-more.open{display:block}' +
    '#modal-add #f-모델명,#modal-add #f-매입가{font-size:30px;font-weight:800}';
  document.head.appendChild(css);
})();
