(function () {
  function getMutedMap() {
    try { return JSON.parse(localStorage.getItem('clipscord_muted_srvs') || '{}'); }
    catch (e) { return {}; }
  }
  function getMenu() {
    let m = document.getElementById('v5SrvCtx');
    if (!m) {
      m = document.createElement('div');
      m.id = 'v5SrvCtx';
      m.style.cssText = 'display:none;position:fixed;z-index:9996;width:252px;background:#1e1f24;border:1px solid rgba(255,255,255,0.1);border-radius:12px;padding:6px;box-shadow:0 16px 40px rgba(0,0,0,0.7);color:#f2f3f5;font-size:13px;';
      document.body.appendChild(m);
    }
    return m;
  }
  function row(label, danger, fn) {
    const el = document.createElement('div');
    el.textContent = label;
    el.style.cssText = 'padding:8px 10px;border-radius:7px;cursor:pointer;font-weight:500;' + (danger ? 'color:#f87171;' : '');
    el.onmouseenter = () => { el.style.background = danger ? '#da373c' : '#5865f2'; el.style.color = '#fff'; };
    el.onmouseleave = () => { el.style.background = 'transparent'; el.style.color = danger ? '#f87171' : '#f2f3f5'; };
    el.onclick = () => { getMenu().style.display = 'none'; fn(); };
    return el;
  }
  function sep() {
    const d = document.createElement('div');
    d.style.cssText = 'height:1px;background:rgba(255,255,255,0.08);margin:5px 4px;';
    return d;
  }
  document.addEventListener('contextmenu', (e) => {
    const icon = e.target.closest('#serversList .server-icon');
    if (!icon) return;
    const match = (icon.getAttribute('onclick') || '').match(/switchServer\('([^']+)'\)/);
    if (!match) return;
    e.preventDefault();
    const srvId = match[1];
    const srvName = (currentUser?.servers && currentUser.servers[srvId]) || srvId;
    const muted = getMutedMap();
    const isMutedSrv = !!muted[srvId];
    const menu = getMenu();
    menu.innerHTML = '';
    menu.appendChild(row('Позначити як прочитане', false, () => {
      if (typeof unreadDmCounts !== 'undefined') unreadDmCounts = {};
    }));
    menu.appendChild(row('Запросити на сервер', false, () => {
      navigator.clipboard?.writeText(srvId).catch(() => {});
      alert('Код запрошення скопійовано: ' + srvId);
    }));
    menu.appendChild(sep());
    menu.appendChild(row(isMutedSrv ? 'Увімкнути сповіщення сервера' : 'Заглушити сервер', false, () => {
      const next = getMutedMap();
      if (isMutedSrv) delete next[srvId]; else next[srvId] = true;
      localStorage.setItem('clipscord_muted_srvs', JSON.stringify(next));
    }));
    menu.appendChild(row('Налаштування сервера', false, async () => {
      if (activeServerData?.id !== srvId && typeof switchServer === 'function') await switchServer(srvId);
      setTimeout(() => { if (typeof openServerSettings === 'function') openServerSettings(); }, 250);
    }));
    menu.appendChild(sep());
    menu.appendChild(row('Залишити сервер', true, async () => {
      if (!currentUser || !confirm('Залишити сервер "' + srvName + '"?')) return;
      await update(ref(db, 'users/' + currentUser.uid + '/servers'), { [srvId]: null });
      await update(ref(db, 'servers/' + srvId + '/members'), { [currentUser.uid]: null });
      if (activeServerData?.id === srvId && typeof openHomeView === 'function') openHomeView();
    }));
    menu.style.left = Math.min(window.innerWidth - 264, e.clientX + 4) + 'px';
    menu.style.top = Math.min(window.innerHeight - 250, e.clientY + 4) + 'px';
    menu.style.display = 'block';
  });
  document.addEventListener('click', (e) => {
    const m = document.getElementById('v5SrvCtx');
    if (m && !e.target.closest('#v5SrvCtx')) m.style.display = 'none';
  });
})();