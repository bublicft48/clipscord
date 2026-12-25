(function () {
  var LOCAL_PREFIX = 'v46_eco_';
  var DAILY_KEY = 'v46_daily_claim_';

  var SHOP_ITEMS = [
    { id: 'nick_ice', type: 'nickColor', value: '#38bdf8', name: 'Крижаний нік', desc: 'Світло-блакитний колір нікнейму', currency: 'coins', price: 60, badge: 'КОЛІР' },
    { id: 'nick_mint', type: 'nickColor', value: '#34d399', name: 'М’ятний нік', desc: 'Свіжий зелений відтінок нікнейму', currency: 'coins', price: 80, badge: 'КОЛІР' },
    { id: 'frame_slate', type: 'frame', value: '2px solid #38bdf8', name: 'Рамка «Хвиля»', desc: 'Чиста блакитна обводка аватарки', currency: 'coins', price: 120, badge: 'РАМКА' },
    { id: 'tag_listener', type: 'titleTag', value: '🎧 Слухач', name: 'Бейдж «Слухач»', desc: 'Позначка біля ніку в картці профілю', currency: 'coins', price: 150, badge: 'ТЕГ' },
    { id: 'tag_worker', type: 'titleTag', value: '🛠️ Роботяга', name: 'Тег «Роботяга»', desc: 'Овальна плашка в профілі', currency: 'coins', price: 650, badge: 'ТЕГ' },
    { id: 'tag_gamer', type: 'titleTag', value: '🎮 Геймер', name: 'Тег «Геймер»', desc: 'Овальна плашка в профілі', currency: 'coins', price: 900, badge: 'ТЕГ' },
    { id: 'tag_streamer', type: 'titleTag', value: '📺 Стрімер', name: 'Тег «Стрімер»', desc: 'Овальна плашка в профілі', currency: 'coins', price: 1400, badge: 'ТЕГ' },
    { id: 'tag_monster', type: 'titleTag', value: '👹 Монстр', name: 'Тег «Монстр»', desc: 'Рідкісний тег для профілю', currency: 'coins', price: 2200, badge: 'ТЕГ' },
    { id: 'tag_cyborg', type: 'titleTag', value: '🤖 Кіборг', name: 'Тег «Кіборг»', desc: 'Преміальна плашка в профілі', currency: 'echoCoins', price: 250, badge: 'ЕХО-ТЕГ' },
    { id: 'tag_dungeon', type: 'titleTag', value: '⛓️ Данжеонмайстер', name: 'Тег «Данжеонмайстер»', desc: 'Рідкісна плашка в профілі', currency: 'echoCoins', price: 380, badge: 'ЕХО-ТЕГ' },
    { id: 'tag_legend', type: 'titleTag', value: '🔥 Легенда', name: 'Тег «Легенда»', desc: 'Статусна плашка в профілі', currency: 'echoCoins', price: 500, badge: 'ЕХО-ТЕГ' },
    { id: 'tag_god', type: 'titleTag', value: '⚡ Бог', name: 'Тег «Бог»', desc: 'Найдорожчий тег магазину', currency: 'echoCoins', price: 850, badge: 'ЕХО-ТЕГ' },
    { id: 'nick_echo', type: 'nickColor', value: '#c084fc', name: 'Ехо-аметист', desc: 'Насичений фіолетовий нікнейм', currency: 'echoCoins', price: 50, badge: 'ЕХО' },
    { id: 'nick_gold', type: 'nickColor', value: '#fbbf24', name: 'Золотий резонанс', desc: 'Теплий золотий колір нікнейму', currency: 'echoCoins', price: 75, badge: 'ЕХО' },
    { id: 'frame_echo', type: 'frame', value: '3px solid #a855f7', name: 'Рамка «Ехо-імпульс»', desc: 'Виразна фіолетова рамка аватарки', currency: 'echoCoins', price: 90, badge: 'ЕХО' },
    { id: 'tag_echo', type: 'titleTag', value: '💠 Echo VIP', name: 'Бейдж «Echo VIP»', desc: 'Преміальна позначка в профілі', currency: 'echoCoins', price: 120, badge: 'ЕХО' }
  ];

  function injectCss() {
    if (document.getElementById('v46ShopCss')) return;
    var st = document.createElement('style');
    st.id = 'v46ShopCss';
    st.textContent =
      '#v46ShopOverlay{position:fixed;inset:0;z-index:195000;background:rgba(9,11,17,0.86);display:none;align-items:center;justify-content:center;padding:18px;}' +
      '#v46ShopOverlay.open{display:flex;}' +
      '#v46ShopCard{width:min(820px,96vw);max-height:88vh;background:#181a22;border:1px solid rgba(255,255,255,0.12);border-radius:14px;color:#f2f3f5;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 20px 54px rgba(0,0,0,0.65);}' +
      '.v46-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid rgba(255,255,255,0.08);background:#13151c;flex-wrap:wrap;}' +
      '.v46-balances{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}' +
      '.v46-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border-radius:10px;font-size:12.5px;font-weight:800;border:1px solid rgba(255,255,255,0.12);background:#1f2330;}' +
      '.v46-pill.coins{border-color:rgba(251,191,36,0.42);color:#fde68a;}' +
      '.v46-pill.echo{border-color:rgba(168,85,247,0.5);color:#e9d5ff;}' +
      '.v46-body{padding:18px 20px;overflow-y:auto;display:flex;flex-direction:column;gap:16px;}' +
      '.v46-daily{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-radius:12px;background:#1f2433;border:1px solid rgba(56,189,248,0.28);flex-wrap:wrap;}' +
      '.v46-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;}' +
      '.v46-item{display:flex;flex-direction:column;gap:8px;padding:13px;border-radius:12px;background:#20232e;border:1px solid rgba(255,255,255,0.09);}' +
      '.v46-item.echo{border-color:rgba(168,85,247,0.34);}' +
      '.v46-tag{align-self:flex-start;font-size:10px;font-weight:800;padding:2px 6px;border-radius:5px;background:rgba(56,189,248,0.18);color:#7dd3fc;}' +
      '.v46-item.echo .v46-tag{background:rgba(168,85,247,0.22);color:#d8b4fe;}' +
      '.v46-btn{margin-top:auto;padding:8px 10px;border:0;border-radius:8px;font-size:12px;font-weight:800;cursor:pointer;color:#fff;background:#5865f2;}' +
      '.v46-btn.echo{background:#9333ea;}' +
      '.v46-btn.owned{background:#23a559;}' +
      '.v46-btn.equipped{background:#3f4148;color:#e2e8f0;}' +
      '.v46-btn:disabled{opacity:0.48;cursor:not-allowed;}';
    document.head.appendChild(st);
  }

  function getUid() {
    return (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? String(currentUser.uid) : '';
  }

  function readLocal(uid) {
    try {
      var raw = JSON.parse(localStorage.getItem(LOCAL_PREFIX + uid) || '{}');
      return {
        coins: Math.max(0, Math.floor(Number(raw.coins) || 0)),
        echoCoins: Math.max(0, Math.floor(Number(raw.echoCoins) || 0)),
        owned: raw.owned && typeof raw.owned === 'object' ? raw.owned : {},
        equipped: raw.equipped && typeof raw.equipped === 'object' ? raw.equipped : {}
      };
    } catch (e) {
      return { coins: 0, echoCoins: 0, owned: {}, equipped: {} };
    }
  }

  function writeLocal(uid, st) {
    try { localStorage.setItem(LOCAL_PREFIX + uid, JSON.stringify(st)); } catch (e) {}
  }

  async function loadState(uid) {
    var st = readLocal(uid);
    if (uid && typeof get === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      try {
        var snap = await get(ref(db, 'users/' + uid));
        if (snap && snap.exists()) {
          var val = snap.val() || {};
          if (typeof val.coins === 'number') st.coins = Math.max(0, Math.floor(val.coins));
          if (typeof val.echoCoins === 'number') st.echoCoins = Math.max(0, Math.floor(val.echoCoins));
          if (val.shopOwned && typeof val.shopOwned === 'object') st.owned = val.shopOwned;
          if (val.shopEquipped && typeof val.shopEquipped === 'object') st.equipped = val.shopEquipped;
          writeLocal(uid, st);
        }
      } catch (e) {}
    }
    return st;
  }

  async function saveState(uid, st) {
    writeLocal(uid, st);
    if (uid && typeof update === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      await update(ref(db, 'users/' + uid), {
        coins: st.coins,
        echoCoins: st.echoCoins,
        shopOwned: st.owned,
        shopEquipped: st.equipped
      }).catch(function () {});
    }
  }
  function applyEquippedVisuals(st) {
    var nickItem = SHOP_ITEMS.find(function (x) { return x.id === st.equipped.nickColor; });
    var frameItem = SHOP_ITEMS.find(function (x) { return x.id === st.equipped.frame; });
    var myNick = (typeof currentUser !== 'undefined' && currentUser && (currentUser.nick || currentUser.displayName || currentUser.username) || '').trim();
    document.querySelectorAll('#miniName, #bigName, #ucName').forEach(function (el) {
      if (nickItem) el.style.setProperty('color', nickItem.value, 'important');
      else el.style.removeProperty('color');
    });
    if (myNick) {
      document.querySelectorAll('span, div').forEach(function (el) {
        if (el.children.length > 0 || (el.textContent || '').trim() !== myNick) return;
        if (el.closest('#messagesList, #v46ShopOverlay')) return;
        if (nickItem) el.style.setProperty('color', nickItem.value, 'important');
        else el.style.removeProperty('color');
      });
    }
    document.querySelectorAll('#miniAvatar, #bigAvatar, #previewAva').forEach(function (el) {
      if (frameItem) el.style.border = frameItem.value;
      else el.style.removeProperty('border');
    });
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  }

  async function renderShop() {
    var ov = document.getElementById('v46ShopOverlay');
    if (!ov) return;
    var uid = getUid();
    var st = await loadState(uid);
    applyEquippedVisuals(st);

    var coinsEl = ov.querySelector('#v46CoinsVal');
    var echoEl = ov.querySelector('#v46EchoVal');
    if (coinsEl) coinsEl.textContent = String(st.coins);
    if (echoEl) echoEl.textContent = String(st.echoCoins);

    var claimBtn = ov.querySelector('#v46DailyBtn');
    var claimedToday = localStorage.getItem(DAILY_KEY + uid) === todayStr();
    if (claimBtn) {
      claimBtn.disabled = claimedToday || !uid;
      claimBtn.textContent = claimedToday ? 'Бонус уже отримано сьогодні' : 'Забрати +25 Коінів';
      claimBtn.onclick = async function () {
        if (!uid || localStorage.getItem(DAILY_KEY + uid) === todayStr()) return;
        st.coins += 25;
        localStorage.setItem(DAILY_KEY + uid, todayStr());
        await saveState(uid, st);
        renderShop();
      };
    }

    var grid = ov.querySelector('#v46ShopGrid');
    if (!grid) return;
    grid.innerHTML = '';

    SHOP_ITEMS.forEach(function (item) {
      var isEcho = item.currency === 'echoCoins';
      var isOwned = !!st.owned[item.id];
      var isEquipped = st.equipped[item.type] === item.id;
      var balance = isEcho ? st.echoCoins : st.coins;

      var card = document.createElement('div');
      card.className = 'v46-item' + (isEcho ? ' echo' : '');
      card.innerHTML =
        '<span class="v46-tag">' + item.badge + '</span>' +
        '<div style="font-size:14px;font-weight:800;">' + item.name + '</div>' +
        '<div style="font-size:12px;color:#94a3b8;line-height:1.35;">' + item.desc + '</div>' +
        '<div style="font-size:12px;font-weight:800;color:' + (isEcho ? '#d8b4fe' : '#fde68a') + ';">' +
          (isEcho ? '💠 ' : '🪙 ') + item.price + (isEcho ? ' Ехокоінів' : ' Коінів') +
        '</div>';

      var btn = document.createElement('button');
      btn.type = 'button';
      if (isEquipped) {
        btn.className = 'v46-btn equipped';
        btn.textContent = 'Зняти';
        btn.onclick = async function () {
          delete st.equipped[item.type];
          await saveState(uid, st);
          renderShop();
        };
      } else if (isOwned) {
        btn.className = 'v46-btn owned';
        btn.textContent = 'Одягнути';
        btn.onclick = async function () {
          st.equipped[item.type] = item.id;
          await saveState(uid, st);
          renderShop();
        };
      } else {
        btn.className = 'v46-btn' + (isEcho ? ' echo' : '');
        btn.disabled = !uid || balance < item.price;
        btn.textContent = balance < item.price ? 'Недостатньо балансу' : 'Купити';
        btn.onclick = async function () {
          if (!uid || balance < item.price) return;
          st[item.currency] -= item.price;
          st.owned[item.id] = true;
          st.equipped[item.type] = item.id;
          await saveState(uid, st);
          renderShop();
        };
      }

      card.appendChild(btn);
      grid.appendChild(card);
    });
  }

  function openShop() {
    injectCss();
    var ov = document.getElementById('v46ShopOverlay');
    if (!ov) {
      ov = document.createElement('div');
      ov.id = 'v46ShopOverlay';
      ov.innerHTML =
        '<div id="v46ShopCard">' +
          '<div class="v46-head">' +
            '<div style="font-size:16px;font-weight:800;">🛍️ Магазин Clipscord</div>' +
            '<div class="v46-balances">' +
              '<span class="v46-pill coins">🪙 Коіни: <span id="v46CoinsVal">0</span></span>' +
              '<span class="v46-pill echo">💠 Ехокоіни: <span id="v46EchoVal">0</span></span>' +
              '<button type="button" id="v46ShopClose" style="border:0;border-radius:8px;width:30px;height:30px;background:#2b2d31;color:#f2f3f5;font-size:18px;cursor:pointer;">×</button>' +
            '</div>' +
          '</div>' +
          '<div class="v46-body">' +
            '<div class="v46-daily">' +
              '<div>' +
                '<div style="font-size:13.5px;font-weight:800;">Щоденна нагорода та активність</div>' +
                '<div style="font-size:12px;color:#94a3b8;">Коіни нараховуються безкоштовно (+1 щохвилини). Ехокоіни — платна валюта для ексклюзивів.</div>' +
              '</div>' +
              '<button type="button" id="v46DailyBtn" class="v46-btn" style="margin-top:0;">Забрати +25 Коінів</button>' +
            '</div>' +
            '<div id="v46ShopGrid" class="v46-grid"></div>' +
          '</div>' +
        '</div>';
      document.body.appendChild(ov);
      ov.onclick = function (e) { if (e.target === ov) ov.classList.remove('open'); };
      ov.querySelector('#v46ShopClose').onclick = function () { ov.classList.remove('open'); };
    }
    ov.classList.add('open');
    renderShop();
  }

  function mountNavButton() {
    if (document.getElementById('v46ShopNavBtn')) return;
    var els = document.querySelectorAll('button, div');
    var anchor = null;
    for (var i = 0; i < els.length; i++) {
      var t = (els[i].textContent || '').trim();
      var r = els[i].getBoundingClientRect();
      if (t.indexOf('ClipsBoost') !== -1 && r.left < 280 && r.height > 18 && r.height <= 56) {
        anchor = els[i];
      }
    }
    if (!anchor || !anchor.parentElement) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'v46ShopNavBtn';
    btn.style.cssText =
      'width:100%;display:flex;align-items:center;justify-content:space-between;gap:8px;' +
      'padding:9px 12px;margin:4px 0;border-radius:10px;border:1px solid rgba(168,85,247,0.34);' +
      'background:linear-gradient(90deg,rgba(88,101,242,0.18),rgba(168,85,247,0.18));' +
      'color:#f2f3f5;font-size:13px;font-weight:700;cursor:pointer;box-sizing:border-box;';
    btn.innerHTML = '<span>🛍️ Магазин</span><span style="font-size:10px;font-weight:800;padding:1px 6px;border-radius:99px;background:#9333ea;color:#fff;">ECHO</span>';
    btn.onclick = openShop;
    anchor.insertAdjacentElement('afterend', btn);
  }

  window.v46OpenShop = openShop;
  window.v46GrantCurrency = async function (uid, coinsDelta, echoDelta) {
    if (!uid) return;
    var st = await loadState(uid);
    st.coins = Math.max(0, st.coins + (Number(coinsDelta) || 0));
    st.echoCoins = Math.max(0, st.echoCoins + (Number(echoDelta) || 0));
    await saveState(uid, st);
    renderShop();
  };

  setInterval(async function () {
    if (document.hidden) return;
    var uid = getUid();
    if (!uid) return;
    var st = await loadState(uid);
    st.coins += 1;
    await saveState(uid, st);
  }, 60000);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var ov = document.getElementById('v46ShopOverlay');
      if (ov) ov.classList.remove('open');
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      mountNavButton();
      var uid = getUid();
      if (uid) loadState(uid).then(applyEquippedVisuals);
    });
  } else {
    mountNavButton();
  }
  setInterval(mountNavButton, 1500);
})();

(function () {
  var TAG_MAP = {
    tag_listener: { text: '🎧 Слухач', border: '#38bdf8', bg: 'rgba(56,189,248,0.16)', color: '#e0f2fe' },
    tag_worker: { text: '🛠️ Роботяга', border: '#94a3b8', bg: 'rgba(148,163,184,0.18)', color: '#f1f5f9' },
    tag_gamer: { text: '🎮 Геймер', border: '#34d399', bg: 'rgba(52,211,153,0.18)', color: '#d1fae5' },
    tag_streamer: { text: '📺 Стрімер', border: '#a855f7', bg: 'rgba(168,85,247,0.2)', color: '#f3e8ff' },
    tag_monster: { text: '👹 Монстр', border: '#ef4444', bg: 'rgba(239,68,68,0.2)', color: '#fee2e2' },
    tag_cyborg: { text: '🤖 Кіборг', border: '#22d3ee', bg: 'rgba(34,211,238,0.2)', color: '#cffafe' },
    tag_dungeon: { text: '⛓️ Данжеонмайстер', border: '#c084fc', bg: 'rgba(192,132,252,0.22)', color: '#f3e8ff' },
    tag_legend: { text: '🔥 Легенда', border: '#f97316', bg: 'rgba(249,115,22,0.22)', color: '#ffedd5' },
    tag_god: { text: '⚡ Бог', border: '#facc15', bg: 'rgba(250,204,21,0.22)', color: '#fef9c3' },
    tag_echo: { text: '💠 Echo VIP', border: '#a855f7', bg: 'rgba(168,85,247,0.24)', color: '#f3e8ff' }
  };

  function putPill(host, tagId, domId) {
    if (!host) return;
    var old = document.getElementById(domId);
    var cfg = TAG_MAP[tagId];
    if (!cfg) {
      if (old) old.remove();
      return;
    }
    if (!old) {
      old = document.createElement('span');
      old.id = domId;
      host.appendChild(old);
    }
    old.textContent = cfg.text;
    old.style.cssText =
      'display:inline-flex;align-items:center;gap:5px;padding:3px 10px;margin:4px 4px 0 0;' +
      'border-radius:999px;font-size:11.5px;font-weight:800;' +
      'border:1px solid ' + cfg.border + ';background:' + cfg.bg + ';color:' + cfg.color + ';';
  }

  async function resolveTagId(uid) {
    if (!uid) return '';
    try {
      var loc = JSON.parse(localStorage.getItem('v46_eco_' + uid) || '{}');
      if (loc && loc.equipped && loc.equipped.titleTag) return loc.equipped.titleTag;
    } catch (e) {}
    if (typeof get === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      try {
        var snap = await get(ref(db, 'users/' + uid + '/shopEquipped/titleTag'));
        if (snap && snap.exists()) return String(snap.val() || '');
      } catch (e) {}
    }
    return '';
  }

  if (typeof window.openUserCard === 'function') {
    var _origCard = window.openUserCard;
    window.openUserCard = function (uid) {
      var res = _origCard.apply(this, arguments);
      setTimeout(async function () {
        var modal = document.getElementById('userCardModal');
        if (!modal || getComputedStyle(modal).display === 'none') return;
        var host = modal.querySelector('#ucBadges') || modal.querySelector('#ucBio')?.parentElement || modal;
        putPill(host, await resolveTagId(uid), 'v46UcShopTag');
      }, 90);
      return res;
    };
  }

  document.addEventListener('click', function () {
    setTimeout(async function () {
      if (typeof currentUser === 'undefined' || !currentUser || !currentUser.uid) return;
      var hs = document.querySelectorAll('h1,h2,h3,h4,div');
      for (var i = 0; i < hs.length; i++) {
        if (hs[i].children.length === 0 && (hs[i].textContent || '').trim() === 'Мій обліковий запис') {
          putPill(hs[i].nextElementSibling, await resolveTagId(currentUser.uid), 'v46MyShopTag');
          break;
        }
      }
    }, 110);
  });
})();
(function () {
  var activeTab = 'all';
  var TABS = [
    { id: 'all', label: 'Усі' },
    { id: 'titleTag', label: 'Теги' },
    { id: 'nickColor', label: 'Колір ніку' },
    { id: 'frame', label: 'Рамки' },
    { id: 'echoCoins', label: 'Ехо-ексклюзив' }
  ];

  function injectTabsCss() {
    if (document.getElementById('v46TabsCss')) return;
    var st = document.createElement('style');
    st.id = 'v46TabsCss';
    st.textContent =
      '#v46ShopTabs{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}' +
      '.v46-tab{padding:7px 12px;border-radius:9px;border:1px solid rgba(255,255,255,0.1);background:#1f2330;color:#cbd5e1;font-size:12.5px;font-weight:700;cursor:pointer;}' +
      '.v46-tab:hover{background:#282d3e;color:#fff;}' +
      '.v46-tab.active{background:#5865f2;border-color:#818cf8;color:#fff;}' +
      '.v46-tab.echo.active{background:#9333ea;border-color:#c084fc;color:#fff;}';
    document.head.appendChild(st);
  }

  function matchCard(card, tabId) {
    if (tabId === 'all') return true;
    var tag = ((card.querySelector('.v46-tag') && card.querySelector('.v46-tag').textContent) || '').trim().toUpperCase();
    if (tabId === 'echoCoins') return card.classList.contains('echo');
    if (tabId === 'titleTag') return tag.indexOf('ТЕГ') !== -1 || tag.indexOf('БЕЙДЖ') !== -1;
    if (tabId === 'nickColor') return tag.indexOf('КОЛІР') !== -1 || (card.textContent || '').indexOf('Ехо-аметист') !== -1 || (card.textContent || '').indexOf('Золотий резонанс') !== -1;
    if (tabId === 'frame') return tag.indexOf('РАМКА') !== -1 || (card.textContent || '').indexOf('Рамка ') !== -1;
    return true;
  }

  function applyTabFilter() {
    var grid = document.getElementById('v46ShopGrid');
    if (!grid) return;
    var cards = grid.querySelectorAll('.v46-item');
    cards.forEach(function (card) {
      card.style.display = matchCard(card, activeTab) ? 'flex' : 'none';
    });
    var bar = document.getElementById('v46ShopTabs');
    if (!bar) return;
    bar.querySelectorAll('.v46-tab').forEach(function (btn) {
      var id = btn.dataset.tab;
      var count = 0;
      cards.forEach(function (c) { if (matchCard(c, id)) count++; });
      var meta = TABS.find(function (t) { return t.id === id; });
      btn.textContent = (meta ? meta.label : id) + ' (' + count + ')';
      btn.classList.toggle('active', id === activeTab);
    });
  }

  function ensureTabsBar() {
    injectTabsCss();
    var grid = document.getElementById('v46ShopGrid');
    if (!grid || !grid.parentElement) return;
    var bar = document.getElementById('v46ShopTabs');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'v46ShopTabs';
      TABS.forEach(function (t) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'v46-tab' + (t.id === 'echoCoins' ? ' echo' : '');
        b.dataset.tab = t.id;
        b.textContent = t.label;
        b.onclick = function () {
          activeTab = t.id;
          applyTabFilter();
        };
        bar.appendChild(b);
      });
      grid.parentElement.insertBefore(bar, grid);
    }
    applyTabFilter();
  }

  document.addEventListener('click', function () {
    setTimeout(ensureTabsBar, 40);
    setTimeout(ensureTabsBar, 180);
  });
})();
(function () {
  var PREVIEWS = {
    'Крижаний нік': { kind: 'nick', color: '#38bdf8' },
    'М’ятний нік': { kind: 'nick', color: '#34d399' },
    'Ехо-аметист': { kind: 'nick', color: '#c084fc' },
    'Золотий резонанс': { kind: 'nick', color: '#fbbf24' },
    'Рамка «Хвиля»': { kind: 'frame', border: '2px solid #38bdf8' },
    'Рамка «Ехо-імпульс»': { kind: 'frame', border: '3px solid #a855f7' },
    'Бейдж «Слухач»': { kind: 'tag', text: '🎧 Слухач', border: '#38bdf8', bg: 'rgba(56,189,248,0.16)', color: '#e0f2fe' },
    'Тег «Роботяга»': { kind: 'tag', text: '🛠️ Роботяга', border: '#94a3b8', bg: 'rgba(148,163,184,0.18)', color: '#f1f5f9' },
    'Тег «Геймер»': { kind: 'tag', text: '🎮 Геймер', border: '#34d399', bg: 'rgba(52,211,153,0.18)', color: '#d1fae5' },
    'Тег «Стрімер»': { kind: 'tag', text: '📺 Стрімер', border: '#a855f7', bg: 'rgba(168,85,247,0.2)', color: '#f3e8ff' },
    'Тег «Монстр»': { kind: 'tag', text: '👹 Монстр', border: '#ef4444', bg: 'rgba(239,68,68,0.2)', color: '#fee2e2' },
    'Тег «Кіборг»': { kind: 'tag', text: '🤖 Кіборг', border: '#22d3ee', bg: 'rgba(34,211,238,0.2)', color: '#cffafe' },
    'Тег «Данжеонмайстер»': { kind: 'tag', text: '⛓️ Данжеонмайстер', border: '#c084fc', bg: 'rgba(192,132,252,0.22)', color: '#f3e8ff' },
    'Тег «Легенда»': { kind: 'tag', text: '🔥 Легенда', border: '#f97316', bg: 'rgba(249,115,22,0.22)', color: '#ffedd5' },
    'Тег «Бог»': { kind: 'tag', text: '⚡ Бог', border: '#facc15', bg: 'rgba(250,204,21,0.22)', color: '#fef9c3' },
    'Бейдж «Echo VIP»': { kind: 'tag', text: '💠 Echo VIP', border: '#a855f7', bg: 'rgba(168,85,247,0.24)', color: '#f3e8ff' }
  };

  function getSampleNick() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.nick || currentUser.displayName || currentUser.username || 'Clipscord').trim();
    }
    return 'Clipscord';
  }

  function getSampleAvatar() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.avatar) {
      return String(currentUser.avatar);
    }
    return '';
  }

  function decoratePreviews() {
    var grid = document.getElementById('v46ShopGrid');
    if (!grid) return;
    var nick = getSampleNick();
    var ava = getSampleAvatar();
    grid.querySelectorAll('.v46-item').forEach(function (card) {
      if (card.querySelector('.v46-preview')) return;
      var titleEl = card.children[1];
      var title = (titleEl && titleEl.textContent || '').trim();
      var cfg = PREVIEWS[title];
      if (!cfg) return;

      var box = document.createElement('div');
      box.className = 'v46-preview';
      box.style.cssText =
        'display:flex;align-items:center;justify-content:center;min-height:54px;padding:8px;' +
        'border-radius:10px;background:#14161f;border:1px solid rgba(255,255,255,0.06);overflow:hidden;';

      if (cfg.kind === 'nick') {
        var sp = document.createElement('span');
        sp.textContent = nick;
        sp.style.cssText = 'font-size:14.5px;font-weight:900;color:' + cfg.color + ';';
        box.appendChild(sp);
      } else if (cfg.kind === 'frame') {
        var ring = document.createElement('div');
        ring.style.cssText =
          'width:40px;height:40px;border-radius:50%;overflow:hidden;box-sizing:border-box;' +
          'display:flex;align-items:center;justify-content:center;background:#2b2d31;border:' + cfg.border + ';';
        if (ava) {
          var im = document.createElement('img');
          im.src = ava;
          im.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
          ring.appendChild(im);
        } else {
          ring.textContent = nick.slice(0, 1).toUpperCase();
          ring.style.color = '#fff';
          ring.style.fontWeight = '800';
        }
        box.appendChild(ring);
      } else if (cfg.kind === 'tag') {
        var pill = document.createElement('span');
        pill.textContent = cfg.text;
        pill.style.cssText =
          'display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:999px;' +
          'font-size:11px;font-weight:800;white-space:nowrap;border:1px solid ' + cfg.border +
          ';background:' + cfg.bg + ';color:' + cfg.color + ';';
        box.appendChild(pill);
      }

      titleEl.insertAdjacentElement('afterend', box);
    });
  }

  document.addEventListener('click', function () {
    setTimeout(decoratePreviews, 50);
    setTimeout(decoratePreviews, 200);
  });
})();
(function () {
  var LABELS = ['Друзі', 'Боти', 'ClipsBoost / Turbo', 'Магазин'];

  function injectUniformNavCss() {
    if (document.getElementById('v46UniformNavCss')) return;
    var st = document.createElement('style');
    st.id = 'v46UniformNavCss';
    st.textContent =
      '.v46-nav-uniform {' +
        'width: calc(100% - 16px) !important;' +
        'min-width: calc(100% - 16px) !important;' +
        'max-width: calc(100% - 16px) !important;' +
        'height: 40px !important;' +
        'min-height: 40px !important;' +
        'max-height: 40px !important;' +
        'margin: 3px 8px !important;' +
        'padding: 0 12px !important;' +
        'box-sizing: border-box !important;' +
        'display: flex !important;' +
        'align-items: center !important;' +
        'justify-content: space-between !important;' +
        'gap: 8px !important;' +
        'border-radius: 10px !important;' +
        'font-size: 13px !important;' +
        'font-weight: 700 !important;' +
        'line-height: 1 !important;' +
        'transition: transform 0.38s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s ease !important;' +
        'will-change: transform;' +
      '}' +
      '.v46-nav-uniform:hover {' +
        'transform: translateX(4px) !important;' +
      '}' +
      '.v46-nav-uniform:active {' +
        'transform: scale(0.95) translateX(2px) !important;' +
      '}';
    document.head.appendChild(st);
  }

  function unifyNavButtons() {
    injectUniformNavCss();
    var els = document.querySelectorAll('button, div');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var r = el.getBoundingClientRect();
      if (r.left >= 280 || r.width < 110 || r.height < 22 || r.height > 62) continue;
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      var matched = LABELS.some(function (lbl) {
        return txt === lbl || txt.indexOf(lbl + ' ') === 0;
      });
      if (!matched) continue;
      if (el.parentElement && el.parentElement.classList.contains('v46-nav-uniform')) continue;
      el.classList.add('v46-nav-uniform');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', unifyNavButtons);
  } else {
    unifyNavButtons();
  }
  setInterval(function () {
    if (!document.hidden) unifyNavButtons();
  }, 900);
})();
(function () {
  function snapShopToNeighbors() {
    var shop = document.getElementById('v46ShopNavBtn');
    if (!shop) return;
    var els = document.querySelectorAll('button, div');
    var refBtn = null;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el === shop || el.contains(shop)) continue;
      var t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      var r = el.getBoundingClientRect();
      if (t.indexOf('ClipsBoost / Turbo') !== -1 && r.left < 280 && r.width > 120 && r.height >= 24 && r.height <= 60) {
        refBtn = el;
      }
    }
    if (!refBtn || !refBtn.parentElement) return;
    if (shop.parentElement !== refBtn.parentElement) {
      refBtn.insertAdjacentElement('afterend', shop);
    }
    var refCs = getComputedStyle(refBtn);
    shop.classList.add('v46-nav-uniform');
    shop.style.setProperty('width', Math.round(refBtn.getBoundingClientRect().width) + 'px', 'important');
    shop.style.setProperty('min-width', Math.round(refBtn.getBoundingClientRect().width) + 'px', 'important');
    shop.style.setProperty('max-width', Math.round(refBtn.getBoundingClientRect().width) + 'px', 'important');
    var dx = Math.round(refBtn.getBoundingClientRect().left - shop.getBoundingClientRect().left); var curMl = parseFloat(getComputedStyle(shop).marginLeft) || 0; if (Math.abs(dx) >= 1) shop.style.setProperty('margin-left', (curMl + dx) + 'px', 'important');
    shop.style.setProperty('margin-right', refCs.marginRight, 'important');
    shop.style.setProperty('margin-top', '4px', 'important');
    shop.style.setProperty('margin-bottom', '0px', 'important');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', snapShopToNeighbors);
  } else {
    snapShopToNeighbors();
  }
  window.addEventListener('resize', snapShopToNeighbors);
  setInterval(function () {
    if (!document.hidden) snapShopToNeighbors();
  }, 700);
})();
(function () {
  var PACKS = [
    { amount: 50, price: '29 ₴', bonus: 'СТАРТ' },
    { amount: 100, price: '49 ₴', bonus: '+10% вигоди' },
    { amount: 250, price: '115 ₴', bonus: 'ХІТ' },
    { amount: 500, price: '219 ₴', bonus: '+20% вигоди' },
    { amount: 1000, price: '399 ₴', bonus: '+30% вигоди' },
    { amount: 2500, price: '899 ₴', bonus: 'МАКС' }
  ];

  function injectTopupCss() {
    if (document.getElementById('v46TopupCss')) return;
    var st = document.createElement('style');
    st.id = 'v46TopupCss';
    st.textContent =
      '#v46EchoPlusBtn{width:20px;height:20px;margin-left:4px;border:0;border-radius:6px;background:#9333ea;color:#fff;font-size:14px;font-weight:900;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0;}' +
      '#v46EchoPlusBtn:hover{background:#a855f7;}' +
      '#v46TopupModal{position:fixed;inset:0;z-index:202000;background:rgba(9,11,17,0.84);display:none;align-items:center;justify-content:center;padding:16px;}' +
      '#v46TopupModal.open{display:flex;}' +
      '#v46TopupCard{width:min(480px,95vw);background:#181a22;border:1px solid rgba(168,85,247,0.42);border-radius:14px;padding:18px;color:#f2f3f5;display:flex;flex-direction:column;gap:12px;box-shadow:0 20px 54px rgba(0,0,0,0.68);}' +
      '.v46-pack-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;}' +
      '.v46-pack{display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-height:94px;padding:12px;border-radius:11px;background:#202331;border:1px solid rgba(168,85,247,0.3);color:#f2f3f5;cursor:pointer;text-align:left;box-sizing:border-box;}' +
      '.v46-pack:hover{border-color:#c084fc;background:#272b3d;}.v46-pack.selected{border:2px solid #c084fc;background:#2b2342;}' +
      '.v46-pack-tag{align-self:flex-start;font-size:9.5px;font-weight:800;padding:2px 6px;border-radius:5px;background:rgba(168,85,247,0.28);color:#e9d5ff;}';
    document.head.appendChild(st);
  }

  function currentUidSafe() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    return String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();
  }

  function openTopupModal() {
    injectTopupCss();
    var modal = document.getElementById('v46TopupModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'v46TopupModal';
      modal.innerHTML =
        '<div id="v46TopupCard">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">' +
            '<div style="font-size:15.5px;font-weight:900;">💠 Поповнити Ехокоіни</div>' +
            '<button type="button" id="v46TopupClose" style="width:28px;height:28px;border:0;border-radius:8px;background:#2b2d31;color:#fff;font-size:17px;cursor:pointer;">×</button>' +
          '</div>' +
          '<div style="font-size:12px;color:#94a3b8;">Обери пакет — заявка з твоїм ID одразу скопіюється в буфер обміну для оплати та зарахування.</div>' +
          '<div id="v46PackGrid" class="v46-pack-grid"></div>' +
          '<button type="button" id="v46TopupBuyBtn" style="width:100%;padding:10px 14px;border:0;border-radius:10px;background:#9333ea;color:#fff;font-size:13.5px;font-weight:800;cursor:pointer;">Купити 50 Ехокоінів — 29 ₴</button>' +
          '<div id="v46TopupStatus" style="font-size:12px;color:#c4b5fd;min-height:16px;"></div>' +
        '</div>';
      document.body.appendChild(modal);
      modal.onclick = function (e) { if (e.target === modal) modal.classList.remove('open'); };
      modal.querySelector('#v46TopupClose').onclick = function () { modal.classList.remove('open'); };

      var grid = modal.querySelector('#v46PackGrid');
      var status = modal.querySelector('#v46TopupStatus');
      var buyBtn = modal.querySelector('#v46TopupBuyBtn');
      var chosen = PACKS[0];

      function syncBuyLabel() {
        buyBtn.textContent = 'Купити ' + chosen.amount + ' Ехокоінів — ' + chosen.price;
      }

      PACKS.forEach(function (pack, idx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'v46-pack' + (idx === 0 ? ' selected' : '');
        btn.innerHTML =
          (pack.bonus ? '<span class="v46-pack-tag">' + pack.bonus + '</span>' : '') +
          '<div style="font-size:15px;font-weight:900;color:#e9d5ff;">💠 ' + pack.amount + '</div>' +
          '<div style="font-size:12.5px;font-weight:800;color:#fde68a;">' + pack.price + '</div>';
        btn.onclick = function () {
          chosen = pack;
          grid.querySelectorAll('.v46-pack').forEach(function (el) { el.classList.remove('selected'); });
          btn.classList.add('selected');
          syncBuyLabel();
          status.textContent = '';
        };
        grid.appendChild(btn);
      });

      buyBtn.onclick = function () {
        var uid = currentUidSafe() || 'unknown';
        var order = 'Clipscord EchoCoins: ' + chosen.amount + ' (' + chosen.price + ') | UID: ' + uid;
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(order).catch(function () {});
        }
        status.textContent = 'Заявку скопійовано — встав її в коментар до оплати.';
        var customUrl = localStorage.getItem('v46_donate_url') || '';
        if (customUrl && /^https:\/\//i.test(customUrl)) {
          window.open(customUrl, '_blank');
        }
      };
    }
    var stEl = modal.querySelector('#v46TopupStatus');
    if (stEl) stEl.textContent = '';
    modal.classList.add('open');
  }

  function mountPlusButton() {
    injectTopupCss();
    var valEl = document.getElementById('v46EchoVal');
    if (!valEl || !valEl.parentElement) return;
    if (document.getElementById('v46EchoPlusBtn')) return;
    var plus = document.createElement('button');
    plus.type = 'button';
    plus.id = 'v46EchoPlusBtn';
    plus.title = 'Поповнити Ехокоіни';
    plus.textContent = '+';
    plus.onclick = function (e) {
      e.stopPropagation();
      openTopupModal();
    };
    valEl.parentElement.appendChild(plus);
  }

  window.v46OpenTopup = openTopupModal;
  document.addEventListener('click', function () {
    setTimeout(mountPlusButton, 40);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var m = document.getElementById('v46TopupModal');
      if (m) m.classList.remove('open');
    }
  });
  setInterval(function () {
    if (!document.hidden) mountPlusButton();
  }, 800);
})();
(function () {
  var DEFAULT_DONATE_URL = 'https://donatello.to/cl1pseez';
  var ADMIN_UIDS = ['cl1pse'];

  localStorage.setItem('v46_donate_url', 'https://donatello.to/cl1pseez'); if (false) {
    localStorage.setItem('v46_donate_url', 'https://donatello.to/cl1pseez');
  }

  function isOwnerNow() {
    var uid = '';
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) uid = String(currentUser.uid);
    else if (window.currentUser && window.currentUser.uid) uid = String(window.currentUser.uid);
    else uid = String(localStorage.getItem('v38_seen_uid') || '');
    return ADMIN_UIDS.indexOf(uid.toLowerCase()) !== -1;
  }

  function mountOwnerGrantBar() {
    if (!isOwnerNow()) return;
    var body = document.querySelector('#v46ShopCard .v46-body');
    if (!body || document.getElementById('v46AdminGrantBar')) return;

    var bar = document.createElement('div');
    bar.id = 'v46AdminGrantBar';
    bar.style.cssText =
      'display:flex;align-items:center;gap:6px;flex-wrap:wrap;padding:10px 12px;' +
      'border-radius:10px;background:#1b1628;border:1px solid rgba(250,204,21,0.35);';
    bar.innerHTML =
      '<span style="font-size:11.5px;font-weight:800;color:#fde68a;margin-right:4px;">Видача (адмін):</span>' +
      '<input id="v46AdmUid" type="text" placeholder="UID друга" style="width:120px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.16);background:#11131a;color:#fff;font-size:12px;outline:none;">' +
      '<input id="v46AdmCoins" type="number" placeholder="+Коіни" value="0" style="width:76px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.16);background:#11131a;color:#fde68a;font-size:12px;outline:none;">' +
      '<input id="v46AdmEcho" type="number" placeholder="+Ехо" value="50" style="width:72px;padding:6px 8px;border-radius:7px;border:1px solid rgba(255,255,255,0.16);background:#11131a;color:#e9d5ff;font-size:12px;outline:none;">' +
      '<button type="button" id="v46AdmSend" style="padding:6px 11px;border:0;border-radius:7px;background:#23a559;color:#fff;font-size:12px;font-weight:800;cursor:pointer;">Нарахувати</button>' +
      '<span id="v46AdmMsg" style="font-size:11.5px;color:#86efac;"></span>';
    body.insertBefore(bar, body.firstChild);

    bar.querySelector('#v46AdmSend').onclick = async function () {
      var targetUid = (bar.querySelector('#v46AdmUid').value || '').trim();
      var cDelta = Number(bar.querySelector('#v46AdmCoins').value || 0);
      var eDelta = Number(bar.querySelector('#v46AdmEcho').value || 0);
      var msg = bar.querySelector('#v46AdmMsg');
      if (!targetUid) {
        msg.textContent = 'Вкажи UID';
        return;
      }
      if (typeof window.v46GrantCurrency === 'function') {
        await window.v46GrantCurrency(targetUid, cDelta, eDelta);
        msg.textContent = 'Готово: ' + targetUid;
      }
    };
  }

  document.addEventListener('click', function () {
    setTimeout(mountOwnerGrantBar, 60);
  });
})();
(function () {
  var COLOR_BY_ID = {
    nick_ice: '#38bdf8',
    nick_mint: '#34d399',
    nick_echo: '#c084fc',
    nick_gold: '#fbbf24'
  };

  function getActiveColor() {
    var uid = '';
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) uid = String(currentUser.uid);
    else if (window.currentUser && window.currentUser.uid) uid = String(window.currentUser.uid);
    else uid = String(localStorage.getItem('v38_seen_uid') || '');
    if (!uid) return '';
    try {
      var loc = JSON.parse(localStorage.getItem('v46_eco_' + uid) || '{}');
      var id = loc && loc.equipped && loc.equipped.nickColor;
      return COLOR_BY_ID[id] || '';
    } catch (e) {
      return '';
    }
  }

  function paintEverywhere() {
    var col = getActiveColor();
    var myNick = (
      (typeof currentUser !== 'undefined' && currentUser && (currentUser.nick || currentUser.displayName || currentUser.username)) ||
      (document.getElementById('miniName') && document.getElementById('miniName').textContent) ||
      ''
    ).trim();

    var targets = Array.from(document.querySelectorAll('#miniName, #bigName, #ucName'));
    if (myNick) {
      document.querySelectorAll('span, div, b, strong').forEach(function (el) {
        if (el.children.length > 0 || (el.textContent || '').trim() !== myNick) return;
        if (el.closest('#messagesList, #v46ShopOverlay')) return;
        targets.push(el);
      });
    }

    targets.forEach(function (el) {
      if (col) {
        el.style.setProperty('color', col, 'important');
        el.style.setProperty('-webkit-text-fill-color', col, 'important');
        el.style.setProperty('background-image', 'none', 'important');
      } else {
        el.style.removeProperty('color');
        el.style.removeProperty('-webkit-text-fill-color');
        el.style.removeProperty('background-image');
      }
    });
  }

  document.addEventListener('click', function () {
    setTimeout(paintEverywhere, 40);
    setTimeout(paintEverywhere, 180);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(paintEverywhere, 200);
    setTimeout(paintEverywhere, 700);
  });
})();
(function () {
  var PERIOD_MS = 3200;

  function ensureSharedNickCss() {
    if (document.getElementById('v46SharedNickAnim')) return;
    var st = document.createElement('style');
    st.id = 'v46SharedNickAnim';
    st.textContent =
      '@keyframes v46NickShift {' +
        '0% { background-position: 0% 50%; }' +
        '50% { background-position: 100% 50%; }' +
        '100% { background-position: 0% 50%; }' +
      '}' +
      '.v46-nick-synced {' +
        'background-image: linear-gradient(90deg, #38bdf8, #c084fc, #f472b6, #38bdf8) !important;' +
        'background-size: 240% 100% !important;' +
        '-webkit-background-clip: text !important;' +
        'background-clip: text !important;' +
        'color: transparent !important;' +
        '-webkit-text-fill-color: transparent !important;' +
        'animation: v46NickShift 3.2s linear infinite !important;' +
      '}';
    document.head.appendChild(st);
  }

  function syncNickPhase() {
    ensureSharedNickCss();
    var myNick = (
      (typeof currentUser !== 'undefined' && currentUser && (currentUser.nick || currentUser.displayName || currentUser.username)) ||
      (document.getElementById('miniName') && document.getElementById('miniName').textContent) ||
      ''
    ).trim();
    if (!myNick) return;

    var delay = '-' + (Date.now() % PERIOD_MS) + 'ms';
    var targets = Array.from(document.querySelectorAll('#miniName, #bigName, #ucName'));
    document.querySelectorAll('span, div, b, strong').forEach(function (el) {
      if (el.children.length > 0 || (el.textContent || '').trim() !== myNick) return;
      if (el.closest('#messagesList, #v46ShopOverlay')) return;
      targets.push(el);
    });

    targets.forEach(function (el) {
      el.classList.add('v46-nick-synced');
      el.style.setProperty('animation-delay', delay, 'important');
    });
  }

  document.addEventListener('click', function () {
    requestAnimationFrame(syncNickPhase);
    setTimeout(syncNickPhase, 40);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(syncNickPhase, 120);
  });
})();
(function () {
  function fmtMins(m) {
    var safe = Math.max(0, Math.floor(Number(m) || 0));
    var h = Math.floor(safe / 60);
    var r = safe % 60;
    return h > 0 ? (h + ' год ' + r + ' хв') : (r + ' хв');
  }

  function getMyUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) return String(currentUser.uid);
    if (window.currentUser && window.currentUser.uid) return String(window.currentUser.uid);
    var saved = String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();
    if (saved) return saved;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i) || '';
      if (k.indexOf('v46_eco_') === 0 && k.length > 8) return k.slice(8);
    }
    return '';
  }

  function computeBestMins(uid) {
    if (!uid) return 0;
    var best = Math.floor(Number(localStorage.getItem('v44_total_minutes_' + uid) || 0));
    var secs = Math.floor(Number(localStorage.getItem('v44_total_secs_' + uid) || 0));
    if (secs > 0) best = Math.max(best, Math.floor(secs / 60));
    try {
      var eco = JSON.parse(localStorage.getItem('v46_eco_' + uid) || '{}');
      var coins = Math.floor(Number(eco.coins) || 0);
      var hasDaily = !!localStorage.getItem('v46_daily_claim_' + uid);
      var fromCoins = hasDaily ? Math.max(0, coins - 25) : coins;
      best = Math.max(best, fromCoins);
    } catch (e) {}
    return best;
  }

  function refreshPlaytimeBadges() {
    var uid = getMyUid();
    if (!uid) return;
    var mins = computeBestMins(uid);
    localStorage.setItem('v44_total_minutes_' + uid, String(mins));
    var text = '⏱ У Clipscord: ' + fmtMins(mins);
    var uc = document.getElementById('v44UcPlaytime');
    var modal = document.getElementById('userCardModal');
    var isMine = modal && /Налаштувати ClipsBoost/.test(modal.textContent || '');
    if (uc && isMine && uc.textContent !== text) uc.textContent = text;
    var my = document.getElementById('v44MyPlaytime');
    if (my && my.textContent !== text) my.textContent = text;
  }

  document.addEventListener('click', function () {
    setTimeout(refreshPlaytimeBadges, 100);
    setTimeout(refreshPlaytimeBadges, 260);
  });
  setInterval(refreshPlaytimeBadges, 2000);
})();