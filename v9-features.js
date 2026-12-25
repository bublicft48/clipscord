(function () {
  const SLASH_CMDS = [
    { cmd: '/spoiler ', desc: 'Прихований текст ||...||' },
    { cmd: '/shrug', desc: 'Вставити ¯\\_(ツ)_/¯' },
    { cmd: '/tableflip', desc: 'Вставити (╯°□°)╯︵ ┻━┻' },
    { cmd: '/me ', desc: 'Дія курсивом' },
    { cmd: '/roll', desc: 'Кубик 1–100' },
    { cmd: '/coin', desc: 'Орел або решка' },
    { cmd: '/ttt', desc: 'Хрестики-нулики в чаті' }
  ];

  // Форматування **жирний**, *курсив*, ~~закреслений~~, `код`, ||спойлер||
  const origBody = window.renderMessageBody;
  if (typeof origBody === 'function') {
    window.renderMessageBody = function (raw) {
      let out = origBody(raw);
      out = out.replace(/\|\|([^|]+)\|\|/g, '<span class="v9-spoiler" onclick="this.classList.toggle(\'revealed\')" title="Натисни, щоб відкрити спойлер">$1</span>');
      out = out.replace(/`([^`]+)`/g, '<code class="v9-inline-code">$1</code>');
      out = out.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      out = out.replace(/~~([^~]+)~~/g, '<s>$1</s>');
      out = out.replace(/(^|\s)\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
      return out;
    };
  }

  // Трансформація швидких текстових команд перед відправкою
  const origSend = window.sendMessage;
  if (typeof origSend === 'function') {
    window.sendMessage = async function () {
      const inp = document.getElementById('chatInput');
      if (inp) {
        const v = inp.value.trim();
        if (v === '/shrug') inp.value = '¯\\_(ツ)_/¯';
        else if (v === '/tableflip') inp.value = '(╯°□°)╯︵ ┻━┻';
        else if (v.startsWith('/spoiler ')) inp.value = '||' + v.slice(9).trim() + '||';
        else if (v.startsWith('/me ')) inp.value = '*' + v.slice(4).trim() + '*';
        if (typeof activeChatPath !== 'undefined' && activeChatPath) {
          localStorage.removeItem('v9_draft_' + activeChatPath);
        }
      }
      const sm = document.getElementById('v9SlashMenu');
      if (sm) sm.style.display = 'none';
      return origSend();
    };
  }

  // Чернетки по кожному каналу/чату окремо
  const origSub = window.subscribeToChat;
  if (typeof origSub === 'function') {
    window.subscribeToChat = function (path) {
      origSub(path);
      const inp = document.getElementById('chatInput');
      if (inp) inp.value = localStorage.getItem('v9_draft_' + path) || '';
    };
  }

  // Нотатник "Збережене"
  function loadNotes() {
    try { return JSON.parse(localStorage.getItem('v9_saved_notes') || '[]'); } catch (e) { return []; }
  }
  function renderNotes() {
    const list = document.getElementById('v9NotesList');
    if (!list) return;
    const notes = loadNotes();
    list.innerHTML = notes.length
      ? notes.map((n, i) => `<div style="background:#14161c;border:1px solid rgba(255,255,255,0.08);border-radius:10px;padding:8px 10px;display:flex;justify-content:space-between;gap:8px;font-size:12.5px;"><span style="word-break:break-word;user-select:text;">${n.replace(/</g, '&lt;')}</span><button class="mini-btn" style="color:#f87171;flex-shrink:0;" data-del="${i}">✕</button></div>`).join('')
      : '<div style="font-size:12px;color:#9ca3af;">Поки порожньо — додай нотатку, посилання або код сервера.</div>';
    list.querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
      const next = loadNotes(); next.splice(Number(b.dataset.del), 1);
      localStorage.setItem('v9_saved_notes', JSON.stringify(next));
      renderNotes();
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    const chat = document.getElementById('chatScreen');
    const inp = document.getElementById('chatInput');
    if (chat && inp && !document.getElementById('v9SlashMenu')) {
      const menu = document.createElement('div');
      menu.id = 'v9SlashMenu';
      chat.appendChild(menu);
      inp.addEventListener('input', () => {
        if (typeof activeChatPath !== 'undefined' && activeChatPath) {
          localStorage.setItem('v9_draft_' + activeChatPath, inp.value);
        }
        const v = inp.value;
        if (!v.startsWith('/')) { menu.style.display = 'none'; return; }
        const q = v.toLowerCase();
        const hits = SLASH_CMDS.filter(x => x.cmd.toLowerCase().includes(q));
        if (!hits.length) { menu.style.display = 'none'; return; }
        menu.style.display = 'flex';
        menu.innerHTML = hits.map(h => `<div class="v9-slash-row" data-cmd="${h.cmd}"><b>${h.cmd}</b><span>${h.desc}</span></div>`).join('');
        menu.querySelectorAll('.v9-slash-row').forEach(r => r.onclick = () => {
          inp.value = r.dataset.cmd;
          menu.style.display = 'none';
          inp.focus();
        });
      });
    }

    const tb = document.querySelector('.main-area > .top-bar');
    if (tb && !document.getElementById('v9SavedBtn')) {
      const btn = document.createElement('button');
      btn.id = 'v9SavedBtn';
      btn.className = 'mini-btn';
      btn.title = 'Збережені нотатки (локально)';
      btn.textContent = '🔖';
      btn.onclick = () => {
        document.getElementById('v9SavedModal').style.display = 'flex';
        renderNotes();
      };
      tb.appendChild(btn);
    }

    if (!document.getElementById('v9SavedModal')) {
      const modal = document.createElement('div');
      modal.id = 'v9SavedModal';
      modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };
      modal.innerHTML = '<div class="modal-box" style="width:440px;max-width:92vw;"><div class="modal-title">🔖 Збережене (Нотатник)</div><div style="display:flex;gap:8px;"><input id="v9NoteInp" class="modal-input" style="flex:1;margin:0;" placeholder="Записати нотатку, код або посилання..."><button class="call-btn" style="width:auto;margin:0;background:#23a559;" id="v9NoteAdd">+</button></div><div id="v9NotesList" style="display:flex;flex-direction:column;gap:6px;max-height:260px;overflow-y:auto;"></div></div>';
      document.body.appendChild(modal);
      const addNote = () => {
        const ni = document.getElementById('v9NoteInp');
        const txt = ni.value.trim();
        if (!txt) return;
        const next = loadNotes(); next.unshift(txt);
        localStorage.setItem('v9_saved_notes', JSON.stringify(next));
        ni.value = ''; renderNotes();
      };
      modal.querySelector('#v9NoteAdd').onclick = addNote;
      modal.querySelector('#v9NoteInp').addEventListener('keydown', e => { if (e.key === 'Enter') addNote(); });
    }
  });

  // Режим стрімера Ctrl + Shift + H (приховує ніки, пошту, телефон і коди серверів)
  document.addEventListener('keydown', e => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'h') {
      e.preventDefault();
      document.body.classList.toggle('v9-streamer-mode');
    }
  });
})();