(function () {
  let wtUnsub = null;
  let wtPath = '';
  let wtValue = null;
  let ytPlayer = null;
  let ytReady = false;
  let loadingVideoId = '';
  let activeVideoId = '';
  let applyingPlayback = false;
  let lastPlaybackWrite = 0;
  let ytApiPromise = null;
  const embedBase = ['https://', 'www.youtube', '.com/embed/'].join('');

  function getWtPath() {
    const context = typeof activeCallContext !== 'undefined' ? activeCallContext : null;
    const server = typeof activeServerData !== 'undefined' ? activeServerData : null;
    const room = typeof lkRoom !== 'undefined' ? lkRoom : null;
    if (room?.state === 'connected' && server?.id && context?.type === 'server' &&
        context.serverId === server.id && context.channelName) {
      return `servers/${server.id}/watchTogether/${context.channelName}`;
    }
    return '';
  }

  function extractYtId(url) {
    const match = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : null;
  }

  function myUid() {
    return typeof currentUser !== 'undefined' && currentUser ? currentUser.uid : '';
  }

  function leaderUid() {
    return wtValue?.leaderUid || '';
  }

  function isLeader() {
    return !!myUid() && (myUid() === leaderUid() ||
      (!leaderUid() && wtValue?.by && currentUser?.nick === wtValue.by));
  }

  function canControl() {
    return isLeader() || (!!myUid() && myUid() === wtValue?.coHostUid);
  }

  function timeText(value) {
    const seconds = Math.max(0, Math.floor(Number(value) || 0));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  }

  function loadYouTubeApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (ytApiPromise) return ytApiPromise;
    ytApiPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      script.onerror = () => reject(new Error('Не вдалося завантажити YouTube-плеєр.'));
      document.head.appendChild(script);
    });
    return ytApiPromise;
  }

  function updateControls() {
    const toolbar = document.getElementById('v11WtControls');
    const playButton = document.getElementById('v11WtPlay');
    const seek = document.getElementById('v11WtSeek');
    const grant = document.getElementById('v11WtGrant');
    if (!toolbar) return;
    const allowed = canControl();
    toolbar.style.display = wtValue?.url ? 'flex' : 'none';
    if (playButton) playButton.disabled = !allowed;
    if (seek) seek.disabled = !allowed;
    if (grant) grant.style.display = isLeader() ? '' : 'none';
    const legacy = document.getElementById('v11WtLegacyStyles');
    if (!legacy) {
      const style = document.createElement('style');
      style.id = 'v11WtLegacyStyles';
      style.textContent = '#v36WtBar,#v36WtShield{display:none!important}';
      document.head.appendChild(style);
    }
  }

  function ensureControls() {
    const box = document.getElementById('watchTogetherBox');
    if (!box || document.getElementById('v11WtControls')) return;
    const toolbar = document.createElement('div');
    toolbar.id = 'v11WtControls';
    toolbar.style.cssText = 'display:none;align-items:center;gap:8px;padding:8px 10px;background:var(--bg-side);font-size:11px;';
    toolbar.innerHTML =
      '<button id="v11WtPlay" class="mini-btn" title="Відтворити або призупинити">▶</button>' +
      '<span id="v11WtCurrent">0:00</span>' +
      '<input id="v11WtSeek" type="range" min="0" max="1000" value="0" style="flex:1;min-width:50px;">' +
      '<span id="v11WtDuration">0:00</span>' +
      '<button id="v11WtGrant" class="mini-btn" title="Дати право керування">+ Право</button>';
    box.appendChild(toolbar);
    toolbar.querySelector('#v11WtPlay').onclick = () => {
      if (!canControl() || !ytReady) return;
      if (ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING) {
        ytPlayer.pauseVideo();
      } else {
        ytPlayer.playVideo();
      }
    };
    toolbar.querySelector('#v11WtSeek').onchange = event => {
      if (!canControl() || !ytReady) return;
      const duration = ytPlayer.getDuration();
      if (duration > 0) {
        const time = duration * Number(event.target.value) / 1000;
        ytPlayer.seekTo(time, true);
        publishPlayback();
      }
    };
    toolbar.querySelector('#v11WtGrant').onclick = grantControl;
    updateControls();
  }

  function renderTitle() {
    const title = document.getElementById('wtTitle');
    if (!title) return;
    const leader = wtValue?.leader || wtValue?.by || 'Учасник';
    title.textContent = '📺 Watch Together — лідер: ' + leader;
  }

  function applyPlayback(playback) {
    if (!playback || !ytReady || !ytPlayer) return;
    const currentTime = Number(playback.time) || 0;
    const elapsed = playback.paused ? 0 : Math.max(0, (Date.now() - (Number(playback.updatedAt) || Date.now())) / 1000);
    const targetTime = currentTime + elapsed;
    applyingPlayback = true;
    try {
      if (Math.abs((ytPlayer.getCurrentTime() || 0) - targetTime) > 1.8) {
        ytPlayer.seekTo(targetTime, true);
      }
      if (playback.paused) ytPlayer.pauseVideo();
      else ytPlayer.playVideo();
    } finally {
      setTimeout(() => { applyingPlayback = false; }, 500);
    }
  }

  async function createOrLoadPlayer(videoId) {
    if (!videoId || !document.getElementById('wtFrame')) return;
    if (ytPlayer && ytReady) {
      if (activeVideoId !== videoId) {
        activeVideoId = videoId;
        loadingVideoId = '';
        ytPlayer.loadVideoById(videoId);
      }
      return;
    }
    if (ytPlayer && loadingVideoId === videoId) return;
    const frame = document.getElementById('wtFrame');
    frame.src = `${embedBase}${videoId}?enablejsapi=1&controls=0&rel=0&autoplay=0`;
    frame.dataset.videoId = videoId;
    loadingVideoId = videoId;
    const YT = await loadYouTubeApi();
    if (loadingVideoId !== videoId || !document.getElementById('wtFrame')) return;
    if (ytPlayer) return;
    ytPlayer = new YT.Player(frame, {
      events: {
        onReady: () => {
          ytReady = true;
          activeVideoId = videoId;
          loadingVideoId = '';
          if (typeof isDeafened !== 'undefined' && isDeafened) ytPlayer.mute();
          applyPlayback(wtValue?.playback);
          updateControls();
        },
        onStateChange: () => {
          updatePlayButton();
          if (canControl() && !applyingPlayback) publishPlayback();
        }
      }
    });
  }

  function updatePlayButton() {
    const button = document.getElementById('v11WtPlay');
    if (!button || !ytReady) return;
    button.textContent = ytPlayer.getPlayerState() === window.YT.PlayerState.PLAYING ? '⏸' : '▶';
  }

  function publishPlayback() {
    if (!canControl() || !ytReady || !wtPath || applyingPlayback) return;
    const now = Date.now();
    if (now - lastPlaybackWrite < 700) return;
    lastPlaybackWrite = now;
    const playback = {
      paused: ytPlayer.getPlayerState() !== window.YT.PlayerState.PLAYING,
      time: Number(ytPlayer.getCurrentTime()) || 0,
      updatedAt: now,
      byUid: myUid()
    };
    update(ref(db, wtPath), { playback }).catch(error => {
      console.error('Watch Together sync failed:', error);
    });
  }

  function showWt(value) {
    wtValue = value || null;
    const box = document.getElementById('watchTogetherBox');
    const frame = document.getElementById('wtFrame');
    if (!box || !frame) return;
    ensureControls();
    if (wtValue?.url) {
      box.style.display = 'flex';
      renderTitle();
      updateControls();
      const videoId = extractYtId(wtValue.url);
      if (videoId && videoId !== activeVideoId && videoId !== loadingVideoId) {
        createOrLoadPlayer(videoId).catch(error => {
          console.error(error);
          const title = document.getElementById('wtTitle');
          if (title) title.textContent = 'Не вдалося завантажити YouTube-плеєр';
        });
      }
      applyPlayback(wtValue.playback);
    } else {
      box.style.display = 'none';
      if (ytPlayer && ytReady) ytPlayer.stopVideo();
      activeVideoId = '';
      loadingVideoId = '';
      updateControls();
    }
  }

  function bindWtSync() {
    const nextPath = getWtPath();
    if (nextPath === wtPath) return;
    if (wtUnsub) {
      wtUnsub();
      wtUnsub = null;
    }
    wtPath = nextPath;
    if (!wtPath) {
      showWt(null);
      return;
    }
    wtUnsub = onValue(ref(db, wtPath), snap => showWt(snap.val()));
  }

  async function grantControl() {
    if (!isLeader() || !activeServerData || !activeCallContext) return;
    const channelUsers = Object.entries(activeServerData.voiceState || {})
      .filter(([uid, channel]) => channel === activeCallContext.channelName && uid !== myUid() && uid !== 'clipsbot_music')
      .map(([uid]) => ({ uid, nick: allUsersCache[uid]?.nick || uid }));
    if (!channelUsers.length) {
      alert('У цьому голосовому каналі немає інших учасників.');
      return;
    }
    const entered = window.v54Ask('Введіть нік або ID учасника, якому дати право керування:');
    if (!entered) return;
    const target = channelUsers.find(user => user.uid === entered.trim() || user.nick === entered.trim());
    if (!target) {
      alert('Вкажіть нік або ID учасника з поточного голосового каналу.');
      return;
    }
    try {
      await update(ref(db, wtPath), { coHostUid: target.uid, coHost: target.nick });
    } catch (error) {
      console.error('Could not grant Watch Together control:', error);
      alert('Не вдалося видати право керування.');
    }
  }

  const origConn = window.connectLiveKitMedia;
  if (typeof origConn === 'function') {
    window.connectLiveKitMedia = async function (roomId, labelTitle, callType) {
      await origConn(roomId, labelTitle, callType);
      bindWtSync();
    };
  }
  const origLeave = window.leaveVoice;
  if (typeof origLeave === 'function') {
    window.leaveVoice = async function (silent) {
      await origLeave(silent);
      bindWtSync();
    };
  }

  window.startWatchTogether = function () {
    if (!getWtPath()) {
      alert('Спочатку приєднайтеся до голосового каналу сервера.');
      return;
    }
    let modal = document.getElementById('v11WtModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'v11WtModal';
      modal.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:9850;align-items:center;justify-content:center;';
      modal.onclick = event => { if (event.target === modal) modal.style.display = 'none'; };
      modal.innerHTML =
        '<div class="modal-box" style="width:430px;max-width:92vw;">' +
        '<div class="modal-title">Watch Together (YouTube)</div>' +
        '<div class="field-label">ПОСИЛАННЯ НА ВІДЕО АБО SHORTS</div>' +
        '<input id="v11WtInp" class="modal-input" placeholder="Встав посилання на YouTube...">' +
        '<div style="display:flex;gap:8px;margin-top:6px;">' +
        '<button class="call-btn" style="flex:1;margin:0;background:#23a559;" id="v11WtGo">Увімкнути</button>' +
        '<button class="close-btn" style="flex:1;margin:0;background:#4e5058;" id="v11WtCancel">Скасувати</button>' +
        '</div></div>';
      document.body.appendChild(modal);
      modal.querySelector('#v11WtCancel').onclick = () => { modal.style.display = 'none'; };
      const submit = async () => {
        const videoId = extractYtId(modal.querySelector('#v11WtInp').value.trim());
        if (!videoId) {
          alert('Невірне посилання на YouTube!');
          return;
        }
        const target = getWtPath();
        if (!target) {
          alert('Спочатку приєднайтеся до голосового каналу сервера.');
          return;
        }
        if (wtValue?.url && !isLeader()) {
          alert('Змінювати відео може тільки лідер Watch Together.');
          return;
        }
        const leader = currentUser?.nick || 'Учасник';
        const value = {
          url: `${embedBase}${videoId}`,
          by: leader,
          leader,
          leaderUid: myUid(),
          coHostUid: '',
          coHost: '',
          ts: Date.now(),
          playback: { paused: false, time: 0, updatedAt: Date.now(), byUid: myUid() }
        };
        try {
          await set(ref(db, target), value);
          bindWtSync();
          modal.querySelector('#v11WtInp').value = '';
          modal.style.display = 'none';
        } catch (error) {
          console.error('Could not start Watch Together:', error);
          alert('Не вдалося запустити Watch Together.');
        }
      };
      modal.querySelector('#v11WtGo').onclick = submit;
      modal.querySelector('#v11WtInp').addEventListener('keydown', event => {
        if (event.key === 'Enter') submit();
      });
    }
    modal.style.display = 'flex';
    setTimeout(() => modal.querySelector('#v11WtInp')?.focus(), 40);
  };

  window.stopWatchTogether = async function () {
    const target = wtPath || getWtPath();
    if (!target) return;
    if (!isLeader()) {
      alert('Зупинити Watch Together може тільки лідер.');
      return;
    }
    try {
      await set(ref(db, target), null);
      showWt(null);
    } catch (error) {
      console.error('Could not stop Watch Together:', error);
      alert('Не вдалося зупинити Watch Together.');
    }
  };

  window.setWatchTogetherMuted = function (muted) {
    if (!ytReady || !ytPlayer) return;
    if (muted) ytPlayer.mute();
    else ytPlayer.unMute();
  };

  window.setInterval(() => {
    if (!ytReady || !ytPlayer || !wtValue?.url) return;
    const current = Number(ytPlayer.getCurrentTime()) || 0;
    const duration = Number(ytPlayer.getDuration()) || 0;
    const currentLabel = document.getElementById('v11WtCurrent');
    const durationLabel = document.getElementById('v11WtDuration');
    const seek = document.getElementById('v11WtSeek');
    if (currentLabel) currentLabel.textContent = timeText(current);
    if (durationLabel) durationLabel.textContent = timeText(duration);
    if (seek && duration > 0 && document.activeElement !== seek) {
      seek.value = String(Math.round(current / duration * 1000));
    }
    updatePlayButton();
    if (canControl()) publishPlayback();
  }, 1500);
})();
