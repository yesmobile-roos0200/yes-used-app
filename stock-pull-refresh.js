/* YES STOCK: 재고 새로고침은 로고 클릭 또는 키보드로만 실행. */
(function(){
  var box, ind, txt, busy = false;

  function stockActive(){
    var s = document.getElementById('screen-stock');
    return !!(s && s.classList.contains('active'));
  }
  function blocked(){
    return !!document.querySelector('.modal-overlay.open, .yp-choice-picker.open, .yp-choice-picker.show');
  }
  function headerBottom(){
    var h = document.querySelector('.app-header');
    return h ? Math.round(h.getBoundingClientRect().bottom) : 0;
  }
  function ensureInd(){
    if(ind) return;
    var st = document.createElement('style');
    st.id = 'stock-pull-refresh-style';
    st.textContent =
      '#yp-pull-ind{position:fixed;left:50%;z-index:340;display:flex;align-items:center;gap:14px;padding:16px 30px;border-radius:999px;background:#fff;border:2px solid #ffd3b4;box-shadow:0 10px 30px rgba(1,17,60,.12);color:#01113c;font-size:26px;font-weight:800;opacity:0;pointer-events:none;transform:translate(-50%,-140%);transition:opacity .15s}' +
      '#yp-pull-ind .yp-pull-ic{display:inline-block;width:34px;height:34px;line-height:34px;text-align:center;font-size:32px;color:#ff761d;transition:transform .12s}' +
      '#yp-pull-ind.is-busy .yp-pull-ic{animation:ypPullSpin .8s linear infinite}' +
      '@keyframes ypPullSpin{to{transform:rotate(360deg)}}';
    document.head.appendChild(st);
    ind = document.createElement('div');
    ind.id = 'yp-pull-ind';
    ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = '<span class="yp-pull-ic">↻</span><span class="yp-pull-txt">새로고침 중</span>';
    txt = ind.querySelector('.yp-pull-txt');
    document.body.appendChild(ind);
  }
  function show(p){
    ensureInd();
    ind.style.top = (headerBottom() + 12) + 'px';
    ind.style.transition = 'opacity .15s';
    ind.style.opacity = String(Math.min(1, p / 50));
    ind.style.transform = 'translate(-50%,' + Math.round(p - 70) + 'px)';
  }
  function hide(){
    if(!ind) return;
    ind.style.transition = 'opacity .2s, transform .2s';
    ind.style.opacity = '0';
    ind.style.transform = 'translate(-50%,-140%)';
  }
  function refreshNow(){
    if(busy) return;
    if(typeof window.loadData !== 'function'){ hide(); return; }
    busy = true;
    ensureInd();
    ind.classList.add('is-busy');
    ind.querySelector('.yp-pull-ic').textContent = '↻';
    txt.textContent = '새로고침 중';
    show(120);
    Promise.resolve()
      .then(function(){ return window.loadData(); })
      .catch(function(){})
      .then(function(){ busy = false; hide(); });
  }

  // 로고 누르면: 재고 탭으로 이동 → 맨 위로 → 새로고침
  function onLogo(e){
    if(e && e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
    if(e && e.preventDefault) e.preventDefault();
    if(blocked()) return;
    if(!stockActive() && typeof window.switchTab === 'function'){
      try { window.switchTab('stock'); } catch(err){ console.warn('[logo switchTab]', err); }
    }
    if(box) box.scrollTop = 0;
    refreshNow();
  }
  function installLogo(){
    var logo = document.querySelector('.app-header .brand-title');
    if(!logo || logo.dataset.ypLogoRefresh === '1') return;
    logo.dataset.ypLogoRefresh = '1';
    logo.setAttribute('role', 'button');
    logo.setAttribute('tabindex', '0');
    logo.setAttribute('aria-label', 'YES STOCK 재고 화면으로 가서 새로고침');
    logo.style.cursor = 'pointer';
    logo.addEventListener('click', onLogo);
    logo.addEventListener('keydown', onLogo);
  }

  function install(){
    installLogo();
    box = document.querySelector('.app-content');
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
