/* YES STOCK PC 손익·통계 화면.
 * 손익 = 얼마 벌었나, 통계 = 뭘 사고 뭘 빨리 팔까. 화면만 그리고 저장은 고가 재고 기준(기존 used_t2_set_highage)뿐.
 * 합계마진 = 판매일의 (판매가-매입가) + 현금성수익 - 반품한 날의 환수. DB used_t2_stats의 total_income_after_returns와 같은 계산.
 * stock-desktop.js가 켜는 html.ys-wide를 따라 켜지고 꺼짐. 폰 화면은 그대로. */
(() => {
  'use strict';
  const root = document.documentElement, byId = id => document.getElementById(id), html = escapeHtml;
  const profit = byId('screen-profit'), stats = byId('screen-stats'), heading = document.querySelector('.yd-heading');
  const API = window.__USED2_STATS;
  if (window.ysReportDesktop || !profit || !stats || !heading || !API?.getData) return;
  const value = v => String(v ?? '').trim();
  const pad = n => String(n).padStart(2,'0');
  const won = n => ysHide(fmt(n)), signed = n => ysHide(ysSigned(n)), short = n => ysHide(fmtShort(n));
  const tone = n => ysMasked || !n ? '' : n > 0 ? 'rd-pos' : 'rd-neg';
  const daysIn = ym => new Date(+ym.slice(0,4), +ym.slice(5,7), 0).getDate();
  const shift = (ym,n) => { const d = new Date(+ym.slice(0,4), +ym.slice(5,7)-1+n, 1); return d.getFullYear()+'-'+pad(d.getMonth()+1); };
  const monthName = (ym,full) => (full || ym.slice(0,4)!==today().slice(0,4) ? ym.slice(0,4)+'년 ' : '')+Number(ym.slice(5,7))+'월';
  let ready = false, book = null, ym = today().slice(0,7), chart = 'day', range = '12', period = '90', side = 'high', draft = null, saving = false, ones = false, serial = 0;
  const wide = () => ready && root.classList.contains('ys-wide');
  const active = () => wide() && (profit.classList.contains('active') ? 'profit' : stats.classList.contains('active') ? 'stats' : '');

  const pPanel = document.createElement('div'), sPanel = document.createElement('div'), bar = document.createElement('div');
  pPanel.className = sPanel.className = 'rd';
  bar.id = 'rd-bar';
  profit.append(pPanel); stats.append(sPanel);
  heading.insertBefore(bar, heading.querySelector('#yd-new'));

  /* 달마다 날짜별 금액 */
  function buildBook(D) {
    const months = {};
    const at = day => { const k = day.slice(0,7); return months[k] ??= {days:{},count:0,sales:0,cost:0,device:0,cash:0,cashCount:0,returned:0,returns:0,total:0}; };
    const put = (day,n) => { const m = at(day), d = Number(day.slice(8,10)); m.days[d] = (m.days[d]||0)+n; m.total += n; return m; };
    const ok = d => /^\d{4}-\d{2}-\d{2}/.test(value(d));
    const sale = (day,price,cost) => { if (!ok(day)) return; const m = put(day,price-cost); m.count++; m.sales += price; m.cost += cost; m.device += price-cost; };
    for (const x of D.items||[]) if (x['판매상태']==='판매완료') sale(value(x['판매일']),num(x['판매가']),num(x['매입가']));
    for (const c of D.cash||[]) if ((value(c['상태'])||'정상')==='정상' && ok(c['날짜'])) { const m = put(value(c['날짜']),num(c['금액'])); m.cash += num(c['금액']); m.cashCount++; }
    for (const r of D.returns||[]) {
      sale(value(r.orig_sold_date),num(r.sold_price),num(r.buy_price));
      if (ok(r.return_date)) { const m = put(value(r.return_date),-num(r.recovered)); m.returned += num(r.recovered); m.returns++; }
    }
    return months;
  }
  // 하루씩 더한 합계. 이번 달은 오늘까지만
  function running(key) {
    const m = book[key]; if (!m) return [];
    const last = key===today().slice(0,7) ? Math.max(Number(today().slice(8,10)),...Object.keys(m.days).map(Number)) : daysIn(key);
    const out = []; let sum = 0;
    for (let d=1; d<=last; d++) out.push(sum += m.days[d]||0);
    return out;
  }

  /* 선 그래프: 마우스를 대면 세로선과 값 */
  function drawChart(box, {lines,labels,tips,pick,selected=-1,label}) {
    const W = Math.max(320,box.clientWidth), H = Math.max(220,box.clientHeight), L = 58, R = 18, T = 18, B = 30;
    const all = lines.flatMap(l=>l.values).filter(v=>v!=null);
    let lo = Math.min(0,...all), hi = Math.max(0,...all); if (lo===hi) hi = 10000;
    const raw = (hi-lo)/4, mag = 10**Math.floor(Math.log10(raw)), step = [1,2,2.5,5,10].find(k=>k*mag>=raw)*mag;
    lo = Math.floor(lo/step)*step; hi = Math.ceil(hi/step)*step;
    const n = labels.length, x = i => L+(n<2?.5:i/(n-1))*(W-L-R), y = v => T+(hi-v)/(hi-lo)*(H-T-B);
    let grid = '';
    for (let v=lo; v<=hi+step/2; v+=step) grid += '<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" class="'+(Math.abs(v)<1?'zero':'')+'"/><text x="'+(L-9)+'" y="'+(y(v)+4)+'" text-anchor="end">'+(ysMasked?'':fmtShort(Math.round(v)))+'</text>';
    const every = Math.max(1,Math.ceil(n/((W-L-R)/54)));
    labels.forEach((t,i) => { if (i%every===0 && (n-1-i>=every*.6 || i===n-1) || i===n-1) grid += '<text x="'+x(i)+'" y="'+(H-8)+'" text-anchor="middle">'+t+'</text>'; });
    const draw = l => {
      const runs = []; let run = null;
      l.values.forEach((v,i) => { if (v==null) run = null; else { if (!run) runs.push(run=[]); run.push([x(i),y(v)]); } });
      return runs.map(p => {
        const d = 'M'+p.map(q=>q[0].toFixed(1)+' '+q[1].toFixed(1)).join('L');
        return (l.main?'<path class="area" d="'+d+'L'+p.at(-1)[0].toFixed(1)+' '+y(0)+'L'+p[0][0].toFixed(1)+' '+y(0)+'Z"/>':'')+'<path class="'+(l.main?'main':'prev')+'" d="'+d+'"/>'+(l.dots||p.length===1?p.map(q=>'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="3.5"/>').join(''):'');
      }).join('');
    };
    const main = lines.find(l=>l.main).values, lastAt = main.findLastIndex(v=>v!=null), mark = selected>=0 ? selected : lastAt;
    box.innerHTML = '<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+html(label)+'"><g class="grid">'+grid+'</g>'+[...lines].reverse().map(draw).join('')
      + (main[mark]!=null?'<circle class="now" cx="'+x(mark)+'" cy="'+y(main[mark])+'" r="5.5"/>':'')+'<g class="hover" visibility="hidden"><line y1="'+T+'" y2="'+(H-B)+'"/><circle r="5"/></g></svg><div class="rd-tip" hidden></div>';
    const svg = box.firstChild, hover = svg.querySelector('.hover'), tip = box.lastChild;
    const near = ev => Math.max(0,Math.min(n-1,Math.round((ev.clientX-svg.getBoundingClientRect().left-L)/(W-L-R)*(n-1))));
    svg.onpointermove = ev => {
      const i = near(ev), v = main[i];
      hover.setAttribute('visibility','visible');
      const line = hover.querySelector('line'), dot = hover.querySelector('circle');
      line.setAttribute('x1',x(i)); line.setAttribute('x2',x(i));
      dot.setAttribute('visibility',v==null?'hidden':'inherit'); dot.setAttribute('cx',x(i)); dot.setAttribute('cy',y(v??0));
      tip.hidden = false; tip.innerHTML = tips(i);
      const w = tip.offsetWidth; tip.style.left = (x(i)+14+w>W ? x(i)-14-w : x(i)+14)+'px';
      tip.style.top = Math.max(4,Math.min(H-B-tip.offsetHeight,y(v??0)-tip.offsetHeight/2))+'px';
    };
    svg.onpointerleave = () => { hover.setAttribute('visibility','hidden'); tip.hidden = true; };
    if (pick) { svg.classList.add('pick'); svg.onclick = ev => pick(near(ev)); }
  }

  // ── 손익
  const seg = (name,list,on) => '<div class="rd-seg" role="group">'+list.map(([k,t])=>'<button type="button" data-'+name+'="'+k+'" aria-pressed="'+(k===on)+'">'+t+'</button>').join('')+'</div>';
  const eye = () => '<button type="button" class="rd-eye" data-eye aria-pressed="'+ysMasked+'">'+(ysMasked?'금액 보기':'금액 숨기기')+'</button>';
  function monthList() {
    const now = today().slice(0,7), first = Object.keys(book).sort()[0] || now, out = [];
    for (let k=now; k>=first && (range==='all' || out.length<12); k=shift(k,-1)) out.unshift(k);
    if (!out.includes(ym)) for (let k=shift(out[0],-1); k>=ym; k=shift(k,-1)) out.unshift(k);
    return out;
  }
  function drawProfit() {
    const now = today().slice(0,7), first = Object.keys(book).sort()[0] || now;
    if (ym > now) ym = now;
    if (ym < first) ym = first;
    const prev = shift(ym,-1), m = book[ym] || {days:{},count:0,sales:0,cost:0,device:0,cash:0,cashCount:0,returned:0,returns:0,total:0}, p = book[prev];
    const line = running(ym), before = running(prev), day = ym===now ? Number(today().slice(8,10)) : 0;
    const base = p ? day ? before[Math.min(day,before.length)-1] : p.total : null, diff = base==null ? null : m.total-base;
    const name = Number(ym.slice(5,7))+'월', prevName = Number(prev.slice(5,7))+'월';
    bar.innerHTML = '<div class="rd-month"><button type="button" data-move="-1" aria-label="이전 달" '+(ym<=first?'disabled':'')+'>‹</button><span>'+monthName(ym,true)+'</span><button type="button" data-move="1" aria-label="다음 달" '+(ym>=now?'disabled':'')+'>›</button></div>'+(ym!==now?'<button type="button" data-now>이번 달</button>':'')+eye();
    const rate = m.sales ? (m.device/m.sales*100).toFixed(1)+'%' : '–', list = monthList();
    const row = (k,v,cls='') => '<div class="rd-line '+cls+'"><span>'+k+'</span><b class="'+tone(v)+'">'+signed(v)+'</b></div>';
    const total = list.reduce((s,k) => { const x = book[k]; if (x) for (const f of ['count','sales','device','cash','returned','total']) s[f] += x[f]; return s; },{count:0,sales:0,device:0,cash:0,returned:0,total:0});
    const cells = x => '<td>'+x.count+'대</td><td>'+won(x.sales)+'</td><td>'+won(x.device)+'</td><td>'+won(x.cash)+'</td><td>'+(x.returned?signed(-x.returned):'–')+'</td><td class="'+tone(x.total)+'"><b>'+won(x.total)+'</b></td>';
    pPanel.innerHTML = '<section class="yd-card rd-kpis" aria-label="'+name+' 손익 요약">'
      + '<div><span>합계마진</span><strong class="'+tone(m.total)+'">'+won(m.total)+'</strong><small>'+(diff==null?'지난달 기록 없음':(day?prevName+' 같은 날보다 ':prevName+'보다 ')+'<em class="'+tone(diff)+'">'+signed(diff)+'</em>')+'</small></div>'
      + '<div><span>판매</span><strong>'+m.count+'대</strong><small>'+won(m.sales)+'</small></div>'
      + '<div><span>대당 기기마진</span><strong>'+(m.count?won(Math.round(m.device/m.count)):'–')+'</strong><small>기기 마진율 '+(ysMasked?ysHide():rate)+'</small></div>'
      + '<div><span>반품 환수</span><strong class="'+tone(-m.returned)+'">'+(m.returned?signed(-m.returned):m.returns?won(0):'없음')+'</strong><small>'+m.returns+'건</small></div></section>'
      + '<div class="rd-work"><section class="yd-card rd-card"><div class="rd-head"><h2>'+(chart==='day'?name+' 합계마진 흐름':'월별 합계마진')+'</h2>'
      + (chart==='day'?'<p class="rd-key"><i></i>'+name+(p?'<i class="prev"></i>'+prevName:'')+'</p>':'')+(chart==='month'?seg('range',[['12','12개월'],['all','전체']],range):'')+seg('chart',[['day','일별'],['month','월별']],chart)+'</div><div class="rd-chart"></div></section>'
      + '<section class="yd-card rd-card"><div class="rd-head"><h2>'+name+' 합계마진 구성</h2></div><div class="rd-lines">'+row('기기마진',m.device)+row('현금성수익 '+m.cashCount+'건',m.cash)+row('반품 '+m.returns+'건',-m.returned)+row('합계마진',m.total,'sum')
      + '<div class="rd-line sub"><span>판매금액</span><b>'+won(m.sales)+'</b></div><div class="rd-line sub"><span>매입원가</span><b>'+won(m.cost)+'</b></div></div><button type="button" class="rd-link" data-sales>'+name+' 판매 내역 보기 ›</button></section></div>'
      + '<section class="yd-card rd-card"><div class="rd-head"><h2>월별 손익</h2>'+(chart==='day'?seg('range',[['12','12개월'],['all','전체']],range):'')+'</div><div class="rd-scroll"><table><thead><tr><th>월</th><th>판매</th><th>판매금액</th><th>기기마진</th><th>현금성수익</th><th>반품</th><th>합계마진</th></tr></thead><tbody>'
      + [...list].reverse().map(k => '<tr data-ym="'+k+'" class="'+(k===ym?'on':'')+'"><td><button type="button">'+monthName(k,range==='all')+'</button></td>'+(book[k]?cells(book[k]):'<td colspan="6" class="none">기록 없음</td>')+'</tr>').join('')
      + '</tbody><tfoot><tr><td>합계</td>'+cells(total)+'</tr></tfoot></table></div></section>';
    const box = pPanel.querySelector('.rd-chart');
    if (chart==='day') {
      const n = Math.max(daysIn(ym),p?daysIn(prev):0), fill = a => Array.from({length:n},(_,i)=>a[i]??null);
      drawChart(box,{lines:[{main:true,values:fill(line)},{values:fill(before)}],labels:Array.from({length:n},(_,i)=>i+1+'일'),label:name+' 일별 누적 합계마진',tips:i => {
        const v = line[i], d = m.days[i+1]||0;
        return '<b>'+name+' '+(i+1)+'일</b>'+(v==null?'<p>'+(i<daysIn(ym)?'아직 없음':'없는 날')+'</p>':'<p><span>누적</span><strong>'+won(v)+'</strong></p><p><span>이날</span><strong class="'+tone(d)+'">'+signed(d)+'</strong></p>')+(before[i]==null?'':'<p class="prev"><span>'+prevName+' '+(i+1)+'일</span><strong>'+won(before[i])+'</strong></p>');
      }});
    } else drawChart(box,{lines:[{main:true,dots:list.length<=24,values:list.map(k=>book[k]?.total??null)}],labels:list.map(k=>k.slice(5)==='01'||k===list[0]?k.slice(2,4)+'.'+Number(k.slice(5)):Number(k.slice(5))+'월'),selected:list.indexOf(ym),label:'월별 합계마진',pick:i => { if (book[list[i]]) setMonth(list[i]); },
      tips:i => { const x = book[list[i]]; return '<b>'+monthName(list[i],true)+'</b>'+(x?'<p><span>합계마진</span><strong>'+won(x.total)+'</strong></p><p><span>판매</span><strong>'+x.count+'대</strong></p>':'<p>기록 없음</p>'); }});
  }
  function setMonth(k) {
    ym = k;
    profitMonth = new Date(+k.slice(0,4),+k.slice(5,7)-1,1); // 폰 화면으로 바뀌어도 같은 달
    drawProfit();
  }

  // ── 통계
  const PERIODS = [['30','30일'],['90','90일'],['year','올해'],['all','전체']];
  const dayBefore = n => new Date(Date.parse(today())-n*86400000).toISOString().slice(0,10);
  const model = x => value(x['모델명']);
  const margin = x => num(x['판매가'])-num(x['매입가']);
  const held = x => { const d = (Date.parse(value(x['판매일']))-Date.parse(value(x['입고일'])))/86400000; return Number.isFinite(d) && d>=0 ? d : null; };
  function sum(rows) {
    const m = rows.reduce((s,x)=>s+margin(x),0), days = rows.map(held).filter(d=>d!=null);
    return {n:rows.length,sales:rows.reduce((s,x)=>s+num(x['판매가']),0),margin:m,avg:rows.length?Math.round(m/rows.length):null,days:days.length?Math.round(days.reduce((s,d)=>s+d,0)/days.length):null};
  }
  const groups = (rows,key) => { const g = new Map(); for (const x of rows) { const k = key(x); if (k) g.set(k,[...(g.get(k)||[]),x]); } return g; };
  /* 모델명 맞추기(비교할 때만 씀, 저장된 이름은 그대로).
     괄호 메모·끝의 배터리 숫자·'갤럭시'·대소문자·띄어쓰기를 빼고, 용량은 따로 떼어 구분함.
     A15/A155, S24/S24FE/S24플러스처럼 글자가 다른 모델은 합치지 않음. */
  const CAP = '(64|128|256|512|1TB?|1024)';
  function nameParts(name) {
    const raw = value(name).toUpperCase().replace(/\s+/g,'');
    const inside = raw.match(new RegExp('\\('+CAP+'GB?\\)'))?.[1]; // S25울트라(512G)
    let s = raw.replace(/\([^)]*\)?/g,'').replace(/^(갤럭시|GALAXY)/,'').replace(/^(제트|Z)(?=플립|폴드)/,'').replace(/^IPHONE/,'아이폰').replace(/\+$/,'플러스');
    if (/^[워와]치/.test(s)) { // 시계는 40·44가 크기
      const size = raw.match(/[-(]?(4\d)(M|MM)?\)?$/)?.[1] || '';
      return {base:s.replace(/^와치/,'워치').replace(/[-_]?4\d(M|MM)?$/,'')+(size?' '+size+'mm':''),cap:''};
    }
    s = s.replace(/[-_](100|[7-9]\d|6[5-9])%?$/,'');
    let cap = inside || '';
    const m = s.match(new RegExp('^(.*?)[-_]?'+CAP+'(GB?|기가)?$'));
    if (m && !/^[A-Z]{0,2}$/.test(m[1])) { s = m[1]; cap = m[2]; }
    s = s.replace(/[-_]/g,'');
    if (/^(1[1-9]|XS|XR|SE\d?)(?=$|프로|맥스|플러스|미니|에어|E$)/.test(s)) s = '아이폰'+s;
    return {base:s,cap:!cap?'':/^1/.test(cap)&&cap!=='128'?'1TB':cap+'GB'};
  }
  const modelId = x => { const p = nameParts(x['모델명']); return p.base && p.base+(p.cap?' '+p.cap:''); };
  // 같은 기기를 다르게 적는 이름(모델번호). 합치지는 않고 '확인'으로만 알림
  function otherNames(base) {
    const pair = {'와이드6':'A136','A136':'와이드6','와이드7':'M156','M156':'와이드7'}[base], m = base.match(/^(A\d\d)[56]$/);
    return [pair, m && m[1], ...(/^A\d\d$/.test(base) ? [base+'5',base+'6'] : [])].filter(Boolean);
  }
  // 최근 30일에 판 모델 중 재고가 판 만큼 없는 것
  function shortage(done, stock) {
    const have = stock.map(x => { const p = nameParts(x['모델명']); return {base:p.base,named:p.cap,cap:p.cap||value(x['용량']).toUpperCase()}; });
    return [...groups(done.filter(x=>value(x['판매일'])>=dayBefore(29)),modelId)].map(([name,a]) => {
      const {base,cap} = nameParts(a[0]['모델명']), mine = have.filter(h=>h.base===base);
      const left = mine.filter(h=>cap ? h.cap===cap : !h.named).length, unsure = mine.filter(h=>cap ? !h.cap : h.named).length;
      const alias = otherNames(base).map(n=>[n,have.filter(h=>h.base===n).length]).find(([,n])=>n);
      const note = unsure ? '용량 확인 · '+unsure+'대' : alias ? alias[0]+' '+alias[1]+'대 확인' : left ? '보충 검토' : '품절';
      return {name,sold:a.length,left,note};
    }).filter(r=>r.left<r.sold).sort((a,b)=>b.sold-a.sold||a.left-b.left);
  }
  const card = (title,sub,body,extra='') => '<section class="yd-card rd-card"><div class="rd-head"><h2>'+title+(sub?'<small>'+sub+'</small>':'')+'</h2>'+extra+'</div><div class="rd-scroll">'+body+'</div></section>';
  const table = (heads,rows,none) => rows.length ? '<table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>' : '<p class="rd-none">'+none+'</p>';
  const tr = (cells,x) => '<tr'+(x?' data-id="'+html(value(x['관리번호']))+'"':'')+'>'+cells.map((c,i)=>'<td>'+(i===0&&x?'<button type="button">'+c+'</button>':c)+'</td>').join('')+'</tr>';
  function drawStats(D) {
    const end = today(), start = period==='all' ? '' : period==='year' ? end.slice(0,4)+'-01-01' : dayBefore(+period-1), label = PERIODS.find(([k])=>k===period)[1]+' · 반품 제외';
    const done = (D.items||[]).filter(x=>x['판매상태']==='판매완료' && !x._returned && value(x['판매일'])<=end);
    const sold = done.filter(x=>value(x['판매일'])>=start), stock = (D.items||[]).filter(x=>(value(x['판매상태'])||'재고중')==='재고중');
    bar.innerHTML = seg('period',PERIODS,period)+eye();
    // 보충: 최근 30일 판매보다 재고가 적은 모델
    const need = shortage(done,stock), many = need.filter(r=>r.sold>1), one = need.filter(r=>r.sold===1);
    const top = [...groups(sold,modelId)].map(([k,a])=>[k,sum(a)]).sort((a,b)=>b[1].n-a[1].n||b[1].margin-a[1].margin).slice(0,10), most = top[0]?.[1].n||1;
    const names = ['10만 미만','10~20만','20~30만','30~50만','50만 이상'];
    const bands = ysBands.map(([l,h],i)=>[names[i],sum(sold.filter(x=>num(x['매입가'])>=l*10000 && num(x['매입가'])<h*10000))]);
    const brands = [...groups(sold,x=>value(x['브랜드'])||'기타')].map(([k,a])=>[k,sum(a)]).sort((a,b)=>b[1].n-a[1].n);
    const nums = s => [s.n+'대',s.avg==null?'–':'<span class="'+tone(s.avg)+'">'+won(s.avg)+'</span>',s.days==null?'–':s.days+'일'];
    const c = draft || API.cfg(), old = stock.filter(x=>num(x['매입가'])>=c.price && calcDays(x['입고일'])>=c.days).sort((a,b)=>calcDays(b['입고일'])-calcDays(a['입고일']));
    const pickList = (name,list,on,unit) => '<select data-high="'+name+'" aria-label="'+(name==='price'?'매입가 기준':'보유일 기준')+'">'+[...new Set([...list,on])].sort((a,b)=>a-b).map(v=>'<option value="'+v+'"'+(v===on?' selected':'')+'>'+(name==='price'?v/10000:v)+unit+'</option>').join('')+'</select>';
    const ranked = [...sold].sort((a,b)=>side==='high'?margin(b)-margin(a):margin(a)-margin(b)).slice(0,10);
    sPanel.innerHTML = '<div class="rd-grid">'
      + '<div>'
      + card('보충할 모델','최근 30일 판매 > 현재 재고',table(['모델명','30일 판매','현재 재고',''],(ones?need:many).map(r=>tr([html(r.name),r.sold+'대',r.left+'대',r.note==='품절'?'<mark>품절</mark>':r.note])),'2대 이상 판 모델 중에는 보충할 게 없어요.')+(one.length?'<button type="button" class="rd-more" data-ones>'+(ones?'1대 판 모델 접기':'1대 판 모델 '+one.length+'개 더 보기')+'</button>':''))
      + card('오래된 고가 재고',old.length+'대 · '+won(old.reduce((s,x)=>s+num(x['매입가']),0)),(draft?'<div class="rd-draft">미리보기예요. 저장하면 월간 앱에도 적용돼요.<button type="button" data-save>기준 저장</button><button type="button" data-undo>취소</button></div>':'')+table(['모델명','매입가','입고일','보유일'],old.map(x=>tr([html(model(x)),won(x['매입가']),value(x['입고일']).slice(2).replaceAll('-','.'),calcDays(x['입고일'])+'일'],x)),'기준에 맞는 재고가 없어요.'),'<div class="rd-pick">'+pickList('price',API.PRICE_OPTS,c.price,'만 원 이상')+pickList('days',API.DAY_OPTS,c.days,'일 이상')+'</div>')
      + card('브랜드별 판매',label,table(['브랜드','판매','판매금액','기기마진','대당 마진'],brands.map(([k,s])=>tr([html(k),s.n+'대',won(s.sales),'<span class="'+tone(s.margin)+'">'+won(s.margin)+'</span>',won(s.avg)])),'판매 내역이 없어요.'))
      + '</div><div>'
      + card('많이 판 모델',label,table(['모델명','판매','대당 마진','평균 보유'],top.map(([k,s])=>tr(['<span class="rd-bar"><i style="width:'+s.n/most*100+'%"></i></span>'+html(k),...nums(s)])),'판매 내역이 없어요.'))
      + card('매입가별 판매',label,table(['매입가','판매','대당 마진','평균 보유'],bands.map(([k,s])=>tr([k,...nums(s)])),''))
      + card(side==='high'?'마진 큰 판매':'마진 작은 판매',label,table(['모델명','판매일','매입가','판매가','마진'],ranked.map(x=>tr([html(model(x)),value(x['판매일']).slice(2).replaceAll('-','.'),won(x['매입가']),won(x['판매가']),'<span class="'+tone(margin(x))+'">'+signed(margin(x))+'</span>'],x)),'판매 내역이 없어요.'),seg('side',[['high','큰 순'],['low','작은 순']],side))
      + '</div>'
      + '</div>';
  }

  async function draw() {
    const mode = active(), seq = ++serial;
    if (!mode) { bar.innerHTML = ''; return; }
    const panel = mode==='profit' ? pPanel : sPanel;
    if (!panel.firstChild) panel.innerHTML = '<p class="rd-none">불러오는 중</p>';
    try {
      const [D] = await Promise.all([API.getData(), mode==='stats' ? API.getStats(false) : null]);
      if (seq !== serial || active() !== mode) return;
      book = buildBook(D);
      if (mode==='profit') drawProfit(); else drawStats(D);
    } catch (err) {
      if (seq !== serial) return;
      panel.innerHTML = '<p class="rd-none">불러오지 못했어요. <button type="button" data-retry>다시 불러오기</button></p>';
      console.warn('[report]',err);
    }
  }
  function onClick(ev) {
    const b = ev.target.closest('button,[data-ym],[data-id]'); if (!b) return;
    const d = b.dataset, row = b.closest('[data-ym],[data-id]')?.dataset;
    if ('eye' in d) return ysSetMasked(!ysMasked);
    if ('retry' in d) return draw();
    if (d.move) return setMonth(shift(ym,+d.move));
    if ('now' in d) return setMonth(today().slice(0,7));
    if (d.chart) { chart = d.chart; return drawProfit(); }
    if (d.range) { range = d.range; return drawProfit(); }
    if ('sales' in d) {
      soldMonth = new Date(+ym.slice(0,4),+ym.slice(5,7)-1,1); soldMode = 'month'; ysPeriod = 'month'; byId('search-sold').value = '';
      switchTab('sold'); ysControls();
      return;
    }
    if (d.period) { period = d.period; return draw(); }
    if ('ones' in d) { ones = !ones; return draw(); }
    if (d.side) { side = d.side; return draw(); }
    if ('undo' in d) { if (!saving) { draft = null; draw(); } return; }
    if ('save' in d) return saveHigh();
    if (row?.ym) { if (book[row.ym]) setMonth(row.ym); return; }
    if (row?.id) { const x = window.__USED2.data().items.find(i=>value(i['관리번호'])===row.id); if (x) openDetail(encodeItem(x)); }
  }
  for (const el of [pPanel,sPanel,bar]) el.addEventListener('click',onClick);
  sPanel.addEventListener('change',ev => {
    const k = ev.target.dataset.high; if (!k || saving) return;
    draft = {...(draft||API.cfg()),[k]:Number(ev.target.value)};
    const now = API.cfg(); if (draft.price===now.price && draft.days===now.days) draft = null;
    draw();
  });
  async function saveHigh() {
    if (saving || !draft) return;
    saving = true;
    try { await API.saveHigh(draft.price,draft.days); draft = null; }
    catch { showToast('기준 저장 실패 · 기존 기준이 유지됩니다.'); }
    finally { saving = false; draw(); }
  }

  // ── 기존 화면에 연결: PC면 이 화면, 아니면 원래 함수
  const phoneStats = window.loadPastStatsData, phoneProfit = window.loadProfitData, mask = window.ysSetMasked, stamp = window.ysStamp;
  window.loadPastStatsData = function () { return wide() ? draw() : phoneStats.apply(this,arguments); };
  window.loadProfitData = function () { return wide() ? draw() : phoneProfit.apply(this,arguments); };
  window.ysSetMasked = function () { const r = mask.apply(this,arguments); if (active()) draw(); return r; };
  window.ysStamp = function () { const r = stamp.apply(this,arguments); if (active()) draw(); return r; };
  function layout() {
    const on = wide();
    profit.classList.toggle('rd-ready',on); stats.classList.toggle('rd-ready',on);
    sPanel.style.removeProperty('display'); sPanel.classList.remove('u2v-hidden');
    if (on) draw();
    else { bar.innerHTML = ''; if (profit.classList.contains('active')) phoneProfit(); if (stats.classList.contains('active')) phoneStats(); }
  }
  let was = null;
  new MutationObserver(() => { const on = root.classList.contains('ys-wide'); if (ready && on !== was) { was = on; layout(); } }).observe(root,{attributes:true,attributeFilter:['class']});
  for (const s of [profit,stats]) new MutationObserver(() => { if (!active()) bar.innerHTML = ''; }).observe(s,{attributes:true,attributeFilter:['class']});
  let width = 0;
  new ResizeObserver(() => { if (active()==='profit' && book && pPanel.clientWidth !== width) { width = pPanel.clientWidth; drawProfit(); } }).observe(pPanel);
  window.ysReportDesktop = {book:() => book,nameParts,shortage,modelId};
  const css = document.createElement('link');
  css.rel = 'stylesheet'; css.href = 'report-desktop.css?v=20261229-2';
  css.onload = () => { ready = true; was = root.classList.contains('ys-wide'); layout(); };
  document.head.append(css);
})();
