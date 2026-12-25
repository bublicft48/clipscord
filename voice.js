const { Room, RoomEvent, Track } = require('livekit-client');
const { AccessToken } = require('livekit-server-sdk');
const { ipcRenderer } = require('electron');

const LK_URL = 'wss://clipscord-86xs8axu.livekit.cloud';
const LK_KEY = 'APIWaQGQDk57ZDL';
const LK_SECRET = 'ItjagPec0XhaEl2Swc8rAYwyI3JnpagsDSFdrrKM6e2';

let lkRoom = null;
let isMuted = false, isDeafened = localStorage.getItem('v36_deafened') === '1', isSharing = false, isCamOn = false;
let activeCallContext = null;
let activeSpeakersIds = [], remotePeers = {}, friendVolume = 1.0;
let incomingCallData = null, ringtoneTimer = null;

function playRingtoneBeep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523, ctx.currentTime);
    osc.frequency.setValueAtTime(659, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.18, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45);
    osc.start(); osc.stop(ctx.currentTime + 0.45);
  } catch (e) {}
}

function listenForIncomingCalls() {
  if (!currentUser) return;
  onValue(ref(db, 'calls/' + currentUser.uid), (snap) => {
    const data = snap.val();
    const banner = document.getElementById('incomingCallBanner');
    if (data && data.status === 'ringing') {
      incomingCallData = data;
      const caller = allUsersCache[data.fromUid] || { nick: data.fromNick || 'Друг', avatar: null };
      document.getElementById('callerName').innerText = caller.nick;
      document.getElementById('callerSub').innerText = data.video ? 'Вхідний відеодзвінок...' : 'Вхідний голосовий дзвінок...';
      document.getElementById('callerAvatar').innerHTML = caller.avatar ? `<img src="${caller.avatar}">` : caller.nick[0].toUpperCase();
      banner.style.display = 'flex';
      if (!ringtoneTimer) {
        playRingtoneBeep();
        ringtoneTimer = setInterval(playRingtoneBeep, 2200);
      }
    } else {
      banner.style.display = 'none';
      if (ringtoneTimer) { clearInterval(ringtoneTimer); ringtoneTimer = null; }
      incomingCallData = null;
    }
  });
}

async function startDirectCall(withVideo = false) {
  if (!activeDmPartner) return;
  const partner = allUsersCache[activeDmPartner];
  const dmRoomId = 'dm_' + [currentUser.uid, activeDmPartner].sort().join('_');

  await set(ref(db, 'calls/' + activeDmPartner), {
    fromUid: currentUser.uid,
    fromNick: currentUser.nick,
    roomId: dmRoomId,
    video: withVideo,
    status: 'ringing',
    ts: Date.now()
  });

  await connectLiveKitMedia(dmRoomId, partner ? partner.nick : activeDmPartner, 'dm');
  if (withVideo && !isCamOn) await toggleCamera();
}

async function acceptIncomingCall() {
  if (!incomingCallData) return;
  const call = { ...incomingCallData };
  await update(ref(db, 'calls/' + currentUser.uid), { status: 'accepted' });
  openDirectChat(call.fromUid);
  await connectLiveKitMedia(call.roomId, call.fromNick, 'dm');
  if (call.video && !isCamOn) await toggleCamera();
}

async function declineIncomingCall() {
  if (!currentUser) return;
  await set(ref(db, 'calls/' + currentUser.uid), null);
}
let audioBoostCtx = null;
let screenGainNode = null;
let screenAudioMuted = false;
const boostedAudioNodes = new Map();

function disconnectBoostedAudio(elementId) {
  const nodes = boostedAudioNodes.get(elementId);
  if (!nodes) return;
  nodes.source.disconnect();
  nodes.gain.disconnect();
  boostedAudioNodes.delete(elementId);
}

function attachBoostedAudio(track, elementId, initialGain = 1.0) {
  disconnectBoostedAudio(elementId);
  const el = track.attach();
  el.id = elementId;
  if (elementId.startsWith('raud_')) el.dataset.uid = elementId.slice(5);
  const peerId = elementId.startsWith('raud_') ? elementId.slice(5) : '';
  const muted = isDeafened || (elementId === 'screenAud' && screenAudioMuted) ||
    !!(peerId && remotePeers[peerId]?.muted);
  el.muted = muted;
  try {
    if (!audioBoostCtx) audioBoostCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = audioBoostCtx.createMediaStreamSource(new MediaStream([track.mediaStreamTrack]));
    const gain = audioBoostCtx.createGain();
    gain.gain.value = muted ? 0 : initialGain;
    src.connect(gain);
    gain.connect(audioBoostCtx.destination);
    boostedAudioNodes.set(elementId, { source: src, gain });
    el.volume = 0;
    return { el, gain };
  } catch (e) {
    el.volume = Math.min(1, initialGain);
    return { el, gain: null };
  }
}

function cleanupVoiceMedia() {
  boostedAudioNodes.forEach(nodes => {
    nodes.source.disconnect();
    nodes.gain.disconnect();
  });
  boostedAudioNodes.clear();
  document.querySelectorAll('#remoteMediaContainer audio, #remoteMediaContainer video, #screenVideo, #myCamVideo, .cam-video').forEach(media => {
    media.pause();
    media.muted = true;
    media.srcObject = null;
    media.removeAttribute('src');
    media.load();
  });
  document.getElementById('remoteMediaContainer')?.replaceChildren();
  document.getElementById('remoteCardsContainer')?.replaceChildren();
  screenGainNode = null;
  activeScreenPub = null;
  watchingScreen = false;
  remotePeers = {};
}

function attachRemoteMediaTrack(track, pub, p) {
  if (!track) return;
  if (track.kind === Track.Kind.Audio) {
    const oldEl = document.getElementById(pub.source === Track.Source.ScreenShareAudio ? 'screenAud' : 'raud_' + p.identity);
    if (oldEl) oldEl.remove();
    if (pub.source === Track.Source.ScreenShareAudio) {
      const svGain = parseFloat(document.getElementById('screenVolSlider')?.value || '1');
      const res = attachBoostedAudio(track, 'screenAud', svGain);
      screenGainNode = res.gain;
      document.getElementById('remoteMediaContainer').appendChild(res.el);
    } else {
      const peerVol = remotePeers[p.identity]?.vol ?? 1.0;
      const res = attachBoostedAudio(track, 'raud_' + p.identity, peerVol);
      if (remotePeers[p.identity]) remotePeers[p.identity].gainNode = res.gain;
      document.getElementById('remoteMediaContainer').appendChild(res.el);
    }
  } else if (track.kind === Track.Kind.Video) {
    if (pub.source === Track.Source.Camera) {
      ensureRemoteCard(p.identity);
      const v = document.getElementById('rcam_' + p.identity);
      if (v) { track.attach(v); v.style.display = 'block'; v.play().catch(() => {}); }
    } else {
      const sv = document.getElementById('screenVideo');
      track.attach(sv);
      document.getElementById('screenWrapper').style.display = 'block';
      sv.play().catch(() => {});
    }
  }
}

async function connectLiveKitMedia(roomId, labelTitle, callType = 'server') {
  if (lkRoom && lkRoom.state === 'connected' && activeCallContext && activeCallContext.roomId === roomId) {
    document.getElementById('friendsScreen').style.display = 'none';
    document.getElementById('chatScreen').style.display = 'none';
    document.getElementById('voiceScreen').style.display = 'flex';
    document.getElementById('topTitle').innerText = (callType === 'dm' ? '📞 ' : '🔊 ') + labelTitle;
    window.clipsBotController?.onVoiceContextChanged();
    return;
  }
  if (lkRoom) await leaveVoice(true);

  playSound('join');
  activeCallContext = {
    type: callType,
    roomId,
    channelName: labelTitle,
    serverId: callType === 'server' ? activeServerData?.id || currentUser?.activeServerId || null : null
  };
    localStorage.setItem('clipscord_last_voice', JSON.stringify({ roomId, labelTitle, callType, serverId: currentUser?.activeServerId || null }));
  remotePeers = {};
  document.getElementById('remoteMediaContainer').innerHTML = '';
  document.getElementById('remoteCardsContainer').innerHTML = '';

  document.getElementById('friendsScreen').style.display = 'none';
  document.getElementById('chatScreen').style.display = 'none';
  document.getElementById('voiceScreen').style.display = 'flex';
  document.getElementById('voiceBar').style.display = 'flex';
  document.getElementById('topTitle').innerText = (callType === 'dm' ? '📞 ' : '🔊 ') + labelTitle;
  document.getElementById('voiceChannelLabel').innerText = labelTitle;

  const at = new AccessToken(LK_KEY, LK_SECRET, { identity: currentUser.uid, name: currentUser.nick });
  at.addGrant({ roomJoin: true, room: roomId, canPublish: true, canSubscribe: true, canPublishData: true });

  lkRoom = new Room({ adaptiveStream: false, dynacast: false });

  lkRoom.on(RoomEvent.Disconnected, () => {
    window.clipsBotController?.onVoiceLeaving();
  });

  lkRoom.on(RoomEvent.ParticipantConnected, (p) => {
    remotePeers[p.identity] = { uid: p.identity, nick: p.name || p.identity, muted: false, micOff: false, vol: 1.0, gainNode: null };
    ensureRemoteCard(p.identity);
  });

  lkRoom.on(RoomEvent.ParticipantDisconnected, (p) => {
    delete remotePeers[p.identity];
    disconnectBoostedAudio('raud_' + p.identity);
    document.getElementById('rcard_' + p.identity)?.remove();
    document.getElementById('raud_' + p.identity)?.remove();
  });

  lkRoom.on(RoomEvent.TrackPublished, (pub) => {
    if (pub.setSubscribed) pub.setSubscribed(pub.source !== Track.Source.ScreenShare);
  });

  lkRoom.on(RoomEvent.TrackSubscribed, (track, pub, p) => attachRemoteMediaTrack(track, pub, p));

  lkRoom.on(RoomEvent.TrackMuted, (pub, p) => {
    if (pub.kind === Track.Kind.Audio && remotePeers[p.identity]) {
      remotePeers[p.identity].micOff = true;
      ensureRemoteCard(p.identity);
    }
  });

  lkRoom.on(RoomEvent.TrackUnmuted, (pub, p) => {
    if (pub.kind === Track.Kind.Audio && remotePeers[p.identity]) {
      remotePeers[p.identity].micOff = false;
      ensureRemoteCard(p.identity);
    }
  });

  lkRoom.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
    activeSpeakersIds = speakers.map(s => s.identity);
    const myCard = document.getElementById('myCard');
    if (myCard) myCard.classList.toggle('speaking', !isMuted && activeSpeakersIds.includes(currentUser.uid));
    Object.keys(remotePeers).forEach(id => {
      const rc = document.getElementById('rcard_' + id);
      if (rc) rc.classList.toggle('speaking', activeSpeakersIds.includes(id));
    });
  });

  lkRoom.on(RoomEvent.DataReceived, (payload) => {
    const data = JSON.parse(new TextDecoder().decode(payload));
    if (isDeafened) return;
    if (data.type === 'sound') playMeme(data.sound, true);
    if (data.type === 'custom_sound' && !isSoundpadMuted && data.data) {
      const a = new Audio(data.data);
      a.volume = 0.7;
      a.muted = isDeafened;
      a.play().catch(() => {});
    }
  });

  await lkRoom.connect(LK_URL, await at.toJwt());
  const prefs = getAudioVideoPrefs();
  await lkRoom.localParticipant.setMicrophoneEnabled(!isMuted, {
    deviceId: prefs.micId ? { exact: prefs.micId } : undefined,
    noiseSuppression: prefs.noise ?? true,
    echoCancellation: true
  });

  lkRoom.remoteParticipants.forEach(p => {
    remotePeers[p.identity] = { uid: p.identity, nick: p.name || p.identity, muted: false, micOff: false, vol: 1.0, gainNode: null };
    ensureRemoteCard(p.identity);
    p.trackPublications.forEach(pub => {
      if (pub.setSubscribed) pub.setSubscribed(pub.source !== Track.Source.ScreenShare);
      if (pub.kind === Track.Kind.Audio && pub.isMuted) remotePeers[p.identity].micOff = true;
      if (pub.track) attachRemoteMediaTrack(pub.track, pub, p);
    });
    ensureRemoteCard(p.identity);
  });

  if (callType === 'server' && currentUser.activeServerId) {
    await update(ref(db, `servers/${currentUser.activeServerId}/voiceState`), { [currentUser.uid]: labelTitle });
    onDisconnect(ref(db, `servers/${currentUser.activeServerId}/voiceState/${currentUser.uid}`)).remove();

  }
  window.clipsBotController?.onVoiceContextChanged();
}

function ensureRemoteCard(uid) {
  const user = allUsersCache[uid] || remotePeers[uid] || { nick: uid, avatar: null };
  let card = document.getElementById('rcard_' + uid);
  if (!card) {
    card = document.createElement('div');
    card.className = 'user-card';
    card.id = 'rcard_' + uid;
    card.dataset.uid = uid;
    card.onclick = () => toggleFullscreenEl(card);
    document.getElementById('remoteCardsContainer').appendChild(card);
  }
  const avaHtml = user.avatar ? `<img src="${user.avatar}">` : user.nick[0].toUpperCase();
  const peer = remotePeers[uid] || { muted: false, micOff: false, vol: 1.0 };
  const micBadge = (peer.micOff || peer.muted) ? `<span style="color:#da373c;">🔇</span>` : '';
  const volPct = Math.round((peer.vol ?? 1.0) * 100);

  card.innerHTML = `<video id="rcam_${uid}" class="cam-video" autoplay playsinline></video>
    <div class="big-avatar" style="background:#23a559;">${avaHtml}</div>
    <div class="card-label"><span>${user.nick}</span>${micBadge}</div>
    <div class="peer-vol-box" onclick="event.stopPropagation()">
      <span style="font-size:11px;cursor:pointer;" onclick="togglePeerMute('${uid}')" title="Вимкнути/увімкнути звук друга">${peer.muted ? '🔇' : '🔊'}</span>
      <input type="range" class="peer-vol-slider" min="0" max="2" step="0.05" value="${peer.vol ?? 1.0}" oninput="setPeerVolume('${uid}', this.value)" title="Гучність: ${volPct}%">
    </div>`;
}

function setPeerVolume(uid, val) {
  if (!remotePeers[uid]) return;
  const v = parseFloat(val);
  remotePeers[uid].vol = v;
  if (remotePeers[uid].gainNode) remotePeers[uid].gainNode.gain.value = isDeafened || remotePeers[uid].muted ? 0 : v;
  const aud = document.getElementById('raud_' + uid);
  if (aud && !remotePeers[uid].gainNode) aud.volume = Math.min(1, v);
}

function togglePeerMute(uid) {
  if (!remotePeers[uid]) return;
  remotePeers[uid].muted = !remotePeers[uid].muted;
  if (remotePeers[uid].gainNode) {
    remotePeers[uid].gainNode.gain.value = isDeafened || remotePeers[uid].muted ? 0 : (remotePeers[uid].vol ?? 1.0);
  }
  const aud = document.getElementById('raud_' + uid);
  if (aud) aud.muted = remotePeers[uid].muted || isDeafened;
  ensureRemoteCard(uid);
}

function changeScreenVolume() {
  const v = parseFloat(document.getElementById('screenVolSlider')?.value || '1');
  if (screenGainNode) screenGainNode.gain.value = isDeafened || screenAudioMuted ? 0 : v;
  const aud = document.getElementById('screenAud');
  if (aud) {
    aud.muted = isDeafened || screenAudioMuted;
    if (!screenGainNode) aud.volume = Math.min(1, v);
  }
}

function toggleFullscreenEl(el) {
  if (!document.fullscreenElement) el.requestFullscreen().catch(() => {});
  else document.exitFullscreen().catch(() => {});
}

async function openScreenPicker() {
  if (isSharing) return stopScreen();
  const sources = await ipcRenderer.invoke('get-screen-sources');
  const grid = document.getElementById('screenSourcesGrid');
  grid.innerHTML = sources.map(s => `<div class="source-card" onclick="startScreenWithSource('${s.id}')"><img src="${s.thumb}"><div>${s.name}</div></div>`).join('');
  document.getElementById('screenPickerModal').style.display = 'flex';
}
function closeScreenPicker() { document.getElementById('screenPickerModal').style.display = 'none'; }

async function startScreenWithSource(sourceId) {
  closeScreenPicker();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { mandatory: { chromeMediaSource: 'desktop' } },
      video: { mandatory: { chromeMediaSource: 'desktop', chromeMediaSourceId: sourceId } }
    });
    const vTrack = stream.getVideoTracks()[0];
    await lkRoom.localParticipant.publishTrack(vTrack, { source: Track.Source.ScreenShare });
    const aTrack = stream.getAudioTracks()[0];
    if (aTrack) await lkRoom.localParticipant.publishTrack(aTrack, { source: Track.Source.ScreenShareAudio }).catch(() => {});

    const sv = document.getElementById('screenVideo');
    sv.srcObject = stream;
    sv.muted = true;
    document.getElementById('screenWrapper').style.display = 'block';
    isSharing = true;
    document.getElementById('screenBtn').classList.add('active');
    if (typeof refreshVoiceVisuals === 'function') refreshVoiceVisuals();
    vTrack.onended = () => stopScreen();
  } catch (e) { alert('Помилка трансляції: ' + e.message); }
}

async function stopScreen() {
  if (lkRoom && lkRoom.state === 'connected') {
    const vPub = lkRoom.localParticipant.getTrackPublication(Track.Source.ScreenShare);
    if (vPub && vPub.track) { await lkRoom.localParticipant.unpublishTrack(vPub.track).catch(() => {}); vPub.track.stop(); }
    const aPub = lkRoom.localParticipant.getTrackPublication(Track.Source.ScreenShareAudio);
    if (aPub && aPub.track) { await lkRoom.localParticipant.unpublishTrack(aPub.track).catch(() => {}); aPub.track.stop(); }
  }
  const sv = document.getElementById('screenVideo');
  sv.srcObject = null;
  document.getElementById('screenWrapper').style.display = 'none';
  isSharing = false;
  document.getElementById('screenBtn').classList.remove('active');
  if (typeof refreshVoiceVisuals === 'function') refreshVoiceVisuals();
}


let testMicStream = null, testMicCtx = null, testMicTimer = null;
let testCamStream = null;

function getAudioVideoPrefs() {
  try { return JSON.parse(localStorage.getItem('clipscord_av_prefs') || '{}'); }
  catch (e) { return {}; }
}

function saveAudioVideoPrefs() {
  const prefs = {
    micId: document.getElementById('micDeviceSelect')?.value || '',
    speakerId: document.getElementById('speakerDeviceSelect')?.value || '',
    camId: document.getElementById('camDeviceSelect')?.value || '',
    gate: parseInt(document.getElementById('micGateSlider')?.value || '15', 10),
    noise: document.getElementById('noiseSuppCheck')?.checked ?? true
  };
  localStorage.setItem('clipscord_av_prefs', JSON.stringify(prefs));
  const gv = document.getElementById('gateVal');
  if (gv) gv.innerText = prefs.gate + '%';

  Object.keys(remotePeers).forEach(id => {
    const aud = document.getElementById('raud_' + id);
    if (aud && prefs.speakerId && aud.setSinkId) aud.setSinkId(prefs.speakerId).catch(() => {});
  });
}

async function populateMediaDevices() {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const prefs = getAudioVideoPrefs();
    const mics = devices.filter(d => d.kind === 'audioinput');
    const spks = devices.filter(d => d.kind === 'audiooutput');
    const cams = devices.filter(d => d.kind === 'videoinput');

    const micSel = document.getElementById('micDeviceSelect');
    const spkSel = document.getElementById('speakerDeviceSelect');
    const camSel = document.getElementById('camDeviceSelect');

    if (micSel) micSel.innerHTML = mics.map((d, i) => `<option value="${d.deviceId}" ${d.deviceId === prefs.micId ? 'selected' : ''}>${d.label || 'Мікрофон ' + (i + 1)}</option>`).join('');
    if (spkSel) spkSel.innerHTML = spks.map((d, i) => `<option value="${d.deviceId}" ${d.deviceId === prefs.speakerId ? 'selected' : ''}>${d.label || 'Динаміки ' + (i + 1)}</option>`).join('');
    if (camSel) camSel.innerHTML = cams.map((d, i) => `<option value="${d.deviceId}" ${d.deviceId === prefs.camId ? 'selected' : ''}>${d.label || 'Камера ' + (i + 1)}</option>`).join('');

    if (document.getElementById('micGateSlider')) {
      document.getElementById('micGateSlider').value = prefs.gate ?? 15;
      document.getElementById('gateVal').innerText = (prefs.gate ?? 15) + '%';
    }
    if (document.getElementById('noiseSuppCheck')) {
      document.getElementById('noiseSuppCheck').checked = prefs.noise ?? true;
    }
  } catch (e) {}
}

async function toggleMicTest() {
  const btn = document.getElementById('micTestBtn');
  const bar = document.getElementById('micTestLevelBar');
  if (testMicStream) {
    clearInterval(testMicTimer);
    testMicStream.getTracks().forEach(t => t.stop());
    if (testMicCtx) testMicCtx.close().catch(() => {});
    testMicStream = null; testMicCtx = null;
    bar.style.width = '0%';
    btn.innerText = '🎙️ Перевірити мікрофон';
    return;
  }
  try {
    const prefs = getAudioVideoPrefs();
    testMicStream = await navigator.mediaDevices.getUserMedia({
      audio: prefs.micId ? { deviceId: { exact: prefs.micId } } : true
    });
    testMicCtx = new (window.AudioContext || window.webkitAudioContext)();
    const src = testMicCtx.createMediaStreamSource(testMicStream);
    const analyser = testMicCtx.createAnalyser();
    analyser.fftSize = 256;
    src.connect(analyser);
    src.connect(testMicCtx.destination);
    const data = new Uint8Array(analyser.frequencyBinCount);
    btn.innerText = '⏹️ Зупинити тест мікрофона';
    testMicTimer = setInterval(() => {
      analyser.getByteFrequencyData(data);
      const avg = data.reduce((a, b) => a + b, 0) / data.length;
      const pct = Math.min(100, Math.round((avg / 128) * 100));
      const gate = parseInt(document.getElementById('micGateSlider')?.value || '15', 10);
      bar.style.width = pct + '%';
      bar.style.background = pct >= gate ? '#23a559' : '#80848e';
    }, 60);
  } catch (e) { alert('Не вдалося запустити тест мікрофона: ' + e.message); }
}

async function toggleCamTest() {
  const btn = document.getElementById('camTestBtn');
  const vid = document.getElementById('camTestPreview');
  if (testCamStream) {
    testCamStream.getTracks().forEach(t => t.stop());
    testCamStream = null;
    vid.srcObject = null;
    vid.style.display = 'none';
    btn.innerText = '📹 Перевірити відео';
    return;
  }
  try {
    const prefs = getAudioVideoPrefs();
    testCamStream = await navigator.mediaDevices.getUserMedia({
      video: prefs.camId ? { deviceId: { exact: prefs.camId } } : true
    });
    vid.srcObject = testCamStream;
    vid.style.display = 'block';
    btn.innerText = '⏹️ Зупинити відео';
  } catch (e) { alert('Не вдалося запустити камеру: ' + e.message); }
}

let activeScreenPub=null,watchingScreen=false,wasMutedBeforeDeafen=false,recordingMicBind=false;
const deviceSessionId='dev_'+Math.random().toString(36).slice(2,10);

function playVoiceToggleTone(t){try{const c=new(window.AudioContext||window.webkitAudioContext)(),o=c.createOscillator(),g=c.createGain();o.connect(g);g.connect(c.destination);o.type='sine';const n=c.currentTime;o.frequency.setValueAtTime(t==='mute'||t==='deafen'?420:300,n);o.frequency.exponentialRampToValueAtTime(t==='mute'||t==='deafen'?220:540,n+0.13);g.gain.setValueAtTime(0.15,n);g.gain.exponentialRampToValueAtTime(0.001,n+0.14);o.start(n);o.stop(n+0.15);}catch(e){}}
function syncMyVoiceMeta(){if(!lkRoom||lkRoom.state!=='connected')return;try{lkRoom.localParticipant.setMetadata(JSON.stringify({muted:isMuted,deafened:isDeafened,deviceId:deviceSessionId}));}catch(e){}}
function reattachActiveVideos(){if(!lkRoom||lkRoom.state!=='connected')return;lkRoom.remoteParticipants.forEach(p=>{p.trackPublications.forEach(pub=>{if(pub.kind===Track.Kind.Video&&pub.source===Track.Source.Camera&&pub.track){const v=document.getElementById('rcam_'+p.identity);if(v&&v.srcObject!==pub.track.mediaStream){pub.track.attach(v);v.style.display='block';v.play().catch(()=>{});}}});});}

const _origEnsureRemoteCard=ensureRemoteCard;
ensureRemoteCard=function(uid){_origEnsureRemoteCard(uid);const p=remotePeers[uid]||{},c=document.getElementById('rcard_'+uid);if(c){const l=c.querySelector('.card-label');if(l){const u=allUsersCache[uid]||p||{nick:uid};l.innerHTML='<span>'+u.nick+'</span>'+(p.deafened?' <span style="color:#da373c;">🎧</span>':'')+((p.micOff||p.muted||p.deafened)?' <span style="color:#da373c;">🔇</span>':'');}}reattachActiveVideos();};

function updateScreenShareBanner() {
  const banner = document.getElementById('screenInviteBanner');
  const text = document.getElementById('screenInviteText');
  const button = document.getElementById('watchScreenBtn');
  if (!banner) return;
  if (isSharing || !activeScreenPub?.pub) {
    banner.style.display = 'none';
    document.getElementById('screenWrapper').style.display = 'none';
    watchingScreen = false;
    return;
  }
  banner.style.display = 'flex';
  document.getElementById('screenWrapper').style.display = watchingScreen ? 'block' : 'none';
  text.innerText = '🖥️ ' + (activeScreenPub.nick || 'Учасник') + ' транслює екран';
  button.innerText = watchingScreen ? '✕ Не дивитися' : '👁️ Дивитися демку';
  button.style.background = watchingScreen ? '#da373c' : '#23a559';
}

function toggleWatchScreen() {
  if (!activeScreenPub?.pub) return;
  if (watchingScreen) {
    stopWatchingScreen();
    return;
  }
  watchingScreen = true;
  activeScreenPub.pub.setSubscribed?.(true);
  if (activeScreenPub.pub.track) {
    attachRemoteMediaTrack(activeScreenPub.pub.track, activeScreenPub.pub, activeScreenPub.participant);
  }
  document.getElementById('screenWrapper').style.display = 'block';
  updateScreenShareBanner();
}

function stopWatchingScreen() {
  watchingScreen = false;
  activeScreenPub?.pub?.setSubscribed?.(false);
  const video = document.getElementById('screenVideo');
  if (video && !isSharing) {
    video.pause();
    video.srcObject = null;
  }
  document.getElementById('screenWrapper').style.display = 'none';
  updateScreenShareBanner();
}

function applyDeafenToIncomingMedia() {
  Object.keys(remotePeers).forEach(id => {
    const peer = remotePeers[id];
    if (peer.gainNode) peer.gainNode.gain.value = isDeafened || peer.muted ? 0 : (peer.vol ?? 1);
    const audio = document.getElementById('raud_' + id);
    if (audio) audio.muted = isDeafened || peer.muted;
  });
  if (screenGainNode) {
    const volume = parseFloat(document.getElementById('screenVolSlider')?.value || '1');
    screenGainNode.gain.value = isDeafened || screenAudioMuted ? 0 : volume;
  }
  const screenAudio = document.getElementById('screenAud');
  if (screenAudio) screenAudio.muted = isDeafened || screenAudioMuted;
  const botAudio = document.getElementById('clipsBotAudio');
  if (botAudio) botAudio.muted = isDeafened;
  window.clipsBotController?.setDeafened(isDeafened);
  if (typeof window.setWatchTogetherMuted === 'function') {
    window.setWatchTogetherMuted(isDeafened);
  }

  const screenVideo = document.getElementById('screenVideo');
  if (screenVideo && !isSharing) {
    if (isDeafened) {
      if (screenVideo.dataset.deafenMuted !== '1') {
        screenVideo.dataset.preDeafenMuted = screenVideo.muted ? '1' : '0';
        screenVideo.dataset.deafenMuted = '1';
      }
      screenVideo.muted = true;
    } else if (screenVideo.dataset.deafenMuted === '1') {
      screenVideo.muted = screenVideo.dataset.preDeafenMuted === '1';
      delete screenVideo.dataset.deafenMuted;
      delete screenVideo.dataset.preDeafenMuted;
    }
  }
  window.syncV36DeafenState?.(isDeafened);
}

toggleMic=async function(silent=false){isMuted=!isMuted;if(!silent)playVoiceToggleTone(isMuted?'mute':'unmute');if(lkRoom?.state==='connected'){await lkRoom.localParticipant.setMicrophoneEnabled(!isMuted).catch(()=>{});syncMyVoiceMeta();}document.getElementById('micBtn')?.classList.toggle('off',isMuted);document.getElementById('sideMicBtn')?.classList.toggle('muted',isMuted);if(document.getElementById('micBtn'))document.getElementById('micBtn').innerText=isMuted?'🔇':'🎤';if(document.getElementById('sideMicBtn'))document.getElementById('sideMicBtn').innerText=isMuted?'🔇':'🎤';const m=document.getElementById('myCardMuteIcon');if(m)m.style.display=isMuted?'inline':'none';};
toggleDeafen = async function() {
  isDeafened = !isDeafened;
  localStorage.setItem('v36_deafened', isDeafened ? '1' : '0');
  playVoiceToggleTone(isDeafened ? 'deafen' : 'undeafen');
  if (isDeafened) {
    wasMutedBeforeDeafen = isMuted;
    if (!isMuted) await toggleMic(true);
  } else if (!wasMutedBeforeDeafen && isMuted) {
    await toggleMic(true);
  }
  applyDeafenToIncomingMedia();
  syncMyVoiceMeta();
  document.getElementById('deafenBtn')?.classList.toggle('muted', isDeafened);
  const button = document.getElementById('deafenBtn');
  if (button) button.innerText = isDeafened ? '🔇' : '🎧';
};
window.toggleDeafenCore = toggleDeafen;

window.addEventListener('DOMContentLoaded', () => {
  const deafenButton = document.getElementById('deafenBtn');
  if (deafenButton) {
    deafenButton.classList.toggle('muted', isDeafened);
    deafenButton.innerText = isDeafened ? '🔇' : '🎧';
  }
  applyDeafenToIncomingMedia();
  try {
    ipcRenderer.on('clipscord-toggle-deafen', () => toggleDeafen());
  } catch (e) {}

  const screen = document.getElementById('screenWrapper');
  if (screen) screen.addEventListener('contextmenu', event => {
    event.preventDefault();
    event.stopPropagation();
    let menu = document.getElementById('screenAudioContextMenu');
    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'screenAudioContextMenu';
      menu.style.cssText = 'position:fixed;z-index:10020;display:none;flex-direction:column;gap:8px;min-width:190px;padding:12px;background:#202127;border:1px solid #3f4148;border-radius:10px;box-shadow:0 10px 28px rgba(0,0,0,.55);color:#fff;';
      document.body.appendChild(menu);
    }
    menu.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = 'Звук демонстрації';
    const volumeLabel = document.createElement('label');
    volumeLabel.textContent = 'Гучність';
    const volume = document.createElement('input');
    volume.type = 'range';
    volume.min = '0';
    volume.max = '2';
    volume.step = '0.1';
    volume.value = document.getElementById('screenVolSlider')?.value || '1';
    volume.oninput = () => {
      const slider = document.getElementById('screenVolSlider');
      if (slider) slider.value = volume.value;
      changeScreenVolume();
    };
    const mute = document.createElement('button');
    mute.type = 'button';
    mute.className = 'mini-btn';
    mute.textContent = screenAudioMuted ? 'Увімкнути звук' : 'Заглушити';
    mute.onclick = () => {
      screenAudioMuted = !screenAudioMuted;
      applyDeafenToIncomingMedia();
      menu.style.display = 'none';
    };
    menu.append(title, volumeLabel, volume, mute);
    menu.style.left = Math.max(8, Math.min(window.innerWidth - 220, event.clientX)) + 'px';
    menu.style.top = Math.max(8, Math.min(window.innerHeight - 150, event.clientY)) + 'px';
    menu.style.display = 'flex';
  });
  document.addEventListener('click', event => {
    const menu = document.getElementById('screenAudioContextMenu');
    if (menu && !menu.contains(event.target)) menu.style.display = 'none';
  });
});

const _origConnectLiveKitMedia = connectLiveKitMedia;
connectLiveKitMedia = async function(roomId, labelTitle, callType = 'server') {
  activeScreenPub = null;
  watchingScreen = false;
  updateScreenShareBanner();
  if (currentUser) {
    await set(ref(db, 'activeVoiceSession/' + currentUser.uid), {
      deviceId: deviceSessionId, roomId, ts: Date.now()
    }).catch(() => {});
  }
  await _origConnectLiveKitMedia(roomId, labelTitle, callType);
  if (!lkRoom) return;
  syncMyVoiceMeta();
  lkRoom.on(RoomEvent.TrackPublished, (pub, participant) => {
    if (pub.source === Track.Source.ScreenShare) {
      pub.setSubscribed?.(false);
      activeScreenPub = {
        ...(activeScreenPub || {}),
        pub,
        participant,
        nick: participant.name || participant.identity
      };
      updateScreenShareBanner();
    } else if (pub.source === Track.Source.ScreenShareAudio) {
      pub.setSubscribed?.(true);
      activeScreenPub = {
        ...(activeScreenPub || {}),
        audioPub: pub,
        participant,
        nick: participant.name || participant.identity
      };
      applyDeafenToIncomingMedia();
    } else {
      pub.setSubscribed?.(true);
    }
  });
  lkRoom.on(RoomEvent.TrackUnpublished, pub => {
    if (pub.source === Track.Source.ScreenShare) {
      const video = document.getElementById('screenVideo');
      if (video && !isSharing) {
        video.pause();
        video.srcObject = null;
      }
      disconnectBoostedAudio('screenAud');
      document.getElementById('screenAud')?.remove();
      screenGainNode = null;
      activeScreenPub = null;
      watchingScreen = false;
      updateScreenShareBanner();
    } else if (pub.source === Track.Source.ScreenShareAudio) {
      disconnectBoostedAudio('screenAud');
      document.getElementById('screenAud')?.remove();
      screenGainNode = null;
      if (activeScreenPub) activeScreenPub.audioPub = null;
    }
  });
  lkRoom.on(RoomEvent.ParticipantDisconnected, participant => {
    if (activeScreenPub?.participant?.identity !== participant.identity) return;
    disconnectBoostedAudio('screenAud');
    document.getElementById('screenAud')?.remove();
    screenGainNode = null;
    activeScreenPub = null;
    watchingScreen = false;
    updateScreenShareBanner();
  });
  lkRoom.on(RoomEvent.ParticipantMetadataChanged, (meta, participant) => {
    try {
      const data = JSON.parse(meta || '{}');
      if (remotePeers[participant.identity]) {
        remotePeers[participant.identity].micOff = !!data.muted;
        remotePeers[participant.identity].deafened = !!data.deafened;
        ensureRemoteCard(participant.identity);
      }
    } catch (e) {}
  });
  lkRoom.remoteParticipants.forEach(participant => {
    try {
      const data = JSON.parse(participant.metadata || '{}');
      if (remotePeers[participant.identity]) {
        remotePeers[participant.identity].micOff = !!data.muted;
        remotePeers[participant.identity].deafened = !!data.deafened;
      }
    } catch (e) {}
    participant.trackPublications.forEach(pub => {
      if (pub.source === Track.Source.ScreenShare) {
        pub.setSubscribed?.(false);
        activeScreenPub = {
          ...(activeScreenPub || {}),
          pub,
          participant,
          nick: participant.name || participant.identity
        };
        updateScreenShareBanner();
      } else if (pub.source === Track.Source.ScreenShareAudio) {
        pub.setSubscribed?.(true);
        activeScreenPub = {
          ...(activeScreenPub || {}),
          audioPub: pub,
          participant,
          nick: participant.name || participant.identity
        };
      }
    });
    ensureRemoteCard(participant.identity);
  });
  applyDeafenToIncomingMedia();
};

function initPcKeybind(){const mob=/Android|iPhone|iPad/i.test(navigator.userAgent)||window.innerWidth<=768,s=document.getElementById('pcKeybindSection');if(mob&&s){s.style.display='none';return;}const sv=localStorage.getItem('clipscord_mic_bind')||'F4',b=document.getElementById('micBindBtn');if(b)b.innerText=sv?'⌨️ Клавіша: '+sv:'⌨️ Не призначено';try{ipcRenderer.send('set-mic-bind',sv);}catch(e){}}
function startRecordingMicBind(){recordingMicBind=true;const b=document.getElementById('micBindBtn');if(b)b.innerText='⏺️ Натисніть клавішу...';}
function clearMicBind(){recordingMicBind=false;localStorage.setItem('clipscord_mic_bind','');const b=document.getElementById('micBindBtn');if(b)b.innerText='⌨️ Не призначено';try{ipcRenderer.send('set-mic-bind','');}catch(e){}}
window.addEventListener('keydown',(e)=>{if(!recordingMicBind)return;e.preventDefault();e.stopPropagation();recordingMicBind=false;let k=e.key.length===1?e.key.toUpperCase():e.key;if(k===' ')k='Space';localStorage.setItem('clipscord_mic_bind',k);const b=document.getElementById('micBindBtn');if(b)b.innerText='⌨️ Клавіша: '+k;try{ipcRenderer.send('set-mic-bind',k);}catch(e){}},true);
try{ipcRenderer.on('global-toggle-mic',()=>toggleMic());}catch(e){}
window.addEventListener('DOMContentLoaded',()=>{initPcKeybind();setInterval(reattachActiveVideos,2500);});

(function () {
  function injectSelfFocusCss() {
    if (document.getElementById('v42MyCardFocusCss')) return;
    var st = document.createElement('style');
    st.id = 'v42MyCardFocusCss';
    st.textContent =
      '#myCard { cursor: pointer; }' +
      '#myCard.v42-self-focus {' +
        'position: fixed !important;' +
        'margin: 0 !important;' +
        'max-width: none !important;' +
        'max-height: none !important;' +
        'box-sizing: border-box !important;' +
        'z-index: 9400 !important;' +
        'border-radius: 14px !important;' +
      '}' +
      '#myCard.v42-self-focus video {' +
        'width: 100% !important;' +
        'height: 100% !important;' +
        'object-fit: contain !important;' +
      '}';
    document.head.appendChild(st);
  }

  function fitSelfCard(card) {
    if (!card || !card.classList.contains('v42-self-focus')) return;
    var host = card.parentElement;
    var r = host ? host.getBoundingClientRect() : null;
    var left = r && r.left > 0 ? Math.round(r.left) + 12 : 324;
    var top = r && r.top > 40 ? Math.round(r.top) + 10 : 88;
    var right = r && r.right > left + 120 ? Math.round(window.innerWidth - r.right) + 12 : 16;
    var bottom = 92;
    card.style.setProperty('left', left + 'px', 'important');
    card.style.setProperty('top', top + 'px', 'important');
    card.style.setProperty('width', Math.max(240, window.innerWidth - left - right) + 'px', 'important');
    card.style.setProperty('height', Math.max(180, window.innerHeight - top - bottom) + 'px', 'important');
  }

  function clearSelfCard(card) {
    if (!card) return;
    card.classList.remove('v42-self-focus');
    card.style.removeProperty('left');
    card.style.removeProperty('top');
    card.style.removeProperty('width');
    card.style.removeProperty('height');
  }

  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('#myCard');
    if (!card) return;
    if (e.target.closest('button, input, select')) return;
    injectSelfFocusCss();
    if (card.classList.contains('v42-self-focus')) {
      clearSelfCard(card);
    } else {
      card.classList.add('v42-self-focus');
      fitSelfCard(card);
    }
  });

  window.addEventListener('resize', function () {
    fitSelfCard(document.getElementById('myCard'));
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') clearSelfCard(document.getElementById('myCard'));
  });
})();
(function () {
  if (window.__v45AudioDedup) return;
  window.__v45AudioDedup = true;

  function pruneDuplicateAudios() {
    var seen = {};
    var nodes = document.querySelectorAll('audio');
    for (var i = nodes.length - 1; i >= 0; i--) {
      var el = nodes[i];
      var key = el.id || (el.dataset && el.dataset.uid ? 'raud_' + el.dataset.uid : '');
      if (!key) continue;
      if (seen[key]) {
        try { el.pause(); el.srcObject = null; } catch (e) {}
        el.remove();
      } else {
        seen[key] = el;
      }
    }
  }

  function silenceDirectIfBoosted() {
    if (typeof remotePeers === 'undefined' || !remotePeers) return;
    Object.keys(remotePeers).forEach(function (uid) {
      var peer = remotePeers[uid];
      if (!peer || !peer.gainNode) return;
      var el = document.getElementById('raud_' + uid);
      if (el && el.volume !== 0) {
        el.volume = 0;
      }
    });
  }

  new MutationObserver(function () {
    pruneDuplicateAudios();
    silenceDirectIfBoosted();
  }).observe(document.documentElement, { childList: true, subtree: true });

  setInterval(function () {
    pruneDuplicateAudios();
    silenceDirectIfBoosted();
  }, 1200);
})();