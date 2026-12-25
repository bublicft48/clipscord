(function () {
  // 1. Власне модальне вікно створення опитування замість prompt() (який не працює в Electron)
  window.createChatPoll = function () {
    if (typeof activeChatPath === 'undefined' || !activeChatPath || !currentUser) return;
    let m = document.getElementById('v10PollModal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'v10PollModal';
      m.style.cssText = 'display:none;position:fixed;inset:0;background:rgba(0,0,0,0.72);z-index:9800;align-items:center;justify-content:center;';
      m.onclick = e => { if (e.target === m) m.style.display = 'none'; };
      m.innerHTML =
        '<div class="modal-box" style="width:420px;max-width:92vw;">' +
        '<div class="modal-title">📊 Нове опитування</div>' +
        '<div class="field-label">ПИТАННЯ</div>' +
        '<input id="v10PollQ" class="modal-input" placeholder="Наприклад: У що йдемо грати?">' +
        '<div class="field-label">ВАРІАНТИ (ЧЕРЕЗ КОМУ)</div>' +
        '<input id="v10PollOpts" class="modal-input" placeholder="CS2, HoI4, Minecraft">' +
        '<div style="display:flex;gap:8px;margin-top:6px;">' +
        '<button class="call-btn" style="flex:1;margin:0;background:#23a559;" id="v10PollSend">Опублікувати</button>' +
        '<button class="close-btn" style="flex:1;margin:0;background:#4e5058;" id="v10PollCancel">Скасувати</button>' +
        '</div></div>';
      document.body.appendChild(m);
      m.querySelector('#v10PollCancel').onclick = () => { m.style.display = 'none'; };
      m.querySelector('#v10PollSend').onclick = async () => {
        const q = m.querySelector('#v10PollQ').value.trim();
        const opts = m.querySelector('#v10PollOpts').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 6);
        if (!q || opts.length < 2) return alert('Введіть питання і щонайменше 2 варіанти через кому!');
        await push(ref(db, activeChatPath + '/messages'), {
          uid: currentUser.uid, author: currentUser.nick, text: '',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          ts: Date.now(), poll: { question: q, options: opts, votes: {} }
        });
        m.querySelector('#v10PollQ').value = '';
        m.querySelector('#v10PollOpts').value = '';
        m.style.display = 'none';
      };
    }
    m.style.display = 'flex';
    setTimeout(() => m.querySelector('#v10PollQ')?.focus(), 40);
  };

  // 2. Голосування без стрибка прокрутки вгору
  window.voteChatPoll = async function (msgId, optIdx, ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    if (!activeChatPath || !currentUser) return;
    const list = document.getElementById('messagesList');
    const savedScroll = list ? list.scrollTop : 0;
    await set(ref(db, `${activeChatPath}/messages/${msgId}/poll/votes/${currentUser.uid}`), optIdx);
    if (list) requestAnimationFrame(() => { list.scrollTop = savedScroll; });
  };

  // 3. Зберігаємо позицію скролу при кліку на голосове повідомлення або опитування
  document.addEventListener('pointerdown', e => {
    if (!e.target.closest('audio, .poll-opt, .poll-card')) return;
    const list = document.getElementById('messagesList');
    if (!list) return;
    const keep = list.scrollTop;
    setTimeout(() => { if (Math.abs(list.scrollTop - keep) > 40) list.scrollTop = keep; }, 30);
    setTimeout(() => { if (Math.abs(list.scrollTop - keep) > 40) list.scrollTop = keep; }, 160);
  }, true);
})();