/* YES STOCK 매입 메뉴. 계산은 폰·PC 공용이고, 여기서는 폰 화면과 입고 창 안내까지 그림(PC 화면은 buy-desktop.js).
 * 읽기만 함. 저장·수정·판매 처리는 기존 창 그대로.
 * 매입 대수·금액 = 입고일 기준, 매입취소·반품·숨김 제외 (DB used_t2_stats의 buy_count·buy_amount와 같은 계산). */
(() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const screen = byId('screen-buy'), API = window.__USED2_STATS;
  if (window.ysBuy || !screen || !API?.otherNames) return;
  const {nameParts, otherNames} = API, html = escapeHtml;
  const text = v => String(v ?? '').trim(), shown = v => { const s = text(v); return s === '-' ? '' : s; };
  const iso = v => { const s = text(v).slice(0,10); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
  const OUT = ['매입취소','반품'], SOURCES = ['업자','매장','고객폰','기타','안 적힘'];
  const PERIODS = [['today','오늘'],['week','이번 주'],['month','이번 달'],['all','전체']];
  const S = {period:'month', month:ysMonth(), src:'', q:'', cap:'', out:false, limit:100};
  const data = () => window.__USED2?.data?.() || {items:[],returns:[]};
  const loaded = () => data().items.length > 0;

  // 산 곳. 옛 기록의 '기존판매내역'·'기존재고'는 산 곳이 아니라서 '안 적힘'
  function sourceOf(d) {
    const s = shown(d['매입처']);
    return !s || s.startsWith('기존') ? '안 적힘' : SOURCES.includes(s) ? s : '기타';
  }
  function rowOf(d) {
    const status = text(d['판매상태']) || '재고중', sold = status === '판매완료';
    const day = iso(d['입고일']), soldDay = sold ? iso(d['판매일']) : '', cost = num(d['매입가']), price = sold ? num(d['판매가']) : null;
    // 옛 판매 기록은 입고일이 대부분 그달 1일로 적혀 있어 며칠 만에 팔렸는지 알 수 없음
    let days = sold ? (day && soldDay && text(d['매입처']) !== '기존판매내역' ? Math.round((Date.parse(soldDay)-Date.parse(day))/86400000) : null) : OUT.includes(status) ? null : calcDays(d['입고일']);
    if (days < 0) days = null;
    return {d, status, sold, day, soldDay, cost, price, margin:sold ? price-cost : null, days, src:sourceOf(d), key:text(d['관리번호']) || [d['모델명'],day,cost].join('|')};
  }
  const newest = (a,b) => a < b ? 1 : a > b ? -1 : 0;
  function range() {
    const now = today();
    if (S.period === 'today') return [now,now];
    if (S.period === 'week') { const t = Date.parse(now), back = (new Date(t).getUTCDay()+6)%7; return [new Date(t-back*86400000).toISOString().slice(0,10),now]; }
    if (S.period === 'all') return ['','9999'];
    const ym = S.month.getFullYear()+'-'+String(S.month.getMonth()+1).padStart(2,'0');
    return [ym+'-01',ym+'-31'];
  }
  function periodName() {
    return S.period === 'today' ? '오늘' : S.period === 'week' ? '이번 주' : S.period === 'all' ? '전체 기간' : (S.month.getFullYear() === Number(today().slice(0,4)) ? '' : S.month.getFullYear()+'년 ')+(S.month.getMonth()+1)+'월';
  }
  const total = (list,key) => list.reduce((s,r) => s+(r[key]||0), 0);
  function model() {
    const D = data(), [from,to] = range(), within = v => S.period === 'all' || (v >= from && v <= to);
    const all = D.items.map(rowOf).filter(r => r.status !== '숨김' && within(r.day)).sort((a,b) => newest(a.day,b.day) || (Number(b.d._rowNum)||0)-(Number(a.d._rowNum)||0));
    const bought = all.filter(r => !OUT.includes(r.status)), outs = all.filter(r => OUT.includes(r.status));
    const sources = SOURCES.map(name => { const a = bought.filter(r => r.src === name); return {name,count:a.length,amount:total(a,'cost')}; });
    // 같은 기간에 판 금액(판매 화면과 같은 기준: 반품된 원판매도 판 날에 넣음)
    const soldAmount = D.items.reduce((s,x) => s+(text(x['판매상태']) === '판매완료' && within(iso(x['판매일'])) ? num(x['판매가']) : 0), 0)
      + (D.returns||[]).reduce((s,x) => s+(within(iso(x.orig_sold_date)) ? num(x.sold_price) : 0), 0);
    const rows = S.out ? outs : S.src ? bought.filter(r => r.src === S.src) : bought;
    return {rows, count:bought.length, amount:total(bought,'cost'), bought, outs, sources, soldAmount};
  }

  // ── 지난 거래 ──
  const capOf = r => { const c = nameParts(r.d['모델명']).cap || shown(r.d['용량']).toUpperCase().replace(/\s/g,''); return c === '1024GB' ? '1TB' : c; };
  const tally = list => { const m = new Map(); for (const x of list) m.set(x,(m.get(x)||0)+1); return [...m].map(([name,count]) => ({name,count})).sort((a,b) => b.count-a.count); };
  const avg = list => list.length ? list.reduce((s,v) => s+v,0)/list.length : null;
  function summary(rows) {
    const from = new Date(Date.parse(today())-89*86400000).toISOString().slice(0,10);
    const sold = rows.filter(r => r.sold), recent = sold.filter(r => r.soldDay >= from && r.soldDay <= today());
    return {count:recent.length, buy:avg(recent.filter(r => r.cost > 0).map(r => r.cost)), sell:avg(recent.filter(r => r.price > 0).map(r => r.price)),
      days:avg(recent.filter(r => r.days != null).map(r => r.days)), stock:rows.filter(r => r.status === '재고중').length, last:[...sold].sort((a,b) => newest(a.soldDay,b.soldDay))[0]};
  }
  let namesFrom = null, named = [];
  function trades() { // 이름을 풀어 둔 거래 목록. 새로 받은 데이터일 때만 다시 만듦
    const items = data().items;
    if (namesFrom !== items) { namesFrom = items; named = items.map(rowOf).filter(r => r.status !== '숨김' && !OUT.includes(r.status)).map(r => (r.base = nameParts(r.d['모델명']).base, r.cap = capOf(r), r)); }
    return named;
  }
  function history(q, cap) {
    const all = trades(), want = nameParts(q);
    let base = want.base;
    const others = tally(all.map(r => r.base));
    const near = base ? others.filter(o => o.name !== base && o.name.includes(base)).sort((a,b) => b.name.startsWith(base)-a.name.startsWith(base) || b.count-a.count) : [];
    let exact = others.some(o => o.name === base);
    if (!exact && near.length === 1) { base = near[0].name; near.length = 0; exact = true; }
    if (!exact) return {base:'', near:near.slice(0,12), rows:near.length ? [] : all.filter(r => matchesSearch(r.d,q)).sort((a,b) => newest(a.soldDay||a.day,b.soldDay||b.day)), caps:[], other:[]};
    const linked = otherNames(base), same = all.filter(r => r.base === base), caps = tally(same.map(r => r.cap || '안 적힘'));
    cap = cap || want.cap;
    const rows = same.filter(r => !cap || cap === 'all' || (r.cap || '안 적힘') === cap).sort((a,b) => newest(a.soldDay||a.day,b.soldDay||b.day));
    return {base, cap:cap === 'all' ? '' : cap, rows, caps, near:near.filter(o => !linked.includes(o.name)).slice(0,8), summary:summary(rows),
      other:linked.map(name => ({name, count:all.filter(r => r.base === name).length})).filter(o => o.count)};
  }
  const man = v => v >= 10000 ? (Math.round(v/1000)/10).toLocaleString('ko-KR')+'만' : Math.round(v).toLocaleString('ko-KR')+'원';
  const money = v => ysHide(fmt(v)), short = v => ysHide(man(v)), gain = v => ysHide(ysSigned(v));
  const md = s => !s ? '–' : s.slice(0,4) === today().slice(0,4) ? s.slice(5).replace('-','.') : s.slice(2).replaceAll('-','.');
  function summaryText(s, withStock = true) {
    const parts = s.count ? ['최근 90일 '+s.count+'대 판매', s.buy != null && '산 값 평균 '+short(s.buy), s.sell != null && '판 값 평균 '+short(s.sell), s.days != null && '평균 '+Math.round(s.days)+'일']
      : ['최근 90일 판매 없음', s.last && '마지막 '+md(s.last.soldDay)+' '+short(s.last.cost)+'에 사서 '+short(s.last.price)+'에 팖'];
    if (withStock) parts.push('지금 재고 '+s.stock+'대');
    return parts.filter(Boolean).join(' · ');
  }
  // 입고 등록 칸에 보여 줄 한 줄. 실제 기록만, 기록이 없으면 빈 글
  function hint(name, cap, withStock) {
    if (!text(name)) return '';
    const want = nameParts(name), all = trades().filter(r => r.base === want.base);
    const c = want.cap || text(cap).toUpperCase();
    let rows = c ? all.filter(r => r.cap === c) : all, label = c && all.length ? c+' ' : '';
    if (c && !rows.length && all.length) { rows = all; label = c+' 기록 없음 · 전체 용량 '; }
    const other = otherNames(want.base).map(n => [n,trades().filter(r => r.base === n).length]).filter(([,n]) => n).map(([n,k]) => '다른 이름: '+n+' '+k+'건');
    return [rows.length && label+summaryText(summary(rows),withStock), ...other].filter(Boolean).join(' · ');
  }
  function state(r) {
    if (r.sold) return {label:'판매됨', value:r.margin, days:r.days};
    return {label:r.status, days:r.days};
  }

  const listeners = [];
  const changed = () => { phone(); for (const f of listeners) f(); };
  const set = patch => { Object.assign(S, {limit:100}, patch); changed(); };
  const moveMonth = n => { const m = new Date(S.month.getFullYear(), S.month.getMonth()+n, 1); if (m <= ysMonth()) set({month:m}); };
  const setPeriod = p => set({period:p, month:ysMonth()});

  // ── 폰 화면 ──
  const root = document.createElement('div');
  root.id = 'by';
  root.innerHTML = '<div id="by-top"></div><label class="by-find"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6"/></svg><input type="search" id="by-q" placeholder="모델명 치면 지난 거래" aria-label="모델명으로 지난 거래 찾기" autocomplete="off" spellcheck="false" enterkeyhint="search"></label><div id="by-body"></div>';
  screen.append(root);
  const input = byId('by-q'), box = byId('by-body'), top = byId('by-top');
  let shownRows = [];
  const pos = v => v > 0 ? 'pos' : v < 0 ? 'neg' : 'zero';
  const chip = (act,value,label,count,on) => '<button type="button" data-act="'+act+'" data-v="'+html(value)+'" aria-pressed="'+!!on+'">'+html(label)+(count == null ? '' : ' <b>'+count+'</b>')+'</button>';
  // 옛 기록은 메모에 마진 숫자만 적혀 있어서, 숫자만 있는 메모는 목록에서 뺌
  const memo = r => { const s = shown(r.d['메모']); return /^[-+]?[\d,.]+$/.test(s) ? '' : s; };
  const spec = r => [shown(r.d['용량']),shown(r.d['색상']),shown(r.d['등급'])].filter(Boolean).join(' · ');
  function stateHtml(r) {
    const s = state(r);
    return s.label === '판매됨' ? '판매됨 <b class="'+(ysMasked ? '' : pos(s.value))+'">'+gain(s.value)+'</b>' : html(s.label)+(s.days == null ? '' : ' '+s.days+'일');
  }
  const title = r => [shown(r.d['브랜드']), shown(r.d['모델명']) || '모델명 없음'].filter(Boolean).join(' ');
  function buyRow(r,i) {
    return '<button type="button" class="by-row" data-i="'+i+'"><span><strong>'+html(title(r))+'</strong><b>'+money(r.cost)+'</b></span><span><em>'+html([r.src,spec(r),memo(r)].filter(Boolean).join(' · '))+'</em><i>'+stateHtml(r)+'</i></span></button>';
  }
  function tradeRow(r,i) {
    const when = r.sold ? md(r.day)+' 삼 → '+md(r.soldDay)+' 팖' : md(r.day)+' 삼';
    return '<button type="button" class="by-row" data-i="'+i+'"><span><strong>'+html(title(r))+'</strong><b>'+money(r.cost)+(r.sold ? ' → '+money(r.price) : '')+'</b></span><span><em>'+html([when,spec(r),memo(r)].filter(Boolean).join(' · '))+'</em><i>'+(r.sold ? '<b class="'+(ysMasked ? '' : pos(r.margin))+'">'+gain(r.margin)+'</b>'+(r.days == null ? '' : ' · '+r.days+'일') : html(r.status)+(r.days == null ? '' : ' '+r.days+'일'))+'</i></span></button>';
  }
  const more = n => n > S.limit ? '<button type="button" class="by-more" data-act="more">'+(n-S.limit)+'건 더 보기</button>' : '';
  function historyHtml() {
    const h = history(S.q,S.cap), rows = shownRows = h.rows.slice(0,S.limit);
    let out = '';
    if (h.base) out += '<div class="by-sum"><strong>'+html(h.base+(h.cap ? ' '+h.cap : ''))+'</strong><p>'+html(summaryText(h.summary))+'</p></div>';
    if (h.caps.length > 1 || h.cap) out += '<div class="by-chips">'+chip('cap','all','전체',h.caps.reduce((s,c) => s+c.count,0),!h.cap)+h.caps.map(c => chip('cap',c.name,c.name === '안 적힘' ? '용량 안 적힘' : c.name,c.count,h.cap === c.name)).join('')+'</div>';
    if (h.other.length) out += '<div class="by-chips"><span>다른 이름</span>'+h.other.map(o => chip('find',o.name,o.name,o.count+'건')).join('')+'</div>';
    if (h.near.length) out += '<div class="by-chips"><span>'+(h.base ? '비슷한 모델' : '모델을 골라 주세요')+'</span>'+h.near.map(o => chip('find',o.name,o.name,o.count)).join('')+'</div>';
    if (rows.length) out += '<div class="by-title">지난 거래 <small>'+h.rows.length+'건 · 최근 순</small></div><div class="by-list">'+rows.map(tradeRow).join('')+'</div>'+more(h.rows.length);
    else if (!h.near.length) out += '<div class="by-empty">'+(h.base ? '이 용량으로 산 기록이 없어요.' : '지난 거래가 없어요.')+'</div>';
    return out;
  }
  function listHtml() {
    const m = model(), now = ysMonth(), monthly = S.period === 'month';
    const rows = shownRows = m.rows.slice(0,S.limit), days = new Map();
    rows.forEach((r,i) => { if (!days.has(r.day)) days.set(r.day,[]); days.get(r.day).push(i); });
    return '<div class="by-when"><div class="by-seg">'+PERIODS.map(([k,v]) => chip('period',k,v,null,S.period === k && (!monthly || +S.month === +now))).join('')+'</div>'
      + (monthly ? '<div class="by-month"><button type="button" data-act="step" data-v="-1" aria-label="이전 달">‹</button><span>'+(S.month.getFullYear() === now.getFullYear() ? '' : S.month.getFullYear()+'년 ')+(S.month.getMonth()+1)+'월</span><button type="button" data-act="step" data-v="1" aria-label="다음 달"'+(+S.month >= +now ? ' disabled' : '')+'>›</button></div>' : '')+'</div>'
      + '<div class="by-src">'+[{name:'',count:m.count},...m.sources].filter(s => !s.name || s.count || S.src === s.name).map(s => '<button type="button" data-act="src" data-v="'+s.name+'" aria-pressed="'+(!S.out && S.src === s.name)+'">'+(s.name || '전체')+' <b>'+s.count+'</b></button>').join('')+'</div>'
      + '<div class="by-title"><span>'+(S.out ? '매입취소·반품' : (periodName()+' '+(S.src ? S.src+' ' : '')+'매입').trim())+'</span><small>'+m.rows.length+'건'+(S.src && !S.out ? ' · '+short(total(m.rows,'cost')) : '')+'</small>'+(m.outs.length || S.out ? '<button type="button" data-act="out">'+(S.out ? '매입 목록 보기' : '취소·반품 '+m.outs.length+'건')+'</button>' : '')+'</div>'
      + (S.out ? '<p class="by-compare">매입 합계에는 들어가지 않은 기기예요.</p>' : '')
      + (rows.length ? '<div class="by-list">'+[...days].map(([day,at]) => { const a = m.rows.filter(r => r.day === day); return '<div class="by-day"><b>'+(day ? md(day)+' '+'일월화수목금토'[new Date(day).getUTCDay()] : '입고일 없음')+'</b><span>'+a.length+'대 · '+money(total(a,'cost'))+'</span></div>'+at.map(i => buyRow(rows[i],i)).join(''); }).join('')+'</div>'+more(m.rows.length) : '<div class="by-empty">이 기간에는 내역이 없어요.</div>');
  }
  // 재고처럼 맨 위 요약 카드. 검색 중에도 그대로 둬서 검색창이 움직이지 않게
  function kpiHtml() {
    const m = model();
    return '<div class="by-kpi"><div><span>매입</span><b>'+m.count+'대</b></div><div><span>매입금액</span><b>'+short(m.amount)+'</b></div><div><span>판매금액</span><b>'+short(m.soldAmount)+'</b></div></div>';
  }
  const isWide = () => document.documentElement.classList.contains('ys-wide') && screen.classList.contains('bd-ready');
  function phone() {
    if (!screen.classList.contains('active') || isWide()) return;
    if (input.value !== S.q) input.value = S.q;
    top.innerHTML = loaded() ? kpiHtml() : '';
    box.innerHTML = !loaded() ? '<div class="by-empty">불러오는 중이에요.</div>'
      : (ysMasked ? '<button type="button" class="by-more" data-act="unmask">금액 숨김 중 · 눌러서 보기</button>' : '')+(S.q.trim() ? historyHtml() : listHtml());
  }
  input.addEventListener('input', () => { S.q = input.value; S.cap = ''; S.limit = 100; debouncedRender('buy',changed,180); });
  input.addEventListener('keydown', ev => { if (ev.key === 'Enter') input.blur(); });
  root.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    const v = b.dataset.v, act = b.dataset.act;
    if (b.dataset.i) return openDetail(encodeItem(shownRows[b.dataset.i].d));
    if (act === 'period') setPeriod(v);
    if (act === 'step') moveMonth(Number(v));
    if (act === 'src') set({src:v,out:false});
    if (act === 'out') set({out:!S.out,src:''});
    if (act === 'cap') set({cap:v});
    if (act === 'find') { set({q:v,cap:''}); document.querySelector('.app-content').scrollTop = 0; }
    if (act === 'more') { S.limit += 100; changed(); }
    if (act === 'unmask') { ysSetMasked(false); changed(); }
  });

  // 입고 창(폰): 매입가 아래에 지난 거래 한 줄
  const modal = byId('modal-add'), priceGroup = byId('f-매입가')?.closest('.form-group');
  if (modal && priceGroup) {
    const line = document.createElement('div');
    line.className = 'by-hint';
    line.hidden = true;
    const update = () => { line.textContent = hint(byId('f-모델명').value, byId('f-용량').value, true); line.hidden = !line.textContent; };
    for (const name of ['input','change','click']) modal.addEventListener(name, () => setTimeout(update,60));
    const open = window.openAddModal;
    window.openAddModal = function () { const r = open.apply(this,arguments); if (!line.isConnected) byId('f-매입가').closest('.form-group').after(line); update(); return r; };
  }

  // 저장·새로고침 뒤와 메뉴를 열 때 다시 그림
  const base = window.render;
  window.render = function () { const r = base.apply(this,arguments); changed(); return r; };
  new MutationObserver(() => {
    if (!screen.classList.contains('active')) return;
    changed();
    window.__USED2?.load?.(false).then(changed, () => {});
  }).observe(screen,{attributes:true,attributeFilter:['class']});
  window.ysBuy = {S, SOURCES, PERIODS, OUT, loaded, model, history, summaryText, hint, state, set, setPeriod, moveMonth, periodName, money, short, gain, md, spec, memo, onChange:f => listeners.push(f)};

  const css = document.createElement('style');
  css.textContent = [
    '#by{padding-bottom:150px;color:#142947;font-variant-numeric:tabular-nums}#by button{font:inherit;color:inherit;cursor:pointer}',
    '#by .by-find{display:flex;align-items:center;gap:26px;padding:0 34px;border:2px solid #e4e5e8;border-radius:32px;background:#fff;margin:4px 0 22px}#by .by-find:focus-within{border-color:#ec995e}#by .by-find svg{width:60px;height:60px;flex:none}',
    '#app #by #by-q{flex:1;min-width:0;height:122px!important;border:0!important;outline:0!important;background:none!important;box-shadow:none!important;padding:0!important;margin:0!important;font-size:40px!important;font-weight:500;color:#152944}#by #by-q::placeholder{color:#718097;font-size:40px}',
    '#by .by-seg{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}#by .by-seg button{height:80px;border:1px solid #dce1e7;border-radius:19px;background:#fff;font-size:32px;color:#344054}#by .by-seg button[aria-pressed=true],#by .by-src button[aria-pressed=true],#by .by-chips button[aria-pressed=true]{box-shadow:inset 0 0 0 3px #ff914a;border-color:transparent}',
    '#by .by-month{display:flex;align-items:center;justify-content:center;gap:34px;margin:18px 0 0;font-size:37px;font-weight:800}#by .by-month button{width:86px;height:76px;border:1px solid #dce1e7;border-radius:19px;background:#fff;font-size:44px;line-height:1}#by .by-month button:disabled{opacity:.3}',
    '#by .by-kpi{display:grid;grid-template-columns:1fr 1.7fr;border-radius:28px;background:#fff;box-shadow:inset 0 0 0 2px #f3e8df;padding:26px 0;margin:20px 0 14px;text-align:center}#by .by-kpi>div{display:grid;gap:6px}#by .by-kpi>div+div{border-left:2px solid #eeeae6}#by .by-kpi span{font-size:29px;color:#586b84;font-weight:600}#by .by-kpi b{font-size:45px;letter-spacing:-1.4px}',
    '#by .by-compare{margin:0 8px 18px;font-size:29px;line-height:1.45;color:#586b84;font-weight:600}',
    '#by .by-src{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}#by .by-src button{display:grid;gap:2px;justify-items:center;padding:17px 4px;border:1px solid #dce1e7;border-radius:22px;background:#fff;line-height:1.35}#by .by-src span{font-size:29px;color:#586b84;font-weight:600}#by .by-src b{font-size:36px}#by .by-src small{font-size:28px;color:#586b84;font-weight:600}',
    '#by .by-title{display:flex;align-items:center;gap:14px;margin:34px 4px 16px;font-size:39px;font-weight:850;letter-spacing:-1px}#by .by-title small{font-size:28px;color:#667085;font-weight:600}#by .by-title button{margin-left:auto;height:66px;padding:0 22px;border:1px solid #dce1e7;border-radius:19px;background:#fff;font-size:28px;font-weight:600;color:#546882}',
    '#by .by-list{background:#fff;border:1px solid #e4eaf3;border-radius:28px;overflow:hidden}#by .by-day{display:flex;justify-content:space-between;gap:14px;background:#f4f6f8;padding:17px 24px;font-size:29px;color:#344054}',
    '#by .by-row{display:block;width:100%;border:0;border-bottom:2px solid #e9eef4;background:#fff;padding:23px 24px;text-align:left}#by .by-row:last-child{border-bottom:0}#by .by-row:active{background:#f6f9fc}#by .by-row>span{display:flex;justify-content:space-between;align-items:baseline;gap:18px}#by .by-row strong{font-size:37px;font-weight:800;letter-spacing:-1.1px;line-height:1.3;min-width:0;overflow-wrap:anywhere}#by .by-row>span>b{font-size:35px;letter-spacing:-1px;white-space:nowrap}',
    '#by .by-row em,#by .by-row i{font-style:normal;font-size:29px;line-height:1.45;color:#62738a;margin-top:7px}#by .by-row em{min-width:0;overflow-wrap:anywhere}#by .by-row i{white-space:nowrap}#by .by-row i b{font-size:30px;font-weight:750}#by .pos{color:#15803d}#by .neg{color:#e5484d}',
    '#by .by-sum{border-radius:28px;background:#fff;box-shadow:inset 0 0 0 3px #ffd9bd;padding:26px 28px;margin-bottom:18px}#by .by-sum strong{font-size:40px;font-weight:850}#by .by-sum p{margin:9px 0 0;font-size:34px;line-height:1.5;font-weight:650;color:#23395a}',
    '#by .by-chips{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin:0 0 16px;font-size:29px;color:#586b84;font-weight:600}#by .by-chips button{height:72px;padding:0 22px;border:1px solid #dce1e7;border-radius:19px;background:#fff;font-size:30px;font-weight:650;color:#344054}#by .by-chips button b{color:#7a889c;font-weight:600}',
    '#by .by-more{display:block;width:100%;height:92px;margin:18px 0;border:1px solid #dce1e7;border-radius:22px;background:#fff;font-size:31px;font-weight:650;color:#546882}#by .by-empty{padding:90px 20px;text-align:center;font-size:33px;color:#667085}',
    '#modal-add .by-hint{margin:-6px 0 22px;padding:18px 22px;border-radius:20px;background:#fff7ef;color:#5b3a1e;font-size:28px;font-weight:650;line-height:1.5}#modal-add .by-hint[hidden]{display:none}',
    /* 12-29 기본 분위기 맞춤: 달 바·요약 3칸·산 곳 칩·목록 제목·상태 글자·입고 창 한 줄 */
    '#by .by-month{justify-content:space-between;gap:0;margin:18px 0 0;padding:12px 14px;background:#fff;border:1px solid #e3eaf4;border-radius:26px;box-shadow:0 9px 24px rgba(16,24,40,.043);font-size:29px;font-weight:950;color:#101828}#by .by-month button{width:120px;height:110px;border-radius:24px;box-shadow:0 4px 14px rgba(16,24,40,.035);font-size:60px;font-weight:850;color:#142947}',
    '#by .by-kpi{grid-template-columns:repeat(3,1fr)}#by .by-kpi b{font-size:41px}',
    '#by .by-src{display:flex;grid-template-columns:none;gap:12px;overflow-x:auto;scrollbar-width:none;margin:0 0 4px}#by .by-src::-webkit-scrollbar{display:none}#by .by-src button{display:block;flex:none;height:76px;padding:0 24px;border:0;border-radius:18px;background:#f2f5f9;font-size:30px;font-weight:650;color:#41546d;white-space:nowrap}#by .by-src button b{font-size:30px;font-weight:650;color:#8a97a8}#by .by-src button[aria-pressed=true]{background:#fff;color:#142947;box-shadow:inset 0 0 0 3px #ff914a}#by .by-src button[aria-pressed=true] b{color:#142947}',
    '#by .by-title{margin:30px 2px 16px;font-size:42px;font-weight:950;color:#101828;letter-spacing:-1.2px}#by .by-title>span::before{content:"";display:inline-block;width:6px;height:27px;margin-right:14px;border-radius:4px;background:#ff761d;vertical-align:middle;position:relative;top:-3px}#by .by-title small{height:52px;display:inline-flex;align-items:center;padding:0 22px;border:1px solid #eef2f7;border-radius:999px;background:#fff;box-shadow:0 4px 12px rgba(16,24,40,.035);font-size:24px;font-weight:950;color:#4b5565;letter-spacing:0}',
    '#by .by-row i{color:#98a2b3}',
    '#modal-add .by-hint{background:#f6f7f9;color:#586b84;font-weight:600}',
    /* 12-29 배치 재고 기준: 요약 → 검색 → 기간·달 한 줄 → 산 곳 칩 → 목록 */
    '#by #by-top .by-kpi{margin:0 0 23px;padding:30px 0}#by .by-find{margin:0 0 22px}',
    '#by .by-when{display:flex;align-items:center;gap:14px;margin:0 0 16px}#by .by-when .by-seg{flex:1;gap:10px}#by .by-when .by-seg button{height:80px;font-size:30px}',
    '#by .by-when .by-month{flex:none;margin:0;padding:0;gap:6px;background:none;border:0;box-shadow:none;font-size:32px;font-weight:850;color:#142947}#by .by-when .by-month span{min-width:84px;text-align:center}#app #by .by-when .by-month button{width:110px!important;height:80px!important;border-radius:19px!important;font-size:52px!important;box-shadow:none}'
  ].join('');
  document.head.append(css);
})();
