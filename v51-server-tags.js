(function () {
  var ICONS = '👑,🛡️,⚡,🔥,🎮,💎,⚔️,🚀,🎧,🌟,🐺,🐉'.split(',');
  var COLORS = '#a855f7,#38bdf8,#22c55e,#f59e0b,#ef4444,#ec4899'.split(',');
  var TAGS_STORE = 'v51_server_tags_map';
  var ACTIVE_TAG_KEY = 'v51_my_server_tag';

  function injectCss() {
    if (document.getElementById('v51SrvTagCss')) return;
    var st = document.createElement('style');
    st.id = 'v51SrvTagCss';
    st.textContent =
      '.v51-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;margin-left:6px;border-radius:6px;background:#232530;border:1px solid #a855f7;color:#f2f3f5;font-size:11px;font-weight:800;letter-spacing:.3px;vertical-align:middle;line-height:1.25;}' +
      '.v51-box{display:flex;flex-direction:column;gap:8px;margin-top:10px;padding:12px;border-radius:10px;background:#1b1d26;border:1px solid rgba(255,255,255,0.12);color:#f2f3f5;}' +
      '.v51-icons{display:flex;flex-wrap:wrap;gap:5px;}' +
      '.v51-ico{width:28px;height:28px;border-radius:7px;border:1px solid rgba(255,255,255,0.12);background:#12141c;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:14px;padding:0;}' +
      '.v51-ico.on{border-color:#a855f7;background:#2d2244;}' +
      '.v51-dot{width:20px;height:20px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0;}' +
      '.v51-dot.on{border-color:#fff;}';
    document.head.appendChild(st);
  }

  function readMap() {
    try { return JSON.parse(localStorage.getItem(TAGS_STORE) || '{}') || {}; }
    catch (e) { return {}; }
  }

  function writeMap(m) {
    try { localStorage.setItem(TAGS_STORE, JSON.stringify(m)); } catch (e) {}
  }

  function getMyUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || 'local_user').trim();
  }

  function getActiveServerMeta() {
    if (typeof activeServerData !== 'undefined' && activeServerData && activeServerData.id) {
      return { id: String(activeServerData.id), name: String(activeServerData.name || activeServerData.id) };
    }
    return { id: 'default_srv', name: 'Поточний сервер' };
  }

  function getMyTag() {
    try {
      var raw = JSON.parse(localStorage.getItem(ACTIVE_TAG_KEY) || 'null');
      return raw && raw.label ? raw : null;
    } catch (e) {
      return null;
    }
  }

  async function saveServerTag(srvId, srvName, tagObj) {
    var map = readMap();
    map[srvId] = { serverId: srvId, serverName: srvName, label: tagObj.label, icon: tagObj.icon, color: tagObj.color };
    writeMap(map);
    if (typeof update === 'function' && typeof ref === 'function' && typeof db !== 'undefined' && srvId !== 'default_srv') {
      await update(ref(db, 'servers/' + srvId), { clanTag: map[srvId] }).catch(function () {});
    }
  }

  async function selectMyTag(tagObj) {
    if (tagObj) localStorage.setItem(ACTIVE_TAG_KEY, JSON.stringify(tagObj));
    else localStorage.removeItem(ACTIVE_TAG_KEY);
    var uid = getMyUid();
    if (uid && typeof update === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      await update(ref(db, 'users/' + uid), { activeServerTag: tagObj || null }).catch(function () {});
    }
    renderTagPills();
  }

  function mountServerEditor() {
    injectCss();
    if (document.getElementById('v51SrvTagEditor')) return;
    var hs = document.querySelectorAll('h1,h2,h3,h4,div,label');
    var anchor = null;
    for (var i = 0; i < hs.length; i++) {
      if (hs[i].children.length > 0) continue;
      var t = (hs[i].textContent || '').trim();
      if (/Налаштування сервера|Назва сервера|Налаштування каналу/i.test(t)) {
        var r = hs[i].getBoundingClientRect();
        if (r.width > 60 && r.height > 12) { anchor = hs[i].parentElement; break; }
      }
    }
    if (!anchor) return;

    var srv = getActiveServerMeta();
    var existing = readMap()[srv.id] || { label: '', icon: ICONS[0], color: COLORS[0] };
    var chosenIcon = existing.icon || ICONS[0];
    var chosenColor = existing.color || COLORS[0];

    var box = document.createElement('div');
    box.id = 'v51SrvTagEditor';
    box.className = 'v51-box';
    box.innerHTML =
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
        '<span style="font-size:12.5px;font-weight:800;">Тег сервера / каналу</span>' +
        '<span id="v51SrvPreview" class="v51-pill"></span>' +
      '</div>' +
      '<input id="v51SrvLabel" type="text" maxlength="6" placeholder="Назва тегу (до 6 символів)" style="padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#11131a;color:#fff;font-size:12.5px;font-weight:700;text-transform:uppercase;outline:none;">' +
      '<div class="v51-icons" id="v51SrvIcons"></div>' +
      '<div style="display:flex;align-items:center;gap:6px;" id="v51SrvColors"></div>' +
      '<button type="button" id="v51SrvSave" style="align-self:flex-start;padding:7px 12px;border:0;border-radius:8px;background:#5865f2;color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Зберегти тег</button>';
    anchor.appendChild(box);

    var inp = box.querySelector('#v51SrvLabel');
    var prev = box.querySelector('#v51SrvPreview');
    inp.value = existing.label || '';

    function syncPrev() {
      var lbl = (inp.value || 'TAG').trim().toUpperCase().slice(0, 6);
      prev.textContent = chosenIcon + ' ' + lbl;
      prev.style.borderColor = chosenColor;
    }

    var iconHost = box.querySelector('#v51SrvIcons');
    ICONS.forEach(function (ic) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'v51-ico' + (ic === chosenIcon ? ' on' : '');
      b.textContent = ic;
      b.onclick = function () {
        chosenIcon = ic;
        iconHost.querySelectorAll('.v51-ico').forEach(function (x) { x.classList.toggle('on', x === b); });
        syncPrev();
      };
      iconHost.appendChild(b);
    });

    var colHost = box.querySelector('#v51SrvColors');
    COLORS.forEach(function (col) {
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'v51-dot' + (col === chosenColor ? ' on' : '');
      d.style.background = col;
      d.onclick = function () {
        chosenColor = col;
        colHost.querySelectorAll('.v51-dot').forEach(function (x) { x.classList.toggle('on', x === d); });
        syncPrev();
      };
      colHost.appendChild(d);
    });

    inp.oninput = syncPrev;
    syncPrev();

    box.querySelector('#v51SrvSave').onclick = async function () {
      var lbl = (inp.value || '').trim().toUpperCase().slice(0, 6);
      if (!lbl) return;
      var saved = { serverId: srv.id, serverName: srv.name, label: lbl, icon: chosenIcon, color: chosenColor };
      await saveServerTag(srv.id, srv.name, saved);
    };
  }

  function mountProfileTagPicker() {
    injectCss();
    var anchor = document.getElementById('v31PhotoRow') && document.getElementById('v31PhotoRow').parentElement;
    if (!anchor) {
      var hs = document.querySelectorAll('h1,h2,h3,h4,div,label');
      for (var i = 0; i < hs.length; i++) {
        if (hs[i].children.length > 0) continue;
        var r = hs[i].getBoundingClientRect();
        if (r.left < 280) continue;
        var t = (hs[i].textContent || '').trim();
        if (/ФОТО-БАНЕР ПРОФІЛЮ|Мій обліковий запис|Редагування профілю/i.test(t)) {
          anchor = hs[i].parentElement;
          break;
        }
      }
    }
    if (!anchor) return;

    var box = document.getElementById('v51ProfileTagPicker');
    if (!box) {
      box = document.createElement('div');
      box.id = 'v51ProfileTagPicker';
      box.className = 'v51-box';
      box.innerHTML =
        '<div style="font-size:12.5px;font-weight:800;">Тег каналу / сервера у профілі</div>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
          '<select id="v51ProfileTagSelect" style="flex:1;min-width:170px;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#11131a;color:#fff;font-size:12.5px;outline:none;"></select>' +
          '<button type="button" id="v51ProfileTagSave" style="padding:7px 12px;border:0;border-radius:8px;background:#23a559;color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Зберегти</button>' +
        '</div>' +
        '<div id="v51ProfileTagStatus" style="font-size:11.5px;color:#86efac;"></div>';
      anchor.appendChild(box);
    } else if (box.parentElement !== anchor) {
      anchor.appendChild(box);
    }

    var sel = box.querySelector('#v51ProfileTagSelect');
    var status = box.querySelector('#v51ProfileTagStatus');
    var map = readMap();
    var items = Object.keys(map).map(function (k) { return map[k]; }).filter(function (x) { return x && x.label; });
    var cur = getMyTag();

    sel.innerHTML = '';
    var noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = items.length ? 'Без тегу' : 'Спочатку створи тег у налаштуваннях сервера';
    sel.appendChild(noneOpt);

    items.forEach(function (it) {
      var opt = document.createElement('option');
      opt.value = it.serverId;
      opt.textContent = it.icon + ' ' + it.label + ' (' + it.serverName + ')';
      if (cur && cur.serverId === it.serverId) opt.selected = true;
      sel.appendChild(opt);
    });

    async function commitSelection() {
      var pick = sel.value ? (readMap()[sel.value] || null) : null;
      await selectMyTag(pick);
      if (status) status.textContent = pick ? ('Збережено: ' + pick.icon + ' ' + pick.label) : 'Тег прибрано';
    }
    sel.onchange = commitSelection;
    box.querySelector('#v51ProfileTagSave').onclick = commitSelection;
  }

  function putTagInBadgesRow(tag) { document.getElementById("v51ActivePill")?.remove(); return;
    var bRow = document.getElementById('ucBadgesRow');
    if (!bRow) return;
    var old = document.getElementById('v51ActivePill');
    if (!tag || !tag.label) {
      if (old) old.remove();
      return;
    }
    if (!old) {
      old = document.createElement('span');
      old.id = 'v51ActivePill';
      old.className = 'v51-pill';
      old.style.marginLeft = '0';
    }
    old.textContent = (tag.icon || '🏷️') + ' ' + tag.label;
    old.style.borderColor = tag.color || '#a855f7';
    if (old.parentElement !== bRow) bRow.appendChild(old);
  }

  async function resolveTagForUser(uid) {
    if (uid && typeof allUsersCache !== 'undefined' && allUsersCache[uid] && allUsersCache[uid].activeServerTag && allUsersCache[uid].activeServerTag.label) {
      return allUsersCache[uid].activeServerTag;
    }
    if (uid && typeof get === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      try {
        var snap = await get(ref(db, 'users/' + uid + '/activeServerTag'));
        if (snap && snap.exists() && snap.val() && snap.val().label) {
          return snap.val();
        }
      } catch (e) {}
    }
    if (typeof uid === 'string' && uid && uid === getMyUid()) {
      var mine = getMyTag();
      if (mine) return mine;
    }
    return null;
  }

  function renderTagPills(targetUid) {
    injectCss();
    var cleanUid = typeof targetUid === 'string' ? targetUid : (window.__v52LastModalUid || ''); if (!cleanUid) return; resolveTagForUser(cleanUid).then(putTagInBadgesRow);
  }

  function hookOpenUserCard() {
    if (typeof window.openUserCard !== 'function' || window.openUserCard.__v51Hooked) return;
    var prevOpen = window.openUserCard;
    var wrapped = function (uid) {
      var res = prevOpen.apply(this, arguments);
      setTimeout(function () { renderTagPills(uid); }, 30);
      return res;
    };
    wrapped.__v51Hooked = true;
    window.openUserCard = wrapped;
  }
  hookOpenUserCard();
  setInterval(hookOpenUserCard, 500);

  document.addEventListener('click', function () {
    setTimeout(mountServerEditor, 80);
    setTimeout(mountProfileTagPicker, 80);
    setTimeout(function () { if (window.__v52LastModalUid) renderTagPills(window.__v52LastModalUid); }, 90);
  });
  setInterval(function () {
    if (!document.hidden) renderTagPills();
  }, 1200);
})();
(function () {
  function putTagInMiniPopover(tag) {
    var old = document.getElementById('v51PopActivePill');
    if (!tag || !tag.label) {
      if (old) old.remove();
      return;
    }
    var editBtn = null;
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').trim() === 'Редагувати профіль') {
        var r = btns[i].getBoundingClientRect();
        if (r.width > 80 && r.height > 20) {
          editBtn = btns[i];
          break;
        }
      }
    }
    if (!editBtn) {
      if (old) old.remove();
      return;
    }
    var pop = editBtn.parentElement;
    while (pop && pop.parentElement && pop.getBoundingClientRect().height < 180) {
      pop = pop.parentElement;
    }
    if (!pop) return;

    var anchor = null;
    var items = pop.querySelectorAll('span, div');
    for (var j = 0; j < items.length; j++) {
      var el = items[j];
      if (el.id === 'v51PopActivePill' || el.children.length > 0) continue;
      var txt = (el.textContent || '').trim();
      if (/^TURBO$/i.test(txt) || /^BOOST$/i.test(txt) || txt.indexOf('@') === 0) {
        anchor = el;
        if (txt.indexOf('@') === 0) break;
      }
    }
    if (!anchor || !anchor.parentElement) return;

    if (!old) {
      old = document.createElement('span');
      old.id = 'v51PopActivePill';
      old.className = 'v51-pill';
    }
    old.textContent = (tag.icon || '🏷️') + ' ' + tag.label;
    old.style.borderColor = tag.color || '#a855f7';
    var targetRow = document.getElementById('v51PopBadgesRow');
    if (targetRow) { old.style.marginLeft = '0'; if (old.parentElement !== targetRow) targetRow.appendChild(old); } else if (old.previousElementSibling !== anchor) { anchor.insertAdjacentElement('afterend', old); }
  }

  async function syncPopoverFromServer() {
    var uid = '';
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) uid = String(currentUser.uid);
    else if (window.currentUser && window.currentUser.uid) uid = String(window.currentUser.uid);
    else uid = String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();

    var tag = null;
    if (uid && typeof allUsersCache !== 'undefined' && allUsersCache[uid] && allUsersCache[uid].activeServerTag && allUsersCache[uid].activeServerTag.label) {
      tag = allUsersCache[uid].activeServerTag;
    }
    if (!tag && uid && typeof get === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      try {
        var snap = await get(ref(db, 'users/' + uid + '/activeServerTag'));
        if (snap && snap.exists() && snap.val() && snap.val().label) {
          tag = snap.val();
        }
      } catch (e) {}
    }
    if (!tag) {
      try {
        var loc = JSON.parse(localStorage.getItem('v51_my_server_tag') || 'null');
        if (loc && loc.label) tag = loc;
      } catch (e) {}
    }
    if (tag) {
      try { localStorage.setItem('v51_my_server_tag', JSON.stringify(tag)); } catch (e) {}
    }
    putTagInMiniPopover(tag);
  }

  document.addEventListener('click', function () {
    syncPopoverFromServer();
  });
  setInterval(function () {
    if (!document.hidden) syncPopoverFromServer();
  }, 1500);
})();
(function () {
  function getCurrentProfileObj() {
    var uid = '';
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) uid = String(currentUser.uid);
    else if (window.currentUser && window.currentUser.uid) uid = String(window.currentUser.uid);
    else uid = String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();
    if (uid && typeof allUsersCache !== 'undefined' && allUsersCache[uid]) {
      return Object.assign({ uid: uid }, allUsersCache[uid]);
    }
    if (typeof currentUser !== 'undefined' && currentUser) return currentUser;
    if (window.currentUser) return window.currentUser;
    return uid ? { uid: uid, nick: (document.getElementById('miniName') && document.getElementById('miniName').textContent) || '' } : null;
  }

  function syncFullPopoverBadges() {
    var editBtn = null;
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').trim() === 'Редагувати профіль') {
        var r = btns[i].getBoundingClientRect();
        if (r.width > 80 && r.height > 20) {
          editBtn = btns[i];
          break;
        }
      }
    }
    if (!editBtn) return;

    var pop = editBtn.parentElement;
    while (pop && pop.parentElement && pop.getBoundingClientRect().height < 180) {
      pop = pop.parentElement;
    }
    if (!pop) return;

    var u = getCurrentProfileObj();
    if (!u) return;

    var row = document.getElementById('v51PopBadgesRow');
    if (!row) {
      row = document.createElement('div');
      row.id = 'v51PopBadgesRow';
      row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:6px 0 8px 0;';
      editBtn.insertAdjacentElement('beforebegin', row);
    } else if (row.nextElementSibling !== editBtn) {
      editBtn.insertAdjacentElement('beforebegin', row);
    }

    var key = ((u.uid || '') + ' ' + (u.nick || '')).toLowerCase();
    var html = '';
    if (key.indexOf('cl1p') !== -1 || key.indexOf('cl1pse') !== -1 || key.indexOf('admin') !== -1) {
      html += '<span class="achieve-badge creator">👑 Творець Clipscord</span>';
    }
    if (u.boostTier === 'turbo') {
      html += '<span class="achieve-badge">🚀 Turbo Саппортер</span>';
    } else if (u.boostTier === 'boost') {
      html += '<span class="achieve-badge">⚡ Boost Саппортер</span>';
    }
    if (key.indexOf('eneli') !== -1) {
      html += '<span class="achieve-badge tester">🧪 Головний тестувальник Clipscord</span>';
    }
    if (key.indexOf('uwugril') !== -1) {
      html += '<span class="achieve-badge uwu">🐛 Головний баг Clipscord</span>';
    }

    if (row.dataset.sig !== html) {
      row.innerHTML = html;
      row.dataset.sig = html;
    }

    var shopPill = document.getElementById('v46UcShopTag') || document.getElementById('v46MyShopTag');
    if (shopPill && shopPill.textContent) {
      var popShop = document.getElementById('v51PopShopTag');
      if (!popShop) {
        popShop = shopPill.cloneNode(true);
        popShop.id = 'v51PopShopTag';
        row.appendChild(popShop);
      } else if (popShop.textContent !== shopPill.textContent) {
        popShop.textContent = shopPill.textContent;
        popShop.style.cssText = shopPill.style.cssText;
      }
    }

    var srvPill = document.getElementById('v51PopActivePill');
    if (srvPill && srvPill.parentElement !== row) {
      srvPill.style.marginLeft = '0';
      row.appendChild(srvPill);
    }
  }

  document.addEventListener('click', function () {
    syncFullPopoverBadges();
  });
  setInterval(function () {
    if (!document.hidden) syncFullPopoverBadges();
  }, 1000);
})();