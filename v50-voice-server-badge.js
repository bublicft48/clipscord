(function () {
  function injectCss() {
    if (document.getElementById('v50SrvVoiceCss')) return;
    var st = document.createElement('style');
    st.id = 'v50SrvVoiceCss';
    st.textContent =
      '@keyframes v50VoicePulse{' +
        '0%{transform:scale(0.95);opacity:0.9;}' +
        '100%{transform:scale(1.65);opacity:0;}' +
      '}' +
      '.v50-srv-voice-active > img{border-radius:inherit !important;width:100% !important;height:100% !important;object-fit:cover !important;display:block;}.v50-srv-voice-active{' +
        'box-shadow:0 0 0 2.5px #23a559 !important;' +
        'overflow:visible !important;' +
        'position:relative !important;' +
      '}' +
      '.v50-srv-voice-pill{' +
        'position:absolute;' +
        'right:-6px;' +
        'bottom:-5px;' +
        'width:22px;' +
        'height:22px;' +
        'border-radius:50%;' +
        'background:#23a559;' +
        'border:2.5px solid #111218;' +
        'color:#ffffff;' +
        'display:inline-flex;' +
        'align-items:center;' +
        'justify-content:center;' +
        'z-index:30;' +
        'pointer-events:none;' +
        'box-sizing:border-box;' +
      '}' +
      '.v50-srv-voice-pill::before{' +
        'content:"";' +
        'position:absolute;' +
        'inset:-3px;' +
        'border-radius:50%;' +
        'border:2px solid #23a559;' +
        'animation:v50VoicePulse 1.35s cubic-bezier(0.16,1,0.3,1) infinite;' +
      '}';
    document.head.appendChild(st);
  }

  var speakerSvg =
    '<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/>' +
      '<path d="M15.5 8.5a5 5 0 0 1 0 7"/>' +
      '<path d="M19 5a9.5 9.5 0 0 1 0 14"/>' +
    '</svg>';

  function looksGreen(colorStr) {
    var m = (colorStr || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m) return false;
    var r = Number(m[1]), g = Number(m[2]), b = Number(m[3]);
    return g >= 120 && g > r + 40 && g > b + 20;
  }

  function enhanceServerVoiceBadges() {
    injectCss();
    var all = document.querySelectorAll('div, span, svg');
    var activeHosts = new Set();

    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.classList && (el.classList.contains('v50-srv-voice-pill') || el.closest('.v50-srv-voice-pill'))) continue;
      var r = el.getBoundingClientRect();
      if (r.left < 6 || r.left > 84 || r.width < 10 || r.width > 34 || r.height < 10 || r.height > 34) continue;

      var cs = getComputedStyle(el);
      var green = looksGreen(cs.backgroundColor) || looksGreen(cs.fill) || looksGreen(cs.color);
      if (!green) continue;

      var host = el.parentElement;
      var found = null;
      for (var d = 0; d < 4 && host; d++) {
        var hr = host.getBoundingClientRect();
        if (hr.left <= 30 && hr.width >= 38 && hr.width <= 72 && hr.height >= 38 && hr.height <= 72) {
          found = host;
          break;
        }
        host = host.parentElement;
      }
      if (!found) continue;

      var fr = found.getBoundingClientRect();
      if (r.left < fr.left + fr.width * 0.35 || r.top < fr.top + fr.height * 0.35) continue;

      activeHosts.add(found);
      found.classList.add('v50-srv-voice-active');
      el.style.setProperty('opacity', '0', 'important');
      el.style.setProperty('pointer-events', 'none', 'important');

      var pill = found.querySelector('.v50-srv-voice-pill');
      if (!pill) {
        pill = document.createElement('span');
        pill.className = 'v50-srv-voice-pill';
        pill.innerHTML = speakerSvg;
        found.appendChild(pill);
      }
    }

    document.querySelectorAll('.v50-srv-voice-active').forEach(function (h) {
      if (!activeHosts.has(h)) {
        h.classList.remove('v50-srv-voice-active');
        var oldPill = h.querySelector('.v50-srv-voice-pill');
        if (oldPill) oldPill.remove();
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enhanceServerVoiceBadges);
  else enhanceServerVoiceBadges();
  setInterval(function () {
    if (!document.hidden) enhanceServerVoiceBadges();
  }, 500);
})();