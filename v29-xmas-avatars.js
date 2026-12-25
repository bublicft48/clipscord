(function () {
  var emojis = ['\uD83C\uDF84', '\u2744\uFE0F', '\uD83D\uDD25', '\u2764\uFE0F', '\uD83D\uDE02'];
  var bar = null, curMsg = null, timer = 0;

  function isCircleAva(el) {
    if (!el || el.classList.contains('v29-hat-host')) return false;
    if (el.closest('#v23ImgEl,#gifPicker,.servers-bar,#v29QuickReact,.v29-hat-host,button')) return false; if (el.querySelector('.v29-hat-host')) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 26 || r.width > 88 || Math.abs(r.width - r.height) > 6) return false;
    var cs = getComputedStyle(el);
    var br = parseFloat(cs.borderTopLeftRadius) || 0;
    if (cs.borderTopLeftRadius.indexOf('%') === -1 && br < r.width * 0.35) return false;
    var hasImg = el.tagName === 'IMG' || !!el.querySelector('img');
    var cls = (el.className + ' ' + el.id).toLowerCase();
    var shortLetter = el.children.length <= 2 && (el.textContent || '').trim().length <= 2;
    return hasImg || /ava|pfp|avatar/.test(cls) || (shortLetter && cs.backgroundColor !== 'rgba(0, 0, 0, 0)');
  }

  function dress() {
    if (!document.body.classList.contains('v28-winter')) return;
    var nodes = document.querySelectorAll('div, span, img');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!isCircleAva(el)) continue;
      if (el.tagName === 'IMG' && el.parentElement && isCircleAva(el.parentElement)) continue;
      var host = el.tagName === 'IMG' ? el.parentElement : el;
      if (!host || host.classList.contains('v29-hat-host')) continue;
      host.classList.add('v29-hat-host'); if (!host.querySelector('.v29-santa-hat')) { var sh = document.createElement('span'); sh.className = 'v29-santa-hat'; sh.innerHTML = '<svg viewBox="0 0 32 26"><path d="M4 20 C6 7, 17 1, 26 8 L23 20 Z" fill="#dc2626" stroke="#991b1b" stroke-width="1.2"/><rect x="2" y="18" width="22" height="5.5" rx="2.7" fill="#f8fafc"/><circle cx="27" cy="9" r="3.6" fill="#ffffff"/></svg>'; host.appendChild(sh); }
      if (host.parentElement) host.parentElement.classList.add('v29-hat-row');
    }
  }

  function sched() {
    if (timer) return;
    timer = setTimeout(function () { timer = 0; dress(); }, 160);
  }

  function findTag(pill, em) {
    var spans = pill.querySelectorAll('span[data-em]');
    for (var i = 0; i < spans.length; i++) {
      if (spans[i].getAttribute('data-em') === em) return spans[i];
    }
    return null;
  }

  function toggleXmasReaction(msg, em) {
    if (!msg) return;
    var pill = msg.querySelector('.v29-react-row');
    if (!pill) {
      pill = document.createElement('div');
      pill.className = 'v29-react-row';
      pill.style.cssText = 'display:flex;gap:5px;margin-top:4px;flex-wrap:wrap;';
      msg.appendChild(pill);
    }
    var tag = findTag(pill, em);
    if (!tag) {
      tag = document.createElement('span');
      tag.setAttribute('data-em', em);
      tag.dataset.n = '1';
      tag.dataset.mine = '1';
      tag.style.cssText = 'font-size:12px;padding:1px 7px;border-radius:99px;background:rgba(16,185,129,0.28);border:1px solid rgba(250,204,21,0.75);color:#fef9c3;cursor:pointer;';
      tag.textContent = em + ' 1';
      tag.onclick = function (ev) {
        ev.stopPropagation();
        toggleXmasReaction(msg, em);
      };
      pill.appendChild(tag);
      return;
    }
    var mine = tag.dataset.mine === '1';
    var cur = Math.max(0, parseInt(tag.dataset.n || '0', 10) || 0);
    if (mine) {
      var nextDown = Math.max(0, cur - 1);
      if (nextDown === 0) {
        tag.remove();
        if (!pill.children.length) pill.remove();
      } else {
        tag.dataset.mine = '0';
        tag.dataset.n = String(nextDown);
        tag.textContent = em + ' ' + nextDown;
      }
    } else {
      var nextUp = Math.min(1, cur) + 1;
      if (cur === 0) nextUp = 1;
      tag.dataset.mine = '1';
      tag.dataset.n = String(nextUp);
      tag.textContent = em + ' ' + nextUp;
    }
  }

  function ensureBar() {
    if (bar) return bar;
    bar = document.createElement('div');
    bar.id = 'v29QuickReact';
    emojis.forEach(function (em) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = em;
      b.onclick = function (e) {
        e.stopPropagation();
        toggleXmasReaction(curMsg, em);
      };
      bar.appendChild(b);
    });
    document.body.appendChild(bar);
    return bar;
  }

  document.addEventListener('mouseover', function (e) {
    var msg = e.target.closest('.msg-item,[data-msg-id]');
    if (!msg) {
      if (bar && !e.target.closest('#v29QuickReact')) bar.style.display = 'none';
      return;
    }
    curMsg = msg;
    var b = ensureBar(), rc = msg.getBoundingClientRect();
    b.style.display = 'flex';
    b.style.top = Math.max(36, rc.top - 14) + 'px';
    b.style.left = Math.min(window.innerWidth - 190, Math.max(12, rc.right - 185)) + 'px';
  });

  document.addEventListener('click', sched);
  window.addEventListener('DOMContentLoaded', function () {
    dress();
    setTimeout(dress, 500);
    setTimeout(dress, 1400);
  });
})();
(function () {
  var botSvg = '<svg viewBox="0 0 24 24" width="22" height="22" fill="#f8fafc"><path d="M5 6l4.5 3.2L12 7l2.5 2.2L19 6l-1.2 9.2c-.3 2.1-2.1 3.8-4.3 3.8h-3c-2.2 0-4-1.7-4.3-3.8L5 6zm4.5 6.2a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z"/></svg>';

  function fixBotMsgs() {
    var msgs = document.querySelectorAll('.msg-item, [data-msg-id]');
    for (var m = 0; m < msgs.length; m++) {
      var msg = msgs[m];
      if ((msg.textContent || '').indexOf('ClipsBot') === -1) continue;
      var els = msg.querySelectorAll('div, span');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.dataset.v29BotLogo || el.classList.contains('v29-santa-hat') || el.closest('.v29-santa-hat')) continue;
        var r = el.getBoundingClientRect();
        if (r.width < 26 || r.width > 54 || Math.abs(r.width - r.height) > 8) continue;
        var txt = (el.textContent || '').trim();
        if (txt === 'C' || txt === '\uFFFD' || txt.length <= 2) {
          el.innerHTML = botSvg;
          el.style.background = '#1e2028';
          el.style.color = '#f8fafc';
          el.style.display = 'inline-flex';
          el.style.alignItems = 'center';
          el.style.justifyContent = 'center';
          el.style.borderRadius = '50%';
          el.dataset.v29BotLogo = '1';
          break;
        }
      }
    }
  }

  document.addEventListener('click', function () {
    setTimeout(fixBotMsgs, 120);
    setTimeout(fixBotMsgs, 450);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(fixBotMsgs, 500);
    setTimeout(fixBotMsgs, 1400);
    var list = document.getElementById('messagesList');
    if (list) new MutationObserver(fixBotMsgs).observe(list, { childList: true });
  });
})();
(function () {
  var hatSvg = '<svg viewBox="0 0 32 26"><path d="M4 20 C6 7, 17 1, 26 8 L23 20 Z" fill="#dc2626" stroke="#991b1b" stroke-width="1.2"/><rect x="2" y="18" width="22" height="5.5" rx="2.7" fill="#f8fafc"/><circle cx="27" cy="9" r="3.6" fill="#ffffff"/></svg>';

  function keepHats() {
    if (!document.body.classList.contains('v28-winter')) return;
    var hosts = document.querySelectorAll('.v29-hat-host');
    for (var i = 0; i < hosts.length; i++) {
      var h = hosts[i];
      if (!h.querySelector('.v29-santa-hat')) {
        var sh = document.createElement('span');
        sh.className = 'v29-santa-hat';
        sh.innerHTML = hatSvg;
        h.appendChild(sh);
      }
    }
  }

  document.addEventListener('change', function () {
    setTimeout(keepHats, 60);
    setTimeout(keepHats, 260);
  });
  document.addEventListener('click', function () {
    setTimeout(keepHats, 80);
    setTimeout(keepHats, 320);
  });
})();
(function () {
  var hatSvg = '<svg viewBox="0 0 32 26"><path d="M4 20 C6 7, 17 1, 26 8 L23 20 Z" fill="#dc2626" stroke="#991b1b" stroke-width="1.2"/><rect x="2" y="18" width="22" height="5.5" rx="2.7" fill="#f8fafc"/><circle cx="27" cy="9" r="3.6" fill="#ffffff"/></svg>';
  var t = 0;

  function autoDress() {
    if (!document.body.classList.contains('v28-winter')) return;
    var els = document.querySelectorAll('#messagesList img, #messagesList div, #messagesList span, #membersSidebar img, #membersSidebar div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.classList.contains('v29-santa-hat') || el.closest('.v29-santa-hat, #v29QuickReact, button')) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 26 || r.width > 64 || Math.abs(r.width - r.height) > 8) continue;
      var cs = getComputedStyle(el);
      var br = parseFloat(cs.borderTopLeftRadius) || 0;
      if (cs.borderTopLeftRadius.indexOf('%') === -1 && br < r.width * 0.35) continue;
      var host = el.tagName === 'IMG' ? el.parentElement : el;
      if (!host || host.closest('.v29-santa-hat, #v29QuickReact, button')) continue;
      host.classList.add('v29-hat-host');
      if (host.parentElement) host.parentElement.classList.add('v29-hat-row');
      if (!host.querySelector('.v29-santa-hat')) {
        var sh = document.createElement('span');
        sh.className = 'v29-santa-hat';
        sh.innerHTML = hatSvg;
        host.appendChild(sh);
      }
    }
  }

  function queueDress() {
    if (t) clearTimeout(t);
    t = setTimeout(autoDress, 120);
  }

  window.addEventListener('DOMContentLoaded', function () {
    ['messagesList', 'dmFriendsList', 'membersSidebar'].forEach(function (id) {
      var box = document.getElementById(id);
      if (box) new MutationObserver(queueDress).observe(box, { childList: true, subtree: true });
    });
    queueDress();
  });
})();
(function () {
  var BAR_KEY = 'v29_single_vote_lock';
  function readLock() {
    try { return JSON.parse(localStorage.getItem(BAR_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function writeLock(m) {
    try { localStorage.setItem(BAR_KEY, JSON.stringify(m)); } catch (e) {}
  }
  function myUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || 'local_user').trim();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('button, span');
    if (!btn) return;
    var emoji = (btn.textContent || '').trim();
    if (!/^(🎄|❄️|❄|🔥|❤️|❤|😂)$/.test(emoji)) return;
    var msg = btn.closest && btn.closest('.msg-item, [data-msg-id]');
    if (!msg) return;

    var msgId = msg.dataset.messageId || msg.dataset.msgId || (msg.textContent || '').trim().slice(0, 32);
    var key = myUid() + '|' + msgId + '|' + emoji;
    var lock = readLock();

    if (lock[key]) {
      e.preventDefault();
      e.stopImmediatePropagation();
      return;
    }
    lock[key] = true;
    writeLock(lock);
  }, true);
})();
(function () {
  var STORE_KEY = 'v29_xmas_saved_reactions';

  function readStore() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  function writeStore(data) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function msgKey(msg) {
    var chat = (typeof activeChatPath !== 'undefined' && activeChatPath) ? String(activeChatPath) : '';
    var id = (msg.dataset && (msg.dataset.messageId || msg.dataset.msgId)) || (msg.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 48);
    return chat + '::' + id;
  }

  function snapshotMsg(msg) {
    if (!msg) return;
    var key = msgKey(msg);
    if (!key) return;
    var store = readStore();
    var tags = msg.querySelectorAll('.v29-react-row span[data-em]');
    if (!tags.length) {
      if (store[key]) {
        delete store[key];
        writeStore(store);
      }
      return;
    }
    var saved = {};
    tags.forEach(function (t) {
      var em = t.getAttribute('data-em');
      var n = Math.max(1, parseInt(t.dataset.n || '1', 10) || 1);
      var mine = t.dataset.mine === '1' ? 1 : 0;
      if (em) saved[em] = { n: n, mine: mine };
    });
    store[key] = saved;
    writeStore(store);
  }

  function restoreAll() {
    var list = document.getElementById('messagesList');
    if (!list) return;
    var store = readStore();
    list.querySelectorAll('.msg-item, [data-msg-id]').forEach(function (msg) {
      var saved = store[msgKey(msg)];
      if (!saved) return;
      var row = msg.querySelector('.v29-react-row');
      if (!row) {
        row = document.createElement('div');
        row.className = 'v29-react-row';
        row.style.cssText = 'display:flex;gap:5px;margin-top:4px;flex-wrap:wrap;';
        msg.appendChild(row);
      }
      Object.keys(saved).forEach(function (em) {
        if (row.querySelector('span[data-em="' + em + '"]')) return;
        var item = saved[em];
        var tag = document.createElement('span');
        tag.setAttribute('data-em', em);
        tag.dataset.n = String(item.n);
        tag.dataset.mine = String(item.mine);
        tag.style.cssText = 'font-size:12px;padding:1px 7px;border-radius:99px;background:rgba(16,185,129,0.28);border:1px solid rgba(250,204,21,0.75);color:#fef9c3;cursor:pointer;';
        tag.textContent = em + ' ' + item.n;
        tag.onclick = function (ev) {
          ev.stopPropagation();
          var cur = Math.max(0, parseInt(tag.dataset.n || '0', 10) || 0);
          if (tag.dataset.mine === '1') {
            var down = Math.max(0, cur - 1);
            if (down === 0) {
              tag.remove();
              if (!row.children.length) row.remove();
            } else {
              tag.dataset.mine = '0';
              tag.dataset.n = String(down);
              tag.textContent = em + ' ' + down;
            }
          } else {
            var up = cur + 1;
            tag.dataset.mine = '1';
            tag.dataset.n = String(up);
            tag.textContent = em + ' ' + up;
          }
          snapshotMsg(msg);
        };
        row.appendChild(tag);
      });
    });
  }

  document.addEventListener('click', function (e) {
    var msg = (e.target.closest && e.target.closest('.msg-item, [data-msg-id]')) || null;
    if (msg) setTimeout(function () { snapshotMsg(msg); }, 40);
    setTimeout(function () {
      document.querySelectorAll('#messagesList .msg-item, #messagesList [data-msg-id]').forEach(function (m) {
        if (m.querySelector('.v29-react-row')) snapshotMsg(m);
      });
    }, 60);
  });

  setInterval(function () {
    if (!document.hidden) restoreAll();
  }, 500);
})();