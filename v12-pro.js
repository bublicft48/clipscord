(function () {
  let activeFilter = 'all';
  const scheduled = [];
  const filterDefinitions = [
    ['all', 'Усі'],
    ['media', 'Фото / GIF'],
    ['voice', 'Голосові'],
    ['poll', 'Опитування'],
    ['link', 'Посилання']
  ];
  let filterMenu = null;
  let filterButton = null;
  let chatSearchInput = null;

  function applyFilter() {
    const query = (chatSearchInput?.value || '').trim().toLowerCase();
    document.querySelectorAll('#messagesList .msg-item').forEach(el => {
      let show = !query || (el.textContent || '').toLowerCase().includes(query);
      if (show && activeFilter === 'media') show = !!el.querySelector('.msg-text img, .chat-img');
      else if (show && activeFilter === 'voice') show = !!el.querySelector('audio');
      else if (show && activeFilter === 'poll') show = !!el.querySelector('.poll-card');
      else if (show && activeFilter === 'link') show = !!el.querySelector('a.chat-link');
      el.style.display = show ? '' : 'none';
    });
  }

  function closeFilterMenu() {
    if (!filterMenu || filterMenu.style.display === 'none') return;
    filterMenu.style.display = 'none';
    if (chatSearchInput) chatSearchInput.style.display = 'none';
    filterButton?.setAttribute('aria-expanded', 'false');
  }

  function positionFilterMenu() {
    if (!filterMenu || !filterButton) return;
    const rect = filterButton.getBoundingClientRect();
    const right = Math.max(12, window.innerWidth - rect.right);
    const top = Math.max(12, Math.min(rect.bottom + 8, window.innerHeight - filterMenu.offsetHeight - 12));
    filterMenu.style.right = right + 'px';
    filterMenu.style.top = top + 'px';
  }

  function openFilterMenu(focusSearch) {
    if (!filterMenu || !filterButton) return;
    filterMenu.style.display = 'flex';
    if (chatSearchInput) chatSearchInput.style.display = 'block';
    positionFilterMenu();
    filterButton.setAttribute('aria-expanded', 'true');
    if (focusSearch && chatSearchInput) chatSearchInput.focus();
  }

  function toggleFilterMenu() {
    if (filterMenu?.style.display === 'flex') closeFilterMenu();
    else openFilterMenu(true);
  }

  function setupFilterMenu(chat, list) {
    const topBar = document.querySelector('.main-area > .top-bar');
    const button = document.getElementById('chatSearchBtn');
    chatSearchInput = document.getElementById('chatSearchInp');
    if (!chat || !list || !topBar || !button || !chatSearchInput) return;

    filterButton = button;
    filterButton.type = 'button';
    filterButton.classList.add('v12-filter-trigger');
    filterButton.title = 'Пошук / Фільтр';
    filterButton.setAttribute('aria-label', 'Пошук / Фільтр');
    filterButton.setAttribute('aria-controls', 'v12FilterMenu');
    filterButton.setAttribute('aria-expanded', 'false');
    filterButton.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/></svg><span>Пошук / Фільтр</span>';
    filterButton.onclick = event => {
      event.preventDefault();
      toggleFilterMenu();
    };
    topBar.appendChild(filterButton);

    filterMenu = document.createElement('div');
    filterMenu.id = 'v12FilterMenu';
    filterMenu.setAttribute('role', 'dialog');
    filterMenu.setAttribute('aria-label', 'Пошук і фільтр повідомлень');
    filterMenu.innerHTML = '<div class="v12-filter-title">Пошук і фільтр</div><div id="v12SearchSlot"></div><div class="v12-filter-options"></div>';
    document.body.appendChild(filterMenu);

    chatSearchInput.placeholder = 'Пошук у чаті...';
    chatSearchInput.style.display = 'none';
    filterMenu.querySelector('#v12SearchSlot').appendChild(chatSearchInput);

    const options = filterMenu.querySelector('.v12-filter-options');
    options.innerHTML = filterDefinitions.map(([key, label]) =>
      `<button type="button" class="v12-chip${key === activeFilter ? ' active' : ''}" data-fk="${key}" aria-pressed="${key === activeFilter}">${label}</button>`
    ).join('');
    options.querySelectorAll('[data-fk]').forEach(btn => btn.addEventListener('click', () => {
      activeFilter = btn.dataset.fk;
      options.querySelectorAll('[data-fk]').forEach(option => {
        const selected = option === btn;
        option.classList.toggle('active', selected);
        option.setAttribute('aria-pressed', String(selected));
      });
      applyFilter();
    }));

    filterMenu.addEventListener('click', event => event.stopPropagation());
    document.addEventListener('click', event => {
      if (filterMenu?.style.display === 'flex' &&
          !event.target.closest('#v12FilterMenu') &&
          !event.target.closest('#chatSearchBtn')) {
        closeFilterMenu();
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeFilterMenu();
    });
    window.addEventListener('resize', closeFilterMenu);

    const previousToggleSearch = window.toggleChatSearch;
    window.closeV12FilterMenu = closeFilterMenu;
    window.toggleChatSearch = function () {
      if (!filterMenu) {
        if (typeof previousToggleSearch === 'function') previousToggleSearch();
        return;
      }
      openFilterMenu(true);
    };

    new MutationObserver(() => {
      if (activeFilter !== 'all' || (chatSearchInput.value || '').trim()) applyFilter();
    }).observe(list, { childList: true });
  }

  function insertAtCursor(inp, txt) {
    const start = inp.selectionStart ?? inp.value.length;
    const end = inp.selectionEnd ?? inp.value.length;
    inp.value = inp.value.slice(0, start) + txt + inp.value.slice(end);
    inp.selectionStart = inp.selectionEnd = start + txt.length;
    inp.focus();
    inp.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function getPop() {
    let p = document.getElementById('v12Pop');
    if (!p) {
      p = document.createElement('div');
      p.id = 'v12Pop';
      document.body.appendChild(p);
    }
    return p;
  }

  function openDelayMenu() {
    const inp = document.getElementById('chatInput');
    const p = getPop();
    if (p.style.display === 'flex' && p.dataset.mode === 'delay') { p.style.display = 'none'; return; }
    p.dataset.mode = 'delay';
    const delays = [
      { label: 'Через 10 секунд', ms: 10000 },
      { label: 'Через 1 хвилину', ms: 60000 },
      { label: 'Через 5 хвилин', ms: 300000 },
      { label: 'Через 15 хвилин', ms: 900000 }
    ];
    p.innerHTML = '<b>Відкладена відправка</b>' +
      delays.map((d, i) => `<div class="v12-opt" data-di="${i}"><span>${d.label}</span><span>→</span></div>`).join('') +
      (scheduled.length ? `<div style="font-size:11px;color:#9ca3af;margin-top:4px;">У черзі: ${scheduled.length} (<span id="v12ClearSched" style="color:#f87171;cursor:pointer;">скасувати всі</span>)</div>` : '');
    p.style.display = 'flex';
    p.querySelectorAll('[data-di]').forEach(el => el.onclick = () => {
      const text = (inp?.value || '').trim();
      const targetPath = typeof activeChatPath !== 'undefined' ? activeChatPath : '';
      if (!text || !targetPath || typeof currentUser === 'undefined' || !currentUser) {
        p.style.display = 'none';
        return;
      }
      const ms = delays[Number(el.dataset.di)].ms;
      const author = currentUser.nick, uid = currentUser.uid;
      inp.value = '';
      p.style.display = 'none';
      const id = setTimeout(async () => {
        const idx = scheduled.indexOf(id);
        if (idx >= 0) scheduled.splice(idx, 1);
        await push(ref(db, targetPath + '/messages'), {
          uid, author, text, ts: Date.now(),
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }).catch(() => {});
      }, ms);
      scheduled.push(id);
    });
    p.querySelector('#v12ClearSched')?.addEventListener('click', () => {
      while (scheduled.length) clearTimeout(scheduled.pop());
      p.style.display = 'none';
    });
  }

  function openSnippetsMenu() {
    const inp = document.getElementById('chatInput');
    if (!inp) return;
    const p = getPop();
    if (p.style.display === 'flex' && p.dataset.mode === 'snip') { p.style.display = 'none'; return; }
    p.dataset.mode = 'snip';
    const items = ['Хто у войс?', 'Зараз буду через 5 хв', 'Го в катку', 'GG WP', '→', '✓', '★'];
    p.innerHTML = '<b>Швидкі фрази та символи (Ctrl + .)</b>' +
      items.map((t, i) => `<div class="v12-opt" data-si="${i}"><span>${t}</span></div>`).join('');
    p.style.display = 'flex';
    p.querySelectorAll('[data-si]').forEach(el => el.onclick = () => {
      insertAtCursor(inp, items[Number(el.dataset.si)]);
      p.style.display = 'none';
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    const chat = document.getElementById('chatScreen');
    const list = document.getElementById('messagesList');
    const inp = document.getElementById('chatInput');
    if (chat && list) setupFilterMenu(chat, list);
    if (inp) {
      const row = inp.parentElement;
      if (row && !document.getElementById('v12CharBadge')) {
        const badge = document.createElement('span');
        badge.id = 'v12CharBadge';
        row.insertBefore(badge, inp.nextSibling);
      }
      inp.addEventListener('input', () => {
        const badge = document.getElementById('v12CharBadge');
        if (!badge) return;
        const len = inp.value.length;
        badge.style.display = len > 80 ? 'inline' : 'none';
        badge.textContent = len + ' симв.';
      });
      if (row && !document.getElementById('v12DelayBtn')) {
        const b = document.createElement('button');
        b.id = 'v12DelayBtn';
        b.type = 'button';
        b.className = 'mini-btn';
        b.title = 'Відкладена відправка';
        b.textContent = '⏱';
        b.onclick = openDelayMenu;
        row.insertBefore(b, inp.nextSibling);
      }
    }
  });

  document.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key === '.') {
      e.preventDefault();
      openSnippetsMenu();
    }
  });
  document.addEventListener('click', e => {
    const p = document.getElementById('v12Pop');
    if (p && p.style.display === 'flex' && !e.target.closest('#v12Pop') && !e.target.closest('#v12DelayBtn')) {
      p.style.display = 'none';
    }
  });
})();