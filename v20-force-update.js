(function () {
  const ghReleases = ['https://', 'github', '.com/bublicft48/clipscord/releases/latest'].join('');

  function isOlder(localVer, minVer) {
    const a = String(localVer || '4.2.0').replace(/^v/i, '').split('.').map(Number);
    const b = String(minVer || '4.2.0').replace(/^v/i, '').split('.').map(Number);
    for (let i = 0; i < 3; i++) {
      if ((a[i] || 0) < (b[i] || 0)) return true;
      if ((a[i] || 0) > (b[i] || 0)) return false;
    }
    return false;
  }

  function showForceLock(requiredVer, note) {
    const myId = (typeof currentUser !== 'undefined' && currentUser?.uid || '').toLowerCase();
    if (myId === 'cl1pse') return;
    let modal = document.getElementById('v20ForceModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'v20ForceModal';
      modal.innerHTML =
        '<div class="v20-card">' +
        '<img src="icon.ico" style="width:56px;height:56px;border-radius:16px;">' +
        '<div style="font-size:19px;font-weight:800;">Час оновити Clipscord</div>' +
        '<div id="v20VerInfo" class="v20-ver-pill"></div>' +
        '<div id="v20Note" style="font-size:13px;color:#b5bac1;line-height:1.45;"></div>' +
        '<button id="v20UpdBtn" class="v20-btn">Оновити зараз</button>' +
        '</div>';
      document.body.appendChild(modal);
      modal.querySelector('#v20UpdBtn').onclick = () => {
        if (typeof triggerClientUpdateAction === 'function') triggerClientUpdateAction();
        else window.open(ghReleases, '_blank');
      };
    }
    const cur = typeof CLIENT_APP_VERSION !== 'undefined' ? CLIENT_APP_VERSION : '4.2.0';
    modal.querySelector('#v20VerInfo').textContent = `Твоя: v${cur} → Потрібна: v${requiredVer}`;
    modal.querySelector('#v20Note').textContent = note || 'Ця версія більше не підтримується для голосових каналів і чатів. Оновися, щоб бачити всі нові фішки разом із друзями.';
    modal.style.display = 'flex';
  }

  function hideForceLock() {
    const m = document.getElementById('v20ForceModal');
    if (m) m.style.display = 'none';
  }

  window.addEventListener('DOMContentLoaded', () => {
    if (typeof db === 'undefined' || typeof onValue !== 'function') return;
    onValue(ref(db, 'config/minClientVersion'), snap => {
      const val = snap.val();
      const minVer = typeof val === 'string' ? val : (val?.version || '');
      const note = typeof val === 'object' ? (val?.note || '') : '';
      const cur = typeof CLIENT_APP_VERSION !== 'undefined' ? CLIENT_APP_VERSION : '4.2.0';
      if (minVer && isOlder(cur, minVer)) showForceLock(minVer, note);
      else hideForceLock();
    });
  });
})();
(function () {
  function parseVer(v) {
    return String(v || '').replace(/^v/i, '').split('.').map(function (n) {
      return parseInt(n, 10) || 0;
    });
  }
  function isOlder(cur, lat) {
    var a = parseVer(cur), b = parseVer(lat);
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      if ((a[i] || 0) < (b[i] || 0)) return true;
      if ((a[i] || 0) > (b[i] || 0)) return false;
    }
    return false;
  }
  function hideFalseBanner() {
    var cur = '';
    try { cur = require('./package.json').version || ''; } catch (_) {}
    if (!cur) return;
    var els = document.querySelectorAll('div, span');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var t = el.textContent || '';
      if (t.indexOf('Ви сидите на старій версії') === -1 || el.children.length > 4) continue;
      var m = t.match(/v?(\d+\.\d+\.\d+)/g);
      var latest = m && m.length ? m[m.length - 1] : '';
      if (!latest || !isOlder(cur, latest)) {
        el.style.setProperty('display', 'none', 'important');
      } else {
        el.innerHTML = el.innerHTML.replace(/\(\d+\.\d+\.\d+\)/, '(' + cur + ')');
      }
    }
  }
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(hideFalseBanner, 400);
    setTimeout(hideFalseBanner, 1800);
    setTimeout(hideFalseBanner, 4000);
  });
})();