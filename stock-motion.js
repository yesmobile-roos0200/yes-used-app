/* 현재 재고와 이달 판매의 변화. 현재 탭에서 처음 받은 확정 수량만 메모리에 둔다. */
(() => {
  'use strict';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const id = key => document.getElementById(key);
  let base, prev, cache;
  function play(el,frames) {
    if (el?.animate && !reduced.matches && !document.hidden && el.getClientRects().length)
      el.animate(frames,{duration:360,easing:'cubic-bezier(.2,.7,.2,1)'});
  }
  // 판매 원장과 동일하게 반품 전 원판매는 판매일에 한 번 집계한다.
  function week(data,day,stamp) {
    if (cache?.stamp===stamp && cache.day===day) return cache;
    const end=Date.parse(day+'T00:00:00Z');
    const days=Array.from({length:7},(_,i)=>new Date(end-(6-i)*86400000).toISOString().slice(0,10));
    const counts=days.map(()=>0);
    function add(date) {
      const pos=days.indexOf(String(date||'').slice(0,10));
      if (pos>=0) counts[pos]++;
    }
    for (const item of data.items) if (item['판매상태']==='판매완료') add(item['판매일']);
    for (const ret of data.returns||[]) add(ret.orig_sold_date);
    cache={stamp,day,days,counts,key:counts.join('/'),total:counts.reduce((sum,n)=>sum+n,0)};
    return cache;
  }
  function delta(node,change,animate) {
    if (!change || !node) return;
    const tag=document.createElement('em');
    tag.className='ys-change'+(change<0?' less':'');
    tag.textContent=(change>0?'+':'−')+Math.abs(change);
    tag.title='오늘 이 탭에서 처음 조회한 수량 대비 '+Math.abs(change)+'대 '+(change>0?'증가':'감소');
    tag.setAttribute('aria-label',tag.title);
    node.after(tag);
    if (animate) play(tag,[{opacity:.35,transform:'scale(.82)'},{transform:'scale(1.1)',offset:.55},{opacity:1,transform:'scale(1)'}]);
  }
  function trend(host,stats,animate){
    if(!host)return;
    const {counts,days,total}=stats;
    const peak=Math.max(1,...counts);
    const y=n=>24-Math.round(n*20/peak);
    const points=counts.map((n,i)=>(4+i*14)+','+y(n)).join(' ');
    const line=document.createElement('div');
    line.className='ys-spark';
    line.setAttribute('role','img');
    line.title='최근 7일 판매 · '+days.map((d,i)=>d.slice(5).replace('-','/')+' '+counts[i]+'대').join(' · ');
    line.setAttribute('aria-label',line.title);
    line.innerHTML=`<svg viewBox="0 0 92 28" aria-hidden="true">
      <path d="M4 24H88" stroke="#c9d8e1"/>
      <polyline points="${points}" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" fill="none" pathLength="100"/>
      <circle cx="88" cy="${y(counts[6])}" r="3" fill="currentColor"/></svg>
      <span>최근 7일 ${total}대</span>`;
    host.appendChild(line);
    if (animate) play(line.querySelector('polyline'),[{strokeDasharray:'0 100'},{strokeDasharray:'100 100'}]);
  }
  window.ysStockMotion=({all,sold,filtered,day,desktop,syncing})=>{
    const mini=id('stock-mini-summary');
    const panel=id('yd-stock');
    for(const wrapper of [mini,panel]) wrapper?.querySelectorAll('.ys-change,.ys-spark').forEach(el=>el.remove());
    const db=window.__USED2;
    if(syncing || !db?.syncAt?.() || !Number.isInteger(sold))return;
    const data=db.data();
    if(!Array.isArray(data?.items))return;
    const stats=week(data,day,db.syncAt());
    if(base?.day!==day) {base={day,all,sold};prev=null;}
    const inventory=desktop?id('yd-count'):mini?.querySelector('div:first-child b');
    const sales=desktop?id('yd-sales'):mini?.querySelector('div:nth-child(3) b');
    if (!filtered) delta(inventory,all-base.all,prev && prev.all!==all);
    delta(sales,sold-base.sold,prev && prev.sold!==sold);
    trend(desktop?id('yd-month'):sales?.parentElement,stats,prev && prev.key!==stats.key);
    prev={all,sold,key:stats.key};
  };
})();
