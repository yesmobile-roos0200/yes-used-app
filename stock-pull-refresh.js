/* 12/14 종훈 요청: 재고 화면 맨 위에서 아래로 당기면 재고 새로고침 (재고 탭만).
   폰 브라우저 기본 당김 새로고침은 이미 꺼져 있음(body overflow hidden + overscroll none) → 겹치지 않음.
   새로고침은 헤더 ↻ 버튼과 같은 window.loadData()를 부름 → used2-adapter 연결·중복 방지 그대로.
   12/14 추가: 위 YES STOCK 로고 누르면 재고 화면으로 가서 맨 위로 올리고 같은 loadData()로 새로고침.
   되돌리기 = 이 파일과 index.html 맨 아래 script 한 줄 삭제 */
(function(){
  var TRIGGER = 120;   // 980px 고정 화면 기준(손가락 약 100px 당김)
  var MAX = 170;
  var box, ind, txt, startX = 0, startY = 0, pull = 0;
  var tracking = false, decided = false, armed = false, busy = false;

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
      '#yp-pull-ind.is-armed .yp-pull-ic{transform:rotate(180deg)}' +
      '#yp-pull-ind.is-busy .yp-pull-ic{animation:ypPullSpin .8s linear infinite}' +
      '@keyframes ypPullSpin{to{transform:rotate(360deg)}}';
    document.head.appendChild(st);
    ind = document.createElement('div');
    ind.id = 'yp-pull-ind';
    ind.setAttribute('aria-hidden', 'true');
    ind.innerHTML = '<span class="yp-pull-ic">↓</span><span class="yp-pull-txt">당겨서 새로고침</span>';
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
    ind.classList.remove('is-armed', 'is-busy');
  }
  function setArmed(on){
    armed = on;
    ensureInd();
    ind.classList.toggle('is-armed', on);
    ind.querySelector('.yp-pull-ic').textContent = '↓';
    txt.textContent = on ? '놓으면 새로고침' : '당겨서 새로고침';
  }

  function onStart(e){
    tracking = false; decided = false; pull = 0;
    if(busy || !stockActive() || blocked() || !e.touches || e.touches.length !== 1) return;
    if(box.scrollTop > 0) return;
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    tracking = true;
  }
  function onMove(e){
    if(!tracking || !e.touches || !e.touches.length) return;
    var dx = e.touches[0].clientX - startX;
    var dy = e.touches[0].clientY - startY;
    if(!decided){
      if(Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if(Math.abs(dx) > Math.abs(dy) || dy < 0){ tracking = false; return; } // 칩 가로 스크롤·위로 스크롤은 무시
      decided = true;
    }
    if(box.scrollTop > 0 || dy <= 0){ pull = 0; setArmed(false); hide(); return; }
    pull = Math.min(MAX, dy * 0.5);
    show(pull);
    if((pull >= TRIGGER) !== armed) setArmed(pull >= TRIGGER);
  }
  function onEnd(){
    if(!tracking) return;
    tracking = false;
    if(!armed){ hide(); return; }
    armed = false;
    refreshNow();
  }
  function refreshNow(){
    if(busy) return;
    if(typeof window.loadData !== 'function'){ hide(); return; }
    busy = true;
    ensureInd();
    ind.classList.remove('is-armed');
    ind.classList.add('is-busy');
    ind.querySelector('.yp-pull-ic').textContent = '↻';
    txt.textContent = '새로고침 중';
    show(TRIGGER);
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
    if(!box || box.dataset.ypPullRefresh === '1') return;
    box.dataset.ypPullRefresh = '1';
    box.addEventListener('touchstart', onStart, { passive: true });
    box.addEventListener('touchmove', onMove, { passive: true });
    box.addEventListener('touchend', onEnd, { passive: true });
    box.addEventListener('touchcancel', function(){ tracking = false; armed = false; hide(); }, { passive: true });
  }
  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install);
  else install();
})();
