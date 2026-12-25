(function () {
  window.v54Ask = function (title, defaultValue) {
    return new Promise(function (resolve) {
      var prev = document.getElementById('v54PromptModal');
      if (prev) prev.remove();

      var modal = document.createElement('div');
      modal.id = 'v54PromptModal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:220000;background:rgba(9,11,17,0.82);display:flex;align-items:center;justify-content:center;padding:16px;';
      modal.innerHTML =
        '<div style="width:min(420px,94vw);background:#1b1d24;border:1px solid rgba(255,255,255,0.14);border-radius:14px;padding:16px;color:#f2f3f5;display:flex;flex-direction:column;gap:10px;box-shadow:0 18px 48px rgba(0,0,0,0.65);">' +
          '<div id="v54PromptTitle" style="font-size:14.5px;font-weight:800;"></div>' +
          '<input id="v54PromptInput" type="text" style="width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#11131a;color:#f8fafc;outline:none;font-size:13px;">' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
            '<button type="button" id="v54PromptCancel" style="padding:7px 12px;border:0;border-radius:8px;background:#3f4148;color:#e2e8f0;font-weight:700;cursor:pointer;">Скасувати</button>' +
            '<button type="button" id="v54PromptOk" style="padding:7px 14px;border:0;border-radius:8px;background:#5865f2;color:#fff;font-weight:700;cursor:pointer;">ОК</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);

      modal.querySelector('#v54PromptTitle').textContent = String(title || 'Введіть значення');
      var inp = modal.querySelector('#v54PromptInput');
      inp.value = defaultValue !== undefined && defaultValue !== null ? String(defaultValue) : '';
      setTimeout(function () { inp.focus(); inp.select(); }, 20);

      function finish(val) {
        modal.remove();
        resolve(val);
      }

      modal.onclick = function (e) { if (e.target === modal) finish(null); };
      modal.querySelector('#v54PromptCancel').onclick = function () { finish(null); };
      modal.querySelector('#v54PromptOk').onclick = function () { finish(inp.value); };
      inp.onkeydown = function (e) {
        if (e.key === 'Enter') finish(inp.value);
        else if (e.key === 'Escape') finish(null);
      };
    });
  };
})();