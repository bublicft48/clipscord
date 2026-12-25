(function () {
  var lastSync = 0;
  var applying = false;

  function myNick() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.displayName || currentUser.username || currentUser.nick || '').trim();
    }
    return '';
  }

  function getRoomKey() {
    if (typeof currentVoiceChannel !== 'undefined' && currentVoiceChannel) {
      return String(currentVoiceChannel).replace(/[.#$\[\]\/]/g, '_');
    }
    return 'default_voice';
  }

  function wtRef() {
    if (typeof db === 'undefined' || !db) return null;
    try {
      if (typeof window.ref === 'function') return window.ref(db, 'watchTogether/' + getRoomKey());
      if (typeof db.ref === 'function') return db.ref('watchTogether/' + getRoomKey());
    } catch (_) {}
    return null;
  }

  function pushWtState(video) {
    if (applying || !video) return;
    var leader = localStorage.getItem('v36_wt_leader') || '';
    var coHost = localStorage.getItem('v36_wt_cohost') || '';
    var me = myNick();
    if (leader && me !== leader && me !== coHost) return;
    var now = Date.now();
    if (now - lastSync < 350) return;
    lastSync = now;
    var ref = wtRef();
    if (!ref) return;
    var payload = {
      leader: leader || me,
      coHost: coHost || '',
      paused: !!video.paused,
      time: Number(video.currentTime || 0),
      updatedAt: now
    };
    try {
      if (typeof window.set === 'function') window.set(ref, payload);
      else if (typeof ref.set === 'function') ref.set(payload);
    } catch (_) {}
  }

  function applyWtState(data) {
    if (!data) return;
    if (data.leader) localStorage.setItem('v36_wt_leader', data.leader);
    if (typeof data.coHost === 'string') localStorage.setItem('v36_wt_cohost', data.coHost);
    var box = document.querySelector('#watchTogetherModal, [id*="watchTogether" i], [id*="wtModal" i]');
    if (!box || getComputedStyle(box).display === 'none') return;
    var video = box.querySelector('video');
    if (!video) return;
    applying = true;
    try {
      if (typeof data.time === 'number' && Math.abs((video.currentTime || 0) - data.time) > 1.5) {
        video.currentTime = data.time;
      }
      if (data.paused && !video.paused) video.pause();
      if (!data.paused && video.paused) video.play().catch(function () {});
    } finally {
      setTimeout(function () { applying = false; }, 180);
    }
  }

  function bindWtVideo() {
    var box = document.querySelector('#watchTogetherModal, [id*="watchTogether" i], [id*="wtModal" i]');
    if (!box) return;
    var video = box.querySelector('video');
    if (!video || video.dataset.v37Bound) return;
    video.dataset.v37Bound = '1';
    ['play', 'pause', 'seeked'].forEach(function (ev) {
      video.addEventListener(ev, function () { pushWtState(video); });
    });
  }

  function ensureStreamAudio() {
    var deafened = localStorage.getItem('v36_deafened') === '1';
    var videos = document.querySelectorAll('video');
    for (var i = 0; i < videos.length; i++) {
      var v = videos[i];
      if (!v.srcObject || v.dataset.v36Local === '1') continue;
      if (!deafened && v.muted && v.dataset.v37Unmuted !== '1') {
        v.muted = false;
        v.dataset.v37Unmuted = '1';
        v.play().catch(function () {});
      }
    }
  }

  function startWtListener() {
    var ref = wtRef();
    if (!ref || startWtListener.done) return;
    startWtListener.done = true;
    try {
      if (typeof window.onValue === 'function') {
        window.onValue(ref, function (snap) {
          var val = snap && typeof snap.val === 'function' ? snap.val() : null;
          applyWtState(val);
        });
      } else if (typeof ref.on === 'function') {
        ref.on('value', function (snap) {
          applyWtState(snap ? snap.val() : null);
        });
      }
    } catch (_) {}
  }

  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(startWtListener, 1200);
    setInterval(function () {
      if (document.hidden) return;
      bindWtVideo();
      ensureStreamAudio();
    }, 1800);
  });
})();