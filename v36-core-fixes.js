(function () {
  var deafened = localStorage.getItem('v36_deafened') === '1';
  var vols = {};
  try { vols = JSON.parse(localStorage.getItem('v36_user_vols') || '{}'); } catch (_) {}

  function myName() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.displayName || currentUser.username || currentUser.nick || 'Я').trim();
    }
    return 'Я';
  }

  function inVoice() {
    var vb = document.getElementById('voiceBar');
    if (vb && getComputedStyle(vb).display !== 'none' && vb.getBoundingClientRect().height > 8) return true;
    if (typeof currentVoiceChannel !== 'undefined' && currentVoiceChannel) return true;
    if (typeof voiceRoom !== 'undefined' && voiceRoom && voiceRoom.state === 'connected') return true;
    return false;
  }

  function applyAudioState() {
    var media = document.querySelectorAll('audio, video');
    for (var i = 0; i < media.length; i++) {
      var el = media[i];
      if (el.dataset.v36Local === '1') continue;
      var key = el.dataset.uid || el.id || ('m' + i);
      var saved = typeof vols[key] === 'number' ? vols[key] : 1;
      if (el.id === 'clipsBotAudio' && window.clipsBotController) {
        window.clipsBotController.applyLocalAudioSettings(saved, deafened);
        continue;
      }
      if (typeof setPeerVolume === 'function' && key && key.indexOf('m') !== 0 && el.id === 'raud_' + key) {
        setPeerVolume(key, saved);
        el.muted = deafened || saved === 0;
      } else {
        el.muted = deafened || saved === 0;
        el.volume = Math.max(0, Math.min(1, saved));
      }
    }
  }

  window.syncV36DeafenState = function (value) {
    deafened = !!value;
    applyAudioState();
  };

  function cleanupGhostMedia() {
    if (inVoice()) return;
    var botBox = document.getElementById('clipsBotPlayerBox');
    if (botBox && getComputedStyle(botBox).display !== 'none') {
      botBox.style.display = 'none';
    }
    var media = document.querySelectorAll('audio, video');
    for (var i = 0; i < media.length; i++) {
      try {
        if (!media[i].paused) media[i].pause();
        if (!media[i].srcObject) media[i].muted = true;
      } catch (_) {}
    }
  }

  function syncWatchTogether() { document.getElementById("v36WtShield")?.remove(); document.getElementById("v36WtBar")?.remove(); return;
    var box = document.querySelector('#watchTogetherModal, [id*="watchTogether" i], [id*="wtModal" i]');
    if (!box || getComputedStyle(box).display === 'none') return;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    var leader = localStorage.getItem('v36_wt_leader') || myName();
    var coHost = localStorage.getItem('v36_wt_cohost') || '';
    var canControl = (myName() === leader) || (coHost && myName() === coHost);

    var bar = document.getElementById('v36WtBar');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'v36WtBar';
      box.insertBefore(bar, box.firstChild);
    }
    bar.innerHTML = '';
    var info = document.createElement('span');
    info.textContent = 'Лідер: ' + leader + (coHost ? ' • +Право: ' + coHost : '');
    bar.appendChild(info);

    if (myName() === leader) {
      var grant = document.createElement('button');
      grant.type = 'button';
      grant.textContent = coHost ? 'Зняти право (' + coHost + ')' : '+ Дати право 1 людині';
      grant.style.cssText = 'border:0;border-radius:6px;padding:3px 8px;background:#facc15;color:#111;font-weight:800;cursor:pointer;font-size:11px;';
      grant.onclick = function () {
        if (coHost) {
          localStorage.removeItem('v36_wt_cohost');
        } else {
          var next = window.v54Ask('Введіть нік учасника, якому дати право керувати відео:', '');
          if (next && next.trim()) localStorage.setItem('v36_wt_cohost', next.trim());
        }
        syncWatchTogether();
      };
      bar.appendChild(grant);
    }

    var shield = document.getElementById('v36WtShield');
    if (!canControl) {
      if (!shield) {
        shield = document.createElement('div');
        shield.id = 'v36WtShield';
        shield.title = 'Пауза і перемотування доступні тільки лідеру';
        box.appendChild(shield);
      }
    } else if (shield) {
      shield.remove();
    }
  }

  var ctx = null;
  function ensureCtx() {
    if (ctx) return ctx;
    ctx = document.createElement('div');
    ctx.id = 'v36CtxMenu';
    document.body.appendChild(ctx);
    return ctx;
  }

  document.addEventListener('contextmenu', function (e) {
    var source = e.target instanceof Element ? e.target : null;
    if (!source || source.closest('#messagesList, .msg-item, [data-msg-id], #chatInput, .chat-input-box, #myCard')) return;
    var target = source.closest('#voiceChannelsContainer .voice-sub-user[data-uid], #membersSidebar .member-item[data-uid], .user-card[id^="rcard_"], video, .screen-share');
    if (!target) return;
    e.preventDefault();
    var m = ensureCtx();
    var cardHost = target.closest('.user-card[id^="rcard_"], [data-uid]'); var key = (cardHost && (cardHost.dataset.uid || (cardHost.id && cardHost.id.indexOf('rcard_') === 0 ? cardHost.id.slice(6) : ''))) || (target.id && target.id.indexOf('rcam_') === 0 ? target.id.slice(5) : '') || 'stream'; if (typeof currentUser !== 'undefined' && currentUser && key === currentUser.uid) return;
    var cur = typeof vols[key] === 'number' ? Math.round(vols[key] * 100) : 100;
    m.innerHTML = '';

    var title = document.createElement('div');
    title.style.cssText = 'font-weight:800;color:#fde047;border-bottom:1px solid rgba(255,255,255,0.1);padding-bottom:4px;';
    var labelNick = (typeof allUsersCache !== 'undefined' && allUsersCache[key] && allUsersCache[key].nick) || key; title.textContent = key === 'stream' ? 'Демонстрація екрана' : labelNick;
    m.appendChild(title);

    var lbl = document.createElement('div');
    lbl.textContent = 'Гучність: ' + cur + '%';
    m.appendChild(lbl);

    var rng = document.createElement('input');
    rng.type = 'range';
    rng.min = '0';
    rng.max = '200';
    rng.value = String(cur);
    rng.oninput = function () {
      var val = Number(rng.value);
      lbl.textContent = 'Гучність: ' + val + '%';
      vols[key] = Math.max(0, Math.min(2, val / 100)); if (typeof setPeerVolume === 'function' && key !== 'stream') setPeerVolume(key, vols[key]);
      localStorage.setItem('v36_user_vols', JSON.stringify(vols));
      applyAudioState();
    };
    m.appendChild(rng);

    var muteBtn = document.createElement('button');
    muteBtn.type = 'button';
    muteBtn.textContent = cur === 0 ? 'Увімкнути звук' : 'Заглушити';
    muteBtn.onclick = function () {
      var isNowMuted = (typeof vols[key] === 'number' ? vols[key] : 1) === 0;
      vols[key] = isNowMuted ? 1 : 0;
      if (typeof setPeerVolume === 'function' && key !== 'stream') setPeerVolume(key, vols[key]);
      localStorage.setItem('v36_user_vols', JSON.stringify(vols));
      applyAudioState();
      m.style.display = 'none';
    };
    m.appendChild(muteBtn);

    m.style.left = Math.min(window.innerWidth - 236, e.clientX) + 'px';
    m.style.top = Math.min(window.innerHeight - 170, e.clientY) + 'px';
    m.style.display = 'flex';
  });

  document.addEventListener('click', function (e) {
    if (ctx && !e.target.closest('#v36CtxMenu')) ctx.style.display = 'none';
    var btn = e.target.closest('button');
    if (btn) {
      var info = ((btn.id || '') + ' ' + (btn.title || '') + ' ' + (btn.getAttribute('aria-label') || '')).toLowerCase();
      if (/deafen|sound|headphone|звук/.test(info)) {
        if (btn.id === 'deafenBtn') {
          deafened = localStorage.getItem('v36_deafened') === '1';
        } else {
          deafened = !deafened;
          localStorage.setItem('v36_deafened', deafened ? '1' : '0');
          applyAudioState();
        }
      }
      if (/mute|mic|мікро/.test(info)) {
        document.querySelectorAll('audio').forEach(function (a) {
          if (a.srcObject) {
            a.srcObject.getAudioTracks().forEach(function (tr) {
              if (tr.label && /mic|мікро|input/i.test(tr.label)) tr.enabled = !tr.enabled;
            });
          }
        });
      }
    }
    setTimeout(cleanupGhostMedia, 150);
    setTimeout(syncWatchTogether, 180);
  });

  if (typeof require === 'function') {
    try {
      var ipc = require('electron').ipcRenderer;
      if (ipc && ipc.on) {
        ipc.on('v36-thumbar', function (_, action) {
          if (action === 'deafen') {
            if (typeof window.toggleDeafenCore === 'function') {
              window.toggleDeafenCore();
            } else {
              deafened = !deafened;
              localStorage.setItem('v36_deafened', deafened ? '1' : '0');
              applyAudioState();
            }
          } else if (action === 'mic') {
            var mb = document.querySelector('#micBtn, [id*="mic" i], [title*="Мікро" i]');
            if (mb) mb.click();
          }
        });
      }
    } catch (_) {}
  }

  setInterval(function () {
    cleanupGhostMedia();
    syncWatchTogether();
  }, 1500);
})();
(function () {
  var muteSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#ef4444" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 5.1 2.1"/><path d="M15 9.4V5a3 3 0 0 0-3-3"/><path d="M19 10v1a7 7 0 0 1-11.9 5"/><path d="M12 18v4"/><path d="M8 22h8"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';

  function isMicMutedNow() {
    if (typeof isMuted !== 'undefined') return !!isMuted;
    var btn = document.querySelector('#micBtn, [id*="mic" i], [title*="Мікро" i], [aria-label*="Мікро" i]');
    if (!btn) return false;
    var cls = (btn.className || '').toLowerCase();
    if (/muted|active|off|danger/.test(cls)) return true;
    var stroke = btn.querySelector('[stroke="#ef4444"], [stroke="#f87171"], [fill="#ef4444"]');
    return !!stroke;
  }

  function getMyNick() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.displayName || currentUser.username || currentUser.nick || '').trim();
    }
    return '';
  }

  function syncSidebarMuteIcon() {
    var box = document.getElementById('voiceChannelsContainer');
    if (!box) return;
    var nick = getMyNick();
    if (!nick) return;
    var muted = isMicMutedNow();
    var nodes = box.querySelectorAll('span, div');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length > 0 || (el.textContent || '').trim() !== nick) continue;
      var row = el.parentElement;
      if (!row) continue;
      var icon = row.querySelector('.v36-side-mute');
      if (muted) {
        if (!icon) {
          icon = document.createElement('span');
          icon.className = 'v36-side-mute';
          icon.title = 'Мікрофон вимкнено';
          icon.style.cssText = 'display:inline-flex;align-items:center;margin-left:auto;padding-left:6px;flex-shrink:0;';
          icon.innerHTML = muteSvg;
          row.appendChild(icon);
        }
      } else if (icon) {
        icon.remove();
      }
    }
  }

  document.addEventListener('click', function () {
    setTimeout(syncSidebarMuteIcon, 60);
    setTimeout(syncSidebarMuteIcon, 220);
  });
  setInterval(function () {
    if (!document.hidden) syncSidebarMuteIcon();
  }, 900);
})();
(function () {
  var md = navigator.mediaDevices;
  if (!md || md.__v36ScreenFallback) return;
  md.__v36ScreenFallback = true;

  if (typeof md.getDisplayMedia === 'function') {
    var origDisplay = md.getDisplayMedia.bind(md);
    md.getDisplayMedia = function (opts) {
      return origDisplay(opts).catch(function (err) {
        if (opts && opts.audio) {
          var retryOpts = Object.assign({}, opts, { audio: false });
          return origDisplay(retryOpts);
        }
        throw err;
      });
    };
  }

  if (typeof md.getUserMedia === 'function') {
    var origUser = md.getUserMedia.bind(md);
    md.getUserMedia = function (opts) {
      return origUser(opts).catch(function (err) {
        var isDesktop = opts && opts.audio && (
          opts.audio.chromeMediaSource === 'desktop' ||
          (opts.audio.mandatory && opts.audio.mandatory.chromeMediaSource === 'desktop')
        );
        if (isDesktop && opts.video) {
          return origUser({ video: opts.video, audio: false });
        }
        throw err;
      });
    };
  }
})();
(function () {
  var expandCss =
    '.v36-wt-expanded {' +
      'position: fixed !important;' +
      'inset: 42px 0 68px 0 !important;' +
      'width: auto !important;' +
      'height: auto !important;' +
      'max-width: none !important;' +
      'max-height: none !important;' +
      'margin: 0 !important;' +
      'border-radius: 0 !important;' +
      'z-index: 9500 !important;' +
      'display: flex !important;' +
      'flex-direction: column !important;' +
    '}' +
    '.v36-wt-expanded iframe, .v36-wt-expanded video {' +
      'flex: 1 1 auto !important;' +
      'width: 100% !important;' +
      'height: 100% !important;' +
      'max-height: none !important;' +
    '}' +
    '.v36-wt-focus-btn {' +
      'display: inline-flex;' +
      'align-items: center;' +
      'justify-content: center;' +
      'width: 26px;' +
      'height: 26px;' +
      'margin-left: auto;' +
      'margin-right: 6px;' +
      'border: 1px solid rgba(255, 255, 255, 0.16);' +
      'border-radius: 7px;' +
      'background: rgba(255, 255, 255, 0.08);' +
      'color: #f8fafc;' +
      'cursor: pointer;' +
      'padding: 0;' +
    '}' +
    '.v36-wt-focus-btn:hover { background: rgba(99, 102, 241, 0.4); }';

  var iconExpand = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>';
  var iconShrink = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>';

  function ensureStyle() {
    if (document.getElementById('v36WtExpandCss')) return;
    var st = document.createElement('style');
    st.id = 'v36WtExpandCss';
    st.textContent = expandCss;
    document.head.appendChild(st);
  }

  function mountExpandBtn() {
    ensureStyle();
    var nodes = document.querySelectorAll('span, div');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length > 0) continue;
      if ((el.textContent || '').indexOf('Watch Together — лідер') === -1) continue;
      var header = el.parentElement;
      var box = header && header.parentElement;
      if (!header || !box || header.querySelector('.v36-wt-focus-btn')) continue;

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'v36-wt-focus-btn';
      btn.title = 'Розгорнути у вікні';
      btn.innerHTML = iconExpand;
      btn.onclick = function (e) {
        e.stopPropagation();
        var on = box.classList.toggle('v36-wt-expanded');
        btn.innerHTML = on ? iconShrink : iconExpand;
        btn.title = on ? 'Згорнути назад' : 'Розгорнути у вікні';
      };

      var closeBtn = header.querySelector('button:last-of-type');
      if (closeBtn) header.insertBefore(btn, closeBtn);
      else header.appendChild(btn);
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var exp = document.querySelector('.v36-wt-expanded');
    if (!exp) return;
    exp.classList.remove('v36-wt-expanded');
    var b = exp.querySelector('.v36-wt-focus-btn');
    if (b) {
      b.innerHTML = iconExpand;
      b.title = 'Розгорнути у вікні';
    }
  });

  document.addEventListener('click', function () {
    setTimeout(mountExpandBtn, 80);
    setTimeout(mountExpandBtn, 300);
  });
  setInterval(function () {
    if (!document.hidden) mountExpandBtn();
  }, 1000);
})();