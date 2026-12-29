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
    clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
    close:'M6 6l12 12M18 6 6 18',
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
    <button id="yd-long" aria-pressed="false"><i>${icon('clock',26)}</i><div><span>60일 이상</span><div><strong id="yd-long-count">–</strong><small id="yd-long-cost"></small></div></div></button>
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
            <th>사진</th><th>모델명</th>
            <th><button data-sort="price">매입가 ${icon('arrow',15)}</button></th>
            <th><button data-sort="date">입고일 ${icon('arrow',15)}</button></th><th>보유일</th>
          </tr></thead>
          <tbody id="yd-rows"></tbody>
        </table>
        <div id="yd-empty" class="yd-msg" hidden>조건에 맞는 재고가 없습니다.<button>전체 보기</button></div>
      </div>
    </section>
    <aside id="yd-side" class="yd-card" aria-label="선택한 기기 상세"></aside>
    <aside id="yd-form" class="yd-card" hidden></aside>
  </div>`;
  app.prepend(header);
  stock.append(panel);

  const query = byId('yd-query'), mobileQuery = byId('search-stock');
  const table = byId('yd-rows'), side = byId('yd-side'), scroll = byId('yd-scroll');
  let sellId = '';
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
  const specOf = d => { const g = gradeOf(d); return [d['용량'],d['색상'],/^[A-Z]$/.test(g)?g+'급':g].map(value).filter(x=>x && x!=='-'); };
  function row(d, i) {
    const days = calcDays(d['입고일']), ageTone = stockAgeTone(d,days);
    const tone = ageTone && !stockQuiet(d) ? ageTone : '';
    const selected = i === picked, fullDate = dayString(d);
    const sub = [...specOf(d),value(d['메모'])].filter(Boolean).join(' · ');
    return `<tr data-index="${i}" class="${selected?'yd-current':''} ${sellId && idOf(d)===sellId?'yd-selling':''}">
      <td>${picture(d)}</td>
      <td><button aria-controls="yd-side" aria-pressed="${selected}" tabindex="${selected?0:-1}" title="${html([d['브랜드'],modelOf(d),sub].filter(Boolean).join(' '))}"><b>${html(modelOf(d))}</b>${sub?`<small>${html(sub)}</small>`:''}</button></td>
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
      if (enabled() && records.length) renderStock();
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
    const days = calcDays(d['입고일']);
    const spec = specOf(d).map(html).join(' · ');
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
    if (form) {
      if (sellId && idOf(records[i]) === sellId) return;
      if (!closeForm()) return;
    }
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
  // 사진 파일이 없으면 기본 그림으로 (error는 위로 안 올라가서 capture)
  table.addEventListener('error', ev => {
    const d = records[ev.target.closest?.('[data-index]')?.dataset.index];
    if (d && ev.target.matches('img')) ev.target.outerHTML = phone(d);
  }, true);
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

  /* PC 입고 등록·판매 처리: 오른쪽 칸에서 입력하고, 저장은 기존 submitAdd·submitSell이 그대로 함.
     입력칸은 화면을 새로 그려도 다시 만들지 않으므로 정렬·검색·새로고침·탭 이동에도 적던 내용이 남음. */
  const formEl = byId('yd-form');
  let form = null; // {type,base,saving,waiting,ids}
  const f = name => formEl.querySelector('[name="'+name+'"]');
  const readForm = () => Object.fromEntries(new FormData(formEl.firstElementChild).entries());
  const dirty = () => !!form && JSON.stringify(readForm()) !== form.base;
  const readWon = n => !n ? '' : n < 10000 ? n.toLocaleString('ko-KR')+'원' : Math.floor(n/10000).toLocaleString('ko-KR')+'만'+(n%10000 ? ' '+(n%10000).toLocaleString('ko-KR')+'원' : ' 원');
  const options = list => list.map(v => '<option'+(v?'':' value=""')+'>'+(v||'선택')+'</option>').join('');
  const chips = (name,list,on='') => '<div class="yd-chips" role="radiogroup" aria-label="'+(name==='brand'?'브랜드':'매입처')+'">'+list.map(v => '<label><input type="radio" name="'+name+'" value="'+v+'"'+(v===on?' checked':'')+'><span>'+v+'</span></label>').join('')+'</div>';
  const field = (label,body,cls='') => '<div class="yd-field '+cls+'"><label>'+label+'</label>'+body+'</div>';
  const priceField = label => field(label,'<div class="yd-money"><input name="price" type="text" inputmode="numeric" autocomplete="off" placeholder="0"><output></output></div>');

  function showForm(type, title, body, buttons) {
    form = {type, base:'', saving:false, waiting:''};
    formEl.setAttribute('aria-label', title);
    formEl.innerHTML = '<form novalidate><div class="yd-top"><h2>'+title+'</h2><button type="button" data-form="close" title="닫기 (Esc)" aria-label="닫기">'+icon('close',19)+'</button></div>'
      + '<div class="yd-body">'+body+'</div><p class="yd-notice" aria-live="polite" hidden></p><div class="yd-actions">'+buttons+'</div></form>';
    formEl.querySelectorAll('.yd-field').forEach((box,i) => {
      const input = box.querySelector('input:not([type=radio]),select'), label = box.querySelector('label');
      if (input) label.htmlFor = input.id = 'yd-f-'+input.name;
    });
    side.hidden = true;
    formEl.hidden = false;
  }
  function notice(text, bad = false) {
    const p = formEl.querySelector('.yd-notice');
    p.hidden = !text;
    p.textContent = text;
    p.classList.toggle('bad', bad);
  }
  // 닫아도 되면 true. 적던 내용이 있으면 한 번 확인
  function closeForm(focus = false, force = false) {
    if (!form) return true;
    if (form.saving && !force) return false;
    if (!force && dirty() && !confirm((form.type==='add'?'입고 등록':'판매 처리')+'에 적던 내용이 있어요.\n지우고 닫을까요?')) return false;
    form = null;
    sellId = '';
    formEl.hidden = true;
    formEl.innerHTML = '';
    side.hidden = false;
    table.querySelector('.yd-selling')?.classList.remove('yd-selling');
    if (picked < 0) renderStock();
    if (focus) table.rows[picked]?.querySelector('button').focus({preventScroll:true});
    return true;
  }

  // ── 입고 등록
  const modelName = s => value(s).toLowerCase().replace(/\([^)]*\)/g,'').replace(/갤럭시|galaxy|아이폰|iphone/g,'').replace(/[\s_-]+/g,'').replace(/(64|128|256|512|1tb)(gb|g|기가)?$/,'');
  function guessBrand(name) {
    const v = value(name).replace(/\s+/g,'');
    if (!v) return '';
    return inferModelInfo(name).brand
      || (/^1[1-9](프로|맥스|에어|플러스|미니|e|[-_]?(64|128|256|512)|$)/i.test(v) ? '애플' : /^(sm-)?[jzmasn]\d/i.test(v) ? '삼성' : '');
  }
  function openAdd() {
    if (form?.type === 'add') { f('model').focus(); return; }
    if (!closeForm()) return;
    showForm('add','입고 등록',
      field('모델명','<input name="model" type="text" autocomplete="off" spellcheck="false" placeholder="예: 아이폰13프로128, S22플러스">')
      + '<div class="yd-same" hidden></div>'
      + field('브랜드',chips('brand',['삼성','애플','LG','기타']))
      + priceField('매입가')
      + field('매입처',chips('supplier',['매장','고객폰','업자','당근','세티즌','기타'],'매장'),'three')
      + '<details class="yd-more"><summary>더 입력 <span></span></summary><div>'
      + field('용량','<select name="capacity">'+options(['','64GB','128GB','256GB','512GB','1TB'])+'</select>')
      + field('등급','<select name="grade">'+options(['','S','A','B','C','파손'])+'</select>')
      + field('색상','<input name="color" type="text" autocomplete="off" spellcheck="false">')
      + field('입고일','<input name="date" type="date">')
      + field('메모','<input name="memo" type="text" autocomplete="off" spellcheck="false" placeholder="흠집, 구성품, 배터리 등">','wide')
      + field('IMEI / 일련번호','<input name="imei" type="text" autocomplete="off" spellcheck="false">','wide')
      + field('상태','<select name="status">'+options(['재고중','보류'])+'</select>','wide')
      + '</div></details>',
      '<button type="button" data-form="again">등록하고 계속</button><button type="button" data-form="save" class="yd-primary">입고 등록</button>');
    f('date').value = today();
    form.base = JSON.stringify(readForm());
    refreshForm();
    f('model').focus();
  }
  function moreSummary() {
    const v = readForm();
    formEl.querySelector('.yd-more summary span').textContent = [v.capacity,v.grade,v.color,v.memo,v.imei && 'IMEI',v.date!==today() && '입고일 '+v.date.slice(5).replace('-','.'),v.status!=='재고중' && v.status].filter(Boolean).join(' · ') || '용량 · 등급 · 색상 · 메모 · 입고일';
  }
  function sameModel() {
    const box = formEl.querySelector('.yd-same'), key = modelName(f('model').value);
    const same = key ? allData.filter(d => d['판매상태']==='재고중' && modelName(d['모델명'])===key) : [];
    box.hidden = !same.length;
    box.innerHTML = '<b>같은 모델 재고 '+same.length+'대</b>'+same.slice(0,3).map(d => '<div><span>'+html([modelOf(d),...specOf(d)].join(' '))+'</span><span>'+money(d['매입가'])+'</span></div>').join('')+(same.length>3?'<div>외 '+(same.length-3)+'대</div>':'');
  }
  async function saveAdd(again) {
    const v = readForm();
    const map = {'모델명':v.model,'브랜드':v.brand||'','매입가':v.price,'매입처':v.supplier,'용량':v.capacity,'등급':v.grade,'색상':v.color,'입고일':v.date,'메모':v.memo,'IMEI':v.imei,'판매상태':v.status};
    for (const [k,x] of Object.entries(map)) byId('f-'+k).value = x;
    const before = new Set(allData.map(idOf));
    const saved = await submit(btn => submitAdd(btn), again ? 'again' : 'save');
    if (!saved) {
      // 결과를 모르는 채 끝났으면 요청의 관리번호를 기억해, 나중에 저장된 것으로 확인되면 두 번 등록하지 않게 비움
      if (form && pendingWriteV36?.name === 'appAdd') {
        form.waiting = value(pendingWriteV36.args[0]?.['관리번호']);
        form.sent = JSON.stringify(readForm());
        notice('저장 결과를 확인하지 못했어요. 내용을 바꾸지 말고 다시 눌러 주세요.',true);
      }
      return;
    }
    const added = allData.find(d => !before.has(idOf(d)) && value(d['모델명'])===value(v.model));
    addDone(again, added);
  }
  function addDone(again, added) {
    if (!again) {
      if (added) { selectedId = idOf(added); touched = true; }
      closeForm(false,true);
      renderStock();
      if (added && picked>=0) table.rows[picked].scrollIntoView({block:'nearest'});
      return;
    }
    const text = value(f('model').value)+' · '+readWon(num(f('price').value));
    for (const name of ['model','price','capacity','grade','color','memo','imei']) f(name).value = '';
    f('status').value = '재고중';
    formEl.querySelectorAll('[name=brand]').forEach(x => { x.checked = false; });
    form.brandPicked = form.capacityPicked = false;
    form.waiting = '';
    form.base = JSON.stringify(readForm());
    refreshForm();
    notice('등록됐어요: '+text);
    f('model').focus();
  }

  // ── 판매 처리
  const sellTarget = () => allData.find(d => idOf(d)===sellId && d['판매상태']==='재고중');
  function openSell(d) {
    const id = idOf(d);
    if (form && sellId === id) { f('price').focus(); return true; }
    if (!closeForm()) return false;
    sellId = selectedId = id;
    touched = true;
    showForm('sell','판매 처리',
      '<div class="yd-target"></div>'
      + priceField('판매가')
      + '<div class="yd-margin" aria-live="polite"><span>예상 마진</span><strong></strong></div>'
      + '<div class="yd-pair">'
      + field('판매일','<input name="date" type="date">','wide')
      + field('판매처','<select name="buyer">'+options(['','매장','당근','중고나라','번개장터','지인','도매','기타'])+'</select>')
      + field('결제방식','<select name="pay">'+options(['','현금','카드','계좌','혼합'])+'</select>')
      + '</div>',
      '<button type="button" data-form="close">취소</button><button type="button" data-form="save" class="yd-primary">판매 완료</button>');
    f('date').value = today();
    form.base = JSON.stringify(readForm());
    form.item = d;
    renderStock();
    f('price').focus();
    return true;
  }
  function drawTarget() {
    const now = sellTarget(), d = form.item = now || form.item, days = calcDays(d['입고일']);
    formEl.querySelector('.yd-target').innerHTML = '<h3>'+html(modelOf(d))+'</h3><p>'+html([d['브랜드'],...specOf(d),value(d['메모'])].filter(Boolean).join(' · '))+'</p>'
      + '<dl><div><dt>매입가</dt><dd>'+money(d['매입가'])+'</dd></div><div><dt>입고일</dt><dd>'+html(dayString(d).startsWith(todayYear)?dayString(d).slice(5):dayString(d))+'</dd></div><div><dt>보유일</dt><dd>'+(days==null?'–':days+'일')+'</dd></div></dl><small>#'+html(ysSuffix(now||d,allData))+'</small>';
    const gone = !now && !dataSyncingFromCache && !form.saving;
    formEl.querySelector('[data-form=save]').disabled = gone || form.saving;
    if (gone) notice('이 기기는 지금 재고에 없어요. 이미 처리됐는지 확인해 주세요.',true);
    else if (now && form.gone) notice('');
    form.gone = gone;
    const v = num(f('price').value), m = v-num(d['매입가']), out = formEl.querySelector('.yd-margin strong');
    out.textContent = ysHide(v ? ysSigned(m) : '–');
    out.style.color = v && !ysMasked ? ysTone(m) : '';
  }
  async function saveSell() {
    const v = readForm(), now = sellTarget();
    if (!now) { refreshForm(); showToast('재고가 변경됐어요. 기기를 다시 확인해 주세요.'); return; }
    // submitSell이 읽는 칸을 잠깐 만들어 넘김(맨 앞에 둬야 상세 창에 남은 같은 이름 칸보다 먼저 읽힘)
    const box = document.createElement('div');
    box.hidden = true;
    for (const [k,x] of [['판매일',v.date],['판매가',v.price],['판매처',v.buyer],['결제방식',v.pay]]) {
      const input = document.createElement('input');
      input.id = 's-'+k;
      input.value = x;
      box.append(input);
    }
    document.body.prepend(box);
    currentItem = JSON.parse(JSON.stringify(now));
    let saved = false;
    try { saved = await submit(btn => submitSell(btn),'save'); }
    finally { box.remove(); }
    if (saved) { closeForm(false,true); renderStock(); }
    else if (form && pendingWriteV36?.name === 'appUpdate') notice('저장 결과를 확인하지 못했어요. 내용을 바꾸지 말고 다시 눌러 주세요.',true);
    else refreshForm();
  }

  async function submit(run, key) {
    if (!form || form.saving) return false;
    const mine = form;
    mine.saving = true;
    notice('');
    try { return await run(formEl.querySelector('[data-form="'+key+'"]')) === true; }
    finally { mine.saving = false; }
  }
  // 목록을 새로 그릴 때마다: 입력칸은 두고 금액 숨김·같은 모델·판매 대상 표시만 맞춤
  function refreshForm() {
    if (!form) return;
    formEl.querySelector('.yd-money output').textContent = readWon(num(f('price').value));
    if (form.type === 'sell') return drawTarget();
    sameModel();
    moreSummary();
    if (form.waiting && !form.saving && allData.some(d => idOf(d)===form.waiting)) {
      // 그 사이 다른 내용을 적었으면 지우지 않고 알리기만 함
      if (form.sent === JSON.stringify(readForm())) addDone(true);
      else { form.waiting = ''; notice('앞서 누른 기기는 저장됐어요. 지금 적은 내용은 아직 저장 전이에요.'); }
    }
  }
  formEl.addEventListener('submit', ev => ev.preventDefault());
  // 입력칸에서 엔터로 저장되지 않게. 저장은 버튼에서만
  formEl.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' && ev.target.matches('input')) ev.preventDefault();
  });
  formEl.addEventListener('input', ev => {
    if (!form) return;
    const name = ev.target.name;
    if (name === 'price') formatMoneyInputV371(ev.target);
    if (form.type === 'add') {
      if (name === 'brand') form.brandPicked = true;
      if (name === 'capacity') form.capacityPicked = true;
      if (name === 'model') {
        if (!form.brandPicked) {
          const brand = guessBrand(ev.target.value);
          formEl.querySelectorAll('[name=brand]').forEach(x => { x.checked = x.value === brand; });
        }
        if (!form.capacityPicked) f('capacity').value = inferModelInfo(ev.target.value).capacity || '';
        notice('');
      }
    }
    refreshForm();
  });
  formEl.addEventListener('click', ev => {
    const act = ev.target.closest('[data-form]')?.dataset.form;
    if (!act || !form || !enabled()) return;
    if (act === 'close') closeForm(true);
    else if (isWriteLocked()) return;
    else if (form.type === 'sell') saveSell();
    else saveAdd(act === 'again');
  });
  window.addEventListener('beforeunload', ev => {
    if (dirty()) { ev.preventDefault(); ev.returnValue = ''; }
  });
  // 재고 탭의 PC 화면에서만 옆칸을 쓰고, 그 밖에는 기존 창 그대로
  const sideReady = () => enabled() && activeTab === 'stock';
  const phoneAdd = window.openAddModal, phoneSell = window.openSellForm, phoneSellCard = window.openSellFromCard;
  window.openAddModal = function () {
    if (!sideReady()) return phoneAdd.apply(this,arguments);
    if (!blockIfSyncing()) openAdd();
  };
  window.openSellForm = function () {
    if (!sideReady() || !idOf(currentItem) || currentItem['판매상태'] !== '재고중') return phoneSell.apply(this,arguments);
    if (openSell(currentItem)) closeModal('modal-detail');
  };
  window.openSellFromCard = function (encoded) {
    const d = JSON.parse(decodeURIComponent(encoded));
    if (!sideReady() || !idOf(d)) return phoneSellCard.apply(this,arguments);
    if (!blockIfSyncing()) openSell(d);
  };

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
    const keep = index>=0 && (!refiltered || touched || !!sellId);
    if (!keep) touched = false;
    // 판매 입력 중에는 대상이 목록에서 빠져도 다른 기기를 고르지 않음
    picked = records.length ? (keep ? index : sellId ? -1 : 0) : -1;
    if (!sellId) selectedId = picked < 0 ? '' : idOf(records[picked]);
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
    const old = allData.filter(d => d['판매상태']==='재고중' && calcDays(d['입고일']) >= 60);
    show('yd-long-count',old.length+'대');
    show('yd-long-cost','묶인 원가 '+ysHide(fmtShort(old.reduce((s,d)=>s+num(d['매입가']),0))));
    byId('yd-long').setAttribute('aria-pressed',String(stockFilter==='long'));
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
    refreshForm();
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
  byId('yd-long').onclick = () => {
    const on = stockFilter !== 'long';
    if (on) mobileQuery.value = query.value = '';
    setStockFilter(on ? 'long' : 'all');
  };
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
    if (ev.key === 'Escape' && form && ev.target !== query) {
      ev.preventDefault();
      closeForm(true);
      return;
    }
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
  css.href = 'stock-desktop.css?v=20261229-2';
  css.onload = () => {
    ready = true;
    mq.addEventListener('change', applyLayout);
    applyLayout();
  };
  document.head.append(css);
})();
