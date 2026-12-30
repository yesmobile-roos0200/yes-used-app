/* 중고관리앱 새 앱 · 통계·관리 탭 새로 짜기 (12/3 종훈 "취합해서 진행", #115 화면안, 중고앱 담당 Claude)
 * 통계: 이번 달 한 줄 · 고가 장기재고 · 6개월 막대 · 90일 모델 TOP5 · 반품/교환 · 확인 필요
 * 관리: 상태 3줄 · 상태별 대수 · 반품/교환/매입취소/숨김 내역 + 재고복구 · 월별 CSV
 * 숫자: 월 합계는 DB used_t2_stats(= 읽기 API summary와 같은 계산), 목록은 새 앱 데이터.
 */
(function () {
  'use strict';
  const css = document.createElement('style');
  // 12/3 종훈 "글자 키워 줘": 판매 탭과 같은 크기(소제목 42 · 카드 숫자 48/라벨 28 · 목록 38/31)
  css.textContent = [
    '.u2v{padding-bottom:60px}.u2v-hidden{display:none!important}',
    '.u2v .u2-title{font-size:42px;font-weight:950;color:#101828;letter-spacing:-1px;margin:40px 2px 18px;display:flex;justify-content:space-between;align-items:center;gap:12px}',
    '.u2v .u2-title small{font-size:27px;font-weight:900;color:#667085;letter-spacing:-.5px}',
    '.u2v .u2-card{background:#fff;border:1px solid #E4EAF3;border-radius:32px;overflow:hidden;box-shadow:0 10px 28px rgba(16,24,40,.055)}',
    '.u2v .u2-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
    '.u2v .u2-kpi{background:#fff;border:1px solid #E4EAF3;border-radius:32px;min-height:190px;padding:26px 10px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;box-shadow:0 10px 26px rgba(16,24,40,.055)}',
    '.u2v .u2-kpi b{font-size:48px;font-weight:950;color:#101828;letter-spacing:-1.25px;white-space:nowrap}.u2v .u2-kpi span{font-size:28px;font-weight:850;color:#667085}',
    '.u2v .u2-kpi.blue b{color:#5865F2}.u2v .u2-kpi.green b{color:#00A86B}.u2v .u2-kpi.red b{color:#E5484D}',
    '.u2v .u2-line{display:flex;flex-direction:column;gap:14px;padding:26px 28px;font-size:31px;font-weight:850;color:#475467}.u2v .u2-line span{display:flex;justify-content:space-between}.u2v .u2-line b{color:#101828;font-weight:950}',
    '.u2v .u2-row{width:100%;min-height:110px;border:0;border-bottom:1px solid #E7ECF4;background:#fff;padding:24px 28px;display:flex;align-items:center;justify-content:space-between;gap:16px;text-align:left;font:inherit;cursor:pointer}',
    '.u2v .u2-row:last-child{border-bottom:0}.u2v .u2-row .t{font-size:36px;font-weight:950;color:#101828;letter-spacing:-.8px}.u2v .u2-row .s{font-size:29px;font-weight:850;color:#667085;margin-top:8px}',
    '.u2v .u2-row .r{display:flex;align-items:center;gap:14px;flex:0 0 auto;font-size:34px;font-weight:950;color:#101828}',
    '.u2v .u2-badge{min-width:70px;height:56px;padding:0 20px;border-radius:999px;background:#EEF0FF;color:#4F46E5;font-size:28px;font-weight:950;display:inline-flex;align-items:center;justify-content:center}',
    '.u2v .u2-badge.red{background:#FEE2E2;color:#B91C1C}.u2v .u2-badge.amber{background:#FEF3C7;color:#B45309}.u2v .u2-badge.green{background:#DCFCE7;color:#15803D}',
    '.u2v .u2-chips{display:flex;gap:14px;padding:24px 28px 4px}.u2v .u2-chip{height:76px;padding:0 30px;border-radius:999px;border:2px solid #E1E7F0;background:#FAFBFF;font-size:31px;font-weight:950;color:#4B5563}',
    '.u2v .u2-bars{display:flex;align-items:flex-end;gap:14px;height:460px;padding:34px 22px 18px}',
    '.u2v .u2-bar{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:10px}',
    '.u2v .u2-bar .v{font-size:29px;font-weight:950;color:#101828;white-space:nowrap;letter-spacing:-.6px}.u2v .u2-bar .b{width:74%;background:linear-gradient(180deg,#6D7CFF,#4F46E5);border-radius:14px 14px 5px 5px;min-height:6px;flex:none}',
    '.u2v .u2-bar.past .b{background:#C7CDF8}.u2v .u2-bar .m{font-size:31px;font-weight:950;color:#475467}.u2v .u2-bar .c{font-size:27px;font-weight:850;color:#98A2B3}',
    '.u2v .u2-h{padding:22px 28px}.u2v .u2-h .n{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:34px;font-weight:950;color:#101828;margin-bottom:12px}.u2v .u2-h .n span{color:#667085;font-weight:900;font-size:28px;white-space:nowrap}',
    '.u2v .u2-h .track{height:28px;background:#F2F4F7;border-radius:14px;overflow:hidden}.u2v .u2-h .fill{height:100%;background:linear-gradient(90deg,#00A86B,#34D399);border-radius:14px}',
    '.u2v .u2-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}',
    '.u2v .u2-mini{background:#fff;border:1px solid #E4EAF3;border-radius:32px;min-height:180px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;box-shadow:0 10px 26px rgba(16,24,40,.055)}',
    '.u2v .u2-mini span{font-size:28px;font-weight:850;color:#667085}.u2v .u2-mini b{font-size:48px;font-weight:950;color:#101828;letter-spacing:-1.2px}',
    '.u2v .u2-btn{height:84px;padding:0 30px;border-radius:26px;border:0;background:#EEF2FF;color:#4338CA;font-size:31px;font-weight:950;white-space:nowrap}',
    '.u2v .u2-empty{padding:34px 28px;font-size:31px;font-weight:850;color:#98A2B3}',
    '.u2v .u2-sel{height:84px;border-radius:25px;border:2px solid #E1E7F0;background:#FAFBFF;font-size:31px;font-weight:900;padding:0 22px}'
  ].join('');
  document.head.appendChild(css);

  const won = n => Number(n || 0).toLocaleString('ko-KR') + '원';
  const man = n => (typeof fmtShort === 'function' ? fmtShort(n) : Math.round(Number(n || 0) / 10000) + '만');
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => { const d = new Date(Date.now() + 9 * 3600e3); return d.toISOString().slice(0, 10); };
  const days = (d) => { if (!d) return 0; const t = Date.parse(String(d).slice(0, 10) + 'T00:00:00+09:00'); return isNaN(t) ? 0 : Math.floor((Date.parse(today() + 'T00:00:00+09:00') - t) / 86400e3); };
  const PRICE_OPTS = [300000, 500000, 800000, 1000000], DAY_OPTS = [30, 45, 60, 90];
  // 12/5 (#124): 고가 장기재고 기준은 DB 설정 하나(used_t2_settings 'highage') — 월간 탭도 같은 값을 읽음
  let HIGH = { price: 500000, days: 30 };
  const cfg = () => Object.assign({ price: 500000, days: 30 }, HIGH);
  let draft=null,saving=false;
  /* 폰·PC 통계 공용. 모델명 맞추기(비교할 때만 씀, 저장된 이름은 그대로).
     괄호 메모·끝의 배터리 숫자·'갤럭시'·대소문자·띄어쓰기를 빼고, 용량은 따로 떼어 구분함.
     A15/A155, S24/S24FE/S24플러스처럼 글자가 다른 모델은 합치지 않음. */
  const text = v => String(v ?? '').trim();
  const CAP = '(64|128|256|512|1TB?|1024)';
  function nameParts(name) {
    const raw = text(name).toUpperCase().replace(/\s+/g,'');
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
  // 제조사 모델번호로 확실한 짝만. 통신사 이름으로만 나온 번호(A136·A156·A166)는 A13·A15·A16과 잇지 않음
  const CODES = {A136:'와이드6',A156:'버디3',A166:'버디4',A202:'진2',M156:'와이드7',M446:'점프3',S908:'S22울트라',S911:'S23',S916:'S23플러스',
    F731:'플립5',N981:'노트20',G977:'S105G',G160:'폴더2',Q520:'Q52'};
  const NAMES = Object.fromEntries(Object.entries(CODES).map(([code,name]) => [name,code]));
  function otherNames(base) {
    const pair = CODES[base] || NAMES[base];
    if (pair) return [pair];
    const m = base.match(/^(A\d\d)[56]$/);
    return m ? [m[1]] : /^A\d\d$/.test(base) ? [base+'5',base+'6'].filter(n => !CODES[n]) : [];
  }
  // 최근 30일에 판 모델마다 지금 재고와 비교(많이 판 순). done = 판매완료(반품 제외), stock = 재고중
  function restock(done, stock) {
    const end = today(), start = new Date(Date.parse(end) - 29 * 86400000).toISOString().slice(0, 10), sold = new Map();
    for (const x of done) { const d = text(x['판매일']), k = modelId(x); if (k && d >= start && d <= end) sold.set(k, [...(sold.get(k) || []), x]); }
    const have = stock.map(x => { const p = nameParts(x['모델명']); return { base: p.base, named: p.cap, cap: p.cap || text(x['용량']).toUpperCase() }; });
    return [...sold].map(([name, a]) => {
      const { base, cap } = nameParts(a[0]['모델명']), mine = have.filter(h => h.base === base);
      const left = mine.filter(h => cap ? h.cap === cap : !h.named).length, unsure = mine.filter(h => cap ? !h.cap : h.named).length;
      const alias = otherNames(base).map(n => [n, have.filter(h => h.base === n).length]).find(([, n]) => n);
      const note = left >= a.length ? '유지' : unsure ? '용량 확인 · ' + unsure + '대' : alias ? alias[0] + ' ' + alias[1] + '대 확인' : left ? '보충 검토' : '품절';
      return { name, sold: a.length, left, note };
    }).sort((a, b) => b.sold - a.sold || a.left - b.left);
  }
  function insights(items,stock){
    const end=today(),start=new Date(Date.parse(end)-29*86400000).toISOString().slice(0,10);
    const sales=items.filter(x=>x['판매상태']==='판매완료'&&!x._returned&&x['판매일']>=start&&x['판매일']<=end);
    const bands=ysBands.map(()=>[]);
    for(const x of sales){
      const v=Number(x['매입가']);const i=ysBands.findIndex(([l,h])=>v>=l*10000&&v<h*10000);
      if(i>=0)bands[i].push(x)
    }
    const rows=restock(sales,stock).map(r=>'<div class="u2-row"><span class="t">'+esc(r.name)+'</span><span>판매 '+r.sold+' · 재고 '+r.left+' · '+r.note+'</span></div>');
    return '<div class="u2-title">최근 30일 · 매입 참고</div><div class="u2-card"><div class="ys-panel">반품된 원판매 제외 · 재고가 판매량보다 적으면 보충 검토</div>'+(rows.slice(0,5).join('')||'판매 내역 없음')+
      (rows.length>5?'<details class="ys-extra"><summary>나머지 '+(rows.length-5)+'개 모델</summary>'+rows.slice(5).join('')+'</details>':'')+'</div>'+
      '<div class="u2-title">매입가별 판매 · 최근 30일</div><div class="u2-card"><div class="ys-panel">구간 시작 금액 포함 · 판매량 / 대당 마진 / 평균 보유일</div>'+
      bands.map((a,i)=>{
        const n=a.length,m=a.reduce((s,x)=>s+Number(x['판매가'])-Number(x['매입가']),0);
        const ds=a.map(x=>(Date.parse(x['판매일'])-Date.parse(x['입고일']))/86400000).filter(v=>Number.isFinite(v)&&v>=0);
        return '<div class="u2-row"><span>'+['10만 미만','10~20만','20~30만','30~50만','50만 이상'][i]+'</span><span>'+n+'대 / '+(n?won(Math.round(m/n)):'—')+' / '+(ds.length?Math.round(ds.reduce((s,v)=>s+v,0)/ds.length)+'일':'—')+'</span></div>'
      }).join('')+'</div>'
  }
  let STATS = null, open = {};

  async function getData() { await window.__USED2.load(false); return window.__USED2.data(); }
  async function getStats(force) { if (!STATS || force) { STATS = await window.__USED2.rpc('used_t2_stats', { p: { months: 6 } }); if (STATS && STATS.highage) HIGH = { price: Number(STATS.highage.price) || 500000, days: Number(STATS.highage.days) || 30 }; } return STATS; }
  function host(screenId) {
    const scr = document.getElementById(screenId); if (!scr) return null;
    let h = scr.querySelector(':scope > .u2v');
    if (!h) { h = document.createElement('div'); h.className = 'u2v'; scr.prepend(h); }
    [...scr.children].forEach(c => { if (c !== h) { c.classList.add('u2v-hidden'); c.style.setProperty('display', 'none', 'important'); } });
    return h;
  }
  function itemRow(x, right, sub) {
    return '<button class="u2-row" onclick="openDetail(\'' + encodeItem(x) + '\')"><span><div class="t">' + esc((x['브랜드'] || '') + ' ' + (x['모델명'] || '')) + '</div>' +
      (sub ? '<div class="s">' + esc(sub) + '</div>' : '') + '</span><span class="r">' + right + '</span></button>';
  }
  function mirrorState(st) {
    let m = null; try { m = st.mirror ? JSON.parse(st.mirror) : null; } catch (e) {}
    const h = Number(new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 13));
    if (!m) return { label: '확인 안 됨', cls: 'amber' };
    if (m.ok === false) return { label: '실패', cls: 'red', m };
    const age = (Date.now() - Date.parse(m.at)) / 60000;
    if (h >= 2 && h < 7) return { label: '새벽 쉼', cls: '', m };
    // 12/8: 거울이 5분 간격이라 마지막 성공 10분 넘거나, 미반영 기록이 있는데 8분 넘게 못 따라올 때만 지연
    if (age > 10 || (Number(st.last_event_id || 0) > Number(m.last || 0) && age > 8)) return { label: '지연', cls: 'amber', m };
    return { label: '정상', cls: 'green', m };
  }
  const hm = iso => { if (!iso) return '-'; const d = new Date(Date.parse(iso) + 9 * 3600e3).toISOString(); return d.slice(5, 10).replace('-', '/') + ' ' + d.slice(11, 16); };

  // ───────── 통계 ─────────
  async function renderStats(force) {
    const h = host('screen-stats'); if (!h) return;
    if (!h.innerHTML) h.innerHTML = '<div class="u2-empty">불러오는 중</div>';
    let S, D;
    try { [S, D] = await Promise.all([getStats(force), getData()]); } catch (e) { h.innerHTML = '<div class="u2-empty">불러오지 못했습니다: ' + esc(e.message) + '</div>'; return; }
    const mons = S.months || [], cur = mons[mons.length - 1] || {};
    const items = D.items || [], stock = items.filter(x => String(x['판매상태'] || '재고중') === '재고중');
    const c = draft||cfg();
    const high = stock.filter(x => Number(x['매입가'] || 0) >= c.price && days(x['입고일']) >= c.days).sort((a, b) => days(b['입고일']) - days(a['입고일']));
    const ym = String(cur.month || today().slice(0, 7));
    const rets = (D.returns || []).filter(t => String(t.return_date || '').slice(0, 7) === ym);
    const noCap = stock.filter(x => !String(x['용량'] || '').trim()), zeroBuy = stock.filter(x => !Number(x['매입가'] || 0));
    const ms = mirrorState(S.status || {});
    const maxV = Math.max(1, ...mons.map(m => Math.abs(Number(m.total_income_after_returns || 0))));
    const top = S.top5 || [], topMax = Math.max(1, ...top.map(t => t.cnt));
    const inc = Number(cur.total_income_after_returns || 0);
    let html = '';
    html += '<div class="u2-title">' + Number(ym.slice(5, 7)) + '월 <small>오늘 ' + (S.today ? S.today.sold_count : 0) + '대 · 마진 ' + won(S.today ? S.today.net_margin : 0) + '</small></div>';
    html += '<div class="u2-kpis"><div class="u2-kpi blue"><span>판매</span><b>' + (cur.sold_count || 0) + '대</b></div>' +
      '<div class="u2-kpi"><span>판매금액</span><b>' + man(cur.sold_amount) + '</b></div>' +
      '<div class="u2-kpi ' + (inc===0?'zero':inc>0?'green':'red') + '"><span>합계마진</span><b>' + man(inc) + '</b></div></div>';
    html += '<div class="u2-card" style="margin-top:14px"><div class="u2-line"><span>기기마진 <b>' + won(cur.net_margin) + '</b></span>' +
      (Number(cur.return_count || 0) ? '<span>반품 ' + cur.return_count + '건 <b>' + ysSigned(-Number(cur.return_recovered || 0)) + '</b></span>' : '') +
      '<span>매입 ' + (cur.buy_count || 0) + '대 <b>' + won(cur.buy_amount) + '</b></span></div></div>';
    html+=insights(items,stock);
    const fix = [];
    if(noCap.length)html+='<details class="ys-extra"><summary>선택 정보 · 용량 미입력 보기</summary>'+noCap.map(x=>itemRow(x,won(x['매입가']),x['입고일'])).join('')+'</details>';
    if (zeroBuy.length) fix.push(['매입가 0원', zeroBuy.length + '대', 'red', 'zero']);
    if (ms.cls === 'red' || ms.cls === 'amber') fix.push(['구글시트 동기화 ' + ms.label, hm(ms.m && ms.m.at), ms.cls, '']);
    if (fix.length) {
      html += '<div class="u2-title">손볼 것</div><div class="u2-card">' + fix.map(f => '<button class="u2-row" data-open="' + f[3] + '"><span class="t">' + f[0] + '</span><span class="r"><span class="u2-badge ' + f[2] + '">' + f[1] + '</span></span></button>' +
        (open[f[3]] ? (f[3] === 'cap' ? noCap : zeroBuy).map(x => itemRow(x, won(x['매입가']), x['입고일'])).join('') : '')).join('') + '</div>';
    }
    // 고가 장기재고
    html += '<div class="u2-title">고가 재고 · 공유 기준</div><div class="u2-card"><div class="u2-chips"><button class="u2-chip" data-k="price">' + (c.price / 10000) + '만↑</button><button class="u2-chip" data-k="days">' + c.days + '일↑</button></div>' +
      (draft?'<div class="ys-panel">미리보기 · 저장 시 월간 앱에도 반영됩니다.<button id="ys-commit">기준 저장</button><button id="ys-undo">취소</button></div>':'')+
      '<button class="u2-row" data-open="high"><span class="t">' + high.length + '대</span><span class="r">' + won(high.reduce((a, x) => a + Number(x['매입가'] || 0), 0)) + '</span></button>' +
      (open.high ? high.map(x => itemRow(x, won(x['매입가']), days(x['입고일']) + '일')).join('') : '') + '</div>';
    // 반품·교환
    if (rets.length) {
      html += '<div class="u2-title">반품·교환</div><div class="u2-card"><button class="u2-row" data-open="ret"><span class="t">' + rets.length + '건</span><span class="r">' + ysSigned(-rets.reduce((a, t) => a + Number(t.recovered || 0), 0)) + '</span></button>' +
        (open.ret ? rets.map(t => { const x = items.find(i => String(i['관리번호']).toUpperCase() === String(t.manage_id).toUpperCase()) || {}; return '<div class="u2-row"><span><div class="t">' + esc((x['모델명'] || t.manage_id) + ' · ' + t.kind) + '</div><div class="s">판매 ' + esc(t.orig_sold_date || '') + ' → ' + esc(t.return_date) + '</div></span><span class="r">' + ysSigned(-Number(t.recovered || 0)) + '</span></div>'; }).join('') : '') + '</div>';
    }
    // 6개월 막대
    html += '<div class="u2-title">6개월 <small>반품 뺀 중고수익 · 판매 대수</small></div><div class="u2-card"><div class="u2-bars">' + mons.map(m => {
      const v = Number(m.total_income_after_returns || 0); const pct = Math.max(2, Math.round(Math.abs(v) / maxV * 100));
      return '<div class="u2-bar' + (m.source === 'past' ? ' past' : '') + '"><div class="v">' + man(v) + '</div><div class="b" style="height:calc((100% - 158px)*' + pct / 100 + ')"></div><div class="m">' + Number(String(m.month).slice(5, 7)) + '월</div><div class="c">' + (m.sold_count || 0) + '대</div></div>';
    }).join('') + '</div></div>';
    // TOP5
    html += '<div class="u2-title">90일 많이 판 모델</div><div class="u2-card">' + (top.length ? top.map(t => '<div class="u2-h"><div class="n">' + esc(t.model) + '<span>' + t.cnt + '대 · 평균 ' + won(t.avg_margin) + '</span></div><div class="track"><div class="fill" style="width:' + Math.round(t.cnt / topMax * 100) + '%"></div></div></div>').join('') : '<div class="u2-empty">없음</div>') + '</div>';
    h.innerHTML = html;
    h.querySelectorAll('[data-open]').forEach(b => { if (!b.dataset.open) return; b.onclick = () => { open[b.dataset.open] = !open[b.dataset.open]; renderStats(false); }; });
    h.querySelectorAll('.u2-chip').forEach(b => b.onclick = () => { if(saving)return;const cc = {...(draft||cfg())}; if (b.dataset.k === 'price') cc.price = PRICE_OPTS[(PRICE_OPTS.indexOf(cc.price) + 1) % PRICE_OPTS.length]; else cc.days = DAY_OPTS[(DAY_OPTS.indexOf(cc.days) + 1) % DAY_OPTS.length]; draft=cc; renderStats(false); });
    if(draft){
      h.querySelector('#ys-undo').onclick=()=>{if(!saving){draft=null;renderStats(false)}};
      h.querySelector('#ys-commit').onclick=async()=>{
        if(saving)return;saving=true;
        try{const r=await window.__USED2.rpc('used_t2_set_highage',{p_price:draft.price,p_days:draft.days});HIGH=r;S.highage=r;draft=null;renderStats(false)}
        catch{showToast('기준 저장 실패 · 기존 기준이 유지됩니다.')}
        finally{saving=false}
      }
    }
  }

  // ───────── 관리 ─────────
  async function renderAdmin(force) {
    const h = host('screen-all'); if (!h) return;
    if (!h.innerHTML) h.innerHTML = '<div class="u2-empty">불러오는 중</div>';
    let S, D;
    try { [S, D] = await Promise.all([getStats(force), getData()]); } catch (e) { h.innerHTML = '<div class="u2-empty">불러오지 못했습니다: ' + esc(e.message) + '</div>'; return; }
    const st = S.status || {}, ms = mirrorState(st);
    let bk = null; try { bk = st.backup ? JSON.parse(st.backup) : null; } catch (e) {}
    const items = D.items || [];
    const by = {}; items.forEach(x => { const k = String(x['판매상태'] || '재고중'); by[k] = (by[k] || 0) + 1; });
    const order = ['재고중', '판매완료', '매입취소', '숨김', '반품', '보류', '폐기'];
    const cancel = items.filter(x => x['판매상태'] === '매입취소'), hidden = items.filter(x => x['판매상태'] === '숨김');
    const rets = (D.returns || []).slice().sort((a, b) => Number(b.id) - Number(a.id));
    let html = '<div class="u2-title">상태</div><div class="u2-card">' +
      '<div class="u2-row"><span class="t">마지막 저장</span><span class="r">' + hm(st.last_saved_at) + '</span></div>' +
      '<div class="u2-row"><span class="t">구글시트 동기화</span><span class="r"><span class="u2-badge ' + ms.cls + '">' + ms.label + '</span>' + (ms.m ? hm(ms.m.at) : '') + '</span></div>' +
      '<div class="u2-row"><span class="t">데이터 백업</span><span class="r">' + (bk ? hm(bk.at) : '-') + '</span></div></div>';
    html += '<div class="u2-title">재고 상태별 현황</div><div class="u2-grid">' + order.filter(k => by[k] || k === '재고중' || k === '판매완료').map(k => '<div class="u2-mini"><span>' + k + '</span><b>' + (by[k] || 0) + '</b></div>').join('') + '</div>';
    const sect = (key, title, list, rowFn) => '<div class="u2-title">' + title + '</div><div class="u2-card"><button class="u2-row" data-open="' + key + '"><span class="t">' + list.length + '건</span><span class="r">' + (open[key] ? '접기' : '보기') + '</span></button>' + (open[key] ? list.slice(0, 100).map(rowFn).join('') : '') + '</div>';
    html += sect('a-ret', '반품·교환', rets, t => { const x = items.find(i => String(i['관리번호']).toUpperCase() === String(t.manage_id).toUpperCase()) || {}; return '<div class="u2-row"><span><div class="t">' + esc((x['모델명'] || t.manage_id) + ' · ' + t.kind) + '</div><div class="s">판매 ' + esc(t.orig_sold_date || '') + ' ' + won(t.sold_price) + ' → ' + esc(t.return_date) + '</div></span><span class="r">' + ysSigned(-Number(t.recovered || 0)) + '</span></div>'; });
    const restoreRow = x => '<div class="u2-row"><span onclick="openDetail(\'' + encodeItem(x) + '\')"><div class="t">' + esc((x['브랜드'] || '') + ' ' + (x['모델명'] || '')) + '</div><div class="s">' + esc(x['입고일'] || '') + ' · ' + won(x['매입가']) + '</div></span><span class="r"><button class="u2-btn" data-restore="' + esc(x['관리번호']) + '">재고복구</button></span></div>';
    html += sect('a-cancel', '매입취소', cancel, restoreRow);
    html += sect('a-hidden', '숨김', hidden, restoreRow);
    if (document.documentElement.classList.contains('ys-wide')) {
      const st0 = items.filter(x => String(x['판매상태'] || '재고중') === '재고중'), infoRow = x => itemRow(x, won(x['매입가']), x['입고일']);
      const zero = st0.filter(x => !Number(x['매입가'] || 0)), cap = st0.filter(x => !String(x['용량'] || '').trim());
      if (zero.length) html += sect('a-zero', '매입가 0원', zero, infoRow);
      if (cap.length) html += sect('a-cap', '용량 미입력', cap, infoRow);
    }
    const months = []; for (let i = 0; i < 12; i++) { const d = new Date(Date.now() + 9 * 3600e3); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i); months.push(d.toISOString().slice(0, 7)); }
    html += '<div class="u2-title">월별 내역 다운로드</div><div class="u2-card"><div class="u2-row"><select class="u2-sel" id="u2-csv-m">' + months.map(m => '<option>' + m + '</option>').join('') + '</select><button class="u2-btn" id="u2-csv">내려받기</button></div></div>';
    h.innerHTML = html;
    h.querySelectorAll('[data-open]').forEach(b => b.onclick = () => { open[b.dataset.open] = !open[b.dataset.open]; renderAdmin(false); });
    h.querySelectorAll('[data-restore]').forEach(b => b.onclick = async (ev) => {
      ev.stopPropagation();
      const x = items.find(i => i['관리번호'] === b.dataset.restore); if (!x) return;
      if (!confirm((x['모델명'] || '') + ' 재고로 되돌릴까요?')) return;
      // 12-30 UX 점검 9번: 다른 저장처럼 버튼 잠그고 '재고 복구 중' 잠금 화면 (두 번 누름·저장 중 다른 조작 막음)
      const ysLocked = typeof beginAction === 'function';
      if (ysLocked && !beginAction('adminRestore', '재고 복구 중', b)) return;
      try {
        // 지금 상태(매입취소·숨김)를 같이 보내서 두 번 복구·다른 창 변경을 막음(DB expected_status)
        try { currentItem = Object.assign({}, x); } catch (e) { try { window.currentItem = Object.assign({}, x); } catch (e2) {} }
        const json = await gsRun('appRestoreStatus', x._rowNum, '재고중', { expectedManageId: x['관리번호'] });
        if (!json || json.status !== 'success') throw new Error((json && json.message) || '재고복구 실패');
        await refreshInitialAfterMutation('재고복구 완료', json); STATS = null; renderAdmin(true);
      } catch (e) { if (typeof handleError === 'function') handleError('재고복구 실패', e); else alert(e.message); }
      finally { if (ysLocked) endAction('adminRestore', b); }
    });
    const csvBtn = h.querySelector('#u2-csv'); if (csvBtn) csvBtn.onclick = () => downloadCsv(h.querySelector('#u2-csv-m').value, D);
  }

  function downloadCsv(ym, D) {
    const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['구분', '날짜', '관리번호', '브랜드', '모델명', '용량', '매입가', '판매가', '마진', '판매처', '결제방식', '메모']];
    (D.items || []).forEach(x => {
      if (String(x['입고일'] || '').slice(0, 7) === ym && !['매입취소'].includes(x['판매상태'])) rows.push(['매입', x['입고일'], x['관리번호'], x['브랜드'], x['모델명'], x['용량'], x['매입가'], '', '', x['매입처'], '', x['메모']]);
      if (x['판매상태'] === '판매완료' && String(x['판매일'] || '').slice(0, 7) === ym) rows.push(['판매', x['판매일'], x['관리번호'], x['브랜드'], x['모델명'], x['용량'], x['매입가'], x['판매가'], Number(x['판매가'] || 0) - Number(x['매입가'] || 0), x['판매처'], x['결제방식'], x['메모']]);
    });
    (D.returns || []).forEach(t => {
      if (String(t.orig_sold_date || '').slice(0, 7) === ym) rows.push(['판매(반품됨)', t.orig_sold_date, t.manage_id, '', '', '', t.buy_price, t.sold_price, Number(t.sold_price || 0) - Number(t.buy_price || 0), t.sold_to, t.pay_method, t.kind + ' ' + t.return_date]);
      if (String(t.return_date || '').slice(0, 7) === ym) rows.push([t.kind === '교환' ? '교환 환수' : '반품 환수', t.return_date, t.manage_id, '', '', '', '', '', -Number(t.recovered || 0), '', '', '원래 판매 ' + (t.orig_sold_date || '')]);
    });
    (D.cash || []).forEach(c => { if (String(c['날짜'] || '').slice(0, 7) === ym && String(c['상태'] || '정상') === '정상') rows.push(['현금성', c['날짜'], c['ID'], '', c['분류'], c['내용'], '', c['금액'], c['금액'], '', c['결제방식'], c['메모']]); });
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '중고_' + ym + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }

  // 화면 연결: 통계 탭 = loadPastStatsData 대신, 관리 탭 = switchTab('all') 뒤
  window.loadPastStatsData = function (force) { renderStats(!!force); };
  const origSwitch = window.switchTab;
  if (typeof origSwitch === 'function') window.switchTab = function (tab) {
    let r; try { r = origSwitch.apply(this, arguments); } catch (e) { console.warn('[u2 switchTab]', e); }
    if (tab === 'all') renderAdmin(true);
    return r;
  };
  // 통계·관리 탭 이름은 그대로
  // 12/5 (#124): 관리번호로 상세 바로 열기 — https://yesmobile-roos0200.github.io/yes-used-app/?item=YS-... (월간 탭 고가 재고 줄에서 연결)
  (function openItemFromUrl() {
    let id = ''; try { id = String(new URLSearchParams(location.search).get('item') || '').trim().toUpperCase(); } catch (e) {}
    if (!id) return;
    let tries = 0;
    const timer = setInterval(async () => {
      tries++;
      try {
        const D = window.__USED2 && window.__USED2.data();
        const ready = D && D.items && D.items.length && typeof openDetail === 'function' && typeof allData !== 'undefined' && allData.length;
        if (!ready) { if (tries > 60) clearInterval(timer); return; }
        clearInterval(timer);
        const x = D.items.find(i => String(i['관리번호'] || '').toUpperCase() === id);
        if (!x) { if (typeof showToast === 'function') showToast('기기를 찾지 못했습니다: ' + id); return; }
        openDetail(encodeItem(x));
        try { history.replaceState(null, '', location.pathname); } catch (e) {}
      } catch (e) { clearInterval(timer); console.warn('[u2 item]', e); }
    }, 500);
  })();
  // PC 통계 화면(report-desktop.js)이 같은 기준값·같은 저장을 쓰도록 내보냄
  async function saveHigh(price, days) {
    const r = await window.__USED2.rpc('used_t2_set_highage', { p_price: price, p_days: days });
    HIGH = r; if (STATS) STATS.highage = r; draft = null;
    return cfg();
  }
  window.__USED2_STATS = { renderStats, renderAdmin, downloadCsv, getStats, getData, cfg, saveHigh, nameParts, modelId, otherNames, restock, PRICE_OPTS, DAY_OPTS };
})();
