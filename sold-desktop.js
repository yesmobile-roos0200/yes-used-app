/* YES STOCK PC 판매 화면.
 * 계산은 index.html의 renderSold가 만든 window.ysSoldModel을 그대로 쓰고, 여기서는 표·상세로 보여 주기만 함.
 * 교환·반품은 used2-exchange.js / used2-views.js의 current()에서 읽음. 저장·수정은 기존 창을 그대로 엶.
 * 재고 PC 화면(stock-desktop.js)이 켜는 html.ys-wide를 따라 켜지고 꺼짐. 모바일 화면은 그대로. */
(() => {
  'use strict';
  const root = document.documentElement;
  const byId = id => document.getElementById(id);
  const screen = byId('screen-sold'), mobileQuery = byId('search-sold');
  if (window.ysSoldDesktop || !screen || !mobileQuery) return;
  const html = escapeHtml;
  const icons = {
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0 M15 15l6 6',
    sold:'M5 7h14l2 14H3L5 7ZM8 9V6a4 4 0 0 1 8 0v3',
    won:'M3 6l4 12 5-12 5 12 4-12M2 11h20',
    margin:'M3 18l7-7 4 4 7-9 M15 6h6v6',
    arrow:'M12 4v16M6 14l6 6 6-6',
    go:'M9 6l6 6-6 6',
    back:'M15 6l-6 6 6 6',
    copy:'M10 9h9q2 0 2 2v8q0 2-2 2h-9q-2 0-2-2v-8q0-2 2-2ZM5 15H4q-1 0-1-2V5q0-2 2-2h9q2 0 2 2v1',
    edit:'M4 15 16 3a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L9 20l-6 1zM14 5l5 5',
    note:'M6 3h12q2 0 2 2v10l-6 6H6q-2 0-2-2V5q0-2 2-2zM14 21v-6h6M8 8h8M8 12h4'
  };
  const icon = (name, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[name]}"/></svg>`;
  const periods = [['today','오늘'],['week','이번 주'],['month','이번 달'],['all','전체']];
  const tabs = [['sale','판매'],['swap','교환·취소'],['cash','현금성수익']];
  // [이름, 정렬 키(없으면 정렬 안 함), 숫자 칸]
  const columns = {
    sale:[['판매일','day'],['모델명'],['매입가','cost',1],['판매가','price',1],['마진','margin',1],['보유일','days',1]],
    swap:[['날짜'],['구분'],['기기'],['매입가','',1],['환수','',1],['순마진','',1]],
    cash:[['날짜'],['분류'],['내용'],['결제'],['금액','',1]]
  };

  const panel = document.createElement('div');
  panel.id = 'sd';
  panel.innerHTML = `<section class="yd-card sd-kpis" aria-label="판매 요약">
      <div><i>${icon('sold',26)}</i><div><span>판매건수</span><div><strong id="sd-count" aria-live="polite">–</strong><small id="sd-brands"></small></div></div></div>
      <div><i>${icon('won',26)}</i><div><span>판매금액</span><div><strong id="sd-sales">–</strong><small id="sd-average"></small></div></div></div>
      <div><i>${icon('margin',26)}</i><div><span id="sd-margin-label">합계마진</span><div><strong id="sd-margin">–</strong></div></div></div>
    </section>
    <div class="sd-work">
      <section class="yd-card sd-main" aria-label="판매 목록">
        <div class="sd-tools">
          <div class="sd-tabs" role="group" aria-label="목록 종류">${tabs.map(([k,v])=>`<button type="button" data-tab="${k}">${v}<b></b><em></em></button>`).join('')}</div>
          <label>${icon('search',20)}<input type="search" id="sd-query" aria-label="판매 검색" autocomplete="off" spellcheck="false" placeholder="전체 기간에서 모델명 검색"><kbd>/</kbd></label>
        </div>
        <div id="sd-scroll" tabindex="-1"><table><colgroup></colgroup><thead></thead><tbody></tbody></table><div id="sd-msg" class="sd-msg" role="status" hidden></div></div>
      </section>
      <aside id="sd-side" class="yd-card" aria-label="선택한 내역 상세"></aside>
    </div>`;
  screen.append(panel);

  const period = document.createElement('div');
  period.id = 'sd-period';
  period.innerHTML = `<div class="sd-seg" role="group" aria-label="기간">${periods.map(([k,v])=>`<button type="button" data-period="${k}">${v}</button>`).join('')}</div>
    <div class="sd-month"><button type="button" data-step="-1" aria-label="이전 달">${icon('back',18)}</button><span aria-live="polite"></span><button type="button" data-step="1" aria-label="다음 달">${icon('go',18)}</button></div>`;

  const table = panel.querySelector('table'), head = table.tHead, body = table.tBodies[0];
  const query = byId('sd-query'), scroll = byId('sd-scroll'), side = byId('sd-side'), msg = byId('sd-msg');
  let ready = false, broken = false, failedKey = '';
  let tab = 'sale', sort = {key:'day',desc:true}, rows = [], picked = -1, pickedKey = '', viewKey = '', sortKey = '', touched = false;

  const enabled = () => ready && !broken && root.classList.contains('ys-wide');
  const active = () => enabled() && screen.classList.contains('active');
  const text = v => String(v ?? '').trim();
  const shown = v => { const s = text(v); return s === '-' ? '' : s; };
  const show = (id,v) => { byId(id).textContent = v; };
  const iso = v => dateInputValue(text(v).slice(0,10));
  const dot = v => { const s = iso(v); return s ? s.replaceAll('-','.') : '–'; };
  const shortDay = v => { const s = iso(v); return !s ? '–' : s.slice(0,4) === today().slice(0,4) ? s.slice(5).replace('-','.') : s.slice(2).replaceAll('-','.'); };
  const weekday = v => { const s = iso(v); return s ? '일월화수목금토'[new Date(s + 'T00:00:00Z').getUTCDay()] : ''; };
  const tone = v => v > 0 ? 'sd-pos' : v < 0 ? 'sd-neg' : 'sd-zero';
  const signed = v => v == null ? '<span class="sd-zero">–</span>' : `<span class="${tone(v)}">${ysSigned(v)}</span>`;
  const compact = v => (v > 0 ? '+' : '') + (Math.abs(v) >= 10000 ? fmtShort(v) : fmt(v));
  const nameOf = d => text(d && d['모델명']) || '모델명 없음';
  const fullName = d => [shown(d && d['브랜드']), nameOf(d)].filter(Boolean).join(' ');
  const returnLabel = d => d._returnKind === '교환' ? '교환됨' : d._returnKind === '판매취소' ? '판매취소' : '반품됨';
  // 보유일 = 입고일부터 판매일까지. 판 뒤로는 늘지 않음
  function heldDays(inDay, soldDay) {
    const a = iso(inDay), b = iso(soldDay);
    const n = a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 86400000) : -1;
    return n >= 0 ? n : null;
  }
  const searchText = () => mobileQuery.value.trim();
  const stale = () => !searchText() && soldLoadedKey !== soldKey();

  // ── 목록 만들기 ──
  function saleRows(m) {
    // 교환·반품된 원판매 기록에는 입고일이 없어서 같은 관리번호의 기기에서 가져옴
    const device = new Map();
    if (m.data.some(d => d._returned)) for (const x of window.__USED2?.data?.()?.items || []) device.set(text(x['관리번호']).toUpperCase(), x);
    return m.data.map(d => {
      const cost = num(d['매입가']), price = num(d['판매가']);
      const inDay = d['입고일'] || (d._returned && device.get(text(d['관리번호']).toUpperCase())?.['입고일']) || '';
      return {kind:'sale', d, day:iso(d['판매일']), cost, price, margin:price-cost, inDay, days:heldDays(inDay, d['판매일']),
        key:[d['관리번호'],d['판매일'],d._returnId||''].join('|')};
    });
  }
  function swapRows(q) {
    const X = window.__USED2_EXCHANGE, V = window.__USED2_VIEWS;
    if (!X?.current || !V?.current) return {rows:null};
    const swaps = X.current(), rest = V.current();
    if (!swaps || !rest.rows) return {rows:null, failed:rest.failed};
    const list = swaps.filter(x => !q || [x.back,x.next].some(d => d && matchesSoldSearch(d,q)))
      .map(x => ({kind:'swap', x, day:x.day, cost:x.buyPrice, recovered:x.recovered, net:x.net, key:'x'+x.id}));
    for (const r of rest.rows) list.push({kind:'return', r, day:r.day, cost:r.item ? num(r.item['매입가']) : null,
      recovered:r.amountIsMinus ? -r.amount : null, net:null, key:[r.kind,r.mid,r.day].join('|')});
    return {rows:list.sort((a,b) => a.day < b.day ? 1 : a.day > b.day ? -1 : 0)};
  }
  // undefined = 이 기간에서는 현금성수익을 안 봄(전체·검색), null = 불러오는 중
  function cashRows(q) {
    let list;
    if (q) return undefined;
    if (soldMode === 'month') list = cashIncomeLoadedKey === monthParam(soldMonth) ? cashIncomeData || [] : null;
    else { const p = ysCashPeriod(); if (!p) return undefined; list = ysPeriodCashRows(p); }
    return list && list.map(d => ({kind:'cash', d, day:iso(d['날짜']), amount:num(d['금액']), key:text(d['ID'])}))
      .sort((a,b) => a.day < b.day ? 1 : a.day > b.day ? -1 : 0);
  }
  function sortSales(list) {
    const {key,desc} = sort, sign = desc ? -1 : 1;
    // 값이 없는 줄(입고일 미입력 등)은 방향과 상관없이 맨 아래
    return [...list].sort((a,b) => {
      const x = a[key], y = b[key], noX = x == null || x === '', noY = y == null || y === '';
      if (noX || noY) return noX - noY;
      return x === y ? 0 : (x < y ? -1 : 1) * sign;
    });
  }

  // ── 표 ──
  const modelCell = (label, extra = '') => `<td><button type="button" tabindex="-1" aria-controls="sd-side">${label.replace(/(?=[(_])/g,'<wbr>')}</button>${extra}</td>`;
  function rowHtml(r, i) {
    let cells, cls = '';
    if (r.kind === 'sale') {
      const d = r.d, spec = [shown(d['용량']),shown(d['색상'])].filter(Boolean).join(' · ');
      if (d._returned) cls = 'sd-returned';
      cells = `<td title="${html(dot(r.day))}">${html(shortDay(r.day))}</td>` +
        modelCell(html(fullName(d)), (spec ? `<small>${html(spec)}</small>` : '') + (d._returned ? `<mark>${returnLabel(d)}</mark>` : '')) +
        `<td>${fmt(r.cost)}</td><td>${fmt(r.price)}</td><td>${signed(r.margin)}</td><td>${r.days == null ? '–' : r.days + '일'}</td>`;
    } else if (r.kind === 'cash') {
      const d = r.d, category = shown(d['분류']) || '기타현금';
      cells = `<td title="${html(dot(r.day))}">${html(shortDay(r.day))}</td><td>${html(category)}</td>` +
        modelCell(html(shown(d['내용']) || category), shown(d['메모']) ? `<small>${html(d['메모'])}</small>` : '') +
        `<td>${html(shown(d['결제방식']) || '–')}</td><td>${signed(r.amount)}</td>`;
    } else {
      const kind = r.kind === 'swap' ? '교환' : r.r.kind;
      const label = r.kind === 'swap' ? `${html(r.x.back ? nameOf(r.x.back) : r.x.mid)} → ${r.x.next ? html(nameOf(r.x.next)) : '새 폰 확인 중'}` : html(r.r.item ? fullName(r.r.item) : r.r.mid);
      cells = `<td title="${html(dot(r.day))}">${html(shortDay(r.day))}</td><td><mark class="${kind === '교환' ? 'sd-swap' : ''}">${html(kind)}</mark></td>` +
        modelCell(label) + `<td>${r.cost == null ? '–' : fmt(r.cost)}</td><td>${r.recovered == null ? '–' : signed(-r.recovered)}</td><td>${r.kind === 'swap' ? signed(r.net) : '–'}</td>`;
    }
    return `<tr data-i="${i}" class="${cls}">${cells}</tr>`;
  }
  // 날짜순일 때만 하루 소계. 환수는 교환·반품한 날에서 뺌(위 합계마진과 같은 기준)
  function dayHtml(day, list, back) {
    const total = list.reduce((s,r) => s + r.price, 0), margin = list.reduce((s,r) => s + r.margin, 0) - back;
    return `<tr class="sd-day"><th colspan="6" scope="rowgroup"><div><b>${html(shortDay(day))}</b>${html(weekday(day))}<span>${list.length ? `${list.length}건 · ${fmt(total)}` : '판매 없음'}</span>
      <em>마진 ${signed(margin)}${back ? ` <i>환수 ${ysSigned(-back)}</i>` : ''}</em></div></th></tr>`;
  }
  function saleBody() {
    if (sort.key !== 'day') return rows.map(rowHtml).join('');
    const groups = new Map(), back = ysRetByDay();
    rows.forEach((r,i) => { if (!groups.has(r.day)) groups.set(r.day,[]); groups.get(r.day).push(i); });
    for (const day of back.keys()) if (!groups.has(day)) groups.set(day,[]);
    return [...groups.keys()].sort((a,b) => (a < b ? -1 : a > b ? 1 : 0) * (sort.desc ? -1 : 1))
      .map(day => { const at = groups.get(day); return dayHtml(day, at.map(i => rows[i]), back.get(day) || 0) + at.map(i => rowHtml(rows[i],i)).join(''); }).join('');
  }
  function headHtml() {
    return '<tr>' + columns[tab].map(([name,key]) => {
      if (!key) return `<th scope="col">${name}</th>`;
      const on = sort.key === key;
      return `<th scope="col" aria-sort="${on ? (sort.desc ? 'descending' : 'ascending') : 'none'}"><button type="button" data-sort="${key}">${name}${icon('arrow',14)}</button></th>`;
    }).join('') + '</tr>';
  }

  // ── 오른쪽 상세 ──
  const line = (k,v) => v ? `<dt>${k}</dt><dd>${v}</dd>` : '';
  const idLine = v => shown(v) ? line('관리번호', `<button type="button" data-act="copy" data-id="${html(v)}" title="관리번호 복사">${html(v)} ${icon('copy',16)}</button>`) : '';
  const memo = v => shown(v) ? `<div class="sd-memo"><div>${icon('note',17)}메모</div><p>${html(v)}</p></div>` : '';
  const frame = (title, state, stateClass, content, actions) => `<div class="sd-top"><h2>${title}</h2><span class="${stateClass}">${html(state)}</span></div>
    <div class="sd-body">${content}</div>${actions ? `<div class="sd-actions">${actions}</div>` : ''}`;
  const sum = (label, value) => `<div class="sd-sum">${label}<strong>${value}</strong></div>`;
  function detailHtml(r) {
    if (!r) return '<div class="sd-msg">목록에서 내역을 선택해 주세요.</div>';
    if (r.kind === 'sale') {
      const d = r.d, spec = [shown(d['용량']),shown(d['색상']),shown(d['등급'])].filter(Boolean).map(html).join(' · ');
      return frame('판매 상세', d._returned ? returnLabel(d) : '판매완료', d._returned ? 'sd-off' : '',
        `<div class="sd-name"><div>${html(shown(d['브랜드']))}</div><h3>${html(nameOf(d))}</h3>${spec ? `<div>${spec}</div>` : ''}</div>
        <div class="sd-trio"><div>매입가<b>${fmt(r.cost)}</b></div><div>판매가<b>${fmt(r.price)}</b></div></div>${sum('마진', signed(r.margin))}
        <dl>${line('판매일', html(dot(r.day)))}${line('입고일', html(iso(r.inDay) ? dot(r.inDay) : '미입력'))}${line('보유일', r.days == null ? '' : r.days + '일')}
        ${d._returned ? line(d._returnKind === '교환' ? '교환일' : d._returnKind === '판매취소' ? '취소일' : '반품일', html(dot(d._returnDate))) + line('환수', signed(-r.margin)) : ''}
        ${line('매입처', html(shown(d['매입처'])))}${line('판매처', html(shown(d['판매처'])))}${line('결제방식', html(shown(d['결제방식'])))}${idLine(d['관리번호'])}</dl>${memo(d['메모'])}`,
        d._returned ? '<button type="button" data-act="open">원판매 기록 보기</button>'
          : `<button type="button" data-act="edit">${icon('edit',18)}정보 수정</button><button type="button" data-act="manage">반품 · 교환 · 취소</button>`);
    }
    if (r.kind === 'cash') {
      const d = r.d, category = shown(d['분류']) || '기타현금';
      return frame('현금성수익', category, '', `<div class="sd-name"><h3>${html(shown(d['내용']) || category)}</h3></div>${sum('금액', signed(r.amount))}
        <dl>${line('날짜', html(dot(r.day)))}${line('분류', html(category))}${line('결제방식', html(shown(d['결제방식'])))}</dl>${memo(d['메모'])}`,
        `<button type="button" data-act="cash">${icon('edit',18)}수정 · 취소</button>`);
    }
    if (r.kind === 'swap') {
      const x = r.x;
      return frame('교환 상세', '교환', 'sd-swap', `<div class="sd-name"><div>${html(x.back ? nameOf(x.back) : x.mid)} →</div><h3>${x.next ? html(nameOf(x.next)) : '새 폰 확인 중'}</h3></div>
        <div class="sd-trio"><div>원판매가<b>${fmt(x.soldPrice)}</b></div><div>새 폰 판매가<b>${x.newPrice == null ? '–' : fmt(x.newPrice)}</b></div></div>${sum('교환 순마진', signed(x.net))}
        <dl>${line('교환일', html(dot(x.day)))}${line('원판매일', html(dot(x.soldDate)))}${line('차액', x.diff == null ? '–' : x.diff > 0 ? '받음 ' + fmt(x.diff) : x.diff < 0 ? '돌려줌 ' + fmt(-x.diff) : '없음')}
        ${line('새 폰 마진', signed(x.newMargin))}${line('환수', signed(-x.recovered))}</dl>`,
        (x.back ? '<button type="button" data-act="back">돌려받은 폰</button>' : '') + (x.next ? '<button type="button" data-act="next">새 폰 상세</button>' : ''));
    }
    const c = r.r, d = c.item;
    return frame(c.kind + ' 상세', c.kind, 'sd-off', `<div class="sd-name"><div>${html(shown(d && d['브랜드']))}</div><h3>${html(d ? nameOf(d) : c.mid)}</h3></div>
      ${r.recovered == null ? sum('매입가', r.cost == null ? '–' : fmt(r.cost)) : sum('환수', signed(-r.recovered))}
      <dl>${c.noRecord ? line('입고일', html(dot(r.day))) : line(c.kind + '일', html(dot(r.day)))}${r.recovered == null ? '' : line('매입가', r.cost == null ? '–' : fmt(r.cost))}
      ${line('매입처', html(shown(d && d['매입처'])))}${idLine(c.mid)}</dl>
      ${c.noRecord ? '<p class="sd-note">취소한 날 기록이 없어서 입고일 기준으로 넣었어요.</p>' : ''}${memo(d && d['메모'])}`,
      d ? '<button type="button" data-act="open">전체 상세 보기</button>' : '');
  }
  const rowEl = i => body.querySelector(`tr[data-i="${i}"]`);
  function mark(i, on) {
    const tr = rowEl(i);
    if (!tr) return;
    tr.classList.toggle('sd-current', on);
    const b = tr.querySelector('button');
    b.tabIndex = on ? 0 : -1;
    b.setAttribute('aria-pressed', String(on));
  }
  function choose(i, focus) {
    if (!rows[i]) return;
    touched = true;
    if (picked !== i) {
      mark(picked,false);
      picked = i; pickedKey = rows[i].key;
      mark(i,true);
      side.innerHTML = detailHtml(rows[i]);
    }
    if (focus) { const tr = rowEl(i); tr.querySelector('button').focus({preventScroll:true}); tr.scrollIntoView({block:'nearest'}); }
  }

  // ── 그리기 ──
  function drawPeriod(q) {
    const month = soldMode === 'month' && soldMonth, now = ysMonth();
    for (const b of period.querySelectorAll('[data-period]')) {
      const k = b.dataset.period;
      b.setAttribute('aria-pressed', String(!q && (k === 'month' ? month && +soldMonth === +now : !month && ysPeriod === k)));
    }
    const box = period.querySelector('.sd-month');
    box.classList.toggle('sd-fixed', !!q || !month);
    box.querySelector('span').textContent = q ? '전체 기간 검색' : month ? `${soldMonth.getFullYear()}년 ${soldMonth.getMonth()+1}월`
      : ysPeriod === 'today' ? `${shortDay(today())} ${weekday(today())}` : ysPeriod === 'week' ? '월요일부터' : '전체 기간';
    box.querySelector('[data-step="1"]').disabled = !month || +soldMonth >= +now;
  }
  function message(content) { msg.hidden = !content; msg.innerHTML = content || ''; table.hidden = !!content; }
  function draw() {
    if (!active()) return;
    try { drawInner(); }
    catch (e) {
      // 표를 못 그리면 기존 판매 화면을 그대로 보여 줌
      broken = true;
      sync();
      console.warn('PC 판매 표를 표시하지 못해 기본 화면으로 전환합니다.', e);
    }
  }
  function drawInner() {
    const q = searchText(), waiting = stale(), m = waiting ? null : window.ysSoldModel;
    drawPeriod(q);
    if (query.value !== mobileQuery.value) query.value = mobileQuery.value;
    show('sd-count', m ? m.data.length + '건' : '–');
    show('sd-sales', m ? fmt(m.totalSales) : '–');
    show('sd-average', m && m.data.length ? '대당 평균 ' + fmt(Math.round(m.totalSales / m.data.length)) : '');
    show('sd-margin-label', m ? m.marginLabel : '합계마진');
    show('sd-margin', m ? ysSigned(m.margin) : '–');
    byId('sd-margin').className = m ? tone(m.margin) : '';
    const brands = [0,0,0];
    if (m) for (const d of m.data) { const b = text(d['브랜드']); brands[b.includes('삼성') ? 0 : b.includes('애플') ? 1 : 2]++; }
    show('sd-brands', ['삼성','애플','기타'].map((n,i) => brands[i] ? n + ' ' + brands[i] : '').filter(Boolean).join('  ·  '));

    const swap = m ? swapRows(q) : {rows:null}, cash = m ? cashRows(q) : null;
    if (tab === 'cash' && cash === undefined) tab = 'sale';
    const lists = {sale:m && saleRows(m), swap:swap.rows, cash};
    const totals = {
      sale:m && m.totalMargin,
      swap:swap.rows && -swap.rows.reduce((s,r) => s + (r.recovered || 0), 0),
      cash:cash && cash.reduce((s,r) => s + r.amount, 0)
    };
    const names = {sale:'기기마진',swap:'환수',cash:'수익'};
    for (const b of panel.querySelectorAll('[data-tab]')) {
      const k = b.dataset.tab, list = lists[k];
      b.setAttribute('aria-pressed', String(k === tab));
      b.disabled = k === 'cash' && list === undefined;
      b.title = b.disabled ? '현금성수익은 오늘 · 이번 주 · 월별에서 볼 수 있어요' : list ? `${names[k]} ${ysSigned(totals[k])}` : '';
      b.children[0].textContent = list ? list.length : '';
      b.children[1].textContent = list && list.length ? compact(totals[k]) : '';
      b.children[1].className = list ? tone(totals[k]) : '';
    }

    const key = JSON.stringify([tab,q,soldMode,ysPeriod,soldMode === 'month' && monthParam(soldMonth)]), order = JSON.stringify(sort);
    const refiltered = key !== viewKey, changed = refiltered || order !== sortKey, top = scroll.scrollTop, focused = body.contains(document.activeElement);
    viewKey = key;
    sortKey = order;
    rows = lists[tab] || [];
    if (tab === 'sale') rows = sortSales(rows);
    table.className = 'sd-' + tab;
    table.querySelector('colgroup').innerHTML = '<col>'.repeat(columns[tab].length);
    head.innerHTML = headHtml();
    const failed = tab === 'swap' && m ? swap.failed : waiting && failedKey === soldKey();
    if (failed) message(`내역을 불러오지 못했어요.<button type="button" data-act="retry">다시 불러오기</button>`);
    else if (!lists[tab]) message('<div class="spinner"></div>불러오는 중이에요.');
    else if (!rows.length && !(tab === 'sale' && ysRetByDay().size)) message(q ? `'${html(q)}' 검색 결과가 없어요.` : '이 기간에는 내역이 없어요.');
    else message('');
    body.innerHTML = tab === 'sale' ? saleBody() : rows.map(rowHtml).join('');
    // #599: 정렬이 바뀌어도 보던 내역을 유지
    const index = refiltered ? -1 : rows.findIndex(r => r.key === pickedKey);
    if (index < 0) touched = false;
    // 날짜순은 화면 맨 위 줄이 첫 줄이라 그대로 0번을 고름
    picked = rows.length ? Math.max(index,0) : -1;
    pickedKey = picked < 0 ? '' : rows[picked].key;
    mark(picked,true);
    side.innerHTML = detailHtml(rows[picked]);
    scroll.scrollTop = changed ? 0 : top;
    if (changed && touched) rowEl(picked)?.scrollIntoView({block:'nearest'});
    if (focused && picked >= 0) rowEl(picked).querySelector('button').focus({preventScroll:true});
  }

  // ── 누르기 ──
  period.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.period) ysQuick(b.dataset.period);
    else changeSoldMonth(Number(b.dataset.step));
  });
  panel.querySelector('.sd-tabs').addEventListener('click', ev => {
    const b = ev.target.closest('[data-tab]');
    if (b && !b.disabled) { tab = b.dataset.tab; draw(); }
  });
  head.addEventListener('click', ev => {
    const k = ev.target.closest('[data-sort]')?.dataset.sort;
    if (!k) return;
    sort = {key:k, desc:sort.key === k ? !sort.desc : true};
    draw();
    head.querySelector(`[data-sort="${k}"]`)?.focus({preventScroll:true});
  });
  body.addEventListener('click', ev => {
    const tr = ev.target.closest('[data-i]');
    if (tr) choose(Number(tr.dataset.i), true);
  });
  body.addEventListener('keydown', ev => {
    // 화면에 보이는 순서대로 이동
    const order = [...body.querySelectorAll('[data-i]')].map(tr => Number(tr.dataset.i)), at = order.indexOf(picked);
    const move = {ArrowUp:order[at-1],ArrowDown:order[at+1],Home:order[0],End:order[order.length-1]};
    if (Object.hasOwn(move,ev.key)) { ev.preventDefault(); choose(move[ev.key], true); }
  });
  query.addEventListener('input', () => {
    mobileQuery.value = query.value;
    debouncedRender('sold', () => renderSold());
  });
  msg.addEventListener('click', ev => {
    if (!ev.target.closest('[data-act=retry]')) return;
    if (tab === 'swap' && !stale()) window.__USED2_VIEWS.retry();
    else { failedKey = ''; loadSoldData(); }
  });
  side.addEventListener('click', async ev => {
    const b = ev.target.closest('[data-act]'), r = rows[picked];
    if (!b || !r || !active()) return;
    const act = b.dataset.act, item = r.kind === 'return' ? r.r.item : r.d;
    if (act === 'copy') {
      try { await navigator.clipboard.writeText(b.dataset.id); showToast('관리번호를 복사했어요.'); }
      catch { prompt('관리번호 복사', b.dataset.id); }
      return;
    }
    if (act === 'open') return openDetail(encodeItem(item));
    if (act === 'back') return openDetail(encodeItem(r.x.back));
    if (act === 'next') return openDetail(encodeItem(r.x.next));
    if (isWriteLocked() || blockIfSyncing()) return;
    if (act === 'edit') openEditForm(encodeItem(item));
    if (act === 'cash') openCashIncomeEditModal(item['ID']);
    if (act === 'manage') {
      openDetail(encodeItem(item));
      const more = document.querySelector('#detail-body .ys-extra');
      if (more) { more.open = true; more.scrollIntoView({block:'end'}); }
    }
  });
  document.addEventListener('keydown', ev => {
    if (!active() || ev.defaultPrevented || ev.isComposing || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const detail = byId('modal-detail');
    if (ev.key === 'Escape' && detail.classList.contains('open')) {
      // 입력 칸이 있는 창(수정·판매·교환)은 쓰던 내용이 날아가지 않게 Esc로 닫지 않음
      if (!detail.querySelector('#detail-body :is(input,select,textarea)')) closeModal('modal-detail');
      return;
    }
    if (document.querySelector('.modal-overlay.open,.yp-choice-picker.open,#used2-login,#operation-lock.show')) return;
    if (ev.key === '/' && !ev.target.closest('input,textarea,select,[contenteditable]')) {
      ev.preventDefault(); query.focus(); query.select();
    } else if (ev.key === 'ArrowDown' && ev.target === query && rows.length) {
      ev.preventDefault(); choose(Number(body.querySelector('[data-i]').dataset.i), true);
    }
  });

  // ── 켜고 끄기 ──
  function sync() {
    const on = enabled();
    screen.classList.toggle('sd-ready', on);
    if (!period.isConnected) byId('yd-new')?.before(period);
    period.hidden = !on;
    draw();
  }
  new MutationObserver(sync).observe(root, {attributes:true,attributeFilter:['class']});
  new MutationObserver(draw).observe(screen, {attributes:true,attributeFilter:['class']});
  const base = window.renderSold;
  window.renderSold = function () {
    const result = base.apply(this, arguments);
    draw();
    return result;
  };
  window.ysSoldDesktop = {
    refresh:draw,
    failed(key) { failedKey = key; draw(); }
  };
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'sold-desktop.css?v=20261229-3';
  css.onload = () => { ready = true; sync(); if (active()) renderSold(); };
  document.head.append(css);
})();
