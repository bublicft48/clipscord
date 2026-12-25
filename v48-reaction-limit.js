(function () {
  var LOCAL_KEY = 'v48_my_reactions_v2';
  var inFlight = new Set();

  function getMyUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || 'local_user').trim();
  }

  function readLocal() {
    try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  function writeLocal(map) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(map)); } catch (e) {}
  }

  async function toggleOnce(msgId, emoji) {
    if (!msgId || !emoji) return;
    var uid = getMyUid();
    var chatPath = (typeof activeChatPath !== 'undefined' && activeChatPath) ? String(activeChatPath) : '';
    var key = chatPath + '|' + msgId + '|' + emoji + '|' + uid;
    if (inFlight.has(key)) return;
    inFlight.add(key);

    try {
      if (chatPath && typeof get === 'function' && typeof set === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
        var rRef = ref(db, chatPath + '/messages/' + msgId + '/reactions/' + emoji);
        var snap = await get(rRef);
        var val = snap && snap.exists() ? snap.val() : null;
        var users = {};

        if (val && typeof val === 'object') {
          if (val.users && typeof val.users === 'object') {
            Object.keys(val.users).forEach(function (k) {
              if (val.users[k]) users[k] = true;
            });
          } else {
            Object.keys(val).forEach(function (k) {
              if (k !== 'count' && val[k]) users[k] = true;
            });
          }
        }

        if (users[uid]) delete users[uid];
        else users[uid] = true;

        var total = Object.keys(users).length;
        if (total === 0) {
          await set(rRef, null);
        } else {
          var payload = { count: total, users: users };
          Object.keys(users).forEach(function (k) { payload[k] = true; });
          await set(rRef, payload);
        }

        var map = readLocal();
        if (users[uid]) map[key] = true;
        else delete map[key];
        writeLocal(map);
        return;
      }

      var loc = readLocal();
      if (loc[key]) delete loc[key];
      else loc[key] = true;
      writeLocal(loc);
    } finally {
      setTimeout(function () { inFlight.delete(key); }, 220);
    }
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('button, span, div');
    if (!btn) return;
    var onclick = String(btn.getAttribute('onclick') || '');
    var m = onclick.match(/toggleReaction\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)/);
    if (!m) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    toggleOnce(m[1], m[2]);
  }, true);

  function installHook() {
    if (window.toggleReaction !== toggleOnce) {
      window.toggleReaction = toggleOnce;
    }
  }

  installHook();
  setInterval(installHook, 300);
})();
(function () {
  var XMAS_KEY = 'v48_xmas_pill_votes';

  function getUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || 'local_user').trim();
  }

  function readVotes() {
    try { return JSON.parse(localStorage.getItem(XMAS_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  function writeVotes(v) {
    try { localStorage.setItem(XMAS_KEY, JSON.stringify(v)); } catch (e) {}
  }

  document.addEventListener('click', function (e) {
    var msg = e.target.closest && e.target.closest('#messagesList .msg-item, #messagesList [data-msg-id]');
    if (!msg) return;
    var pill = e.target.closest && e.target.closest('button, span, div');
    if (!pill || pill === msg) return;

    var raw = (pill.textContent || '').replace(/\s+/g, ' ').trim();
    var m = raw.match(/^(\S{1,4})\s+(\d+)$/);
    if (!m) return;

    var emoji = m[1];
    var count = parseInt(m[2], 10);
    if (!Number.isFinite(count)) return;

    var msgId = msg.dataset.messageId || msg.dataset.msgId || (msg.textContent || '').trim().slice(0, 32);
    var voteKey = getUid() + '|' + msgId + '|' + emoji;
    var votes = readVotes();

    e.preventDefault();
    e.stopImmediatePropagation();

    var numNode = null;
    var walker = document.createTreeWalker(pill, NodeFilter.SHOW_TEXT);
    var n;
    while ((n = walker.nextNode())) {
      if (/\d+/.test(n.nodeValue || '')) numNode = n;
    }

    if (votes[voteKey]) {
      delete votes[voteKey];
      var nextDown = Math.max(0, count - 1);
      if (nextDown === 0) {
        pill.remove();
      } else if (numNode) {
        numNode.nodeValue = numNode.nodeValue.replace(/\d+/, String(nextDown));
      }
    } else {
      votes[voteKey] = true;
      var nextUp = count >= 1 ? 1 : count + 1;
      if (numNode) {
        numNode.nodeValue = numNode.nodeValue.replace(/\d+/, String(nextUp));
      }
    }
    writeVotes(votes);
  }, true);
})();