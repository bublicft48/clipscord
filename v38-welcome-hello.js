(function () {
  var phrase = 'Вас вітає Clipscord';
  var authPending = false;
  var lastUid = '';

  function injectCss() {
    if (document.getElementById('v38Css')) return;
    var st = document.createElement('style');
    st.id = 'v38Css';
    st.textContent =
      '#v38HelloOverlay { position:fixed; inset:0; z-index:200000; pointer-events:none; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; background:radial-gradient(circle at 50% 42%, #181c2e 0%, #090b11 76%); color:#f8fafc; opacity:0; transition:opacity 0.55s cubic-bezier(0.16, 1, 0.3, 1), transform 0.65s cubic-bezier(0.16, 1, 0.3, 1); }' +
      '#v38HelloOverlay.show { opacity:1; }' +
      '#v38HelloOverlay.hide { opacity:0; transform:scale(1.05); pointer-events:none; }' +
      '#v38Ribbon { width:260px; height:52px; }' +
      '#v38Ribbon path { fill:none; stroke:url(#v38Grad); stroke-width:4.2; stroke-linecap:round; stroke-dasharray:420; stroke-dashoffset:420; animation:v38Draw 1.5s cubic-bezier(0.22, 1, 0.36, 1) forwards; }' +
      '@keyframes v38Draw { to { stroke-dashoffset:0; } }' +
      '#v38Title { font-size:clamp(28px, 4.4vw, 52px); font-weight:700; letter-spacing:-0.02em; text-align:center; padding:0 24px; min-height:1.25em; }' +
      '.v38-ch { display:inline-block; opacity:0; transform:translateY(16px) scale(0.92); animation:v38Char 0.48s cubic-bezier(0.16, 1, 0.3, 1) forwards; }' +
      '@keyframes v38Char { to { opacity:1; transform:translateY(0) scale(1); } }' +
      '#v38Sub { font-size:15px; color:#94a3b8; opacity:0; transform:translateY(8px); transition:opacity 0.5s ease, transform 0.5s ease; }' +
      '#v38Sub.in { opacity:1; transform:translateY(0); }';
    document.head.appendChild(st);
  }

  function getUserLabel() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.displayName || currentUser.username || currentUser.nick || currentUser.email || '').trim();
    }
    return '';
  }

  function showWelcome(customName) {
    injectCss();
    var prev = document.getElementById('v38HelloOverlay');
    if (prev) prev.remove();

    var ov = document.createElement('div');
    ov.id = 'v38HelloOverlay';
    ov.innerHTML =
      '<svg id="v38Ribbon" viewBox="0 0 280 56">' +
        '<defs><linearGradient id="v38Grad" x1="0%" y1="0%" x2="100%" y2="0%">' +
          '<stop offset="0%" stop-color="#818cf8"/>' +
          '<stop offset="50%" stop-color="#38bdf8"/>' +
          '<stop offset="100%" stop-color="#f8fafc"/>' +
        '</linearGradient></defs>' +
        '<path d="M16 36 C44 6, 68 50, 98 24 C126 2, 152 48, 184 22 C210 6, 232 42, 264 18"/>' +
      '</svg>' +
      '<div id="v38Title"></div>' +
      '<div id="v38Sub"></div>';
    document.body.appendChild(ov);

    var title = ov.querySelector('#v38Title');
    for (var i = 0; i < phrase.length; i++) {
      var sp = document.createElement('span');
      sp.className = 'v38-ch';
      sp.textContent = phrase[i] === ' ' ? '\u00A0' : phrase[i];
      sp.style.animationDelay = (0.18 + i * 0.055).toFixed(3) + 's';
      title.appendChild(sp);
    }

    var sub = ov.querySelector('#v38Sub');
    var name = (customName || getUserLabel()).trim();
    sub.textContent = name ? ('Раді бачити, ' + name) : 'Усе готово до спілкування';

    requestAnimationFrame(function () { ov.classList.add('show'); });
    setTimeout(function () { sub.classList.add('in'); }, 1150);
    setTimeout(function () {
      ov.classList.add('hide');
      setTimeout(function () { ov.remove(); }, 650);
    }, 3150);
  }

  window.v38ShowWelcome = showWelcome;

  document.addEventListener('submit', function (e) {
    if (e.target && e.target.closest('#authScreen, [id*="auth" i], [id*="login" i], [id*="register" i]')) {
      authPending = true;
    }
  }, true);

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var t = (b.textContent || '').trim();
    if (/увійти|зареєструвати|створити акаунт|реєстрація|логін/i.test(t)) {
      authPending = true;
    }
  }, true);

  setInterval(function () {
    var authEl = document.getElementById('authScreen');
    var authOpen = authEl && getComputedStyle(authEl).display !== 'none';
    if (authOpen) {
      authPending = true;
      return;
    }
    var app = document.getElementById('appShell');
    var appOpen = app && getComputedStyle(app).display !== 'none';
    if (!appOpen) return;
    var uid = String((typeof currentUser !== 'undefined' && currentUser && (currentUser.uid || currentUser.email || currentUser.username)) || '');
    if (!uid) return;
    var seen = localStorage.getItem('v38_seen_uid') || '';
    if (authPending || (seen && seen !== uid)) {
      authPending = false;
      localStorage.setItem('v38_seen_uid', uid);
      showWelcome();
    } else if (!seen) {
      localStorage.setItem('v38_seen_uid', uid);
    }
  }, 450);
})();