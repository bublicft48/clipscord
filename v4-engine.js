(function () {
  let focusedCardId = null;
  let gameBoostMode = localStorage.getItem('clipscord_game_mode') === '1';

  window.playVoiceToggleTone = function (type) {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const now = ctx.currentTime;
      const playNote = (freq, start, dur, vol = 0.18) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + start);
        gain.gain.setValueAtTime(vol, now + start);
        gain.gain.exponentialRampToValueAtTime(0.001, now + start + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now + start); osc.stop(now + start + dur + 0.01);
      };
      if (type === 'mute' || type === 'deafen') {
        playNote(520, 0, 0.08, 0.19); playNote(310, 0.075, 0.13, 0.21);
      } else {
        playNote(370, 0, 0.08, 0.19); playNote(660, 0.075, 0.13, 0.21);
      }
    } catch (e) {}
  };

  function applyGlobalDeafenState() {
    if (typeof audioBoostCtx !== 'undefined' && audioBoostCtx && audioBoostCtx.state === 'suspended') {
      audioBoostCtx.resume().catch(() => {});
    }
    if (typeof remotePeers !== 'undefined') {
      Object.keys(remotePeers).forEach(id => {
        const peer = remotePeers[id];
        const mutedNow = isDeafened || peer.muted;
        const targetGain = mutedNow ? 0 : (peer.vol ?? 1.0);
        if (peer.gainNode) peer.gainNode.gain.value = targetGain;
        const aud = document.getElementById('raud_' + id);
        if (aud) { aud.muted = mutedNow; if (!peer.gainNode) aud.volume = Math.min(1, targetGain); }
      });
    }
    const sv = parseFloat(document.getElementById('screenVolSlider')?.value || '1');
    if (typeof screenGainNode !== 'undefined' && screenGainNode) screenGainNode.gain.value = isDeafened ? 0 : sv;
    const sa = document.getElementById('screenAud');
    if (sa) sa.muted = isDeafened;
    document.getElementById('deafenBtn')?.classList.toggle('muted', isDeafened);
  }

  window.toggleMic = async function (silent = false) {
    if (isMuted && isDeafened) { isDeafened = false; applyGlobalDeafenState(); }
    isMuted = !isMuted;
    if (!silent) window.playVoiceToggleTone(isMuted ? 'mute' : 'unmute');
    if (typeof lkRoom !== 'undefined' && lkRoom && lkRoom.state === 'connected') {
      await lkRoom.localParticipant.setMicrophoneEnabled(!isMuted).catch(() => {});
      if (typeof syncMyVoiceMeta === 'function') syncMyVoiceMeta();
    }
    if (typeof refreshVoiceVisuals === 'function') refreshVoiceVisuals();
  };

  window.toggleDeafen = async function () {
    isDeafened = !isDeafened;
    window.playVoiceToggleTone(isDeafened ? 'deafen' : 'undeafen');
    if (isDeafened) {
      wasMutedBeforeDeafen = isMuted; isMuted = true;
      if (typeof lkRoom !== 'undefined' && lkRoom && lkRoom.state === 'connected') {
        await lkRoom.localParticipant.setMicrophoneEnabled(false).catch(() => {});
      }
    } else if (!wasMutedBeforeDeafen) {
      isMuted = false;
      if (typeof lkRoom !== 'undefined' && lkRoom && lkRoom.state === 'connected') {
        await lkRoom.localParticipant.setMicrophoneEnabled(true).catch(() => {});
      }
    }
    applyGlobalDeafenState();
    if (typeof syncMyVoiceMeta === 'function') syncMyVoiceMeta();
    if (typeof refreshVoiceVisuals === 'function') refreshVoiceVisuals();
  };

  window.setPeerVolume = function (uid, val) {
    if (typeof remotePeers === 'undefined' || !remotePeers[uid]) return;
    const v = Math.max(0, Math.min(2, parseFloat(val)));
    remotePeers[uid].vol = v;
    if (typeof audioBoostCtx !== 'undefined' && audioBoostCtx && audioBoostCtx.state === 'suspended') {
      audioBoostCtx.resume().catch(() => {});
    }
    const effective = (isDeafened || remotePeers[uid].muted) ? 0 : v;
    if (remotePeers[uid].gainNode) remotePeers[uid].gainNode.gain.value = effective;
    const aud = document.getElementById('raud_' + uid);
    if (aud) { aud.muted = effective === 0; if (!remotePeers[uid].gainNode) aud.volume = Math.min(1, effective); }
  };

  window.parseYoutubeEmbed = function (url) {
    const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
    return m ? (['https://www.youtube', '.com/embed/'].join('') + m[1] + '?autoplay=1&rel=0') : null;
  };

  window.declineIncomingCall = async function () {
    const banner = document.getElementById('incomingCallBanner');
    if (banner) banner.style.display = 'none';
    if (typeof ringtoneTimer !== 'undefined' && ringtoneTimer) { clearInterval(ringtoneTimer); ringtoneTimer = null; }
    incomingCallData = null;
    if (typeof currentUser !== 'undefined' && currentUser) {
      await set(ref(db, 'calls/' + currentUser.uid), null).catch(() => {});
    }
  };

  window.toggleFullscreenEl = function (el) {
    if (!el) return;
    if (el.id === 'screenWrapper') {
      if (!document.fullscreenElement) el.requestFullscreen().catch(() => {});
      else document.exitFullscreen().catch(() => {});
      return;
    }
    if (el.id) { focusedCardId = (focusedCardId === el.id) ? null : el.id; syncV4VoiceStage(); }
  };
  function collectLiveVoiceUids(chName) {
    const ids = new Set();
    const vs = (typeof activeServerData !== 'undefined' && activeServerData?.voiceState) || {};
    Object.entries(vs).forEach(([uid, r]) => { if (r === chName) ids.add(uid); });
    if (typeof lkRoom !== 'undefined' && lkRoom?.state === 'connected' && activeCallContext?.type === 'server' && activeCallContext.channelName === chName) {
      if (currentUser) ids.add(currentUser.uid);
      lkRoom.remoteParticipants.forEach(p => ids.add(p.identity));
    }
    return Array.from(ids);
  }
  function syncV4VoiceStage() {
    const grid = document.getElementById('voiceCardsGrid');
    if (!grid) return;
    const myCard = document.getElementById('myCard');
    if (myCard && !myCard.dataset.v4Click) { myCard.dataset.v4Click = '1'; myCard.onclick = () => window.toggleFullscreenEl(myCard); }
    const cards = Array.from(grid.querySelectorAll('.user-card'));
    cards.forEach(c => {
      const v = c.querySelector('video');
      const live = !!(v && v.srcObject && v.srcObject.active && v.videoWidth > 0);
      if (v && !live && c.id !== 'myCard') { v.srcObject = null; v.style.display = 'none'; }
      c.classList.toggle('has-video', live);
    });
    const target = focusedCardId ? document.getElementById(focusedCardId) : cards.find(c => c.classList.contains('has-video'));
    if (target && cards.length > 1) {
      grid.classList.add('v4-stage-mode');
      let fs = document.getElementById('v4StageFocusSlot'), dr = document.getElementById('v4StageDockRow');
      if (!fs) { fs = document.createElement('div'); fs.id = 'v4StageFocusSlot'; grid.prepend(fs); }
      if (!dr) { dr = document.createElement('div'); dr.id = 'v4StageDockRow'; grid.appendChild(dr); }
      if (target.parentElement !== fs) fs.appendChild(target);
      cards.filter(c => c !== target).forEach(c => { if (c.parentElement !== dr) dr.appendChild(c); });
    } else if (grid.classList.contains('v4-stage-mode')) {
      grid.classList.remove('v4-stage-mode');
      const rem = document.getElementById('remoteCardsContainer');
      cards.forEach(c => { if (c.id === 'myCard') grid.insertBefore(c, rem || null); else if (rem) rem.appendChild(c); });
      document.getElementById('v4StageFocusSlot')?.remove(); document.getElementById('v4StageDockRow')?.remove();
    }
  }
  function syncSidebarAndOnline() {
    if (document.getElementById('voiceScreen')?.style.display === 'flex') {
      ['chatSearchBtn', 'chatSearchInp'].forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
    }
    if (typeof activeServerData === 'undefined' || !activeServerData) return;
    document.querySelectorAll('#voiceChannelsContainer .channel').forEach(row => {
      const chName = (row.querySelector('span')?.textContent || '').replace(/^🔊\s*/, '').trim();
      const sub = row.nextElementSibling;
      if (!sub || !sub.classList.contains('voice-sub-list')) return;
      const uids = collectLiveVoiceUids(chName);
      if (uids.length > 0 && sub.children.length !== uids.length) {
        sub.innerHTML = uids.map(uid => {
          const u = (typeof allUsersCache !== 'undefined' && allUsersCache[uid]) || { nick: uid };
          const ava = u.avatar ? `<img src="${u.avatar}">` : (u.nick?.[0] || '?').toUpperCase();
          return `<div class="voice-sub-user"><div class="voice-sub-ava">${ava}</div><span>${u.nick}</span></div>`;
        }).join('');
      }
    });
    if (typeof lkRoom !== 'undefined' && lkRoom?.state === 'connected') {
      document.querySelectorAll('#serverMembersList .member-item').forEach(item => {
        const m = item.getAttribute('onclick')?.match(/openUserCard\('([^']+)'\)/);
        if (m && (lkRoom.remoteParticipants.has(m[1]) || m[1] === currentUser?.uid)) {
          const dot = item.querySelector('.status-dot');
          if (dot?.classList.contains('offline')) { dot.classList.remove('offline'); dot.classList.add('online'); }
          const st = item.querySelector('.member-sub');
          if (st?.textContent.trim() === 'Не в мережі') st.textContent = '🔊 У голосовому каналі';
        }
      });
    }
  }
  window.toggleGameBoostMode = () => { gameBoostMode = !gameBoostMode; localStorage.setItem('clipscord_game_mode', gameBoostMode ? '1' : '0'); document.body.classList.toggle('bg-idle-mode', gameBoostMode || document.hidden); };
  window.filterSettingsNav = q => { const t = (q || '').trim().toLowerCase(); document.querySelectorAll('#settingsOverlay .settings-nav .channel').forEach(el => { el.style.display = (!t || el.textContent.toLowerCase().includes(t)) ? '' : 'none'; }); };
  window.renderV4Palette = q => {
    const box = document.getElementById('v4PaletteResults'); if (!box) return;
    const t = (q || '').trim().toLowerCase();
    const list = [
      { label: gameBoostMode ? '🎮 Ігровий режим (HoI4 FPS): УВІМК' : '🎮 Ігровий режим (Макс. FPS HoI4)', run: () => window.toggleGameBoostMode() },
      { label: '🤖 Каталог та конструктор ботів', run: () => window.openBotsModal?.() },
      { label: '⚙️ Налаштування профілю та звуку', run: () => window.openSettings?.() },
      { label: '⚡ ClipsBoost / ClipsTurbo', run: () => window.openBoostStore?.() },
      { label: '👥 Список друзів', run: () => window.openHomeView?.() }
    ];
    const f = list.filter(a => !t || a.label.toLowerCase().includes(t));
    box.innerHTML = f.map(a => `<div class="v4-ctx-item"><span>${a.label}</span></div>`).join('');
    box.querySelectorAll('.v4-ctx-item').forEach((el, i) => { el.onclick = () => { document.getElementById('v4PaletteModal').style.display = 'none'; f[i].run(); }; });
  };
  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      const pm = document.getElementById('v4PaletteModal'); if (!pm) return;
      pm.style.display = pm.style.display === 'flex' ? 'none' : 'flex';
      if (pm.style.display === 'flex') { const i = document.getElementById('v4PaletteInput'); i.value = ''; i.focus(); window.renderV4Palette(''); }
    }
  });
  document.addEventListener('contextmenu', e => {
    const msg = e.target.closest('.msg-item'), mem = e.target.closest('.member-item'), menu = document.getElementById('v4CtxMenu');
    if (!menu || (!msg && !mem)) return;
    e.preventDefault();
    if (msg) {
      const txt = (msg.querySelector('.msg-text')?.textContent || '').trim();
      const m = (msg.querySelector('[onclick*="deleteChatMessage"]')?.getAttribute('onclick') || '').match(/deleteChatMessage\('([^']+)'\)/);
      const id = m ? m[1] : '';
      menu.innerHTML = (id ? `<div class="v4-ctx-reacts">${['👍','😂','🔥','❤️','💀'].map(x => `<span onclick="toggleReaction('${id}','${x}');document.getElementById('v4CtxMenu').style.display='none'">${x}</span>`).join('')}</div>` : '') +
        `<div class="v4-ctx-item" id="v4Copy"><span>📋 Копіювати</span></div>` + (id ? `<div class="v4-ctx-item danger" id="v4Del"><span>🗑️ Видалити</span></div>` : '');
      document.getElementById('v4Copy')?.addEventListener('click', () => { navigator.clipboard?.writeText(txt).catch(() => {}); menu.style.display = 'none'; });
      document.getElementById('v4Del')?.addEventListener('click', () => { window.deleteChatMessage?.(id); menu.style.display = 'none'; });
    } else {
      const m = (mem.getAttribute('onclick') || '').match(/openUserCard\('([^']+)'\)/);
      if (!m) return;
      menu.innerHTML = `<div class="v4-ctx-item" onclick="openUserCard('${m[1]}');document.getElementById('v4CtxMenu').style.display='none'"><span>👤 Профіль</span></div>` +
        `<div class="v4-ctx-item" onclick="openDirectChat('${m[1]}');document.getElementById('v4CtxMenu').style.display='none'"><span>💬 Написати</span></div>` +
        `<div class="v4-ctx-item danger" onclick="window.kickFromVoiceChannel?.('${m[1]}');document.getElementById('v4CtxMenu').style.display='none'"><span>✖ Вигнати з войсу</span></div>`;
    }
    menu.style.left = Math.min(window.innerWidth - 230, e.clientX) + 'px'; menu.style.top = Math.min(window.innerHeight - 190, e.clientY) + 'px'; menu.style.display = 'block';
  });
  document.addEventListener('click', e => { const m = document.getElementById('v4CtxMenu'); if (m && !e.target.closest('#v4CtxMenu')) m.style.display = 'none'; });
  window.addEventListener('DOMContentLoaded', () => {
    const nav = document.querySelector('#settingsOverlay .settings-nav');
    if (nav && !document.getElementById('v4SettingsHeader')) {
      const w = document.createElement('div'); w.id = 'v4SettingsHeader';
      w.innerHTML = '<div class="v4-settings-profile" onclick="switchSettingsTab(\'account\')"><div class="avatar" id="v4SetAva">U</div><div><div id="v4SetNick" style="font-size:14px;font-weight:800;">Профіль</div><div style="font-size:11px;color:var(--text-sub);">Редагувати профіль</div></div></div><input type="text" class="v4-settings-search" placeholder="🔍 Пошук налаштувань..." oninput="window.filterSettingsNav(this.value)">';
      nav.prepend(w);
    }
    if (!document.getElementById('v4CtxMenu')) { const m = document.createElement('div'); m.id = 'v4CtxMenu'; document.body.appendChild(m); }
    if (!document.getElementById('v4PaletteModal')) {
      const p = document.createElement('div'); p.id = 'v4PaletteModal'; p.onclick = e => { if (e.target === p) p.style.display = 'none'; };
      p.innerHTML = '<div class="v4-palette-box"><input id="v4PaletteInput" type="text" class="modal-input" style="margin:0;width:100%;" placeholder="⚡ Пошук дій..." oninput="window.renderV4Palette(this.value)"><div id="v4PaletteResults" style="display:flex;flex-direction:column;gap:4px;"></div></div>';
      document.body.appendChild(p);
    }
    document.body.classList.toggle('bg-idle-mode', gameBoostMode || document.hidden);
    window.addEventListener('blur', () => document.body.classList.add('bg-idle-mode'));
    window.addEventListener('focus', () => { if (!gameBoostMode) document.body.classList.remove('bg-idle-mode'); });
    setInterval(() => {
      if (document.hidden && gameBoostMode) return;
      if (typeof currentUser !== 'undefined' && currentUser) {
        const sn = document.getElementById('v4SetNick'), sa = document.getElementById('v4SetAva');
        if (sn) sn.textContent = currentUser.nick;
        if (sa) sa.innerHTML = currentUser.avatar ? `<img src="${currentUser.avatar}">` : (currentUser.nick?.[0] || 'U').toUpperCase();
      }
      syncSidebarAndOnline(); syncV4VoiceStage();
    }, 900);
  });
})();