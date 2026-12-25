(function () {
  var lastTrail = 0;
  var trailColors = ['#e0f2fe', '#fef08a', '#bae6fd', '#86efac'];
  var giftIcons = ['\uD83C\uDF81', '\u2728', '\u2744\uFE0F', '\uD83D\uDD14', '\u2B50'];

  function playChime() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = window.__v34Ac || (window.__v34Ac = new AC()); if (ctx.state === "suspended") ctx.resume();
      var notes = [1046.5, 1318.5, 1568.0];
      notes.forEach(function (freq, idx) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        var t0 = ctx.currentTime + idx * 0.08;
        gain.gain.setValueAtTime(0.06, t0);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.4);
      });
    } catch (_) {}
  }

  function updateCountdown() {
    var top = document.querySelector('#appShell > .main-area > .top-bar');
    if (!top) return;
    var badge = document.getElementById('v34Countdown');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'v34Countdown';
      top.appendChild(badge);
    }
    var now = new Date();
    var target = new Date(now.getFullYear() + 1, 0, 1, 0, 0, 0);
    var diff = Math.max(0, target.getTime() - now.getTime());
    var days = Math.floor(diff / 86400000);
    var hrs = Math.floor((diff % 86400000) / 3600000);
    var mins = Math.floor((diff % 3600000) / 60000);
    badge.textContent = days > 0
      ? '\uD83C\uDF84 До НР: ' + days + 'д ' + hrs + 'г'
      : '\uD83C\uDF89 До НР: ' + hrs + 'г ' + mins + 'хв';
  }

  function burstTree(x, y) {
    playChime();
    for (var i = 0; i < 14; i++) {
      var el = document.createElement('div');
      var ang = Math.PI + (Math.random() - 0.5) * 1.9;
      var dist = 75 + Math.random() * 115;
      el.className = 'v34-confetti';
      el.textContent = giftIcons[i % giftIcons.length];
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.style.setProperty('--cx', Math.round(Math.cos(ang) * dist) + 'px');
      el.style.setProperty('--cy', Math.round(Math.sin(ang) * dist - 30) + 'px');
      el.style.setProperty('--cr', Math.round((Math.random() - 0.5) * 160) + 'deg');
      document.body.appendChild(el);
      (function (node) {
        setTimeout(function () { node.remove(); }, 980);
      })(el);
    }
  }

  document.addEventListener('mousemove', function (e) {
    if (!document.body.classList.contains('v28-winter')) return;
    var now = Date.now();
    return;
    lastTrail = now;
    var dot = document.createElement('div');
    dot.className = 'v34-trail';
    dot.style.left = e.clientX + 'px';
    dot.style.top = e.clientY + 'px';
    dot.style.background = trailColors[now % trailColors.length];
    document.body.appendChild(dot);
    setTimeout(function () { dot.remove(); }, 560);
  }, { passive: true });

  document.addEventListener('click', function (e) {
    if (!document.body.classList.contains('v28-winter')) return;
    var tree = e.target.closest('#v28TreeBadge');
    if (tree) {
      var r = tree.getBoundingClientRect();
      burstTree(r.left + r.width / 2, r.top + r.height / 2);
    }
  });

  window.addEventListener('DOMContentLoaded', function () {
    updateCountdown();
    setInterval(updateCountdown, 60000);
  });
})();
(function () {
  function makeCur(fill, stroke, dot) {
    var cv = document.createElement('canvas');
    cv.width = 28;
    cv.height = 28;
    var ctx = cv.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(3, 2);
    ctx.lineTo(22, 12);
    ctx.lineTo(13, 15);
    ctx.lineTo(10, 24);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = stroke;
    ctx.stroke();
    if (dot) {
      ctx.beginPath();
      ctx.arc(4, 3, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = dot;
      ctx.fill();
    }
    return cv.toDataURL('image/png');
  }
  function installCursors() {
    if (document.getElementById('v34CurStyle')) return;
    var defUrl = makeCur('#dc2626', '#f8fafc', '#facc15');
    var ptrUrl = makeCur('#facc15', '#991b1b', '#f8fafc');
    var st = document.createElement('style');
    st.id = 'v34CurStyle';
    st.textContent =
      'body.v28-winter, body.v28-winter * { cursor: url("' + defUrl + '") 3 2, auto !important; }' +
      'body.v28-winter button, body.v28-winter a, body.v28-winter [role="button"], body.v28-winter .channel-item, body.v28-winter .dm-item { cursor: url("' + ptrUrl + '") 3 2, pointer !important; }' +
      'body.v28-winter input, body.v28-winter textarea { cursor: text !important; }';
    document.head.appendChild(st);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', installCursors);
  else installCursors();
})();