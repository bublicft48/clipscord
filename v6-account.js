(function () {
  const revealed = { email: false, phone: false };
  const emailApi = ['https://', 'api.emailjs', '.com/api/v1.0/email/send'].join('');

  function maskEmail(v) {
    if (!v) return 'Не вказано';
    const [u, d] = String(v).split('@');
    return d ? '*'.repeat(Math.min(10, Math.max(3, u.length))) + '@' + d : v;
  }
  function maskPhone(v) {
    if (!v) return 'Не вказано';
    const s = String(v);
    return s.length > 4 ? '*'.repeat(Math.min(10, s.length - 4)) + s.slice(-4) : s;
  }

  window.v21SendEmailVerify = async function (mail) {
    const row = document.getElementById('v6ed-email');
    if (!row) return;
    let st = document.getElementById('v21St');
    if (!st) {
      st = document.createElement('div');
      st.id = 'v21St';
      st.style.cssText = 'width:100%;font-size:12.5px;margin-top:6px;';
      row.appendChild(st);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
      st.style.color = '#f87171';
      st.textContent = 'Введи коректну пошту.';
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const exp = new Date(Date.now() + 900000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    st.style.color = '#b5bac1';
    st.textContent = 'Надсилаємо код на ' + mail + '...';
    try {
      const res = await fetch(emailApi, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: 'service_eqa91wn',
          template_id: 'template_ntt6hgw',
          user_id: 'fX1d2o5fyRyhvvvRC',
          template_params: { email: mail, to_email: mail, passcode: code, code: code, time: exp }
        })
      });
      const txt = await res.text();
      if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + txt);
      let bar = document.getElementById('v21Bar');
      if (!bar) {
        bar = document.createElement('div');
        bar.id = 'v21Bar';
        bar.style.cssText = 'display:flex;gap:8px;width:100%;margin-top:6px;';
        bar.innerHTML =
          '<input id="v21Code" class="modal-input" maxlength="6" style="flex:1;margin:0;" placeholder="6 цифр із листа">' +
          '<button id="v21Ok" type="button" class="call-btn" style="width:auto;margin:0;background:#5865f2;">Підтвердити</button>';
        row.appendChild(bar);
      }
      bar.querySelector('#v21Ok').onclick = async () => {
        if (bar.querySelector('#v21Code').value.trim() !== code) {
          st.style.color = '#f87171';
          st.textContent = 'Невірний код із листа.';
          return;
        }
        await update(ref(db, 'users/' + currentUser.uid), { verifiedEmail: mail, emailVerifiedAt: Date.now() });
        currentUser.verifiedEmail = mail;
        st.style.color = '#4ade80';
        st.textContent = 'Пошту ' + mail + ' підтверджено!';
        renderV6Account();
      };
      st.style.color = '#4ade80';
      st.textContent = 'Лист надіслано на ' + mail + '. Перевір «Вхідні» та «Спам».';
    } catch (e) {
      st.style.color = '#f87171';
      st.textContent = 'Помилка: ' + e.message;
    }
  };

  function renderV6Account() {
    const pane = document.getElementById('spane-account');
    if (!pane || typeof currentUser === 'undefined' || !currentUser) return;
    const oldBox = document.getElementById('v5SecBox');
    if (oldBox) oldBox.style.display = 'none';
    let wrap = document.getElementById('v6AccPanel');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'v6AccPanel';
      pane.prepend(wrap);
    }
    const emailVal = currentUser.verifiedEmail || (currentUser.login ? currentUser.login + '@clipscord.app' : '');
    const phoneVal = currentUser.verifiedPhone || '';
    const devices = Object.keys(currentUser.devices || {}).length || 1;
    wrap.innerHTML =
      '<div><div class="v6-sec-title">Інформація про акаунт</div><div class="v6-list">' +
      '<div class="v6-row"><span class="v6-label">Ім\'я користувача</span><div class="v6-right"><span>' + (currentUser.nick || '') + '</span><button class="v6-edit-btn" data-ed="nick">Редагувати</button></div></div>' +
      '<div class="v6-inline-edit" id="v6ed-nick"><input id="v6in-nick" class="modal-input" value="' + (currentUser.nick || '') + '"><button class="call-btn" style="width:auto;margin:0;background:#23a559;" data-sv="nick">Зберегти</button></div>' +
      '<div class="v6-row"><span class="v6-label">Електронна пошта</span><div class="v6-right"><span>' + (revealed.email ? (emailVal || 'Не вказано') : maskEmail(emailVal)) + '</span><span class="v6-link" data-rev="email">' + (revealed.email ? 'Сховати' : 'Показати') + '</span><button class="v6-edit-btn" data-ed="email">Редагувати</button></div></div>' +
      '<div class="v6-inline-edit" id="v6ed-email"><input id="v6in-email" type="email" class="modal-input" placeholder="name@gmail.com" value="' + emailVal + '"><button class="call-btn" style="width:auto;margin:0;background:#23a559;" data-sv="email">Надіслати код</button></div>' +
      '<div class="v6-row"><span class="v6-label">Номер телефону</span><div class="v6-right"><span>' + (revealed.phone ? (phoneVal || 'Не вказано') : maskPhone(phoneVal)) + '</span><span class="v6-link" data-rev="phone">' + (revealed.phone ? 'Сховати' : 'Показати') + '</span><button class="v6-edit-btn" data-ed="phone">Редагувати</button></div></div>' +
      '<div class="v6-inline-edit" id="v6ed-phone"><input id="v6in-phone" type="tel" class="modal-input" placeholder="+380..." value="' + phoneVal + '"><button class="call-btn" style="width:auto;margin:0;background:#23a559;" data-sv="phone">Зберегти</button></div>' +
      '</div></div>' +
      '<div><div class="v6-sec-title">Пароль і безпека</div><div class="v6-list">' +
      '<div class="v6-row"><span class="v6-label">Пароль</span><div class="v6-right"><button class="v6-edit-btn" id="v6PassBtn">Редагувати</button></div></div>' +
      '<div class="v6-row v6-row-click" id="v6TotpRow"><span class="v6-label">Багатофакторна аутентифікація</span><div class="v6-right"><span>' + (currentUser.totpEnabled ? 'Увімкнено' : 'Вимкнено') + '</span><span>›</span></div></div>' +
      '<div class="v6-inline-edit" id="v6ed-totp" style="flex-direction:column;align-items:stretch;"></div>' +
      '<div class="v6-row v6-row-click" id="v6DevRow"><span class="v6-label">Пристрої, що увійшли в систему</span><div class="v6-right"><span>' + devices + ' пристр.</span><span>›</span></div></div>' +
      '</div></div>';

    wrap.querySelectorAll('[data-rev]').forEach(el => el.onclick = () => {
      revealed[el.dataset.rev] = !revealed[el.dataset.rev];
      renderV6Account();
    });
    wrap.querySelectorAll('[data-ed]').forEach(el => el.onclick = () => {
      const box = document.getElementById('v6ed-' + el.dataset.ed);
      if (box) box.style.display = box.style.display === 'flex' ? 'none' : 'flex';
    });
    wrap.querySelectorAll('[data-sv]').forEach(el => el.onclick = async () => {
      const k = el.dataset.sv;
      const val = document.getElementById('v6in-' + k).value.trim();
      if (k === 'email') { window.v21SendEmailVerify(val); return; }
      const field = k === 'nick' ? 'nick' : 'verifiedPhone';
      await update(ref(db, 'users/' + currentUser.uid), { [field]: val });
      currentUser[field] = val;
      renderV6Account();
    });
    wrap.querySelector('#v6PassBtn').onclick = () => alert('Зміна пароля доступна через Firebase Console → Authentication → Users → Reset password.');
    wrap.querySelector('#v6TotpRow').onclick = async () => {
      const area = document.getElementById('v6ed-totp');
      if (area.style.display === 'flex') { area.style.display = 'none'; return; }
      const sec = currentUser.totpSecret || (window.v5GenSecret ? window.v5GenSecret() : 'JBSWY3DPEHPK3PXP');
      const live = window.v5CalcTotp ? await window.v5CalcTotp(sec) : '000000';
      area.style.display = 'flex';
      area.innerHTML = '<div style="font-size:12px;">Ключ: <b>' + sec + '</b> • Поточний код: <b style="color:#4ade80;">' + live + '</b></div>' +
        '<div style="display:flex;gap:8px;"><input id="v6TotpCode" class="modal-input" placeholder="6 цифр"><button class="call-btn" style="width:auto;margin:0;background:#23a559;" id="v6TotpSave">' + (currentUser.totpEnabled ? 'Вимкнути' : 'Увімкнути') + '</button></div>';
      area.querySelector('#v6TotpSave').onclick = async () => {
        if (currentUser.totpEnabled) {
          await update(ref(db, 'users/' + currentUser.uid), { totpEnabled: false });
          currentUser.totpEnabled = false;
        } else {
          if (area.querySelector('#v6TotpCode').value.trim() !== live) return alert('Код не збігається!');
          await update(ref(db, 'users/' + currentUser.uid), { totpSecret: sec, totpEnabled: true });
          currentUser.totpSecret = sec; currentUser.totpEnabled = true;
        }
        renderV6Account();
      };
    };
    wrap.querySelector('#v6DevRow').onclick = () => {
      alert('Активна сесія: цей пристрій (' + (navigator.platform || 'PC') + ').');
    };
  }

  const origOpen = window.openSettings;
  window.openSettings = function () { if (origOpen) origOpen(); renderV6Account(); };
  const origTab = window.switchSettingsTab;
  window.switchSettingsTab = function (t) { if (origTab) origTab(t); if (t === 'account') renderV6Account(); };
  document.addEventListener('click', (e) => {
    if (e.target.closest('[onclick*="openSettings"]')) setTimeout(renderV6Account, 60);
  });
})();