(function () {
  function b32ToBytes(b32) {
    const a = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = '';
    for (const c of String(b32).toUpperCase().replace(/[^A-Z2-7]/g, '')) bits += a.indexOf(c).toString(2).padStart(5, '0');
    const out = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
    return new Uint8Array(out);
  }
  window.v5CalcTotp = async function (secret) {
    const buf = new ArrayBuffer(8);
    new DataView(buf).setUint32(4, Math.floor(Date.now() / 30000), false);
    const key = await crypto.subtle.importKey('raw', b32ToBytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, buf));
    const o = sig[sig.length - 1] & 15;
    return String((((sig[o] & 127) << 24) | (sig[o + 1] << 16) | (sig[o + 2] << 8) | sig[o + 3]) % 1000000).padStart(6, '0');
  };
  window.v5GenSecret = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'[b % 32]).join('');
  window.toggleStatusMenu = function () {
    let pop = document.getElementById('v5ProfilePop');
    if (!pop) {
      pop = document.createElement('div'); pop.id = 'v5ProfilePop';
      pop.innerHTML = '<div class="v5-pop-banner"></div><div class="v5-pop-head"><div class="v5-pop-ava">U</div><div class="v5-pop-note"></div></div><div class="v5-pop-body"><div><div id="v5PN" style="font-size:17px;font-weight:800;"></div><div id="v5PT" style="font-size:12px;color:#9ca3af;"></div></div><button class="call-btn" style="margin:0;" id="v5EditB">Редагувати профіль</button><div class="v5-pop-group"><div class="v5-pop-row" id="v5StTog"><span>Статус: <b id="v5CurS"></b></span><span>›</span></div><div id="v5StList" style="display:none;flex-direction:column;padding:4px;"><div class="v5-pop-row" data-st="online">У мережі</div><div class="v5-pop-row" data-st="idle">Неактивний</div><div class="v5-pop-row" data-st="dnd">Не турбувати</div><div class="v5-pop-row" data-st="offline">Невидимий</div></div><div class="v5-pop-row" id="v5SwAcc"><span>Змінити акаунт</span><span>›</span></div></div></div>';
      document.body.appendChild(pop);
      pop.querySelector('#v5EditB').onclick = () => { pop.style.display = 'none'; openSettings(); switchSettingsTab('account'); };
      pop.querySelector('#v5SwAcc').onclick = () => { pop.style.display = 'none'; logoutAccount(); };
      pop.querySelector('#v5StTog').onclick = () => { const l = pop.querySelector('#v5StList'); l.style.display = l.style.display === 'flex' ? 'none' : 'flex'; };
      pop.querySelectorAll('[data-st]').forEach(el => el.onclick = () => { setPresenceState(el.dataset.st); pop.style.display = 'none'; });
    }
    const old = document.getElementById('statusPickerMenu'); if (old) old.style.display = 'none';
    const show = pop.style.display !== 'block';
    if (show && currentUser) {
      pop.querySelector('.v5-pop-banner').style.background = (currentUser.boostTier === 'turbo' && currentUser.bannerGif) ? `url('${currentUser.bannerGif}') center/cover no-repeat` : (currentUser.bannerColor || '#5865f2');
      const _ava = pop.querySelector('.v5-pop-ava'); _ava.innerHTML = currentUser.avatar ? `<img src="${currentUser.avatar}">` : (currentUser.nick?.[0] || 'U').toUpperCase(); if (typeof applyAvaFrameToEl === 'function') applyAvaFrameToEl(_ava, currentUser);
      pop.querySelector('.v5-pop-note').textContent = currentUser.bio || currentUser.statusText || 'Додайте нотатку про себе';
      pop.querySelector('#v5PN').innerHTML = (typeof getStyledNickHtml === 'function') ? getStyledNickHtml(currentUser) : (currentUser.nick || 'User');
      pop.querySelector('#v5PT').textContent = '@' + (currentUser.login || currentUser.uid);
      const lb = { online: 'У мережі', idle: 'Неактивний', dnd: 'Не турбувати', offline: 'Невидимий' };
      pop.querySelector('#v5CurS').textContent = lb[currentUser.presence || 'online'] || 'У мережі';
    }
    pop.style.display = show ? 'block' : 'none';
  };  let pending = null, totpSec = '';
  function mountSecurity() {
    const pane = document.getElementById('spane-account');
    if (!pane || document.getElementById('v5SecBox')) return;
    const box = document.createElement('div');
    box.id = 'v5SecBox'; box.className = 'v5-sec-card';
    box.innerHTML =
      '<div class="field-label" style="margin:0;">БЕЗПЕКА АКАУНТА</div>' +
      '<div id="v5SecSt" style="font-size:12px;color:var(--text-sub);"></div>' +
      '<div class="v5-sec-row"><input id="v5Mail" type="email" class="modal-input" placeholder="Пошта"><button class="upload-btn" style="width:auto;" id="v5MailB">Код</button></div>' +
      '<div class="v5-sec-row"><input id="v5Tel" type="tel" class="modal-input" placeholder="Телефон (+380...)"><button class="upload-btn" style="width:auto;" id="v5TelB">Код</button></div>' +
      '<div class="v5-sec-row" id="v5VerR" style="display:none;"><input id="v5VerI" type="text" class="modal-input" placeholder="6-значний код"><button class="call-btn" style="width:auto;margin:0;background:#23a559;" id="v5VerB">ОК</button></div>' +
      '<div id="v5Hint" style="font-size:12px;color:#fbbf24;display:none;"></div>' +
      '<div class="v5-sec-row" style="justify-content:space-between;"><b>Аутентифікатор 2FA</b><button class="upload-btn" style="width:auto;" id="v5TotpB">Налаштувати</button></div>' +
      '<div id="v5TotpA" style="display:none;flex-direction:column;gap:6px;font-size:12px;">' +
      '<div>Ключ: <b id="v5Key"></b> | Код: <b id="v5Live" style="color:#4ade80;"></b></div>' +
      '<div class="v5-sec-row"><input id="v5TotpI" type="text" class="modal-input" placeholder="Код 2FA"><button class="call-btn" style="width:auto;margin:0;background:#23a559;" id="v5TotpOn">Увімкнути</button></div></div>';
    pane.appendChild(box);
    const draw = () => {
      if (!currentUser) return;
      const p = [];
      if (currentUser.verifiedEmail) p.push('<span class="v5-sec-pill">Пошта: ' + currentUser.verifiedEmail + '</span>');
      if (currentUser.verifiedPhone) p.push('<span class="v5-sec-pill">Тел: ' + currentUser.verifiedPhone + '</span>');
      if (currentUser.totpEnabled) p.push('<span class="v5-sec-pill">2FA OK</span>');
      box.querySelector('#v5SecSt').innerHTML = p.join(' ') || 'Ще не прив’язано.';
    };
    draw();
    const ask = (k, v) => {
      if (!v) return;
      const code = String(Math.floor(100000 + Math.random() * 900000));
      pending = { k, v, code };
      box.querySelector('#v5VerR').style.display = 'flex';
      const h = box.querySelector('#v5Hint'); h.style.display = 'block';
      h.textContent = 'Тестовий код підтвердження: ' + code;
    };
    box.querySelector('#v5MailB').onclick = () => ask('verifiedEmail', box.querySelector('#v5Mail').value.trim());
    box.querySelector('#v5TelB').onclick = () => ask('verifiedPhone', box.querySelector('#v5Tel').value.trim());
    box.querySelector('#v5VerB').onclick = async () => {
      if (!pending || box.querySelector('#v5VerI').value.trim() !== pending.code) return alert('Невірний код!');
      await update(ref(db, 'users/' + currentUser.uid), { [pending.k]: pending.v });
      currentUser[pending.k] = pending.v;
      box.querySelector('#v5VerR').style.display = 'none';
      box.querySelector('#v5Hint').style.display = 'none';
      draw();
    };
    box.querySelector('#v5TotpB').onclick = async () => {
      totpSec = currentUser.totpSecret || window.v5GenSecret();
      box.querySelector('#v5TotpA').style.display = 'flex';
      box.querySelector('#v5Key').textContent = totpSec;
      box.querySelector('#v5Live').textContent = await window.v5CalcTotp(totpSec);
    };
    box.querySelector('#v5TotpOn').onclick = async () => {
      if (box.querySelector('#v5TotpI').value.trim() !== await window.v5CalcTotp(totpSec)) return alert('Код не збігається!');
      await update(ref(db, 'users/' + currentUser.uid), { totpSecret: totpSec, totpEnabled: true });
      currentUser.totpSecret = totpSec; currentUser.totpEnabled = true;
      box.querySelector('#v5TotpA').style.display = 'none';
      draw();
    };
  }
  document.addEventListener('click', e => {
    const p = document.getElementById('v5ProfilePop');
    if (p && p.style.display === 'block' && !e.target.closest('#v5ProfilePop') && !e.target.closest('.user-info')) p.style.display = 'none';
  });
  window.addEventListener('DOMContentLoaded', mountSecurity);
})();