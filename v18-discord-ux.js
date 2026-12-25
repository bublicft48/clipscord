(function () {
  let typingUnsub = null;
  let watchedTypingPath = '';
  let stopTypingTimer = null;
  let lastSentTs = 0;

  function renderTyping(map) {
    const bar = document.getElementById('v18TypingBar');
    if (!bar) return;
    const now = Date.now();
    const myUid = typeof currentUser !== 'undefined' ? currentUser?.uid : '';
    const active = Object.entries(map || {})
      .filter(([uid, v]) => uid !== myUid && v && (now - (v.ts || 0)) < 5000)
      .map(([, v]) => v.nick || 'Хтось');
    if (!active.length) { bar.innerHTML = ''; return; }
    const label = active.length === 1
      ? `<b>${active[0]}</b> друкує...`
      : `<b>${active.slice(0, 3).join(', ')}</b> друкують...`;
    bar.innerHTML = `<span class="v18-dots"><i></i><i></i><i></i></span><span>${label}</span>`;
  }

  function bindTyping(path) {
    if (path === watchedTypingPath) return;
    if (typingUnsub) { typingUnsub(); typingUnsub = null; }
    watchedTypingPath = path || '';
    renderTyping(null);
    if (!watchedTypingPath || typeof db === 'undefined') return;
    typingUnsub = onValue(ref(db, watchedTypingPath + '/typing'), snap => {
      renderTyping(snap.val());
    });
  }

  const origSub = window.subscribeToChat;
  if (typeof origSub === 'function') {
    window.subscribeToChat = function (path) {
      origSub(path);
      bindTyping(path);
    };
  }

  function setupCategoryCollapse(containerId, storageKey) {
    const box = document.getElementById(containerId);
    const header = box?.previousElementSibling;
    if (!box || !header || header.dataset.v18Cat) return;
    header.dataset.v18Cat = '1';
    header.classList.add('v18-cat-toggle');
    const apply = collapsed => box.classList.toggle('v18-cat-collapsed', collapsed);
    apply(localStorage.getItem(storageKey) === '1');
    header.addEventListener('click', e => {
      if (e.target.closest('button, .add-chan-btn, span[onclick]')) return;
      const next = !box.classList.contains('v18-cat-collapsed');
      localStorage.setItem(storageKey, next ? '1' : '0');
      apply(next);
    });
  }

  window.addEventListener('DOMContentLoaded', () => {
    const chat = document.getElementById('chatScreen');
    const inp = document.getElementById('chatInput');
    if (chat && !document.getElementById('v18TypingBar')) {
      const bar = document.createElement('div');
      bar.id = 'v18TypingBar';
      chat.appendChild(bar);
    }

    if (inp) {
      inp.addEventListener('input', () => {
        if (!watchedTypingPath || typeof currentUser === 'undefined' || !currentUser) return;
        const myRef = ref(db, `${watchedTypingPath}/typing/${currentUser.uid}`);
        if (!inp.value.trim()) {
          clearTimeout(stopTypingTimer);
          set(myRef, null).catch(() => {});
          return;
        }
        const now = Date.now();
        if (now - lastSentTs > 1800) {
          lastSentTs = now;
          set(myRef, { nick: currentUser.nick || 'User', ts: now }).catch(() => {});
          try { onDisconnect(myRef).remove(); } catch (e) {}
        }
        clearTimeout(stopTypingTimer);
        stopTypingTimer = setTimeout(() => { set(myRef, null).catch(() => {}); }, 3500);
      });
    }

    setupCategoryCollapse('textChannelsContainer', 'v18_fold_text');
    setupCategoryCollapse('voiceChannelsContainer', 'v18_fold_voice');

    if (localStorage.getItem('v18_hide_members') === '1') {
      document.body.classList.add('v18-hide-members');
    }
    const tb = document.querySelector('.main-area > .top-bar');
    if (tb && !document.getElementById('v18MembersToggle')) {
      const btn = document.createElement('button');
      btn.id = 'v18MembersToggle';
      btn.className = 'mini-btn';
      btn.title = 'Показати / сховати список учасників';
      btn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
      btn.onclick = () => {
        const hide = document.body.classList.toggle('v18-hide-members');
        localStorage.setItem('v18_hide_members', hide ? '1' : '0');
      };
      tb.appendChild(btn);
    }
  });
})();
(function () {
  function inServerView() {
    return typeof activeServerData !== "undefined" && !!activeServerData;
  }
  function syncBtn() {
    const btn = document.getElementById("v18MembersToggle");
    if (!btn) return;
    const show = inServerView();
    btn.style.display = show ? "inline-flex" : "none";
    const hidden = document.body.classList.contains("v18-hide-members");
    btn.classList.toggle("v18-active", show && !hidden);
  }
  document.addEventListener("click", function (e) {
    const btn = e.target.closest("#v18MembersToggle");
    if (btn) {
      e.preventDefault();
      e.stopImmediatePropagation();
      const hide = !document.body.classList.contains("v18-hide-members");
      document.body.classList.toggle("v18-hide-members", hide);
      document.body.classList.toggle("v18-show-members", !hide);
      localStorage.setItem("v18_hide_members", hide ? "1" : "0");
      syncBtn();
      return;
    }
    setTimeout(syncBtn, 80);
  }, true);
  window.addEventListener("DOMContentLoaded", syncBtn);
})();