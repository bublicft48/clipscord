(function () {
  const origBody = window.renderMessageBody;
  if (typeof origBody === 'function') {
    window.renderMessageBody = function (raw) {
      return origBody(raw).replace(/(^|<br>)(?:&gt;|>)\s*([^<]+)/g, '$1<span class="v16-quote">$2</span>');
    };
  }

  function safeMath(expr) {
    const clean = expr.replace(/\s+/g, '').replace(/,/g, '.');
    if (!/^[0-9+\-*/().%]+$/.test(clean) || clean.length > 64) return null;
    try {
      const val = Function('"use strict"; return (' + clean + ')')();
      return (typeof val === 'number' && isFinite(val)) ? String(Number(val.toFixed(6))) : null;
    } catch (e) { return null; }
  }

  window.exportCurrentChatTxt = function () {
    const title = (document.getElementById('topTitle')?.textContent || 'clipscord-chat').trim().replace(/[\\/:*?"<>|]/g, '_');
    const lines = Array.from(document.querySelectorAll('#messagesList .msg-item')).map(el => {
      const who = el.querySelector('.msg-author')?.textContent?.trim() || '';
      const tm = el.querySelector('.msg-time')?.textContent?.trim() || '';
      const txt = el.querySelector('.msg-text')?.textContent?.trim() || '';
      return `[${tm}] ${who}: ${txt}`;
    });
    if (!lines.length) return;
    const blob = new Blob([lines.join('\r\n')], { type: 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = title + '.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  window.addEventListener('DOMContentLoaded', () => {
    const inp = document.getElementById('chatInput');
    if (inp) {
      inp.addEventListener('keydown', e => {
        if (e.key === 'Enter' && inp.value.startsWith('=')) {
          const res = safeMath(inp.value.slice(1));
          if (res !== null) {
            e.preventDefault();
            e.stopImmediatePropagation();
            inp.value = res;
          }
        }
      }, true);
    }

    const tb = document.querySelector('.main-area > .top-bar');
    if (tb && !document.getElementById('v16ExportBtn')) {
      const btn = document.createElement('button');
      btn.id = 'v16ExportBtn';
      btn.className = 'mini-btn';
      btn.title = 'Зберегти історію чату в .txt';
      btn.textContent = '⬇';
      btn.onclick = window.exportCurrentChatTxt;
      tb.appendChild(btn);
    }
  });

  document.addEventListener('keydown', e => {
    if (e.altKey && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      document.body.classList.toggle('v16-focus-mode');
    }
  });
})();