(function () {
  var SHOP_TAGS = {
    tag_listener: { text: '🎧 Слухач', border: '#38bdf8', bg: 'rgba(56,189,248,0.16)', color: '#e0f2fe' },
    tag_worker: { text: '🛠️ Роботяга', border: '#94a3b8', bg: 'rgba(148,163,184,0.18)', color: '#f1f5f9' },
    tag_gamer: { text: '🎮 Геймер', border: '#34d399', bg: 'rgba(52,211,153,0.18)', color: '#d1fae5' },
    tag_streamer: { text: '📺 Стрімер', border: '#a855f7', bg: 'rgba(168,85,247,0.2)', color: '#f3e8ff' },
    tag_monster: { text: '👹 Монстр', border: '#ef4444', bg: 'rgba(239,68,68,0.2)', color: '#fee2e2' },
    tag_cyborg: { text: '🤖 Кіборг', border: '#22d3ee', bg: 'rgba(34,211,238,0.2)', color: '#cffafe' },
    tag_dungeon: { text: '⛓️ Данжеонмайстер', border: '#c084fc', bg: 'rgba(192,132,252,0.22)', color: '#f3e8ff' },
    tag_legend: { text: '🔥 Легенда', border: '#f97316', bg: 'rgba(249,115,22,0.22)', color: '#ffedd5' },
    tag_god: { text: '⚡ Бог', border: '#facc15', bg: 'rgba(250,204,21,0.22)', color: '#fef9c3' },
    tag_echo: { text: '💠 Echo VIP', border: '#a855f7', bg: 'rgba(168,85,247,0.24)', color: '#f3e8ff' }
  };

  var lastModalUid = '';
  var subscribed = false;

  function getMyUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();
  }

  function resolveUser(uid) {
    var target = String(uid || '').trim();
    if (!target) return null;
    var cached = (typeof allUsersCache !== 'undefined' && allUsersCache && allUsersCache[target]) ? allUsersCache[target] : null;
    if (cached) return Object.assign({ uid: target }, cached);
    if (typeof currentUser !== 'undefined' && currentUser && String(currentUser.uid) === target) {
      return Object.assign({ uid: target }, currentUser);
    }
    if (window.currentUser && String(window.currentUser.uid) === target) {
      return Object.assign({ uid: target }, window.currentUser);
    }
    return { uid: target };
  }

  function buildUnifiedBadgesHtml(u) {
    if (!u) return '';
    var key = ((u.uid || '') + ' ' + (u.nick || '')).toLowerCase();
    var parts = [];
    if (key.indexOf('cl1p') !== -1 || key.indexOf('cl1pse') !== -1 || key.indexOf('admin') !== -1) {
      parts.push('<span class="achieve-badge creator">👑 Творець Clipscord</span>');
    }
    if (u.boostTier === 'turbo') {
      parts.push('<span class="achieve-badge">🚀 Turbo Саппортер</span>');
    } else if (u.boostTier === 'boost') {
      parts.push('<span class="achieve-badge">⚡ Boost Саппортер</span>');
    }
    if (key.indexOf('eneli') !== -1) {
      parts.push('<span class="achieve-badge tester">🧪 Головний тестувальник Clipscord</span>');
    }
    if (key.indexOf('uwugril') !== -1) {
      parts.push('<span class="achieve-badge uwu">🐛 Головний баг Clipscord</span>');
    }
    var shopTagId = u.shopEquipped && u.shopEquipped.titleTag ? String(u.shopEquipped.titleTag) : '';
    var st = SHOP_TAGS[shopTagId];
    if (st) {
      parts.push(
        '<span style="display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;' +
        'font-size:11.5px;font-weight:800;border:1px solid ' + st.border + ';background:' + st.bg +
        ';color:' + st.color + ';">' + st.text + '</span>'
      );
    }
    var srvTag = u.activeServerTag && u.activeServerTag.label ? u.activeServerTag : null;
    if (srvTag) {
      var borderCol = String(srvTag.color || '#a855f7').replace(/[^#a-zA-Z0-9(),.\s]/g, '');
      var safeLbl = String(srvTag.label).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
      var safeIco = String(srvTag.icon || '🏷️').replace(/[&<>"']/g, '');
      parts.push(
        '<span class="v51-pill" style="margin-left:0;border-color:' + borderCol + ';">' +
        safeIco + ' ' + safeLbl + '</span>'
      );
    }
    return parts.join('');
  }

  function applyRow(row, u) {
    if (!row || !u) return;
    var nextHtml = buildUnifiedBadgesHtml(u);
    if (row.dataset.v52Sig !== nextHtml) {
      row.innerHTML = nextHtml;
      row.dataset.v52Sig = nextHtml;
    }
  }

  function syncVisibleCards() {
    var modal = document.getElementById('userCardModal');
    if (modal && getComputedStyle(modal).display !== 'none') {
      var bRow = document.getElementById('ucBadgesRow');
      if (bRow) applyRow(bRow, resolveUser(lastModalUid));
    }
    var popRow = document.getElementById('v51PopBadgesRow');
    if (popRow) {
      applyRow(popRow, resolveUser(getMyUid()));
    }
  }

  function subscribeFirebase() {
    if (subscribed) return;
    if (typeof onValue !== 'function' || typeof ref !== 'function' || typeof db === 'undefined') return;
    subscribed = true;

    onValue(ref(db, 'users'), function (snap) {
      if (!snap || !snap.exists()) return;
      var all = snap.val() || {};
      if (typeof allUsersCache !== 'undefined' && allUsersCache) {
        Object.keys(all).forEach(function (uid) {
          allUsersCache[uid] = Object.assign({}, allUsersCache[uid] || {}, all[uid] || {}, { uid: uid });
        });
      }
      var myUid = getMyUid();
      if (myUid && all[myUid]) {
        if (typeof currentUser !== 'undefined' && currentUser) {
          Object.assign(currentUser, all[myUid]);
        }
        if (all[myUid].activeServerTag && all[myUid].activeServerTag.label) {
          try { localStorage.setItem('v51_my_server_tag', JSON.stringify(all[myUid].activeServerTag)); } catch (e) {}
        }
      }
      syncVisibleCards(); if (lastModalUid === 'clipsbot_music' && typeof window.__v52PolishBotModal === 'function') window.__v52PolishBotModal();
    });

    onValue(ref(db, 'servers'), function (snap) {
      if (!snap || !snap.exists()) return;
      var srvs = snap.val() || {};
      var merged = {};
      try { merged = JSON.parse(localStorage.getItem('v51_server_tags_map') || '{}') || {}; } catch (e) {}
      Object.keys(srvs).forEach(function (sid) {
        var s = srvs[sid];
        if (s && s.clanTag && s.clanTag.label) {
          merged[sid] = {
            serverId: sid,
            serverName: String(s.name || s.clanTag.serverName || sid),
            label: String(s.clanTag.label),
            icon: String(s.clanTag.icon || '🏷️'),
            color: String(s.clanTag.color || '#a855f7')
          };
        }
      });
      try { localStorage.setItem('v51_server_tags_map', JSON.stringify(merged)); } catch (e) {}
    });
  }

  function hookCardOpen() {
    if (typeof window.openUserCard !== 'function' || window.openUserCard.__v52Hooked) return;
    var orig = window.openUserCard;
    var wrapped = function (uid) {
      lastModalUid = String(uid || ''); window.__v52LastModalUid = lastModalUid; if (lastModalUid === 'clipsbot_music' && typeof window.__v52PolishBotModal === 'function') window.__v52PolishBotModal();
      var res = orig.apply(this, arguments);
      syncVisibleCards(); if (lastModalUid === 'clipsbot_music' && typeof window.__v52PolishBotModal === 'function') window.__v52PolishBotModal();
      return res;
    };
    wrapped.__v52Hooked = true;
    window.openUserCard = wrapped;
  }

  hookCardOpen();
  subscribeFirebase();
  setInterval(function () {
    hookCardOpen();
    subscribeFirebase();
    if (!document.hidden) syncVisibleCards();
  }, 800);
})();
(function () {
  var BOT_UID = 'clipsbot_music';

  function buildBotProfile(existing) {
    var base = existing && typeof existing === 'object' ? existing : {};
    var ava = 'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fw3.org%22%20viewBox%3D%220%200%2064%2064%22%3E%3Crect%20width%3D%2264%22%20height%3D%2264%22%20rx%3D%2232%22%20fill%3D%22%232b2d38%22%2F%3E%3Cpath%20d%3D%22M19%2023l8%205c3-1%207-1%2010%200l8-5%201%2013c0%208-6%2013-14%2013s-14-5-14-13l1-13z%22%20fill%3D%22%23ffffff%22%2F%3E%3Ccircle%20cx%3D%2226%22%20cy%3D%2234%22%20r%3D%223%22%20fill%3D%22%232b2d38%22%2F%3E%3Ccircle%20cx%3D%2238%22%20cy%3D%2234%22%20r%3D%223%22%20fill%3D%22%232b2d38%22%2F%3E%3C%2Fsvg%3E';
    return Object.assign({}, base, {
      uid: BOT_UID,
      nick: base.nick || 'сліпсбот',
      avatar: ava,
      presence: 'online',
      statusText: base.statusText || 'Бот сервера',
      bio: base.bio || 'Офіційний музичний та сервісний бот Clipscord.',
      isBot: true
    });
  }

  function ensureBotInCacheAndDb() {
    var existing = (typeof allUsersCache !== 'undefined' && allUsersCache && allUsersCache[BOT_UID]) ? allUsersCache[BOT_UID] : null;
    var profile = buildBotProfile(existing);
    if (typeof allUsersCache !== 'undefined' && allUsersCache) {
      allUsersCache[BOT_UID] = profile;
    }
    if (typeof update === 'function' && typeof ref === 'function' && typeof db !== 'undefined' && !window.__v52BotSynced) {
      window.__v52BotSynced = true;
      update(ref(db, 'users/' + BOT_UID), {
        uid: profile.uid,
        nick: profile.nick,
        statusText: profile.statusText,
        bio: profile.bio,
        presence: 'online',
        isBot: true
      }).catch(function () { window.__v52BotSynced = false; });
    }
    return profile;
  }

  document.addEventListener('click', function (e) {
    var row = e.target.closest && e.target.closest('.member-item, .voice-sub-user, .msg-ava-col, .msg-author');
    if (!row) return;
    var txt = (row.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
    var uid = row.dataset && row.dataset.uid ? row.dataset.uid : '';
    var isBotRow = uid === BOT_UID || txt.indexOf('сліпсбот') !== -1 || txt.indexOf('clipsbot') !== -1 || (txt.indexOf('bot') !== -1 && txt.indexOf('бот сервера') !== -1);
    if (!isBotRow) return;
    ensureBotInCacheAndDb();
    if (typeof window.openUserCard === 'function') {
      e.preventDefault();
      e.stopPropagation();
      window.openUserCard(BOT_UID);
    }
  }, true);

  setTimeout(ensureBotInCacheAndDb, 500);
  setInterval(function () {
    if (!document.hidden) ensureBotInCacheAndDb();
  }, 4000);
})();
(function () {
  window.__v52PolishBotModal = polishBotModal; function polishBotModal() {
    var modal = document.getElementById('userCardModal');
    if (!modal || getComputedStyle(modal).display === 'none') return;
    if (window.__v52LastModalUid !== 'clipsbot_music') return;

    var qa = document.getElementById('ucQuickActions');
    if (qa) qa.style.display = 'none';

    var reg = document.getElementById('ucRegDate');
    if (reg && /Невідомо/i.test(reg.textContent || '')) {
      reg.textContent = 'Офіційний бот сервера';
    }

    var bRow = document.getElementById('ucBadgesRow');
    if (bRow && !bRow.querySelector('.v52-bot-pill')) {
      var pill = document.createElement('span');
      pill.className = 'v52-bot-pill';
      pill.textContent = '🤖 Офіційний бот';
      pill.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:800;border:1px solid #5865f2;background:rgba(88,101,242,0.22);color:#e0e7ff;';
      bRow.appendChild(pill);
    }

    var bannerBox = document.getElementById('ucBanner');
    if (bannerBox) {
      bannerBox.style.setProperty('position', 'relative', 'important');
      bannerBox.style.setProperty('z-index', '0', 'important');
    }
    var avaBox = document.getElementById('ucAvatar');
    if (avaBox) {
      avaBox.style.setProperty('position', 'relative', 'important');
      avaBox.style.setProperty('z-index', '6', 'important');
      avaBox.style.setProperty('background', '#2b2d38', 'important');
      avaBox.style.setProperty('overflow', 'hidden', 'important');
      avaBox.style.setProperty('display', 'flex', 'important');
      avaBox.style.setProperty('align-items', 'center', 'important');
      avaBox.style.setProperty('justify-content', 'center', 'important');
      if (!avaBox.querySelector('.v52-inline-bot-svg')) {
        avaBox.innerHTML =
          '<svg class="v52-inline-bot-svg" viewBox="0 0 64 64" width="100%" height="100%" style="display:block;">' +
            '<rect width="64" height="64" rx="32" fill="#2b2d38"/>' +
            '<path d="M19 23l8 5c3-1 7-1 10 0l8-5 1 13c0 8-6 13-14 13s-14-5-14-13l1-13z" fill="#ffffff"/>' +
            '<circle cx="26" cy="34" r="3" fill="#2b2d38"/>' +
            '<circle cx="38" cy="34" r="3" fill="#2b2d38"/>' +
          '</svg>';
      }
    }
  }

  document.addEventListener('click', function () {
    setTimeout(polishBotModal, 40);
    setTimeout(polishBotModal, 180);
  });
  setInterval(function () {
    if (!document.hidden) polishBotModal();
  }, 500);
})();