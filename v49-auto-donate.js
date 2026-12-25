(function () {
  var DONATE_URL = 'https://donatello.to';
  var COIN_PACKS = '500:19,1200:39,3000:89,7500:199,15000:349,35000:699'.split(',').map(function (row) {
    var parts = row.split(':');
    return { amount: Number(parts[0]), priceNum: Number(parts[1]), price: parts[1] + ' ₴' };
  });

  function injectCss() {
    if (document.getElementById('v49DonateCss')) return;
    var st = document.createElement('style');
    st.id = 'v49DonateCss';
    st.textContent =
      '#v46CoinsPlusBtn{width:20px;height:20px;margin-left:4px;border:0;border-radius:6px;background:#d97706;color:#fff;font-size:14px;font-weight:900;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;}' +
      '#v46CoinsPlusBtn:hover{background:#f59e0b;}' +
      '#v49CoinModal{position:fixed;inset:0;z-index:203000;background:rgba(9,11,17,0.84);display:none;align-items:center;justify-content:center;padding:16px;}' +
      '#v49CoinModal.open{display:flex;}' +
      '#v49CoinCard{width:min(480px,95vw);background:#181a22;border:1px solid rgba(251,191,36,0.42);border-radius:14px;padding:18px;color:#f2f3f5;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 54px rgba(0,0,0,0.68);}' +
      '.v49-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}' +
      '.v49-pack{display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-height:84px;padding:12px;border-radius:11px;background:#202331;border:1px solid rgba(251,191,36,0.28);color:#f2f3f5;cursor:pointer;text-align:left;box-sizing:border-box;}' +
      '.v49-pack.selected{border:2px solid #fbbf24;background:#2e2618;}';
    document.head.appendChild(st);
  }

  function getUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();
  }

  async function registerOrder(kind, amount, priceNum) {
    var uid = getUid() || 'unknown';
    var orderId = 'ord_' + Date.now();
    var code = 'CS-' + kind.toUpperCase() + '-' + amount + '-' + uid;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).catch(function () {});
    }
    if (uid !== 'unknown' && typeof set === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      await set(ref(db, 'donateOrders/' + uid + '/' + orderId), {
        id: orderId,
        uid: uid,
        kind: kind,
        amount: amount,
        priceUah: priceNum,
        commentCode: code,
        status: 'pending',
        createdAt: Date.now()
      }).catch(function () {});
    }
    window.open(DONATE_URL, '_blank');
    return code;
  }

  async function checkPaidOrders() {
    var uid = getUid();
    if (!uid || typeof get !== 'function' || typeof update !== 'function' || typeof ref !== 'function' || typeof db === 'undefined') return;
    try {
      var snap = await get(ref(db, 'donateOrders/' + uid));
      if (!snap || !snap.exists()) return;
      var orders = snap.val() || {};
      var keys = Object.keys(orders);
      for (var i = 0; i < keys.length; i++) {
        var o = orders[keys[i]];
        if (!o || o.status !== 'paid') continue;
        if (o.kind === 'coins' && typeof window.v46GrantCurrency === 'function') {
          await window.v46GrantCurrency(uid, Number(o.amount) || 0, 0);
        } else if (o.kind === 'echo' && typeof window.v46GrantCurrency === 'function') {
          await window.v46GrantCurrency(uid, 0, Number(o.amount) || 0);
        } else if (o.kind === 'turbo' || o.kind === 'boost') {
          var days = Math.max(1, Number(o.amount) || 30);
          var until = Date.now() + days * 86400000;
          var patch = {};
          patch[o.kind] = true;
          patch[o.kind + 'Until'] = until;
          await update(ref(db, 'users/' + uid), patch).catch(function () {});
          if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid === uid) {
            currentUser[o.kind] = true;
            currentUser[o.kind + 'Until'] = until;
          }
          if (typeof window.v46GrantCurrency === 'function') {
            if (o.kind === 'boost') await window.v46GrantCurrency(uid, 500, 0);
            else await window.v46GrantCurrency(uid, 500, 100);
          }
        } else if ((o.kind === 'basic' || o.kind === 'holiday') && typeof window.v46GrantCurrency === 'function') {
          if (o.kind === 'basic') await window.v46GrantCurrency(uid, 100, 0);
          else await window.v46GrantCurrency(uid, 250, 25);
        }
        await update(ref(db, 'donateOrders/' + uid + '/' + keys[i]), {
          status: 'granted',
          grantedAt: Date.now()
        }).catch(function () {});
      }
    } catch (e) {}
  }

  function openCoinModal() {
    injectCss();
    var modal = document.getElementById('v49CoinModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'v49CoinModal';
      modal.innerHTML =
        '<div id="v49CoinCard">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<div style="font-size:15.5px;font-weight:900;">🪙 Поповнити Коіни</div>' +
            '<button type="button" id="v49CoinClose" style="width:28px;height:28px;border:0;border-radius:8px;background:#2b2d31;color:#fff;font-size:17px;cursor:pointer;">×</button>' +
          '</div>' +
          '<div style="font-size:12px;color:#94a3b8;">Обери пакет — код замовлення скопіюється в коментар Donatello, а після оплати баланс зарахується автоматично.</div>' +
          '<div id="v49CoinGrid" class="v49-grid"></div>' +
          '<button type="button" id="v49CoinBuyBtn" style="width:100%;padding:10px 14px;border:0;border-radius:10px;background:#d97706;color:#fff;font-size:13.5px;font-weight:800;cursor:pointer;">Купити 500 Коінів — 19 ₴</button>' +
          '<div id="v49CoinStatus" style="font-size:12px;color:#fde68a;min-height:16px;"></div>' +
        '</div>';
      document.body.appendChild(modal);
      modal.onclick = function (e) { if (e.target === modal) modal.classList.remove('open'); };
      modal.querySelector('#v49CoinClose').onclick = function () { modal.classList.remove('open'); };

      var grid = modal.querySelector('#v49CoinGrid');
      var buyBtn = modal.querySelector('#v49CoinBuyBtn');
      var status = modal.querySelector('#v49CoinStatus');
      var chosen = COIN_PACKS[0];

      COIN_PACKS.forEach(function (pack, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v49-pack' + (idx === 0 ? ' selected' : '');
        btn.innerHTML =
          '<div style="font-size:15px;font-weight:900;color:#fde68a;">🪙 ' + pack.amount + '</div>' +
          '<div style="font-size:12.5px;font-weight:800;color:#cbd5e1;">' + pack.price + '</div>';
        btn.onclick = function () {
          chosen = pack;
          grid.querySelectorAll('.v49-pack').forEach(function (el) { el.classList.remove('selected'); });
          btn.classList.add('selected');
          buyBtn.textContent = 'Купити ' + chosen.amount + ' Коінів — ' + chosen.price;
          status.textContent = '';
        };
        grid.appendChild(btn);
      });

      buyBtn.onclick = async function () {
        var code = await registerOrder('coins', chosen.amount, chosen.priceNum);
        status.textContent = 'Очікуємо оплату (код у буфері): ' + code;
      };
    }
    modal.classList.add('open');
  }

  function mountCoinPlus() {
    injectCss();
    var valEl = document.getElementById('v46CoinsVal');
    if (!valEl || !valEl.parentElement || document.getElementById('v46CoinsPlusBtn')) return;
    var plus = document.createElement('button');
    plus.type = 'button';
    plus.id = 'v46CoinsPlusBtn';
    plus.title = 'Поповнити Коіни';
    plus.textContent = '+';
    plus.onclick = function (e) {
      e.stopPropagation();
      openCoinModal();
    };
    valEl.parentElement.appendChild(plus);
  }

  window.v49RegisterDonateOrder = registerOrder;
  window.v49CheckPaidOrders = checkPaidOrders;

  document.addEventListener('click', function () {
    setTimeout(mountCoinPlus, 50);
  });
  setInterval(function () {
    if (!document.hidden) {
      mountCoinPlus();
      checkPaidOrders();
    }
  }, 4000);
})();
(function () {
  function syncDonateCards() {
    document.querySelectorAll('button').forEach(function (btn) {
      if ((btn.textContent || '').indexOf('Перевірити оплату') !== -1) {
        btn.style.display = 'none';
      }
    });

    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var v = node.nodeValue || '';
      if (v.indexOf('натисніть кнопку праворуч') !== -1) {
        node.nodeValue = v.replace(/,?\s*після оплати натисніть кнопку праворуч:?/g, ' — оплата та бонуси зараховуються автоматично.');
      } else if (v.indexOf('файли до 50 МБ') !== -1 && v.indexOf('🪙') === -1) {
        node.nodeValue = v.replace(/файли до 50 МБ(?:\s*\+\s*500\s*Коінів)?/, 'файли до 50 МБ + 500 🪙 Коінів');
      } else if (v.indexOf('файли до 150 МБ') !== -1 && v.indexOf('💠') === -1) {
        var hostEl = node.parentElement;
        if (hostEl && hostEl.dataset.v49TurboFixed === '1') {
          node.nodeValue = v.replace(/\s*\+\s*файли до 150 МБ.*/g, '');
        } else {
          if (hostEl) hostEl.dataset.v49TurboFixed = '1';
          node.nodeValue = v.replace(/файли до 150 МБ.*/g, 'файли до 150 МБ + 100 💠 Ехокоінів і 500 🪙 Коінів');
        }
      } else if (v.indexOf('учасників.') !== -1 && v.indexOf('🪙') === -1) {
        node.nodeValue = v.replace('учасників.', 'учасників + 100 🪙 Коінів.');
      } else if (v.indexOf('Гірлянда, Аврора).') !== -1 && v.indexOf('💠') === -1) {
        node.nodeValue = v.replace('Гірлянда, Аврора).', 'Гірлянда, Аврора) + 250 🪙 Коінів і 25 💠 Ехокоінів.');
      }
    }
  }

  document.addEventListener('click', function () {
    setTimeout(syncDonateCards, 60);
    setTimeout(syncDonateCards, 240);
  });
  setInterval(function () {
    if (!document.hidden) syncDonateCards();
  }, 900);
})();