(function () {
  const { runTransaction } = require('firebase/database');
  const BOT_UID = 'clipsbot_music';
  const DEFAULT_VOLUME = 0.65;
  const originalSendMessage = window.sendMessage;
  let actionPending = false;
  let noticeTimer = null;
  let emptyChannelStopKey = null;
  let currentState = null;
  let currentServerId = null;
  let locallyDeafened = localStorage.getItem('v36_deafened') === '1';
  let voiceLeaving = false;
  let serverTimeOffset = 0;
  let legacyCleanupKey = null;

  onValue(ref(db, '.info/serverTimeOffset'), function (snapshot) {
    const offset = Number(snapshot.val());
    if (Number.isFinite(offset)) serverTimeOffset = offset;
  }, function (error) {
    console.error('Could not read Firebase server time offset:', error);
  });

  function sharedNow() {
    return Date.now() + serverTimeOffset;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function normalizeTrack(track) {
    if (!track || typeof track !== 'object') return null;
    const title = String(track.title || '').trim();
    const previewUrl = String(track.previewUrl || '');
    let safePreviewUrl = '';
    try {
      const url = new URL(previewUrl);
      if (!title || url.protocol !== 'https:') return null;
      safePreviewUrl = url.href;
    } catch (error) {
      console.warn('Ignoring a music result with an invalid preview URL:', error);
      return null;
    }
    let cover = '';
    try {
      const coverUrl = new URL(String(track.cover || ''));
      if (coverUrl.protocol === 'https:') cover = coverUrl.href;
      else if (track.cover) console.warn('Ignoring a music cover URL that is not HTTPS.');
    } catch (error) {
      if (track.cover) console.warn('Ignoring a music result with an invalid cover URL:', error);
    }
    return {
      id: String(track.id || safePreviewUrl),
      title,
      previewUrl: safePreviewUrl,
      cover,
      query: String(track.query || title)
    };
  }

  function normalizeState(state) {
    if (!state || typeof state !== 'object') return null;
    const legacyTrack = state.currentTrack || (state.previewUrl ? {
      title: state.title,
      previewUrl: state.previewUrl,
      cover: state.cover
    } : null);
    const track = normalizeTrack(legacyTrack);
    const queue = Array.isArray(state.queue)
      ? state.queue.map(normalizeTrack).filter(Boolean)
      : [];
    if (!state.channel || (!track && !queue.length)) return null;
    return {
      version: 2,
      channel: String(state.channel),
      botId: BOT_UID,
      currentTrack: track,
      queue,
      status: track ? (state.status === 'paused' ? 'paused' : 'playing') : 'idle',
      positionSec: Math.max(0, Number(state.positionSec) || 0),
      updatedAt: Number(state.updatedAt || state.startedAt) || sharedNow(),
      startedAt: Number(state.startedAt) || Number(state.updatedAt) || sharedNow(),
      volume: clamp(Number.isFinite(Number(state.volume)) ? Number(state.volume) : DEFAULT_VOLUME, 0, 1),
      startedBy: state.startedBy || { uid: '', nick: String(state.by || 'Учасник') },
      revision: Math.max(0, Number(state.revision) || 0)
    };
  }

  function positionAt(state, now) {
    if (!state) return 0;
    const base = Math.max(0, Number(state.positionSec) || 0);
    return state.status === 'playing'
      ? base + Math.max(0, now - Number(state.updatedAt || now)) / 1000
      : base;
  }

  function localVolume() {
    try {
      const volumes = JSON.parse(localStorage.getItem('v36_user_vols') || '{}');
      return typeof volumes[BOT_UID] === 'number' ? clamp(volumes[BOT_UID], 0, 1) : 1;
    } catch (error) {
      console.error('Could not read ClipsBot volume preference:', error);
      return 1;
    }
  }

  function getAudio() {
    return document.getElementById('clipsBotAudio');
  }

  function setAudioPreferences(savedVolume, deafened) {
    const audio = getAudio();
    if (!audio) return;
    const personalVolume = typeof savedVolume === 'number' ? clamp(savedVolume, 0, 1) : localVolume();
    const stateVolume = currentState ? currentState.volume : DEFAULT_VOLUME;
    audio.dataset.uid = BOT_UID;
    audio.volume = clamp(stateVolume * personalVolume, 0, 1);
    audio.muted = !!deafened || locallyDeafened || personalVolume === 0;
  }

  function notify(message) {
    let node = document.getElementById('clipsBotNotice');
    if (!node) {
      node = document.createElement('div');
      node.id = 'clipsBotNotice';
      node.style.cssText = 'position:fixed;right:22px;bottom:22px;z-index:10020;max-width:360px;padding:11px 15px;border-radius:9px;background:#202225;color:#fff;box-shadow:0 6px 24px rgba(0,0,0,.4);font-size:13px;opacity:0;transform:translateY(8px);transition:opacity .18s,transform .18s;pointer-events:none;';
      document.body.appendChild(node);
    }
    node.textContent = message;
    node.style.opacity = '1';
    node.style.transform = 'translateY(0)';
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(function () {
      node.style.opacity = '0';
      node.style.transform = 'translateY(8px)';
    }, 3200);
  }

  function setPlayerVisible(visible) {
    const box = document.getElementById('clipsBotPlayerBox');
    if (!box) return;
    const show = !!visible;
    if (box.classList.contains('v14-open') !== show) box.classList.toggle('v14-open', show);
    const display = show ? 'block' : 'none';
    if (box.style.display !== display) box.style.display = display;
  }

  function clearLocalAudio() {
    const audio = getAudio();
    if (!audio) return;
    if (audio.paused && audio.muted && !audio.hasAttribute('src') && !audio.dataset.trackKey) return;
    audio.pause();
    audio.muted = true;
    audio.removeAttribute('src');
    delete audio.dataset.trackKey;
    audio.load();
  }

  function hasRealVoiceContext(state) {
    if (voiceLeaving || !state || !currentServerId || !currentUser || !activeServerData) return false;
    const context = typeof activeCallContext !== 'undefined' ? activeCallContext : null;
    const room = typeof lkRoom !== 'undefined' ? lkRoom : null;
    return !!(
      room && room.state === 'connected' &&
      context && context.type === 'server' &&
      context.serverId === currentServerId &&
      context.channelName === state.channel &&
      context.roomId === `srv_${currentServerId}_${state.channel}` &&
      activeServerData.voiceState &&
      activeServerData.voiceState[currentUser.uid] === state.channel
    );
  }

  function renderPlayer(state, visible) {
    const box = document.getElementById('clipsBotPlayerBox');
    if (!box) return;
    setPlayerVisible(visible);
    if (!visible || !state) return;
    const title = document.getElementById('botNowTitle');
    const cover = document.getElementById('v14Cover');
    const leader = document.getElementById('v14StartedBy');
    const titleText = state.currentTrack ? state.currentTrack.title : 'Черга порожня';
    if (title && title.textContent !== titleText) title.textContent = titleText;
    const coverSrc = state.currentTrack && state.currentTrack.cover
      ? state.currentTrack.cover
      : (window.getClipsBotAvatarSrc?.() || 'icon.ico');
    if (cover && cover.getAttribute('src') !== coverSrc) cover.src = coverSrc;
    const leaderText = state.startedBy && state.startedBy.nick ? `Запустив: ${state.startedBy.nick}` : 'ClipsBot';
    if (leader && leader.textContent !== leaderText) leader.textContent = leaderText;
    if (typeof window.renderClipsBotPlayer === 'function') window.renderClipsBotPlayer(state);
  }

  function reconcileAudio(state, visible) {
    const audio = getAudio();
    if (!audio) return;
    if (!visible || !state || !state.currentTrack || !['playing', 'paused'].includes(state.status)) {
      clearLocalAudio();
      return;
    }

    const key = state.currentTrack.id || state.currentTrack.previewUrl;
    const targetPosition = positionAt(state, sharedNow());
    if (audio.dataset.trackKey !== key || audio.getAttribute('src') !== state.currentTrack.previewUrl) {
      audio.pause();
      audio.src = state.currentTrack.previewUrl;
      audio.dataset.trackKey = key;
      audio.dataset.uid = BOT_UID;
      audio.load();
      audio.addEventListener('loadedmetadata', function syncInitialPosition() {
        if (audio.dataset.trackKey !== key) return;
        const latestPosition = currentState ? positionAt(currentState, sharedNow()) : targetPosition;
        if (Number.isFinite(audio.duration)) audio.currentTime = Math.min(latestPosition, audio.duration);
        else audio.currentTime = latestPosition;
        if (currentState && currentState.status === 'playing' && hasRealVoiceContext(currentState)) {
          setAudioPreferences();
          audio.play().catch(function (error) {
            console.error('ClipsBot playback failed:', error);
            notify('Не вдалося відтворити аудіо бота.');
          });
        }
      }, { once: true });
      setAudioPreferences();
      return;
    } else if (audio.readyState >= 1 && Number.isFinite(targetPosition) &&
        Math.abs(audio.currentTime - targetPosition) > 2) {
      const duration = Number.isFinite(audio.duration) ? audio.duration : targetPosition;
      audio.currentTime = Math.min(targetPosition, duration);
    }

    setAudioPreferences();
    if (state.status === 'paused') {
      audio.pause();
      return;
    }
    if (audio.readyState < 1) return;
    if (audio.paused) {
      audio.play().catch(function (error) {
        console.error('ClipsBot playback failed:', error);
        notify('Не вдалося відтворити аудіо бота.');
      });
    }
  }

  function syncPlaybackPosition() {
    const audio = getAudio();
    if (!audio || audio.readyState < 1 || !currentState || currentState.status !== 'playing' ||
        !hasRealVoiceContext(currentState) || !Number.isFinite(audio.currentTime)) return;
    const target = positionAt(currentState, sharedNow());
    if (Math.abs(audio.currentTime - target) > 2) {
      audio.currentTime = Number.isFinite(audio.duration) && audio.duration > 0
        ? Math.min(target, audio.duration)
        : target;
    }
  }

  function isKnownBot(uid, data) {
    if (uid === BOT_UID || uid.startsWith('mbot_')) return true;
    return !!(data && data.bots && data.bots[uid]);
  }

  function isMusicBot(uid, data) {
    return uid === BOT_UID || uid.startsWith('mbot_') ||
      !!(data && data.bots && data.bots[uid] && data.bots[uid].botType === 'music');
  }

  function musicBotPresencePatch(data, channel) {
    const patch = {};
    Object.keys(data && data.voiceState || {}).forEach(function (uid) {
      if (isMusicBot(uid, data)) patch[`voiceState/${uid}`] = null;
    });
    patch[`voiceState/${BOT_UID}`] = channel || null;
    return patch;
  }

  function hasMusicBot(data) {
    if (!data || !data.bots) return false;
    return !!data.bots[BOT_UID] || Object.values(data.bots).some(function (bot) {
      return bot && bot.botType === 'music';
    });
  }

  function clearIfChannelEmpty(serverId, data, state) {
    if (!state || !state.channel) {
      emptyChannelStopKey = null;
      return;
    }
    const voiceState = data.voiceState || {};
    const hasHuman = Object.entries(voiceState).some(function (entry) {
      return entry[1] === state.channel && !isKnownBot(entry[0], data);
    });
    if (hasHuman) {
      emptyChannelStopKey = null;
      return;
    }
    const key = `${serverId}:${state.channel}:${state.revision}:${state.updatedAt}`;
    if (emptyChannelStopKey === key) return;
    emptyChannelStopKey = key;
    update(ref(db, `servers/${serverId}`), {
      botState: null,
      ...musicBotPresencePatch(data)
    }).catch(function (error) {
      emptyChannelStopKey = null;
      console.error('Could not stop ClipsBot in an empty voice channel:', error);
      notify('Не вдалося вимкнути ClipsBot у порожньому каналі.');
    });
  }

  function clearOrphanedMusicBots(serverId, data, state) {
    if (state) {
      legacyCleanupKey = null;
      return;
    }
    const orphanIds = Object.keys(data.voiceState || {}).filter(function (uid) {
      return isMusicBot(uid, data);
    });
    if (!orphanIds.length && !data.botState) {
      legacyCleanupKey = null;
      return;
    }
    const key = `${serverId}:${orphanIds.sort().join(',')}:${data.botState && data.botState.updatedAt || 'invalid'}`;
    if (legacyCleanupKey === key) return;
    legacyCleanupKey = key;
    const patch = {};
    orphanIds.forEach(function (uid) { patch[`voiceState/${uid}`] = null; });
    if (data.botState) patch.botState = null;
    update(ref(db, `servers/${serverId}`), patch).catch(function (error) {
      legacyCleanupKey = null;
      console.error('Could not remove stale music bot voice entries:', error);
      notify('Не вдалося очистити застарілий стан музичного бота.');
    });
  }

  function onServerSnapshot(data) {
    activeServerData = data || null;
    currentServerId = data && data.id ? data.id : (currentUser && currentUser.activeServerId) || null;
    currentState = normalizeState(data && data.botState);
    if (currentServerId && data) {
      clearOrphanedMusicBots(currentServerId, data, currentState);
      if (currentState) clearIfChannelEmpty(currentServerId, data, currentState);
    }
    const visible = hasRealVoiceContext(currentState);
    renderPlayer(currentState, visible);
    reconcileAudio(currentState, visible);
  }

  async function getVoiceContext() {
    const context = typeof activeCallContext !== 'undefined' ? activeCallContext : null;
    const room = typeof lkRoom !== 'undefined' ? lkRoom : null;
    const serverId = currentServerId || (activeServerData && activeServerData.id);
    if (voiceLeaving || !room || room.state !== 'connected' || !context || context.type !== 'server' ||
        !serverId || context.serverId !== serverId || !currentUser || !activeServerData ||
        !context.channelName || context.roomId !== `srv_${serverId}_${context.channelName}`) {
      return null;
    }
    const voiceSnap = await get(ref(db, `servers/${serverId}/voiceState/${currentUser.uid}`));
    if (voiceSnap.val() !== context.channelName) return null;
    return { serverId, channel: context.channelName };
  }

  async function requireVoice() {
    const voice = await getVoiceContext();
    if (!voice) {
      notify('Зайдіть у голосовий канал, щоб увімкнути бота');
      return null;
    }
    return voice;
  }

  function nextRevision(state) {
    return Math.max(0, Number(state && state.revision) || 0) + 1;
  }

  async function transactState(serverId, transform) {
    const result = await runTransaction(ref(db, `servers/${serverId}/botState`), function (rawState) {
      const state = normalizeState(rawState);
      return transform(state, rawState);
    });
    if (!result.committed) throw new Error('Стан ClipsBot змінився. Повторіть дію.');
    return normalizeState(result.snapshot.val());
  }

  async function startTrack(track) {
    const selected = normalizeTrack(track);
    if (!selected) throw new Error('У треку немає дійсного аудіопосилання.');
    const voice = await requireVoice();
    if (!voice) return false;
    if (!hasMusicBot(activeServerData)) {
      notify('Додайте ClipsBot на сервері, щоб керувати музикою.');
      return false;
    }
    await update(ref(db, `servers/${voice.serverId}`), musicBotPresencePatch(activeServerData, voice.channel));
    const now = sharedNow();
    await transactState(voice.serverId, function (state) {
      const existing = state && state.channel === voice.channel && state.currentTrack &&
        ['playing', 'paused'].includes(state.status);
      if (existing) {
        return {
          ...state,
          queue: [...state.queue, selected],
          revision: nextRevision(state)
        };
      }
      return {
        version: 2,
        channel: voice.channel,
        botId: BOT_UID,
        currentTrack: selected,
        queue: [],
        status: 'playing',
        positionSec: 0,
        updatedAt: now,
        startedAt: now,
        volume: state ? state.volume : DEFAULT_VOLUME,
        startedBy: { uid: currentUser.uid, nick: currentUser.nick || currentUser.displayName || 'Учасник' },
        revision: nextRevision(state)
      };
    });
    return true;
  }

  async function pauseOrResume(forceStatus) {
    const voice = await requireVoice();
    if (!voice) return;
    await transactState(voice.serverId, function (state) {
      if (!state || state.channel !== voice.channel || !state.currentTrack) return;
      const status = forceStatus || (state.status === 'playing' ? 'paused' : 'playing');
      if (status === state.status) return state;
      const now = sharedNow();
      return {
        ...state,
        status,
        positionSec: positionAt(state, now),
        updatedAt: now,
        revision: nextRevision(state)
      };
    });
  }

  async function seekTo(seconds) {
    const voice = await requireVoice();
    if (!voice) return;
    const requested = Math.max(0, Number(seconds) || 0);
    await transactState(voice.serverId, function (state) {
      if (!state || state.channel !== voice.channel || !state.currentTrack) return;
      const duration = Number(getAudio() && getAudio().duration);
      return {
        ...state,
        positionSec: Number.isFinite(duration) && duration > 0 ? Math.min(requested, duration) : requested,
        updatedAt: sharedNow(),
        revision: nextRevision(state)
      };
    });
  }

  async function setSharedVolume(volume) {
    const voice = await requireVoice();
    if (!voice) return;
    const value = clamp(Number(volume), 0, 1);
    await transactState(voice.serverId, function (state) {
      if (!state || state.channel !== voice.channel) return;
      return { ...state, volume: value, revision: nextRevision(state) };
    });
  }

  async function skipTrack() {
    const voice = await requireVoice();
    if (!voice) return;
    const nextState = await transactState(voice.serverId, function (state) {
      if (!state || state.channel !== voice.channel) return;
      const [next, ...queue] = state.queue;
      if (!next) return null;
      const now = sharedNow();
      return {
        ...state,
        currentTrack: next,
        queue,
        status: 'playing',
        positionSec: 0,
        startedAt: now,
        updatedAt: now,
        revision: nextRevision(state)
      };
    });
    if (!nextState) {
      await update(ref(db, `servers/${voice.serverId}`), musicBotPresencePatch(activeServerData));
    }
  }

  async function onTrackEnded(trackKey) {
    const voice = await getVoiceContext();
    if (!voice) return;
    const result = await runTransaction(ref(db, `servers/${voice.serverId}/botState`), function (rawState) {
      const state = normalizeState(rawState);
      if (!state || state.channel !== voice.channel || !state.currentTrack ||
          (state.currentTrack.id || state.currentTrack.previewUrl) !== trackKey) return;
      const [next, ...queue] = state.queue;
      if (!next) return null;
      const now = sharedNow();
      return {
        ...state,
        currentTrack: next,
        queue,
        status: 'playing',
        positionSec: 0,
        startedAt: now,
        updatedAt: now,
        revision: nextRevision(state)
      };
    });
    if (!result.committed) return;
    if (!normalizeState(result.snapshot.val())) {
      await update(ref(db, `servers/${voice.serverId}`), musicBotPresencePatch(activeServerData));
    }
  }

  async function stopBot() {
    const voice = await requireVoice();
    if (!voice) return;
    await update(ref(db, `servers/${voice.serverId}`), {
      botState: null,
      ...musicBotPresencePatch(activeServerData)
    });
  }

  async function sendBotMessage(text, botMeta, sender) {
    if (!activeChatPath) {
      notify(text);
      return;
    }
    await push(ref(db, activeChatPath + '/messages'), {
      uid: sender && sender.uid || BOT_UID,
      author: sender && sender.name || 'ClipsBot',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isBot: true,
      botMeta: botMeta || null
    });
  }

  function parseCommand(raw) {
    const match = raw.match(/^(?:!m|m!)(play|search|skip|stop|pause|resume|queue|help)\b(?:\s+([\s\S]*))?$/i);
    return match ? { command: match[1].toLowerCase(), query: (match[2] || '').trim() } : null;
  }

  async function searchTracks(query) {
    if (typeof window.searchFullMusicTracks !== 'function') {
      throw new Error('Пошук музики тимчасово недоступний.');
    }
    return window.searchFullMusicTracks(query);
  }

  async function handleCommand(command, query, sender) {
    const voice = await requireVoice();
    if (!voice) return false;
    if (command === 'help') {
      await sendBotMessage('Команди ClipsBot: !msearch назва, !mplay назва, !mqueue, !mpause, !mresume, !mskip, !mstop.', null, sender);
      return true;
    }
    if (!hasMusicBot(activeServerData)) {
      await sendBotMessage('Додайте ClipsBot на сервері, щоб керувати музикою.', null, sender);
      return true;
    }

    if (command === 'search' || command === 'play') {
      if (!query) {
        await sendBotMessage(`Вкажіть назву треку: !m${command} назва пісні`, null, sender);
        return true;
      }
      const tracks = await searchTracks(query);
      if (!tracks.length) {
        await sendBotMessage(`Нічого не знайдено за запитом «${query}».`, null, sender);
        return true;
      }
      if (command === 'play') {
        const started = await startTrack(tracks[0]);
        if (started) await sendBotMessage(`Додано до черги: ${tracks[0].title}`, null, sender);
      } else {
        await sendBotMessage(`Результати пошуку «${query}» — виберіть трек:`, { type: 'search_results', tracks }, sender);
      }
      return true;
    }

    const state = normalizeState(activeServerData.botState);
    if (command === 'queue') {
      if (!state || state.channel !== voice.channel) {
        await sendBotMessage('Черга порожня.', null, sender);
        return true;
      }
      const lines = [];
      if (state.currentTrack) lines.push(`Зараз: ${state.currentTrack.title}`);
      state.queue.forEach(function (track, index) { lines.push(`${index + 1}. ${track.title}`); });
      await sendBotMessage(lines.length ? `Черга ClipsBot:\n${lines.join('\n')}` : 'Черга порожня.', null, sender);
      return true;
    }

    if (state && state.channel !== voice.channel) {
      await sendBotMessage('ClipsBot відтворює в іншому голосовому каналі.', null, sender);
      return true;
    }
    if (command === 'skip') await skipTrack();
    else if (command === 'stop') await stopBot(false);
    else if (command === 'pause') await pauseOrResume('paused');
    else if (command === 'resume') await pauseOrResume('playing');
    return true;
  }

  function withAction(action) {
    return async function () {
      if (actionPending) return;
      actionPending = true;
      try {
        await action.apply(null, arguments);
      } catch (error) {
        console.error('ClipsBot action failed:', error);
        notify(error && error.message ? error.message : 'Не вдалося виконати дію ClipsBot.');
      } finally {
        actionPending = false;
      }
    };
  }

  async function executeCustomMusicCommand(command, query, botId, botName) {
    const bot = activeServerData && activeServerData.bots && activeServerData.bots[botId];
    if (!bot || bot.botType !== 'music') {
      notify('Музичний бот більше не доступний на цьому сервері.');
      return;
    }
    return handleCommand(command, query, { uid: botId, name: botName || bot.name || 'Музичний бот' });
  }

  async function playChosenTrack(trackOrTitle, previewUrl, cover) {
    const track = typeof trackOrTitle === 'string'
      ? { title: trackOrTitle, previewUrl, cover }
      : trackOrTitle;
    return startTrack(track);
  }

  window.clipsBotController = {
    onServerSnapshot,
    onVoiceContextChanged: function () {
      if (typeof lkRoom !== 'undefined' && lkRoom && lkRoom.state === 'connected') voiceLeaving = false;
      const data = activeServerData;
      onServerSnapshot(data);
    },
    onVoiceLeaving: function () {
      voiceLeaving = true;
      setPlayerVisible(false);
      clearLocalAudio();
    },
    setDeafened: function (value) {
      locallyDeafened = !!value;
      setAudioPreferences();
    },
    applyLocalAudioSettings: setAudioPreferences,
    syncPlaybackPosition,
    onPlayerMetadata: function () {
      if (currentState) reconcileAudio(currentState, hasRealVoiceContext(currentState));
    },
    onAudioError: function (error) {
      if (error) console.error('ClipsBot media element reported an error:', error);
      notify('Не вдалося завантажити аудіо ClipsBot.');
    },
    pauseOrResume: withAction(pauseOrResume),
    seekTo: withAction(seekTo),
    setVolume: withAction(setSharedVolume),
    skip: withAction(skipTrack),
    onTrackEnded: function (trackKey) {
      return onTrackEnded(trackKey).catch(function (error) {
        console.error('Could not advance ClipsBot queue:', error);
        notify('Не вдалося синхронізувати чергу ClipsBot.');
      });
    },
    stop: withAction(stopBot),
    playTrack: withAction(playChosenTrack),
    executeCustomMusicCommand: withAction(executeCustomMusicCommand)
  };

  window.botPlayChosenTrack = window.clipsBotController.playTrack;
  window.botSkipTrack = window.clipsBotController.skip;
  window.botStopAll = window.clipsBotController.stop;

  if (typeof originalSendMessage === 'function') {
    window.sendMessage = async function () {
      const input = document.getElementById('chatInput');
      const raw = (input && input.value || '').trim();
      const parsed = parseCommand(raw);
      if (!parsed) return originalSendMessage.apply(this, arguments);
      if (actionPending) return;
      actionPending = true;
      try {
        const voice = await requireVoice();
        if (!voice) {
          if (input) input.value = '';
          return;
        }
        await originalSendMessage.apply(this, arguments);
        await handleCommand(parsed.command, parsed.query);
      } catch (error) {
        console.error('ClipsBot command failed:', error);
        const message = `Не вдалося виконати команду: ${error.message || 'помилка мережі'}`;
        notify(message);
        try {
          await sendBotMessage(message);
        } catch (messageError) {
          console.error('Could not report the ClipsBot command failure:', messageError);
        }
      } finally {
        actionPending = false;
      }
    };
  }

  if (typeof activeServerData !== 'undefined' && activeServerData) onServerSnapshot(activeServerData);
})();
