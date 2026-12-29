/* YES STOCK PC. Render only the rows prepared by renderStock.
 * Keep the original record and all mutations in the existing app. */
(() => {
  'use strict';
  const mq = window.ysStockWide;
  if (!mq || window.ysStockDesktop) return;
  const byId = id => document.getElementById(id);
  const html = escapeHtml;
  const tabs = [['stock','재고'],['sold','판매'],['profit','손익'],['stats','통계'],['all','관리']];
  const filters = [['all','전체'],['samsung','삼성'],['apple','애플'],['long','60일 이상']];
  const sorts = [['date_desc','최근 입고순'],['date_asc','오래된순'],['price_asc','낮은가격순'],['price_desc','높은가격순']];
  const icons = {
    stock:'M3 7 12 2 21 7V17L12 22 3 17Z M3 7 12 12 21 7M12 12V22M7.5 4.5 16.5 9.5',
    sold:'M5 7h14l2 14H3L5 7ZM8 9V6a4 4 0 0 1 8 0v3',
    profit:'M3 18l7-7 4 4 7-9 M15 6h6v6',
    stats:'M4 20V10h3v10h-3zm7 0V4h3v16h-3zm7 0V13h3v7h-3z',
    all:'M4 7h7m4 0h5M4 17h3m4 0h9M15 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    reload:'M21 10a9 9 0 1 0-1 7 M21 4v6h-6',
    plus:'M5 12h14M12 5v14',
    down:'M6 9l6 6 6-6',
    go:'M9 6l6 6-6 6',
    wallet:'M21 9V7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h16v-5M22 10H16a3 3 0 0 0 0 6h6zM16.5 13h.1',
    copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2ZM5 15H4q-1 0-1-2V5q0-2 2-2h9q2 0 2 2v1',
    edit:'M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5',
    note:'M6 3h12q2 0 2 2v10l-6 6H6q-2 0-2-2V5q0-2 2-2zM14 21v-6h6M8 8h8M8 12h4',
    eye:'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    arrow:'M12 4v16M6 14l6 6 6-6'
  };
  const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  const app = byId('app'), stock = byId('screen-stock');
  const header = document.createElement('header'), panel = document.createElement('div');
  header.id = 'yd-header';
  panel.id = 'yd-stock';
  header.hidden = panel.hidden = true;
  header.innerHTML = `<div class="yd-band"><div class="yd-inner yd-bar">
    <button id="yd-logo" aria-label="재고로 이동하고 새로고침"><img src="assets/yes-stock.svg" alt="YES STOCK"></button>
    <nav aria-label="주 메뉴">${tabs.map(([key,name])=>`<button data-tab="${key}">${icon(key,21)}${name}</button>`).join('')}</nav>
    <div class="yd-utilities">
      <button id="yd-time" title="동기화 정보"></button>
      <button id="yd-refresh" title="새로고침" aria-label="새로고침">${icon('reload',21)}</button>
      <button id="yd-admin">관리자</button>
    </div></div></div>
    <div class="yd-inner yd-heading"><h1></h1><button id="yd-new" class="yd-primary"></button></div>`;
  panel.innerHTML = `<section class="yd-card yd-kpis" aria-label="재고 요약">
    <div><i>${icon('stock',26)}</i><div><span id="yd-scope">현재 재고</span><div><strong id="yd-count" aria-live="polite">–</strong><small id="yd-brands"></small></div></div></div>
    <div><i>${icon('wallet',26)}</i><div><button id="yd-privacy" aria-pressed="false">재고 원가 ${icon('eye',18)}</button><div><strong id="yd-cost">–</strong><small id="yd-average"></small></div></div></div>
    <button id="yd-month"><i>${icon('sold',26)}</i><div><span>이달 판매 ${icon('go',15)}</span><div><strong id="yd-sales">–</strong><small id="yd-period"></small></div></div></button>
  </section>
  <div class="yd-work">
    <section class="yd-card yd-main" aria-label="재고 목록">
      <div class="yd-tools">
        <label>${icon('search',21)}<input type="search" id="yd-query" aria-label="재고 검색" autocomplete="off" placeholder="모델명 · 브랜드 · 색상 · 관리번호 검색" spellcheck="false"><kbd>/</kbd></label>
        <div class="yd-filters">${filters.map(([k,v])=>`<button data-filter="${k}">${v}</button>`).join('')}</div>
        <div class="yd-sort"><select id="yd-order" aria-label="재고 정렬">${sorts.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select>${icon('down',16)}</div>
      </div>
      <div id="yd-scroll" tabindex="-1">
        <table aria-label="기기별 재고">
          <thead><tr>
            <th>관리번호</th><th>모델명</th><th>용량</th><th>색상</th><th>등급</th>
            <th><button data-sort="price">매입가 ${icon('arrow',15)}</button></th>
            <th><button data-sort="date">입고일 ${icon('arrow',15)}</button></th><th>보유일</th>
          </tr></thead>
          <tbody id="yd-rows"></tbody>
        </table>
        <div id="yd-empty" class="yd-msg" hidden>조건에 맞는 재고가 없습니다.<button>전체 보기</button></div>
      </div>
    </section>
    <aside id="yd-side" class="yd-card" aria-label="선택한 기기 상세"></aside>
  </div>`;
  app.prepend(header);
  stock.append(panel);

  const query = byId('yd-query'), mobileQuery = byId('search-stock');
  const table = byId('yd-rows'), side = byId('yd-side'), scroll = byId('yd-scroll');
  let records = [], picked = -1, selectedId = '', lastFilter = '', activeTab = '', touched = false, lastSort = '';
  let ready = false, failed = false;
  const enabled = () => ready && !failed && mq.matches;
  const value = v => String(v ?? '').trim();
  const idOf = d => value(d['관리번호']);
  const modelOf = d => value(d['모델명']) || '모델명 없음';
  const money = v => ysHide(fmt(v));
  const show = (id,v) => { byId(id).textContent = v; };
  const colors = [
    [/블랙|검정|흑|black/i,'#343944'],[/화이트|흰색|white/i,'#fcfcfa'],[/크림|cream/i,'#eee8d8'],
    [/블루|파랑|blue/i,'#a4bedc'],[/네이비|남색|navy/i,'#36486a'],[/그린|녹색|green/i,'#7b9d8f'],
    [/핑크|분홍|pink/i,'#f5d1d6'],[/퍼플|보라|purple/i,'#9683b1'],[/라벤더|lavender/i,'#c8c6e6'],
    [/실버|silver/i,'#d8dce1'],[/그레이|회색|gray|grey/i,'#aaa8a3'],[/내추럴|natural/i,'#c2bbb0'],
    [/옐로|노랑|yellow/i,'#f5df90'],[/레드|빨강|red/i,'#cc5257'],[/오렌지|주황|orange/i,'#f08b47'],
    [/골드|gold/i,'#dcc4a1'],[/민트|mint/i,'#b8ddd4']
  ];
  const shade = name => colors.find(([pattern]) => pattern.test(name))?.[1] || '#dae0e7';
  const dayString = d => dateInputValue(d['입고일']).replaceAll('-','.') || '–';
  const gradeOf = d => value(d['등급']).replace(/급$/, '');
  function row(d, i) {
    const days = calcDays(d['입고일']), ageTone = stockAgeTone(d,days);
    const tone = ageTone && !stockQuiet(d) ? ageTone : '';
    const selected = i === picked, grade = gradeOf(d);
    const suffix = idOf(d) ? '#' + ysSuffix(d,allData) : '–';
    const color = value(d['색상']);
    const fullDate = dayString(d);
    return `<tr data-index="${i}" class="${selected?'yd-current':''}">
      <td title="${html(idOf(d))}">${html(suffix)}</td>
      <td><button aria-controls="yd-side" aria-pressed="${selected}" tabindex="${selected?0:-1}" title="${html([d['브랜드'],modelOf(d),suffix].filter(Boolean).join(' '))}">${html(modelOf(d))}</button></td>
      <td>${html(d['용량']||'–')}</td>
      <td title="${html(color)}">${color && color!=='-'?`<i style="background:${shade(color)}"></i>${html(color)}`:'–'}</td>
      <td><span class="yd-grade yd-g-${/^[ABS]$/.test(grade)?grade:'other'}">${html(grade||'–')}</span></td>
      <td>${money(d['매입가'])}</td>
      <td title="${html(fullDate)}">${html(fullDate.slice(0,4)===todayYear?fullDate.slice(5):fullDate)}</td>
      <td><span class="yd-age ${tone}">${days==null?'–':days+'일'}</span>${selected?icon('go',17):''}</td></tr>`;
  }
  function phone(d) {
    const apple = value(d['브랜드']).includes('애플');
    const lenses = apple ? [[14,14,6],[28,21,6],[14,28,6]] : [[12,13,6],[12,28,6],[12,43,6],[25,13,4],[25,32,4]];
    return `<svg class="yd-phone" viewBox="0 0 54 98" aria-hidden="true">
      <defs><linearGradient id="yd-glint" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".04"/><stop offset=".44" stop-color="#fff" stop-opacity=".52"/><stop offset="1" stop-color="#3c4150" stop-opacity=".11"/></linearGradient></defs>
      <rect x="4" y="4" width="48" height="91" rx="${apple?10:5}" fill="#142947" opacity=".12"/>
      <rect x="2" y="2" width="48" height="91" rx="${apple?10:5}" fill="${shade(d['색상'])}" stroke="#7a8490"/>
      <rect x="3" y="3" width="46" height="89" rx="${apple?9:4}" fill="url(#yd-glint)"/>
      ${lenses.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#181e27" stroke="#90959e"/><circle cx="${x-1}" cy="${y-1}" r="2" fill="#39445c"/>`).join('')}
      <circle cx="${apple?28:25}" cy="${apple?10:22}" r="2.3" fill="#fff5da"/></svg>`;
  }
  /* #592 기종 대표 이미지: assets/models/models.json({키워드: 파일명}) 긴 키워드부터 부분일치.
     용량·색상·상태 메모는 '_'·괄호 뒤로 떨어져 매칭에 안 끼고, 못 찾으면 기존 그림(phone)을 그대로 씀. */
  const modelKey = s => value(s).toLowerCase().replace(/[\s-]+/g,'').replace(/[_()[\]{}\/,.·]+/g,'|');
  let modelMap = null;
  const modelMissed = new Set();
  fetch('assets/models/models.json?v=20261228-1')
    .then(r => r.ok ? r.json() : Promise.reject(new Error('HTTP '+r.status)))
    .then(j => {
      modelMap = Object.entries(j).map(([k,f]) => [modelKey(k), String(f)])
        .filter(([k,f]) => k && /^[a-z0-9-]+\.webp$/.test(f))
        .sort((a,b) => b[0].length - a[0].length);
      if (enabled() && records[picked]) details();
    })
    .catch(err => { modelMap = []; console.warn('기종 이미지 목록을 못 불러와 기본 그림으로 표시합니다.', err.message); });
  function modelImage(d) {
    if (!modelMap) return '';
    const name = modelKey(d['모델명']);
    const hit = name && modelMap.find(([k]) => name.includes(k));
    if (hit) return hit[1];
    if (name && !modelMissed.has(name)) {
      modelMissed.add(name);
      console.info('기종 이미지 없음(기본 그림 사용):', modelOf(d));
    }
    return '';
  }
  function picture(d) {
    const file = modelImage(d);
    return file ? `<img class="yd-model" src="assets/models/${file}" alt="" width="400" height="400" loading="lazy" decoding="async">` : phone(d);
  }
  function details() {
    const d = records[picked];
    if (!d) {
      side.innerHTML = '<div class="yd-msg">목록에서 기기를 선택해 주세요.</div>';
      return;
    }
    const days = calcDays(d['입고일']), gr = gradeOf(d);
    const spec = [d['용량'],d['색상'],/^[A-Z]$/.test(gr)?gr+'급':gr].filter(x=>x && x!=='-').map(html).join(' · ');
    const disabled = dataSyncingFromCache ? 'disabled title="최신 재고 확인 후 사용 가능"' : '';
    side.innerHTML = `<div class="yd-top"><h2>기기 상세</h2><span>재고중</span></div>
      <div class="yd-body">
        <div class="yd-device"><div>${picture(d)}</div><div><div>${html(d['브랜드'])}</div>
          <h3>${html(modelOf(d))}</h3><div>${spec}</div></div></div>
        <div class="yd-buy">매입가<strong>${money(d['매입가'])}</strong></div>
        <dl>
          <dt>관리번호</dt><dd>${idOf(d)?`<button data-act="copy" title="관리번호 복사">${html(idOf(d))} ${icon('copy',17)}</button>`:'–'}</dd>
          <dt>입고일</dt><dd>${html(dayString(d))}</dd>
          <dt>보유일</dt><dd>${days==null?'–':days+'일'}</dd>
          <dt>매입처</dt><dd>${html(d['매입처']||'–')}</dd>
        </dl>
        <div class="yd-memo"><div>${icon('note',17)}메모</div><p>${html(value(d['메모']) || '등록된 메모가 없습니다.')}</p></div>
        <button data-act="full">전체 상세 · 상태 관리 ${icon('go',15)}</button>
      </div>
      <div class="yd-actions"><button data-act="edit" ${disabled}>${icon('edit',18)}정보 수정</button>
        <button data-act="sell" class="yd-primary" ${disabled}>판매 처리 ${icon('go',19)}</button></div>`;
    const img = side.querySelector('img.yd-model');
    if (img) img.addEventListener('error', () => { if (img.isConnected) img.outerHTML = phone(d); }, {once:true});
    side.querySelector('.yd-body').scrollTop = 0;
  }

  function choose(i, focus = false) {
    if (!records[i]) return;
    function set(n, on) {
      const tr = table.rows[n];
      if (!tr) return;
      tr.classList.toggle('yd-current', on);
      const target = tr.querySelector('button');
      target.tabIndex = on ? 0 : -1;
      target.setAttribute('aria-pressed', String(on));
      if (on) tr.lastElementChild.insertAdjacentHTML('beforeend', icon('go',17));
      else tr.lastElementChild.querySelector('svg')?.remove();
    }
    touched = true;
    if (picked !== i) {
      set(picked,false);
      picked = i;
      selectedId = idOf(records[i]);
      set(i,true);
      details();
    }
    if (focus) {
      table.rows[i].querySelector('button').focus({preventScroll:true});
      table.rows[i].scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  table.addEventListener('click', ev => {
    const tr = ev.target.closest('[data-index]');
    if (tr) choose(Number(tr.dataset.index), true);
  });
  table.addEventListener('keydown',ev=>{
    const move = {ArrowUp:picked-1,ArrowDown:picked+1,Home:0,End:records.length-1};
    if (Object.hasOwn(move,ev.key)) {
      ev.preventDefault();
      choose(move[ev.key],true);
    }
    if (ev.key === 'Enter' && records[picked]) {
      ev.preventDefault();
      openDetail(encodeItem(records[picked]));
    }
  });
  side.addEventListener('click', async ev=>{
    const action = ev.target.closest('[data-act]')?.dataset.act;
    const d = records[picked];
    if (!action || !d || !enabled()) return;
    if (!allData.includes(d) || d['판매상태'] !== '재고중' || selectedId !== idOf(d)) {
      renderStock();
      showToast('재고가 변경됐어요. 기기를 다시 확인해 주세요.');
      return;
    }
    if (action === 'copy') {
      try { await navigator.clipboard.writeText(idOf(d)); showToast('관리번호를 복사했어요.'); }
      catch { prompt('관리번호 복사',idOf(d)); }
      return;
    }
    if (action === 'full') return openDetail(encodeItem(d));
    if (isWriteLocked() || blockIfSyncing()) return;
    if (action === 'edit') openEditForm(encodeItem(d));
    if (action === 'sell') openSellFromCard(encodeItem(d));
  });

  let todayYear = '';
  function draw(data, totalCost, monthSold) {
    if (!enabled()) return false;
    const key = JSON.stringify([stockFilter,mobileQuery.value]);
    const refiltered = lastFilter !== key, changed = refiltered || lastSort !== currentSort;
    lastFilter = key;
    lastSort = currentSort;
    records = data;
    const index = selectedId ? records.findIndex(d=>idOf(d)===selectedId) : -1;
    // #599: 정렬이 바뀌어도 보던 기기를 관리번호로 유지. 직접 고른 기기는 검색·필터 뒤에도 목록에 있으면 유지
    const keep = index>=0 && (!refiltered || touched);
    if (!keep) touched = false;
    picked = records.length ? (keep ? index : 0) : -1;
    selectedId = picked < 0 ? '' : idOf(records[picked]);
    const count = records.length;
    const now = today();
    todayYear = now.slice(0,4);
    const brands = [0,0,0];
    for (const d of data) {
      const b = value(d['브랜드']);
      brands[b.includes('삼성')?0:b.includes('애플')?1:2]++;
    }
    show('yd-scope', mobileQuery.value.trim()?'검색 결과':stockFilter==='all'?'현재 재고':'선택 재고');
    show('yd-count',count+'대');
    show('yd-brands',['삼성','애플','기타'].map((name,i)=>brands[i]?name+' '+brands[i]:'').filter(Boolean).join('  ·  '));
    show('yd-cost', money(totalCost));
    show('yd-average',count && !ysMasked?'대당 평균 '+fmt(Math.round(totalCost/count)):'');
    show('yd-sales',monthSold+'대');
    show('yd-period',Number(now.slice(5,7))+'월 1일 ~ '+Number(now.slice(8,10))+'일');
    const privacy = byId('yd-privacy');
    privacy.setAttribute('aria-pressed',String(ysMasked));
    privacy.title = ysMasked?'재고 화면 금액 표시':'재고 화면 금액 숨기기';
    privacy.setAttribute('aria-label',privacy.title);
    if (query.value !== mobileQuery.value) query.value = mobileQuery.value;
    for (const b of panel.querySelectorAll('[data-filter]')) b.setAttribute('aria-pressed',String(b.dataset.filter===stockFilter));
    byId('yd-order').value = currentSort;
    for (const b of panel.querySelectorAll('[data-sort]')) {
      const active = currentSort.startsWith(b.dataset.sort+'_');
      b.parentElement.setAttribute('aria-sort',active?(currentSort.endsWith('_desc')?'descending':'ascending'):'none');
    }
    const focused = table.contains(document.activeElement);
    const prevTop = scroll.scrollTop;
    table.innerHTML = records.map(row).join('');
    byId('yd-empty').hidden = !!count;
    scroll.scrollTop = changed ? 0 : prevTop;
    if (changed && touched) table.rows[picked].scrollIntoView({block:'nearest',inline:'nearest'});
    if (focused && picked>=0) table.rows[picked].querySelector('button').focus({preventScroll:true});
    details();
    stock.classList.add('yd-ready');
    return true;
  }

  query.addEventListener('input',()=>{
    mobileQuery.value = query.value.replace(/^#(?=\S)/,'');
    renderStock();
  });
  panel.querySelector('.yd-filters').addEventListener('click',ev=>{
    const b = ev.target.closest('[data-filter]');
    if (b) setStockFilter(b.dataset.filter);
  });
  byId('yd-empty').querySelector('button').onclick = () => {
    mobileQuery.value = query.value = '';
    setStockFilter('all');
    query.focus();
  };
  byId('yd-order').onchange = ev=>syncSort(ev.target.value);
  for (const b of panel.querySelectorAll('[data-sort]')) b.onclick = () => {
    const k = b.dataset.sort;
    syncSort(currentSort === k+'_desc' ? k+'_asc' : k+'_desc');
  };
  byId('yd-privacy').onclick = () => ysSetMasked(!ysMasked);
  byId('yd-month').onclick = () => ysQuick('month',true);
  byId('yd-logo').onclick = () => document.querySelector('.app-header .brand-title').click();
  byId('yd-time').onclick = () => byId('header-data-date').click();
  byId('yd-refresh').onclick = () => loadData();
  byId('yd-admin').onclick = () => openAdminModal();
  byId('yd-new').onclick = () => openFloatingAction();
  for (const b of header.querySelectorAll('[data-tab]')) b.onclick = () => switchTab(b.dataset.tab);
  document.addEventListener('keydown',ev=>{
    if (!enabled() || activeTab !== 'stock' || ev.defaultPrevented || ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (document.querySelector('.modal-overlay.open,.yp-choice-picker.open,#used2-login,#operation-lock.show')) return;
    if (ev.key === '/' && !ev.target.closest('input,textarea,select,[contenteditable]')) {
      ev.preventDefault();
      query.focus();
      query.select();
    } else if (ev.key === 'ArrowDown' && ev.target === query && records.length) {
      ev.preventDefault();
      choose(0,true);
    }
  });

  function updateChrome() {
    if (!enabled()) return;
    const tab = tabs.find(([key])=>byId('screen-'+key).classList.contains('active'));
    if (!tab) return;
    const [key,name] = tab;
    if (key !== activeTab) {
      activeTab = key;
      app.querySelector('.app-content').scrollTop = 0;
      header.querySelector('h1').textContent = key==='stock'?'재고 관리':key==='sold'?'판매 내역':name;
      for(const b of header.querySelectorAll('[data-tab]')) {
        if (b.dataset.tab === key) b.setAttribute('aria-current','page');
        else b.removeAttribute('aria-current');
      }
      const add = byId('yd-new');
      add.hidden = key!=='stock' && key!=='sold';
      add.innerHTML = icon('plus',21) + (key==='sold'?'현금성수익 등록':'입고 등록');
    }
    show('yd-time',byId('header-data-date-text').textContent);
  }
  const observer = new MutationObserver(updateChrome);
  for (const [key] of tabs) observer.observe(byId('screen-'+key), {attributes:true,attributeFilter:['class']});
  observer.observe(byId('header-data-date-text'), {childList:true,subtree:true,characterData:true});

  function applyLayout() {
    const desktop = enabled();
    const hadTable = stock.classList.contains('yd-ready');
    document.documentElement.classList.toggle('ys-wide',desktop);
    header.hidden = panel.hidden = !desktop;
    if (!desktop) {
      stock.classList.remove('yd-ready');
      records = [];
      activeTab = '';
    }
    updateChrome();
    if (initialSummary || allData.length || hadTable) renderStock();
  }
  window.ysStockDesktop = {
    render(data,totalCost,monthSold) {
      try { return draw(data,totalCost,monthSold); }
      catch (err) {
        // Fail open to the native stock list without interrupting a load/save cycle.
        failed = true;
        document.documentElement.classList.remove('ys-wide');
        header.hidden = panel.hidden = true;
        stock.classList.remove('yd-ready');
        console.warn('PC 재고 표를 표시하지 못해 기본 화면으로 전환합니다.',err.name);
        return false;
      }
    }
  };
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'stock-desktop.css?v=20261228-3';
  css.onload = () => {
    ready = true;
    mq.addEventListener('change', applyLayout);
    applyLayout();
  };
  document.head.append(css);
})();
