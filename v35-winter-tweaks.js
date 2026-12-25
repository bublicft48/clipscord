(function () {
  var defs = [
    { key: 'v35_no_cursor', label: 'Новорічний курсор', cls: 'v35-no-cursor' },
    { key: 'v35_no_click', label: 'Ефект кліків (іскри)', cls: 'v35-no-click' },
    { key: 'v35_no_snow', label: 'Снігопад на фоні', cls: 'v35-no-snow' },
    { key: 'v35_no_hats', label: 'Шапочки на аватарках', cls: 'v35-no-hats' },
    { key: 'v35_no_garland', label: 'Верхня гірлянда', cls: 'v35-no-garland' },
    { key: 'v35_no_tree', label: 'Ялинка і замети', cls: 'v35-no-tree' },
    { key: 'v35_no_timer', label: 'Лічильник «До НР»', cls: 'v35-no-timer' },
    { key: 'v35_no_scroll', label: 'Льодяниковий скролбар', cls: 'v35-no-scroll' }
  ];

  function syncClasses() {
    defs.forEach(function (d) {
      document.body.classList.toggle(d.cls, localStorage.getItem(d.key) === '1');
    });
  }

  function injectStyle() {
    if (document.getElementById('v35TweakCss')) return;
    var st = document.createElement('style');
    st.id = 'v35TweakCss';
    st.textContent =
      'body.v35-no-cursor, body.v35-no-cursor * { cursor: auto !important; }' +
      'body.v35-no-cursor button, body.v35-no-cursor a { cursor: pointer !important; }' +
      'body.v35-no-cursor input, body.v35-no-cursor textarea { cursor: text !important; }' +
      'body.v35-no-click .v31-ring, body.v35-no-click .v31-spark { display: none !important; }' +
      'body.v35-no-snow #v28SnowCanvas { display: none !important; }' +
      'body.v35-no-hats .v29-santa-hat { display: none !important; }' +
      'body.v35-no-garland #appShell { padding-top: 0 !important; }' +
      'body.v35-no-garland #appShell::before { display: none !important; content: none !important; }' +
      'body.v35-no-tree #v28TreeBadge, body.v35-no-tree #appShell::after { display: none !important; content: none !important; }' +
      'body.v35-no-timer #v34Countdown { display: none !important; }' +
      'body.v35-no-scroll ::-webkit-scrollbar-thumb { background: rgba(148, 163, 184, 0.38) !important; }' +
      '#v35TweaksBox { grid-column: 1 / -1; width: 100%; box-sizing: border-box; margin-top: 8px; padding: 10px 12px; border-radius: 10px; background: rgba(12, 34, 40, 0.94); border: 1px solid rgba(250, 204, 21, 0.45); display: flex; flex-direction: column; gap: 8px; }' +
      '#v35TweaksGrid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px 12px; }' +
      '#v35TweaksGrid label { display: inline-flex; align-items: center; gap: 7px; font-size: 12px; color: #f1f5f9; cursor: pointer; }';
    document.head.appendChild(st);
  }

  function hideOldBanner() {
    var bars = document.querySelectorAll('div, section, header');
    for (var i = 0; i < bars.length; i++) {
      var el = bars[i];
      if (el.children.length > 5) continue;
      var txt = el.textContent || '';
      if (txt.indexOf('Ви сидите на старій версії') !== -1) {
        el.style.setProperty('display', 'none', 'important');
      }
    }
  }

  function mountTweaks() {
    injectStyle();
    syncClasses();
    hideOldBanner();
    var wBtn = document.getElementById('v28WinterBtn');
    if (!wBtn) {
      var btns = document.querySelectorAll('button');
      for (var i = 0; i < btns.length; i++) {
        if ((btns[i].textContent || '').indexOf('Новорічна зима') !== -1) {
          wBtn = btns[i];
          break;
        }
      }
    }
    if (!wBtn || document.getElementById('v35TweaksBox')) return;
    var box = document.createElement('div');
    box.id = 'v35TweaksBox';
    var head = document.createElement('div');
    head.style.cssText = 'font-size:11px;font-weight:800;letter-spacing:.4px;color:#fef08a;text-transform:uppercase;';
    head.textContent = 'Твіки новорічної теми';
    box.appendChild(head);
    var grid = document.createElement('div');
    grid.id = 'v35TweaksGrid';
    defs.forEach(function (d) {
      var lbl = document.createElement('label');
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = localStorage.getItem(d.key) !== '1';
      cb.onchange = function () {
        localStorage.setItem(d.key, cb.checked ? '0' : '1');
        syncClasses();
      };
      lbl.appendChild(cb);
      lbl.appendChild(document.createTextNode(d.label));
      grid.appendChild(lbl);
    });
    box.appendChild(grid);
    wBtn.insertAdjacentElement('afterend', box);
  }

  function boot() {
    mountTweaks();
    var timer = 0;
    new MutationObserver(function () {
      if (timer) return;
      timer = setTimeout(function () {
        timer = 0;
        mountTweaks();
      }, 80);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();