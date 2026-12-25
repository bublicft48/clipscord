(function () {
  const PUSH_CHARS = '-0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ_abcdefghijklmnopqrstuvwxyz';
  function decodePushTs(id) {
    if (!id || id.length < 8 || id[0] !== '-') return 0;
    let ts = 0;
    for (let i = 0; i < 8; i++) {
      const idx = PUSH_CHARS.indexOf(id[i]);
      if (idx < 0) return 0;
      ts = ts * 64 + idx;
    }
    return ts;
  }
  const escapeHtml = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  window.escapeChatHtml = escapeHtml;
  window.chatMessageTimestamp = (id, message) => Number(message && message.ts) || decodePushTs(id);

  function renderSafeMessageMarkdown(raw) {
    let html = escapeHtml(raw);
    const protectedHtml = [];
    const tokenId = Math.random().toString(36).slice(2);
    const protect = value => {
      const token = `@@V7${tokenId}_${protectedHtml.length}@@`;
      protectedHtml.push(value);
      return token;
    };
    html = html.replace(/```(?:([\w+-]+)\n)?([\s\S]*?)```/g, (_, language, code) =>
      protect(`<pre class="md-code-block"><code${language ? ` class="language-${escapeHtml(language)}"` : ''}>${code}</code></pre><button class="md-copy-btn" type="button" data-copy-code>Копіювати</button>`));
    html = html.replace(/`([^`\n]+)`/g, (_, code) => protect(`<code class="md-inline-code">${code}</code>`));
    html = html.replace(/\|\|([\s\S]+?)\|\|/g, '<span class="md-spoiler" role="button" tabindex="0" aria-label="Спойлер"> $1 </span>');
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/~~(.+?)~~/g, '<del>$1</del>');
    html = html.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    html = html.replace(/\n/g, '<br>');
    const tokenPattern = new RegExp(`@@V7${tokenId}_(\\d+)@@`, 'g');
    return html.replace(tokenPattern, (_, index) => protectedHtml[Number(index)] || '');
  }
  window.renderSafeMessageMarkdown = renderSafeMessageMarkdown;

  const unreadCounts = new Map();
  const readTimestamps = new Map();
  const unreadListeners = new Map();
  let activeMessages = [];
  let editingMessage = null;
  let editHint = null;
  let unreadBadgesQueued = false;

  function readStorageKey(path) {
    return `clipscord_read_${currentUser?.uid || 'guest'}_${encodeURIComponent(path).replace(/\./g, '%2E')}`;
  }
  function firebaseReadKey(path) {
    return encodeURIComponent(path).replace(/\./g, '%2E');
  }
  function getReadTimestamp(path) {
    if (readTimestamps.has(path)) return readTimestamps.get(path);
    let timestamp = Number(localStorage.getItem(readStorageKey(path))) || 0;
    readTimestamps.set(path, timestamp);
    if (currentUser) {
      get(ref(db, `users/${currentUser.uid}/lastRead/${firebaseReadKey(path)}`)).then(snapshot => {
        const cloudTimestamp = Number(snapshot.val()) || 0;
        const latest = Math.max(readTimestamps.get(path) || 0, cloudTimestamp);
        readTimestamps.set(path, latest);
        if (latest) localStorage.setItem(readStorageKey(path), String(latest));
        if (unreadListeners.has(path)) window.updateUnreadForChat(path, unreadListeners.get(path));
      }).catch(error => console.error('Could not load chat read timestamp:', error));
    }
    return timestamp;
  }
  function setReadTimestamp(path, timestamp) {
    if (!currentUser || !path) return;
    const previous = getReadTimestamp(path);
    const value = Math.max(previous, Number(timestamp) || Date.now());
    if (value <= previous) return;
    readTimestamps.set(path, value);
    localStorage.setItem(readStorageKey(path), String(value));
    set(ref(db, `users/${currentUser.uid}/lastRead/${firebaseReadKey(path)}`), value)
      .catch(error => console.error('Could not save chat read timestamp:', error));
    if (unreadListeners.has(path)) window.updateUnreadForChat(path, unreadListeners.get(path));
  }
  function updateUnreadBadges() {
    document.querySelectorAll('#dmFriendsList .channel').forEach(row => {
      const match = row.getAttribute('onclick')?.match(/openDirectChat\('([^']+)'\)/);
      if (!match || !currentUser) return;
      const dmId = `chats/dm_${[currentUser.uid, match[1]].sort().join('_')}`;
      setUnreadBadge(row, unreadCounts.get(dmId) || 0);
    });
    document.querySelectorAll('#textChannelsContainer .channel').forEach(row => {
      const name = row.querySelector('span')?.textContent?.replace(/^#\s*/, '').trim();
      if (!name || !activeServerData) return;
      setUnreadBadge(row, unreadCounts.get(`chats/srv_${activeServerData.id}_${name}`) || 0);
    });
  }
  function setUnreadBadge(row, count) {
    let badge = row.querySelector('.unread-badge');
    if (!count) {
      badge?.remove();
      return;
    }
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'unread-badge';
      row.appendChild(badge);
    }
    badge.textContent = count > 99 ? '99+' : String(count);
  }
  function scheduleUnreadBadges() {
    if (unreadBadgesQueued) return;
    unreadBadgesQueued = true;
    requestAnimationFrame(() => {
      unreadBadgesQueued = false;
      updateUnreadBadges();
    });
  }
  window.updateUnreadForChat = (path, entries) => {
    unreadListeners.set(path, entries);
    if (path === activeChatPath) activeMessages = entries;
    const lastRead = getReadTimestamp(path);
    const count = entries.reduce((total, [id, message]) => {
      const timestamp = window.chatMessageTimestamp(id, message);
      return total + (message.uid !== currentUser?.uid && timestamp > lastRead ? 1 : 0);
    }, 0);
    unreadCounts.set(path, path === activeChatPath && count === 0 ? 0 : count);
    if (activeChatPath === path && count === 0 && typeof unreadDmCounts !== 'undefined') {
      unreadDmCounts[activeDmPartner] = 0;
    }
    scheduleUnreadBadges();
  };
  window.markChatRead = setReadTimestamp;
  window.getChatLastReadTimestamp = getReadTimestamp;

  function syncUnreadWatchers() {
    if (!currentUser || !activeServerData) return;
    const activeTextPath = currentChannel ? `chats/srv_${activeServerData.id}_${currentChannel}` : null;
    const paths = Object.keys(activeServerData.textChannels || {})
      .map(channel => `chats/srv_${activeServerData.id}_${channel}`)
      .filter(path => path !== activeChatPath && path !== activeTextPath);
    paths.forEach(path => {
      if (unreadWatchers.has(path)) return;
      const unsubscribe = onValue(ref(db, `${path}/messages`), snapshot => {
        window.updateUnreadForChat(path, Object.entries(snapshot.val() || {}));
      }, error => console.error('Could not watch channel unread messages:', error));
      unreadWatchers.set(path, unsubscribe);
    });
    Array.from(unreadWatchers.keys()).forEach(path => {
      if (paths.includes(path)) return;
      unreadWatchers.get(path)?.();
      unreadWatchers.delete(path);
      unreadListeners.delete(path);
      unreadCounts.delete(path);
    });
  }
  const unreadWatchers = new Map();
  const originalRenderChannels = window.renderChannels;
  if (typeof originalRenderChannels === 'function') {
    window.renderChannels = function () {
      originalRenderChannels();
      syncUnreadWatchers();
      updateUnreadBadges();
    };
  }
  const originalRenderFriends = window.renderFriendsUI;
  if (typeof originalRenderFriends === 'function') {
    window.renderFriendsUI = function () {
      originalRenderFriends();
      if (typeof window.listenForDmNotifications === 'function') window.listenForDmNotifications();
      updateUnreadBadges();
    };
  }
  const originalOpenHome = window.openHomeView;
  if (typeof originalOpenHome === 'function') {
    window.openHomeView = function () {
      if (activeChatPath && currentUser) window.clearChatTyping(activeChatPath);
      Array.from(unreadWatchers.keys()).forEach(path => {
        if (!path.startsWith('chats/srv_')) return;
        unreadWatchers.get(path)?.();
        unreadWatchers.delete(path);
        unreadListeners.delete(path);
        unreadCounts.delete(path);
      });
      return originalOpenHome.apply(this, arguments);
    };
  }

  function showEditHint(message) {
    const input = document.getElementById('chatInput');
    if (!input) return;
    if (!editHint) {
      editHint = document.createElement('div');
      editHint.className = 'edit-message-hint';
      const inputBox = input.closest('.chat-input-box');
      inputBox?.parentElement?.insertBefore(editHint, inputBox);
    }
    editHint.textContent = message;
    editHint.hidden = !message;
  }
  function cancelInlineEdit() {
    editingMessage = null;
    showEditHint('');
    const input = document.getElementById('chatInput');
    if (input) input.placeholder = input.dataset.originalPlaceholder || 'Написати повідомлення...';
  }
  async function beginLastMessageEdit(input) {
    if (!activeChatPath || !currentUser) return;
    const snapshot = await get(ref(db, `${activeChatPath}/messages`));
    const ownMessages = Object.entries(snapshot.val() || {})
      .filter(([, message]) => message.uid === currentUser.uid && !message.isBot &&
        typeof message.text === 'string' && message.text.trim())
      .sort(([idA, a], [idB, b]) =>
        window.chatMessageTimestamp(idA, a) - window.chatMessageTimestamp(idB, b));
    const [messageId, message] = ownMessages[ownMessages.length - 1] || [];
    if (!messageId) return;
    editingMessage = { path: activeChatPath, id: messageId };
    input.value = message.text || '';
    input.dataset.originalPlaceholder = input.dataset.originalPlaceholder || input.placeholder;
    input.placeholder = 'Редагування повідомлення — Enter зберегти, Esc скасувати';
    showEditHint('Редагування останнього повідомлення · Esc — скасувати');
    input.focus();
    input.setSelectionRange(input.value.length, input.value.length);
  }
  async function saveInlineEdit() {
    const input = document.getElementById('chatInput');
    const editing = editingMessage;
    const text = input?.value.trim();
    if (!editing || !text) return;
    await update(ref(db, `${editing.path}/messages/${editing.id}`), {
      text, edited: true, editedAt: Date.now()
    });
    cancelInlineEdit();
    input.value = '';
  }

  function showProfilePopover(uid, anchor) {
    if (typeof window.openUserCard !== 'function') return;
    window.openUserCard(uid);
    const modal = document.getElementById('userCardModal');
    const box = modal?.querySelector('.modal-box');
    if (!modal || !box) return;
    modal.classList.add('v7-profile-popover');
    modal.style.display = 'block';
    modal.style.pointerEvents = 'none';
    modal.style.background = 'transparent';
    box.style.pointerEvents = 'auto';
    box.style.position = 'fixed';
    box.style.margin = '0';
    box.style.width = '340px';
    box.style.maxWidth = 'calc(100vw - 24px)';
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(340, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left, window.innerWidth - width - 12));
    const top = rect.bottom + 8 + box.offsetHeight <= window.innerHeight
      ? rect.bottom + 8
      : Math.max(12, rect.top - box.offsetHeight - 8);
    box.style.left = `${left}px`;
    box.style.top = `${top}px`;
    const user = allUsersCache[uid];
    const role = activeServerData?.roles?.[activeServerData?.memberRoles?.[uid]];
    const badges = document.getElementById('ucBadgesRow');
    badges?.querySelectorAll('.v7-role-badge').forEach(badge => badge.remove());
    if (role && badges && !badges.querySelector('.v7-role-badge')) {
      const badge = document.createElement('span');
      badge.className = 'role-badge v7-role-badge';
      badge.textContent = role.name || 'Роль';
      badge.style.backgroundColor = role.color || '#5865f2';
      badges.appendChild(badge);
    }
    if (user && uid !== currentUser?.uid) {
      const actions = document.getElementById('ucQuickActions');
      const messageButton = actions?.querySelector('.call-btn');
      if (messageButton) {
        messageButton.classList.add('v7-message-action');
        messageButton.textContent = '💬 Написати повідомлення';
      }
    }
  }
  window.openMessageProfileCard = showProfilePopover;
  const originalCloseUserCard = window.closeUserCardModal;
  if (typeof originalCloseUserCard === 'function') {
    window.closeUserCardModal = function () {
      const modal = document.getElementById('userCardModal');
      const box = modal?.querySelector('.modal-box');
      if (modal) {
        modal.classList.remove('v7-profile-popover');
        modal.style.pointerEvents = '';
        modal.style.background = '';
      }
      if (box) {
        box.style.pointerEvents = '';
        box.style.position = '';
        box.style.margin = '';
        box.style.width = '340px';
        box.style.maxWidth = '';
        box.style.left = '';
        box.style.top = '';
      }
      originalCloseUserCard();
    };
  }
  const originalSubscribeToChat = window.subscribeToChat;
  if (typeof originalSubscribeToChat === 'function') {
    window.subscribeToChat = function (path) {
      if (editingMessage && editingMessage.path !== path) cancelInlineEdit();
      activeMessages = [];
      originalSubscribeToChat(path);
    };
  }

  function copyCode(button) {
    const code = button.previousElementSibling?.querySelector('code')?.textContent || '';
    const legacyCopy = () => {
      const textarea = document.createElement('textarea');
      textarea.value = code;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const copied = document.execCommand('copy');
      textarea.remove();
      if (!copied) throw new Error('Clipboard copy was rejected');
    };
    const copy = navigator.clipboard?.writeText
      ? navigator.clipboard.writeText(code).catch(() => legacyCopy())
      : Promise.resolve().then(legacyCopy);
    copy.then(() => {
      const oldLabel = button.textContent;
      button.textContent = 'Скопійовано';
      setTimeout(() => { if (button.isConnected) button.textContent = oldLabel; }, 1200);
    }).catch(error => {
      console.error('Could not copy code block:', error);
      button.textContent = 'Не вдалося скопіювати';
    });
  }

  function initializeChatFeatures() {
    const input = document.getElementById('chatInput');
    const list = document.getElementById('messagesList');
    if (input && !input.dataset.v7EditingBound) {
      input.dataset.v7EditingBound = '1';
      input.addEventListener('keydown', async event => {
        if (event.key === 'ArrowUp' && !input.value && !event.altKey && !event.ctrlKey && !event.metaKey) {
          event.preventDefault();
          event.stopImmediatePropagation();
          try { await beginLastMessageEdit(input); }
          catch (error) {
            console.error('Could not load the last message for editing:', error);
            alert(`Не вдалося завантажити повідомлення: ${error.message}`);
          }
          return;
        }
        if (event.key === 'Escape' && editingMessage) {
          event.preventDefault();
          event.stopImmediatePropagation();
          input.value = '';
          cancelInlineEdit();
          return;
        }
        if (event.key === 'Enter' && editingMessage) {
          event.preventDefault();
          event.stopImmediatePropagation();
          try { await saveInlineEdit(); }
          catch (error) {
            console.error('Could not save edited message:', error);
            alert(`Не вдалося зберегти зміни: ${error.message}`);
          }
        }
      }, true);
    }
    if (list && !list.dataset.v7ActionsBound) {
      list.dataset.v7ActionsBound = '1';
      list.addEventListener('click', event => {
        const copyButton = event.target.closest('[data-copy-code]');
        if (copyButton) {
          copyCode(copyButton);
          return;
        }
        const botPlay = event.target.closest('.v7-bot-play');
        if (botPlay) {
          window.botPlayChosenTrack(botPlay.dataset.title, botPlay.dataset.preview, botPlay.dataset.cover);
          return;
        }
        const pollOption = event.target.closest('[data-poll-message]');
        if (pollOption) {
          window.voteChatPoll(pollOption.dataset.pollMessage, Number(pollOption.dataset.pollOption));
          return;
        }
        const tttCell = event.target.closest('[data-ttt-message]');
        if (tttCell) {
          window.playTttMove(tttCell.dataset.tttMessage, Number(tttCell.dataset.tttCell));
          return;
        }
        const spoiler = event.target.closest('.md-spoiler');
        if (spoiler) {
          spoiler.classList.toggle('revealed');
          return;
        }
        const replyButton = event.target.closest('.v7-reply-btn');
        if (replyButton) {
          const message = activeMessages.find(([id]) => id === replyButton.dataset.messageId)?.[1];
          if (message) window.setReply(replyButton.dataset.messageId, message.author, message.text || 'Фото');
          return;
        }
        const profileTarget = event.target.closest('.msg-author, .msg-ava-col');
        if (profileTarget) {
          const item = profileTarget.closest('.msg-item');
          const uidFromAuthor = item?.querySelector('.msg-author')?.getAttribute('onclick')?.match(/openMessageProfileCard\('([^']+)'/)?.[1];
          if (profileTarget.classList.contains('msg-author')) {
            const authorUid = profileTarget.getAttribute('onclick')?.match(/openMessageProfileCard\('([^']+)'/)?.[1];
            if (authorUid) {
              event.preventDefault();
              event.stopImmediatePropagation();
              showProfilePopover(authorUid, profileTarget);
            }
          } else {
            const message = activeMessages.find(([id]) => id === item?.dataset.messageId)?.[1];
            const uid = uidFromAuthor || message?.uid;
            if (!uid || !allUsersCache[uid]) return;
            event.preventDefault();
            event.stopImmediatePropagation();
            showProfilePopover(uid, profileTarget);
          }
        }
      }, true);
      list.addEventListener('keydown', event => {
        const spoiler = event.target.closest('.md-spoiler');
        if (spoiler && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault();
          spoiler.classList.toggle('revealed');
        }
      });
      list.addEventListener('scroll', () => {
        if (list.scrollHeight - list.scrollTop - list.clientHeight > 30 || !activeChatPath) return;
        const latestTs = activeMessages.reduce((max, [id, message]) =>
          Math.max(max, window.chatMessageTimestamp(id, message)), 0);
        if (latestTs) setReadTimestamp(activeChatPath, latestTs);
      }, { passive: true });
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    initializeChatFeatures();
    document.addEventListener('click', event => {
      const modal = document.getElementById('userCardModal');
      const box = modal?.querySelector('.modal-box');
      if (modal?.classList.contains('v7-profile-popover') && box && !box.contains(event.target)) {
        window.closeUserCardModal();
      }
    }, true);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && document.getElementById('userCardModal')?.classList.contains('v7-profile-popover')) {
        window.closeUserCardModal();
      }
    });
  });
  function formatDayLabel(ts) {
    const d = new Date(ts), now = new Date();
    const dayKey = x => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
    if (dayKey(d) === dayKey(now)) return 'Сьогодні';
    const yest = new Date(now); yest.setDate(now.getDate() - 1);
    if (dayKey(d) === dayKey(yest)) return 'Вчора';
    return d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
  }
  function applyRealDaySeparators(entries) {
    const list = document.getElementById('messagesList');
    if (!list) return;
    list.querySelectorAll('.v7-day-sep').forEach(el => el.remove());
    const items = list.querySelectorAll('.msg-item');
    let prevLabel = '';
    entries.forEach(([msgId, m], idx) => {
      const el = items[idx];
      if (!el) return;
      const ts = m.ts || decodePushTs(msgId);
      if (!ts) return;
      const lbl = formatDayLabel(ts);
      if (lbl !== prevLabel) {
        prevLabel = lbl;
        const sep = document.createElement('div');
        sep.className = 'v7-day-sep';
        sep.textContent = lbl;
        list.insertBefore(sep, el);
      }
    });
  }
  let dayUnsub = null;
  const origSub = window.subscribeToChat;
  if (typeof origSub === 'function') {
    window.subscribeToChat = function (path) {
      if (dayUnsub) { dayUnsub(); dayUnsub = null; }
      origSub(path);
      dayUnsub = onValue(ref(db, path + '/messages'), s => {
        const entries = Object.entries(s.val() || {});
        setTimeout(() => applyRealDaySeparators(entries), 90);
      });
    };
  }
  function mountVoiceChat() {
    const vs = document.getElementById('voiceScreen');
    if (!vs || document.getElementById('v7VoiceSideChat')) return;
    const main = document.createElement('div');
    main.id = 'v7VoiceMainCol';
    while (vs.firstChild) main.appendChild(vs.firstChild);
    vs.appendChild(main);
    const side = document.createElement('div');
    side.id = 'v7VoiceSideChat';
    side.innerHTML =
      '<div style="padding:10px 12px;border-bottom:1px solid rgba(255,255,255,0.07);font-weight:700;font-size:13px;display:flex;justify-content:space-between;align-items:center;"><span>Чат каналу</span><button class="mini-btn" id="v7CloseVc">✕</button></div>' +
      '<div id="v7VoiceChatFeed"></div>' +
      '<div style="padding:8px;border-top:1px solid rgba(255,255,255,0.07);display:flex;gap:6px;"><input id="v7VcInput" class="modal-input" style="flex:1;margin:0;padding:7px 10px;font-size:12.5px;" placeholder="Написати в чат..."></div>';
    vs.appendChild(side);
    const ctrls = vs.querySelector('.controls');
    if (ctrls) {
      const btn = document.createElement('button');
      btn.className = 'ctrl-btn';
      btn.title = 'Чат у голосовому каналі';
      btn.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>';
      btn.onclick = () => {
        const open = vs.classList.toggle('v7-chat-open');
        btn.classList.toggle('active', open);
        if (open) syncVoiceChatFeed();
      };
      ctrls.insertBefore(btn, ctrls.lastElementChild);
    }
    side.querySelector('#v7CloseVc').onclick = () => vs.classList.remove('v7-chat-open');
    side.querySelector('#v7VcInput').addEventListener('keydown', async e => {
      if (e.key !== 'Enter') return;
      const txt = e.target.value.trim();
      if (!txt || !activeServerData) return;
      const ch = currentChannel || Object.keys(activeServerData.textChannels || {})[0];
      if (!ch) return;
      e.target.value = '';
      await push(ref(db, `chats/srv_${activeServerData.id}_${ch}/messages`), {
        uid: currentUser.uid, author: currentUser.nick, text: txt,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), ts: Date.now()
      });
      syncVoiceChatFeed();
    });
  }
  async function syncVoiceChatFeed() {
    const feed = document.getElementById('v7VoiceChatFeed');
    if (!feed || !activeServerData) return;
    const ch = currentChannel || Object.keys(activeServerData.textChannels || {})[0];
    if (!ch) return;
    const snap = await get(ref(db, `chats/srv_${activeServerData.id}_${ch}/messages`));
    const list = Object.values(snap.val() || {}).slice(-30);
    feed.innerHTML = list.map(m => `<div><b style="font-size:12px;">${escapeHtml(m.author)}</b> <span style="font-size:10px;color:#80848e;">${escapeHtml(m.time || '')}</span><div style="color:#dbdee1;word-break:break-word;">${escapeHtml(m.text || '').replace(/\n/g, '<br>')}</div></div>`).join('');
    feed.scrollTop = feed.scrollHeight;
  }
  window.addEventListener('DOMContentLoaded', () => {
    mountVoiceChat();
    const chat = document.getElementById('chatScreen'), list = document.getElementById('messagesList');
    if (chat && list && !document.getElementById('v7JumpBottom')) {
      const btn = document.createElement('button');
      btn.id = 'v7JumpBottom'; btn.textContent = '↓ До останніх повідомлень';
      btn.onclick = () => { list.scrollTop = list.scrollHeight; };
      chat.appendChild(btn);
      list.addEventListener('scroll', () => {
        btn.style.display = (list.scrollHeight - list.scrollTop - list.clientHeight) > 220 ? 'inline-flex' : 'none';
      });
    }
  });
})();