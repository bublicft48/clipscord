(function () {
  const ICONS = {
    edit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    pin: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>',
    reply: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 17 4 12 9 7"/><path d="M20 18v-2a4 4 0 0 0-4-4H4"/></svg>',
    del: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>'
  };
  function upgradeBar(bar) {
    if (!bar || bar.dataset.v6Fixed) return;
    bar.dataset.v6Fixed = '1';
    const rawItems = Array.from(bar.querySelectorAll('button, span')).filter(el => el.hasAttribute('onclick'));
    const reacts = [], acts = [];
    rawItems.forEach(el => {
      const oc = el.getAttribute('onclick') || '';
      el.className = 'v6-act-btn';
      if (oc.includes('toggleReaction')) {
        reacts.push(el);
      } else {
        if (/edit/i.test(oc)) el.innerHTML = ICONS.edit;
        else if (/pin/i.test(oc)) el.innerHTML = ICONS.pin;
        else if (/reply/i.test(oc)) el.innerHTML = ICONS.reply;
        else if (/del/i.test(oc)) { el.innerHTML = ICONS.del; el.classList.add('danger'); }
        acts.push(el);
      }
    });
    bar.innerHTML = '';
    if (reacts.length) {
      const g1 = document.createElement('div'); g1.className = 'v6-act-group';
      reacts.forEach(x => g1.appendChild(x));
      bar.appendChild(g1);
    }
    if (reacts.length && acts.length) {
      const sep = document.createElement('div'); sep.className = 'v6-act-sep';
      bar.appendChild(sep);
    }
    if (acts.length) {
      const g2 = document.createElement('div'); g2.className = 'v6-act-group';
      acts.forEach(x => g2.appendChild(x));
      bar.appendChild(g2);
    }
  }
  document.addEventListener('mouseover', e => {
    const msg = e.target.closest('.msg-item');
    if (msg) upgradeBar(msg.querySelector('.msg-actions'));
  });
})();