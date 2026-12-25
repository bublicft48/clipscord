(function () {
  var isSplash = /splash\.html$/i.test(location.pathname || '');
  function mount(host) {
    if (!host || document.getElementById('v30SplashWrap')) return;
    if (localStorage.getItem('v28_winter_theme') === '1') {
      document.body.classList.add('v28-winter');
    }
    var wrap = document.createElement('div');
    wrap.id = 'v30SplashWrap';
    wrap.innerHTML =
      '<div id="v30LogoStage">' +
        '<div id="v30Halo"></div>' +
        '<img id="v30LogoImg" src="icon.ico" alt="Clipscord">' +
      '</div>' +
      '<svg id="v30DrawLine" viewBox="0 0 180 24">' +
        '<path d="M12 15 C34 4, 52 22, 74 12 C96 2, 114 21, 136 11 C150 6, 160 14, 168 12"/>' +
      '</svg>' +
      '<div id="v30SplashBar"></div>';
    host.innerHTML = '';
    host.appendChild(wrap);
  }
  window.addEventListener('DOMContentLoaded', function () {
    if (isSplash) {
      document.body.id = 'splashScreen';
      mount(document.body);
      return;
    }
    var sp = document.getElementById('splashScreen');
    if (!sp) return;
    mount(sp);
    setTimeout(function () {
      sp.classList.add('v30-done');
      setTimeout(function () { sp.style.display = 'none'; }, 380);
    }, 1850);
  });
})();