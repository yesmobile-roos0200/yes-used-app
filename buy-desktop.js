/* YES STOCK PC 매입 화면. 계산은 buy.js(window.ysBuy) 것을 그대로 쓰고 표·상세만 그림.
 * 모양은 sold-desktop.css를 판매 화면과 같이 씀. 판매 처리·입고 등록은 재고 화면의 오른쪽 칸에서 이어서 함. */
(() => {
  'use strict';
  const root = document.documentElement, byId = id => document.getElementById(id), html = escapeHtml;
  const screen = byId('screen-buy'), B = window.ysBuy;
  if (window.ysBuyDesktop || !screen || !B || !byId('yd-new')) return;
  const {S,money,short,gain,md} = B;
  const icons = {
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6', buy:'M12 3v11M7 9l5 5 5-5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
    won:'M3 6l4 12 5-12 5 12 4-12M2 11h20', sold:'M5 7h14l2 14H3L5 7ZM8 9V6a4 4 0 0 1 8 0v3', go:'M9 6l6 6-6 6', back:'M15 6l-6 6 6 6',
    copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2ZM5 15H4q-1 0-1-2V5q0-2 2-2h9q2 0 2 2v1',
    edit:'M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5', note:'M6 3h12q2 0 2 2v10l-6 6H6q-2 0-2-2V5q0-2 2-2zM14 21v-6h6M8 8h8M8 12h4'
  };
  const icon = (name,size = 20) => '<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+icons[name]+'"/></svg>';
  const text = v => String(v ?? '').trim(), shown = v => { const s = text(v); return s === '-' ? '' : s; };
  const dot = s => s ? s.replaceAll('-','.') : '미입력';
  const nameOf = r => shown(r.d['모델명']) || '모델명 없음';
  const tone = v => ysMasked ? '' : v > 0 ? 'sd-pos' : v < 0 ? 'sd-neg' : 'sd-zero';
  const signed = v => v == null ? '–' : '<span class="'+tone(v)+'">'+gain(v)+'</span>';

  const panel = document.createElement('div');
  panel.id = 'bd';
  panel.innerHTML = '<section class="yd-card sd-kpis" aria-label="매입 요약">'
    + '<div><i>'+icon('buy',26)+'</i><div><span>매입 대수</span><div><strong id="bd-count" aria-live="polite">–</strong><small id="bd-brands"></small></div></div></div>'
    + '<div><i>'+icon('won',26)+'</i><div><span>매입금액</span><div><strong id="bd-amount">–</strong><small id="bd-average"></small></div></div></div>'
    + '<div><i>'+icon('sold',26)+'</i><div><span id="bd-sold-label">판매금액</span><div><strong id="bd-sold">–</strong><small id="bd-gap"></small></div></div></div></section>'
    + '<div class="sd-work"><section class="yd-card sd-main" aria-label="매입 목록"><div class="sd-tools">'
    + '<div class="sd-tabs" role="group" aria-label="목록 종류"><button type="button" data-out="">매입<b></b></button><button type="button" data-out="1">취소·반품<b></b></button></div>'
    + '<label>'+icon('search',20)+'<input type="search" id="bd-query" aria-label="모델명으로 지난 거래 찾기" autocomplete="off" spellcheck="false" placeholder="모델명 치면 지난 거래"><kbd>/</kbd></label></div>'
    + '<div class="bd-src" role="group" aria-label="산 곳"></div><div class="bd-past" hidden></div>'
    + '<div id="bd-scroll" tabindex="-1"><table><thead></thead><tbody></tbody></table><div class="sd-msg" role="status" hidden></div></div></section>'
    + '<aside id="bd-side" class="yd-card" aria-label="선택한 기기 상세"></aside></div>';
  screen.append(panel);
  const period = document.createElement('div');
  period.id = 'bd-period';
  period.innerHTML = '<div class="sd-seg" role="group" aria-label="기간">'+B.PERIODS.map(([k,v]) => '<button type="button" data-period="'+k+'">'+v+'</button>').join('')+'</div>'
    + '<div class="sd-month"><button type="button" data-step="-1" aria-label="이전 달">'+icon('back',18)+'</button><span aria-live="polite"></span><button type="button" data-step="1" aria-label="다음 달">'+icon('go',18)+'</button></div>';
  byId('yd-new').before(period);

  const table = panel.querySelector('table'), body = table.tBodies[0], side = byId('bd-side'), scroll = byId('bd-scroll'), query = byId('bd-query');
  const src = panel.querySelector('.bd-src'), past = panel.querySelector('.bd-past'), msg = panel.querySelector('.sd-msg');
  let ready = false, rows = [], picked = -1, pickedKey = '', viewKey = '';
  const wide = () => ready && root.classList.contains('ys-wide');
  const active = () => wide() && screen.classList.contains('active');
  const show = (id,v) => { byId(id).textContent = v; };
  const chip = (act,v,label,count,on) => '<button type="button" data-act="'+act+'" data-v="'+html(v)+'" aria-pressed="'+!!on+'">'+html(label)+' <b>'+count+'</b></button>';

  const cell = r => { const sub = [B.spec(r),B.memo(r)].filter(Boolean).join(' · '); return '<td title="'+html(nameOf(r)+(sub ? ' · '+sub : ''))+'"><button type="button" tabindex="-1" aria-controls="bd-side">'+html(nameOf(r)).replace(/(?=[(_])/g,'<wbr>')+'</button>'+(sub ? '<small>'+html(sub)+'</small>' : '')+'</td>'; };
  function stateHtml(r) {
    const s = B.state(r);
    return s.label === '판매됨' ? '판매됨 '+signed(s.value) : B.OUT.includes(s.label) ? '<mark>'+html(s.label)+'</mark>' : html(s.label)+(s.days == null ? '' : ' '+s.days+'일');
  }
  const buyRow = (r,i) => '<tr data-i="'+i+'"><td title="'+dot(r.day)+'">'+md(r.day)+'</td>'+cell(r)+'<td>'+html(r.src)+'</td><td>'+money(r.cost)+'</td><td>'+stateHtml(r)+'</td></tr>';
  const pastRow = (r,i) => '<tr data-i="'+i+'"><td title="산 날 '+dot(r.day)+(r.sold ? ' · 판 날 '+dot(r.soldDay) : '')+'">'+md(r.sold ? r.soldDay : r.day)+'</td>'+cell(r)+'<td>'+money(r.cost)+'</td><td>'+(r.sold ? money(r.price) : html(r.status))+'</td><td>'+signed(r.margin)+'</td><td>'+(r.days == null ? '–' : r.days+'일')+'</td></tr>';
  function dayRow(day,list) {
    const sum = list.reduce((s,r) => s+r.cost,0);
    return '<tr class="sd-day"><th colspan="5" scope="rowgroup"><div><b>'+(day ? md(day) : '입고일 없음')+'</b>'+(day ? '일월화수목금토'[new Date(day).getUTCDay()] : '')+'<span>'+list.length+'대 · '+money(sum)+'</span></div></th></tr>';
  }

  // ── 오른쪽 상세 ──
  const line = (k,v) => v ? '<dt>'+k+'</dt><dd>'+v+'</dd>' : '';
  function detail(r) {
    if (!r) return '<div class="sd-msg">목록에서 기기를 선택해 주세요.</div>';
    const d = r.d, live = r.status === '재고중' || r.status === '보류', spec = B.spec(r), id = shown(d['관리번호']);
    return '<div class="sd-top"><h2>매입 상세</h2><span class="'+(B.OUT.includes(r.status) ? 'sd-off' : r.sold ? 'sd-swap' : '')+'">'+html(r.status)+'</span></div><div class="sd-body">'
      + '<div class="sd-name"><div>'+html(shown(d['브랜드']))+'</div><h3>'+html(nameOf(r))+'</h3>'+(spec ? '<div>'+html(spec)+'</div>' : '')+'</div>'
      + (r.sold ? '<div class="sd-trio"><div>매입가<b>'+money(r.cost)+'</b></div><div>판매가<b>'+money(r.price)+'</b></div></div><div class="sd-sum">마진<strong>'+signed(r.margin)+'</strong></div>' : '<div class="sd-sum">매입가<strong>'+money(r.cost)+'</strong></div>')
      + '<dl>'+line('입고일',dot(r.day))+(r.sold ? line('판매일',dot(r.soldDay)) : '')+line('보유일',r.days == null ? '' : r.days+'일')+line('산 곳',r.src === '안 적힘' ? '안 적힘' : html(shown(d['매입처'])))+(r.sold ? line('판매처',html(shown(d['판매처']))) : '')
      + (id ? line('관리번호','<button type="button" data-act="copy" title="관리번호 복사">'+html(id)+' '+icon('copy',16)+'</button>') : '')+'</dl>'
      + (shown(d['메모']) ? '<div class="sd-memo"><div>'+icon('note',17)+'메모</div><p>'+html(d['메모'])+'</p></div>' : '')
      + '<button type="button" class="bd-link" data-act="past">이 모델 지난 거래 보기 '+icon('go',15)+'</button></div>'
      + '<div class="sd-actions">'+(live || r.sold ? '<button type="button" data-act="edit">'+icon('edit',18)+'정보 수정</button>' : '')+(live ? '<button type="button" class="yd-primary" data-act="sell">판매 처리 '+icon('go',19)+'</button>' : '<button type="button" data-act="open">전체 상세 보기</button>')+'</div>';
  }
  const rowEl = i => body.querySelector('tr[data-i="'+i+'"]');
  function mark(i,on) {
    const tr = rowEl(i); if (!tr) return;
    tr.classList.toggle('sd-current',on);
    const b = tr.querySelector('button'); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-pressed',String(on));
  }
  function choose(i) {
    if (!rows[i]) return;
    mark(picked,false); picked = i; pickedKey = rows[i].key; mark(i,true);
    side.innerHTML = detail(rows[i]);
    const tr = rowEl(i); tr.querySelector('button').focus({preventScroll:true}); tr.scrollIntoView({block:'nearest'});
  }

  function draw() {
    if (!active()) return;
    const q = S.q.trim(), m = B.model(), monthly = S.period === 'month', now = +ysMonth(), ok = B.loaded();
    for (const b of period.querySelectorAll('[data-period]')) { const k = b.dataset.period; b.setAttribute('aria-pressed',String(!q && S.period === k && (!monthly || +S.month === now))); }
    const box = period.querySelector('.sd-month');
    box.classList.toggle('sd-fixed',!!q || !monthly);
    box.querySelector('span').textContent = q ? '전체 기간 거래' : monthly ? S.month.getFullYear()+'년 '+(S.month.getMonth()+1)+'월' : S.period === 'week' ? '월요일부터' : B.periodName();
    box.querySelector('[data-step="1"]').disabled = +S.month >= now;
    if (query.value !== S.q) query.value = S.q;
    show('bd-count',ok ? m.count+'대' : '–');
    show('bd-amount',ok ? money(m.amount) : '–');
    show('bd-average',m.count && !ysMasked ? '대당 평균 '+fmt(Math.round(m.amount/m.count)) : '');
    show('bd-sold-label',(q ? B.periodName()+' ' : monthly ? S.month.getMonth()+1+'월 ' : B.periodName()+' ')+'판매금액');
    show('bd-sold',ok ? money(m.soldAmount) : '–');
    const gap = m.soldAmount-m.amount;
    show('bd-gap',!ok || ysMasked ? '' : gap ? '매입보다 '+short(Math.abs(gap))+(gap > 0 ? ' 많음' : ' 적음') : '매입과 같음');
    const brands = [0,0,0];
    for (const r of m.bought) { const b = text(r.d['브랜드']); brands[b.includes('삼성') ? 0 : b.includes('애플') ? 1 : 2]++; }
    show('bd-brands',['삼성','애플','기타'].map((n,i) => brands[i] ? n+' '+brands[i] : '').filter(Boolean).join('  ·  '));
    for (const b of panel.querySelectorAll('[data-out]')) { const out = !!b.dataset.out; b.setAttribute('aria-pressed',String(!q && S.out === out)); b.querySelector('b').textContent = out ? m.outs.length : m.count; }
    src.hidden = !!q || S.out;
    src.innerHTML = [{name:'',count:m.count,amount:m.amount},...m.sources].map(s => '<button type="button" data-v="'+s.name+'" aria-pressed="'+(S.src === s.name)+'">'+(s.name || '전체')+'<b>'+s.count+'대</b><small>'+short(s.amount)+'</small></button>').join('');
    const h = q ? B.history(S.q,S.cap) : null, whole = h ? h.rows : m.rows;
    past.hidden = !h;
    past.innerHTML = !h ? '' : (h.base ? '<p><strong>'+html(h.base+(h.cap ? ' '+h.cap : ''))+'</strong>'+html(B.summaryText(h.summary))+'</p>' : '')
      + (h.caps.length > 1 || h.cap ? '<div>'+chip('cap','all','전체',h.caps.reduce((s,c) => s+c.count,0),!h.cap)+h.caps.map(c => chip('cap',c.name,c.name === '안 적힘' ? '용량 안 적힘' : c.name,c.count,h.cap === c.name)).join('')+'</div>' : '')
      + (h.other.length ? '<div>다른 이름'+h.other.map(o => chip('find',o.name,o.name,o.count+'건')).join('')+'</div>' : '')
      + (h.near.length ? '<div>'+(h.base ? '비슷한 모델' : '모델을 골라 주세요')+h.near.map(o => chip('find',o.name,o.name,o.count)).join('')+'</div>' : '');

    const key = JSON.stringify([q,S.cap,S.period,+S.month,S.src,S.out]), changed = key !== viewKey, top = scroll.scrollTop, focused = body.contains(document.activeElement);
    viewKey = key;
    rows = whole.slice(0,S.limit);
    table.className = h ? 'sd-sale' : 'bd-buy';
    table.tHead.innerHTML = '<tr>'+(h ? ['날짜','모델명','산 값','판 값','마진','며칠'] : ['입고일','모델명','산 곳','매입가','상태']).map(t => '<th scope="col">'+t+'</th>').join('')+'</tr>';
    const message = !ok ? '<div class="spinner"></div>불러오는 중이에요.' : rows.length ? '' : h ? (h.near.length ? '위에서 모델을 고르면 지난 거래가 나와.' : h.base ? '이 용량으로 산 기록이 없어요.' : '지난 거래가 없어요.') : '이 기간에는 내역이 없어요.';
    msg.hidden = !message; msg.innerHTML = message; table.hidden = !!message;
    const days = new Map();
    rows.forEach((r,i) => { if (!days.has(r.day)) days.set(r.day,[]); days.get(r.day).push(i); });
    body.innerHTML = (h ? rows.map(pastRow).join('') : [...days].map(([day,at]) => dayRow(day,whole.filter(r => r.day === day))+at.map(i => buyRow(rows[i],i)).join('')).join(''))
      + (whole.length > rows.length ? '<tr class="bd-more"><td colspan="6"><button type="button" data-more>'+(whole.length-rows.length)+'건 더 보기</button></td></tr>' : '');
    picked = rows.length ? Math.max(0,rows.findIndex(r => r.key === pickedKey)) : -1;
    pickedKey = picked < 0 ? '' : rows[picked].key;
    mark(picked,true);
    side.innerHTML = detail(rows[picked]);
    scroll.scrollTop = changed ? 0 : top;
    if (focused && picked >= 0) rowEl(picked).querySelector('button').focus({preventScroll:true});
  }

  period.addEventListener('click', ev => {
    const b = ev.target.closest('button'); if (!b) return;
    if (S.q) S.q = '';
    if (b.dataset.period) B.setPeriod(b.dataset.period); else B.moveMonth(Number(b.dataset.step));
  });
  panel.querySelector('.sd-tabs').addEventListener('click', ev => { const b = ev.target.closest('[data-out]'); if (b) B.set({out:!!b.dataset.out,src:'',q:'',cap:''}); });
  src.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) B.set({src:b.dataset.v}); });
  past.addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) B.set(b.dataset.act === 'cap' ? {cap:b.dataset.v} : {q:b.dataset.v,cap:''}); });
  query.addEventListener('input', () => { S.q = query.value; S.cap = ''; S.limit = 100; debouncedRender('buy',draw,150); });
  body.addEventListener('click', ev => {
    if (ev.target.closest('[data-more]')) { S.limit += 200; draw(); return; }
    const tr = ev.target.closest('[data-i]'); if (tr) choose(Number(tr.dataset.i));
  });
  body.addEventListener('keydown', ev => {
    const move = {ArrowUp:picked-1,ArrowDown:picked+1,Home:0,End:rows.length-1};
    if (Object.hasOwn(move,ev.key)) { ev.preventDefault(); choose(move[ev.key]); }
  });
  // 재고 화면으로 옮긴 뒤 이어서 함(재고 화면이 켜진 것을 stock-desktop.js가 알아챈 다음)
  const onStock = run => { switchTab('stock'); setTimeout(run,0); };
  side.addEventListener('click', async ev => {
    const act = ev.target.closest('[data-act]')?.dataset.act, r = rows[picked];
    if (!act || !r || !active()) return;
    if (act === 'copy') {
      try { await navigator.clipboard.writeText(text(r.d['관리번호'])); showToast('관리번호를 복사했어요.'); }
      catch { prompt('관리번호 복사',text(r.d['관리번호'])); }
      return;
    }
    if (act === 'past') return B.set({q:nameOf(r),cap:''});
    if (act === 'open') return openDetail(encodeItem(r.d));
    if (isWriteLocked() || blockIfSyncing()) return;
    if (act === 'edit') openEditForm(encodeItem(r.d));
    if (act === 'sell') {
      if (r.status !== '재고중') return openDetail(encodeItem(r.d));
      const now = allData.find(d => text(d['관리번호']) === text(r.d['관리번호']) && d['판매상태'] === '재고중');
      if (!now) { showToast('재고가 변경됐어요. 기기를 다시 확인해 주세요.'); return; }
      onStock(() => openSellFromCard(encodeItem(now)));
    }
  });
  const add = window.openFloatingAction;
  window.openFloatingAction = function () { return active() ? onStock(() => openAddModal()) : add.apply(this,arguments); };
  document.addEventListener('keydown', ev => {
    if (!active() || ev.defaultPrevented || ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    if (document.querySelector('.modal-overlay.open,.yp-choice-picker.open,#used2-login,#operation-lock.show')) return;
    if (ev.key === '/' && !ev.target.closest('input,textarea,select,[contenteditable]')) { ev.preventDefault(); query.focus(); query.select(); }
    else if (ev.key === 'ArrowDown' && ev.target === query && rows.length) { ev.preventDefault(); choose(0); }
    else if (ev.key === 'Escape' && S.q) { ev.preventDefault(); B.set({q:'',cap:''}); }
  });

  let was = null;
  function sync() {
    const on = wide();
    if (on === was) return;
    was = on;
    screen.classList.toggle('bd-ready',on);
    screen.classList.toggle('sd-ready',on);
    B.set({});
  }
  B.onChange(draw);
  new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});
  window.ysBuyDesktop = {draw};
  // 모양은 판매 화면 것(sold-desktop.css)을 같이 씀. 이미 받아 둔 파일이라 새로 받지 않음
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'sold-desktop.css?v=20261229-3';
  css.onload = () => { ready = true; sync(); };
  document.head.append(css);
})();
