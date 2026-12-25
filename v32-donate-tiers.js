(function () {
  var styles10 = [
    { id: 'v32-nick-ice', label: 'Крижаний' },
    { id: 'v32-nick-gold', label: 'Золотий' },
    { id: 'v32-nick-mint', label: "М'ятний" }
  ];
  var styles20 = [
    { id: 'v32-nick-neon', label: 'Неон' },
    { id: 'v32-nick-xmas', label: 'Гірлянда' },
    { id: 'v32-nick-aurora', label: 'Аврора' }
  ];
  var allCls = styles10.concat(styles20).map(function (s) { return s.id; });

  function getMyNick() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.displayName || currentUser.username || currentUser.nick || '').trim();
    }
    return '';
  }

  var nickSelector = '#messagesList span, #messagesList b, #messagesList strong, #membersSidebar span, #membersSidebar div, .user-panel span, .user-panel div';

  function applyNickStyle(root) {
    var chosen = localStorage.getItem('v32_nick_style') || '';
    var myNick = getMyNick();
    if (!myNick) return;
    var nodes = [];
    if (root && root.nodeType === 1 && root.matches && root.matches(nickSelector)) nodes.push(root);
    if (root && root.querySelectorAll) {
      nodes = nodes.concat(Array.prototype.slice.call(root.querySelectorAll(nickSelector)));
    } else if (!root) {
      nodes = Array.prototype.slice.call(document.querySelectorAll(nickSelector));
    }
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length > 0) continue;
      if ((el.textContent || '').trim() !== myNick) continue;
      allCls.forEach(function (c) { el.classList.remove(c); });
      if (chosen) el.classList.add(chosen);
    }
  }

  function updateTopCards() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      var v = node.nodeValue || '';
      if (v.indexOf('Демка 1080p 30 FPS') !== -1) {
        node.nodeValue = v.replace(/Демка 1080p 30 FPS[^\r\n]*/, 'Свій статус-тег + ефекти кліків + файли до 50 МБ');
      } else if (v.indexOf('Демка 1080p 60 FPS') !== -1) {
        node.nodeValue = v.replace(/Демка 1080p 60 FPS[^\r\n]*/, 'Кастомний банер + ексклюзивні рамки + файли до 150 МБ');
      }
    }
  }

  function buildCard(tier, title, desc, list, plus) {
    var card = document.createElement('div');
    card.className = 'v32-tier-card' + (plus ? ' v32-plus' : '');
    card.innerHTML =
      '<div style="font-weight:800;font-size:15px;color:#f8fafc;">' + title + '</div>' +
      '<div class="v32-tier-price">' + tier + ' грн</div>' +
      '<div style="font-size:12px;color:#cbd5e1;line-height:1.4;">' + desc + '</div>';

    var row = document.createElement('div');
    row.className = 'v32-style-row';
    var activeStyle = localStorage.getItem('v32_nick_style') || '';
    list.forEach(function (st) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'v32-style-btn ' + st.id + (activeStyle === st.id ? ' active' : '');
      b.textContent = st.label;
      b.onclick = function () {
        var next = localStorage.getItem('v32_nick_style') === st.id ? '' : st.id;
        localStorage.setItem('v32_donate_tier', String(tier));
        localStorage.setItem('v32_nick_style', next);
        document.querySelectorAll('.v32-style-btn').forEach(function (x) {
          x.classList.toggle('active', next && x.classList.contains(next));
        });
        applyNickStyle();
      };
      row.appendChild(b);
    });
    card.appendChild(row);

    var buy = document.createElement('button');
    buy.type = 'button';
    buy.className = 'v32-buy-btn';
    buy.textContent = 'Купити за ' + tier + ' грн';
    buy.style.cssText =
      'margin-top:auto;padding:9px 12px;border:0;border-radius:10px;' +
      'font-weight:800;font-size:13px;color:#fff;cursor:pointer;' +
      (plus
        ? 'background:linear-gradient(90deg,#f59e0b,#10b981);'
        : 'background:linear-gradient(90deg,#0284c7,#38bdf8);');
    buy.onclick = function () {
      localStorage.setItem('v32_donate_tier', String(tier));
      var allBtns = document.querySelectorAll('button');
      for (var i = 0; i < allBtns.length; i++) {
        if ((allBtns[i].textContent || '').indexOf('Купити за 50 грн') !== -1) {
          allBtns[i].click();
          break;
        }
      }
    };
    card.appendChild(buy);
    return card;
  }

  function mountDonateMenu() {
    if (document.getElementById('v32DonateGrid')) return;
    var btns = document.querySelectorAll('button');
    var buyBtn = null;
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').indexOf('Купити за 100 грн') !== -1) {
        buyBtn = btns[i];
        break;
      }
    }
    if (!buyBtn) return;
    var cardsRow = buyBtn.parentElement && buyBtn.parentElement.parentElement;
    if (!cardsRow || !cardsRow.parentElement) return;
    var grid = document.createElement('div');
    grid.id = 'v32DonateGrid';
    grid.appendChild(buildCard(10, 'Базовий старт', 'Базові кольори та світіння нікнейму в чаті й списку учасників.', styles10, false));
    grid.appendChild(buildCard(20, 'Святковий плюс', 'Усе з 10 грн + анімовані градієнти ніка (Неон, Гірлянда, Аврора).', styles10.concat(styles20), true));
    cardsRow.insertAdjacentElement('afterend', grid);
  }

  window.addEventListener('DOMContentLoaded', function () {
    updateTopCards();
    mountDonateMenu();
    setTimeout(applyNickStyle, 450);

    var roots = document.querySelectorAll('#messagesList, #membersSidebar, .user-panel');
    var observer = new MutationObserver(function (records) {
      records.forEach(function (record) {
        if (record.type === 'characterData') {
          applyNickStyle(record.target.parentElement);
          return;
        }
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) applyNickStyle(node);
          else if (node.nodeType === 3) applyNickStyle(node.parentElement);
        });
      });
    });
    for (var i = 0; i < roots.length; i++) {
      observer.observe(roots[i], { childList: true, subtree: true, characterData: true });
    }
  });
})();