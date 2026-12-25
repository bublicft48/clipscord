(function () {
  function fmt(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return `${minutes}:${String(remainder).padStart(2, '0')}`;
  }

  function upgradePlayer(box) {
    if (!box || box.dataset.v14Ready) return;
    box.dataset.v14Ready = '1';
    const audio = document.getElementById('clipsBotAudio') || document.createElement('audio');
    audio.id = 'clipsBotAudio';
    audio.autoplay = false;
    audio.controls = false;
    audio.dataset.uid = 'clipsbot_music';
    box.innerHTML =
      '<div class="v14-head">' +
      '<img id="v14Cover" class="v14-cover" src="icon.ico" alt="ClipsBot">' +
      '<div class="v14-meta"><div class="v14-sub">Бот у голосовому каналі</div><div id="botNowTitle" class="v14-title">Трек</div><div id="v14StartedBy" class="v14-sub"></div></div>' +
      '<button id="v14MinBtn" class="v14-icon" type="button" title="Згорнути / розгорнути">—</button>' +
      '</div>' +
      '<div class="v14-body">' +
      '<input id="v14Seek" class="v14-seek" type="range" min="0" max="100" value="0" aria-label="Позиція треку">' +
      '<div class="v14-row">' +
      '<span id="v14Time">0:00 / 0:00</span>' +
      '<div style="display:flex;align-items:center;gap:4px;">' +
      '<button id="v14PlayBtn" class="v14-icon" type="button" title="Пауза / продовжити">▶</button>' +
      '<button id="v14SkipBtn" class="v14-icon" type="button" title="Пропустити">⏭</button>' +
      '<button id="v14StopBtn" class="v14-icon stop" type="button" title="Зупинити">⏹</button>' +
      '</div></div>' +
      '<div class="v14-row"><span>Гучність каналу</span><input id="v14Vol" class="v14-vol" type="range" min="0" max="1" step="0.05" value="0.65" aria-label="Гучність ClipsBot"></div>' +
      '</div>';
    box.appendChild(audio);

    const minButton = box.querySelector('#v14MinBtn');
    const setMinimized = function (minimized) {
      box.classList.toggle('v14-min', minimized);
      minButton.textContent = minimized ? '▢' : '—';
      localStorage.setItem('clipscord_bot_min', minimized ? '1' : '0');
    };
    setMinimized(localStorage.getItem('clipscord_bot_min') === '1');
    minButton.addEventListener('click', function () {
      setMinimized(!box.classList.contains('v14-min'));
    });

    box.querySelector('#v14PlayBtn').addEventListener('click', function () {
      window.clipsBotController?.pauseOrResume();
    });
    box.querySelector('#v14SkipBtn').addEventListener('click', function () {
      window.clipsBotController?.skip();
    });
    box.querySelector('#v14StopBtn').addEventListener('click', function () {
      window.clipsBotController?.stop();
    });

    const seek = box.querySelector('#v14Seek');
    let isSeeking = false;
    seek.addEventListener('input', function () {
      isSeeking = true;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        box.querySelector('#v14Time').textContent =
          `${fmt(audio.duration * Number(seek.value) / 100)} / ${fmt(audio.duration)}`;
      }
    });
    seek.addEventListener('change', function () {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        const action = window.clipsBotController?.seekTo(audio.duration * Number(seek.value) / 100);
        Promise.resolve(action).finally(function () { isSeeking = false; });
      } else {
        isSeeking = false;
      }
    });

    const volume = box.querySelector('#v14Vol');
    volume.addEventListener('change', function () {
      window.clipsBotController?.setVolume(Number(volume.value));
    });

    audio.addEventListener('loadedmetadata', function () {
      window.clipsBotController?.onPlayerMetadata();
    });
    audio.addEventListener('timeupdate', function () {
      const duration = Number.isFinite(audio.duration) ? audio.duration : 0;
      seek.value = duration > 0 ? String(Math.round(audio.currentTime / duration * 100)) : '0';
      box.querySelector('#v14Time').textContent = `${fmt(audio.currentTime)} / ${fmt(duration)}`;
      if (!isSeeking) window.clipsBotController?.syncPlaybackPosition();
    });
    audio.addEventListener('error', function () {
      window.clipsBotController?.onAudioError(audio.error);
    });
    audio.addEventListener('ended', function () {
      const trackKey = audio.dataset.trackKey;
      window.clipsBotController?.onTrackEnded(trackKey).catch(function (error) {
        console.error('ClipsBot could not advance its queue:', error);
      });
    });

    window.renderClipsBotPlayer = function (state) {
      const playButton = box.querySelector('#v14PlayBtn');
      const cover = box.querySelector('#v14Cover');
      const track = state && state.currentTrack;
      const playing = !!(state && state.status === 'playing');
      const playLabel = playing ? '⏸' : '▶';
      if (playButton.textContent !== playLabel) playButton.textContent = playLabel;
      playButton.title = playing ? 'Пауза' : 'Продовжити';
      const coverSrc = track && track.cover || (window.getClipsBotAvatarSrc?.() || 'icon.ico');
      if (cover.getAttribute('src') !== coverSrc) cover.src = coverSrc;
      const volumeValue = String(state && Number.isFinite(state.volume) ? state.volume : 0.65);
      if (volume.value !== volumeValue) volume.value = volumeValue;
      if (!track) {
        if (seek.value !== '0') seek.value = '0';
        const timeText = box.querySelector('#v14Time');
        if (timeText.textContent !== '0:00 / 0:00') timeText.textContent = '0:00 / 0:00';
      }
    };

    window.clipsBotController?.onVoiceContextChanged();
  }

  const playerBox = document.getElementById('clipsBotPlayerBox');
  if (playerBox) upgradePlayer(playerBox);
})();
