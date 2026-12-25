(function () {
  let vcUnsub = null;
  let vcPath = '';

  function bindLiveVoiceChat() {
    const vs = document.getElementById('voiceScreen');
    const feed = document.getElementById('v7VoiceChatFeed');
    if (!vs || !feed || !vs.classList.contains('v7-chat-open')) return;
    if (typeof activeServerData === 'undefined' || !activeServerData) return;
    const ch = currentChannel || Object.keys(activeServerData.textChannels || {})[0];
    if (!ch) return;
    const nextPath = `chats/srv_${activeServerData.id}_${ch}/messages`;
    if (nextPath === vcPath && vcUnsub) return;
    if (vcUnsub) { vcUnsub(); vcUnsub = null; }
    vcPath = nextPath;
    vcUnsub = onValue(ref(db, nextPath), snap => {
      const list = Object.values(snap.val() || {}).slice(-40);
      feed.innerHTML = list.map(m => {
        const safeTxt = String(m.text || '').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const body = safeTxt || (m.img ? '[Зображення]' : (m.voiceAudio ? '[Голосове]' : ''));
        return `<div style="padding:3px 0;"><b style="font-size:12px;">${m.author || 'User'}</b> <span style="font-size:10px;color:#80848e;">${m.time || ''}</span><div style="color:#dbdee1;word-break:break-word;">${body}</div></div>`;
      }).join('');
      feed.scrollTop = feed.scrollHeight;
    });
  }

  document.addEventListener('click', e => {
    if (e.target.closest('.ctrl-btn[title*="Чат у голосовому"]')) {
      setTimeout(bindLiveVoiceChat, 60);
    }
    if (e.target.closest('#v7CloseVc') && vcUnsub) {
      vcUnsub(); vcUnsub = null; vcPath = '';
    }
  });

  // Швидке перемикання текстових каналів сервера клавішами Alt + Стрілка вгору/вниз (як у Discord)
  document.addEventListener('keydown', e => {
    if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
    if (typeof activeServerData === 'undefined' || !activeServerData) return;
    const list = Object.keys(activeServerData.textChannels || {});
    if (list.length < 2) return;
    e.preventDefault();
    const cur = Math.max(0, list.indexOf(currentChannel));
    const next = (cur + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
    if (typeof switchTextChannel === 'function') switchTextChannel(list[next]);
  });

  // Оновлення заголовка вікна під активний канал / чат
  const origTitle = document.title;
  document.addEventListener('click', () => {
    setTimeout(() => {
      const top = document.getElementById('topTitle')?.textContent?.trim();
      document.title = top ? `${top} — ${origTitle}` : origTitle;
    }, 120);
  });
})();