(function () {
  const origBody = window.renderMessageBody;
  if (typeof origBody === 'function') {
    window.renderMessageBody = function (raw) {
      let out = origBody(raw);
      out = out.replace(/(^|\s)@([a-zA-Z0-9_а-яА-ЯіІїЇєЄґҐ]{2,24})/g, '$1<span class="v17-mention">@$2</span>');
      out = out.replace(/(^|\s)#([a-zA-Z0-9_\-а-яА-ЯіІїЇєЄґҐ]{2,28})/g, '$1<span class="v17-mention" onclick="window.switchTextChannel?.(\'$2\')">#$2</span>');
      return out;
    };
  }

  function highlightMentions() {
    const myNick = (typeof currentUser !== 'undefined' && currentUser?.nick || '').toLowerCase();
    if (!myNick) return;
    document.querySelectorAll('#messagesList .msg-item').forEach(el => {
      const txt = (el.querySelector('.msg-text')?.textContent || '').toLowerCase();
      el.classList.toggle('v17-mentioned', txt.includes('@' + myNick));
    });
  }

  async function togglePinsPop() {
    const pop = document.getElementById('v17PinsPop');
    if (!pop) return;
    if (pop.style.display === 'flex') { pop.style.display = 'none'; return; }
    pop.style.display = 'flex';
    pop.innerHTML = '<div style="font-size:12px;color:#9ca3af;">Завантаження закріплених...</div>';
    if (typeof activeChatPath === 'undefined' || !activeChatPath) return;
    try {
      const snap = await get(ref(db, activeChatPath + '/messages'));
      const pins = Object.entries(snap.val() || {}).filter(([, m]) => m && m.pinned);
      pop.innerHTML = '<b style="font-size:13px;">Закріплені повідомлення</b>' + (pins.length
        ? pins.map(([, m]) => `<div style="background:#14161c;border:1px solid rgba(255,255,255,0.08);border-radius:9px;padding:8px;font-size:12px;"><b>${m.author || 'User'}</b> <span style="color:#80848e;font-size:10.5px;">${m.time || ''}</span><div style="margin-top:3px;color:#dbdee1;word-break:break-word;">${String(m.text || '').replace(/</g, '&lt;')}</div></div>`).join('')
        : '<div style="font-size:12px;color:#9ca3af;">У цьому каналі ще немає закріплених повідомлень.</div>');
    } catch (e) {
      pop.innerHTML = '<div style="font-size:12px;color:#f87171;">Не вдалося завантажити список.</div>';
    }
  }

  window.addEventListener('DOMContentLoaded', () => {
    const chat = document.getElementById('chatScreen');
    const list = document.getElementById('messagesList');
    const inp = document.getElementById('chatInput');
    if (list) new MutationObserver(highlightMentions).observe(list, { childList: true });

    if (chat && inp && !document.getElementById('v17MentionPop')) {
      const mp = document.createElement('div');
      mp.id = 'v17MentionPop';
      chat.appendChild(mp);

      inp.addEventListener('input', () => {
        const m = inp.value.slice(0, inp.selectionStart ?? inp.value.length).match(/@([^\s@]*)$/);
        if (!m || typeof allUsersCache === 'undefined') { mp.style.display = 'none'; return; }
        const q = m[1].toLowerCase();
        const names = [...new Set(Object.values(allUsersCache).map(u => u?.nick).filter(Boolean))]
          .filter(n => n.toLowerCase().includes(q)).slice(0, 6);
        if (!names.length) { mp.style.display = 'none'; return; }
        mp.style.display = 'flex';
        mp.innerHTML = names.map(n => `<div class="v17-mp-row">@${n}</div>`).join('');
        mp.querySelectorAll('.v17-mp-row').forEach((row, idx) => row.onclick = () => {
          const pos = inp.selectionStart ?? inp.value.length;
          const head = inp.value.slice(0, pos).replace(/@([^\s@]*)$/, '@' + names[idx] + ' ');
          inp.value = head + inp.value.slice(pos);
          mp.style.display = 'none';
          inp.focus();
        });
      });

      // Стрілка вгору в порожньому полі — редагувати останнє своє повідомлення (як у Discord)
      inp.addEventListener('keydown', e => {
        if (e.key === 'ArrowUp' && inp.value === '' && typeof currentUser !== 'undefined' && currentUser) {
          const mine = Array.from(document.querySelectorAll('#messagesList .msg-item')).reverse()
            .find(el => (el.querySelector('.msg-author')?.textContent || '').includes(currentUser.nick));
          const editBtn = mine?.querySelector('[onclick*="Edit" i], [onclick*="edit" i]');
          if (editBtn) { e.preventDefault(); editBtn.click(); }
        }
      });
    }

    const tb = document.querySelector('.main-area > .top-bar');
    if (tb && !document.getElementById('v17PinsBtn')) {
      const btn = document.createElement('button');
      btn.id = 'v17PinsBtn';
      btn.className = 'mini-btn';
      btn.title = 'Закріплені повідомлення';
      btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
      btn.onclick = togglePinsPop;
      tb.appendChild(btn);
    }
    if (!document.getElementById('v17PinsPop')) {
      const p = document.createElement('div');
      p.id = 'v17PinsPop';
      document.body.appendChild(p);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.shiftKey && e.key === 'Escape') {
      if (typeof unreadDmCounts !== 'undefined') unreadDmCounts = {};
      const list = document.getElementById('messagesList');
      if (list) list.scrollTop = list.scrollHeight;
    }
  });
  document.addEventListener('click', e => {
    const p = document.getElementById('v17PinsPop');
    if (p && p.style.display === 'flex' && !e.target.closest('#v17PinsPop') && !e.target.closest('#v17PinsBtn')) {
      p.style.display = 'none';
    }
  });
})();