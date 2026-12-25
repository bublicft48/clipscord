(function () {
  var colors = ['#fef08a', '#e0f2fe', '#38bdf8', '#f87171', '#4ade80'];

  document.addEventListener('pointerdown', function (e) {
    if (!document.body.classList.contains('v28-winter') ||
        document.body.classList.contains('v35-no-click') || e.button !== 0) return;
    var ring = document.createElement('div');
    ring.className = 'v31-ring';
    ring.style.left = e.clientX + 'px';
    ring.style.top = e.clientY + 'px';
    document.body.appendChild(ring);
    setTimeout(function () { ring.remove(); }, 680);
    for (var i = 0; i < 8; i++) {
      var sp = document.createElement('div');
      var ang = (Math.PI * 2 * i) / 8 + (Math.random() - 0.5) * 0.35;
      var dist = 28 + Math.random() * 34;
      sp.className = 'v31-spark';
      sp.style.left = e.clientX + 'px';
      sp.style.top = e.clientY + 'px';
      sp.style.background = colors[i % colors.length];
      sp.style.setProperty('--dx', Math.round(Math.cos(ang) * dist) + 'px');
      sp.style.setProperty('--dy', Math.round(Math.sin(ang) * dist) + 'px');
      document.body.appendChild(sp);
      (function (n) { setTimeout(function () { n.remove(); }, 720); })(sp);
    }
  }, { passive: true });

  function getPhoto() {
    var v = localStorage.getItem('v31_profile_banner') || '';
    return v.indexOf('data:image/') === 0 ? v : '';
  }

  function applyBanner(card, h) { return;
    elevateProfileAvatar(card);
    var src = getPhoto();
    var old = card.querySelector('.v31-pop-banner');
    if (!src) {
      if (old) old.remove();
      return;
    }
    if (old && old.firstChild && old.firstChild.src === src) return;
    if (old) old.remove();
    if (getComputedStyle(card).position === 'static') card.style.position = 'relative';
    var wrap = document.createElement('div');
    wrap.className = 'v31-pop-banner';
    wrap.style.cssText = 'position:absolute;top:0;left:0;right:0;height:' + h + 'px;overflow:hidden;border-radius:12px 12px 0 0;pointer-events:none;z-index:0;';
    var img = document.createElement('img');
    img.src = src;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    wrap.appendChild(img);
    card.insertBefore(wrap, card.firstChild);
  }

  function elevateProfileAvatar(card) {
    var avatar = card.querySelector('.avatar');
    if (!avatar) return;
    var wrapper = avatar.parentElement;
    [wrapper, avatar].forEach(function (element) {
      if (!element) return;
      element.style.position = 'relative';
      element.style.zIndex = '4';
    });
  }

  function replaceGifField() {
    var labels = document.querySelectorAll('label, div, span');
    for (var i = 0; i < labels.length; i++) {
      var txt = (labels[i].textContent || '').trim();
      if (labels[i].children.length > 1 || (txt.indexOf('GIF-БАНЕР') === -1 && txt.indexOf('ФОТО-БАНЕР ПРОФІЛЮ') === -1)) continue;
      labels[i].textContent = 'ФОТО-БАНЕР ПРОФІЛЮ';
      var parent = labels[i].parentElement;
      if (!parent || document.getElementById('v31PhotoRow')) continue;
      var inp = parent.querySelector('input[type="text"], input:not([type])');
      if (inp) inp.style.display = 'none';

      var row = document.createElement('div');
      row.id = 'v31PhotoRow';
      row.style.cssText = 'display:flex;gap:8px;align-items:center;margin-top:6px;';

      var file = document.createElement('input');
      file.type = 'file';
      file.accept = 'image/png,image/jpeg,image/webp';
      file.style.display = 'none';
      file.onchange = function () {
        var f = file.files && file.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          var im = new Image();
          im.onload = function () {
            var scale = Math.min(1, 900 / im.width);
            var cv = document.createElement('canvas');
            cv.width = Math.round(im.width * scale);
            cv.height = Math.round(im.height * scale);
            cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
            localStorage.setItem('v31_profile_banner', cv.toDataURL('image/jpeg', 0.85));
            refreshBanners();
          };
          im.src = reader.result;
        };
        reader.readAsDataURL(f);
      };

      var pick = document.createElement('button');
      pick.type = 'button';
      pick.textContent = 'Вибрати фото банера';
      pick.style.cssText = 'padding:8px 14px;border-radius:8px;border:0;background:#5865f2;color:#fff;font-weight:700;cursor:pointer;';
      pick.onclick = function () { file.click(); };

      var del = document.createElement('button');
      del.type = 'button';
      del.textContent = 'Прибрати';
      del.style.cssText = 'padding:8px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#e2e8f0;cursor:pointer;';
      del.onclick = function () {
        localStorage.removeItem('v31_profile_banner');
        refreshBanners();
      };

      row.appendChild(file);
      row.appendChild(pick);
      row.appendChild(del);
      labels[i].insertAdjacentElement("afterend", row);
    }
  }

  function refreshBanners() {
    replaceGifField();
    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      var t = btns[i].textContent || '';
      if (t.indexOf('Редагувати профіль') !== -1) {
        var pop = btns[i].parentElement && btns[i].parentElement.parentElement;
        if (pop) applyBanner(pop, 86);
      }
      if (false && t.indexOf('Змінити аватарку') !== -1) {
        var card = btns[i].closest('form') || (btns[i].parentElement && btns[i].parentElement.parentElement);
        if (card) applyBanner(card, 96);
      }
    }
  }

  document.addEventListener('click', function () {
    setTimeout(refreshBanners, 60);
    setTimeout(refreshBanners, 240);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(refreshBanners, 300);
  });
})();
(function () {
  function hideGifInputs() {
    var inps = document.querySelectorAll('input');
    for (var i = 0; i < inps.length; i++) {
      var el = inps[i];
      if (el.type === 'file') continue;
      var v = (el.value || '').trim();
      var ph = (el.placeholder || '') + ' ' + (el.id || '') + ' ' + (el.name || '');
      if (/klipy\.com|gif.*banner|banner.*gif|GIF-БАНЕР/i.test(v + ' ' + ph)) {
        el.value = '';
        el.style.setProperty('display', 'none', 'important');
        if (el.previousElementSibling && /GIF/i.test(el.previousElementSibling.textContent || '')) {
          el.previousElementSibling.textContent = 'ФОТО-БАНЕР ПРОФІЛЮ';
        }
      }
    }
  }
  document.addEventListener('click', function () {
    setTimeout(hideGifInputs, 50);
    setTimeout(hideGifInputs, 220);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(hideGifInputs, 250);
  });
})();
(function () {
  function findAccountProfileCard(heading) {
    var scope = heading.parentElement;
    while (scope && scope !== document.body) {
      var cards = scope.querySelectorAll('.profile-preview-card');
      for (var i = 0; i < cards.length; i++) {
        var strip = cards[i].querySelector('.profile-banner');
        if (strip) return { card: cards[i], strip: strip };
      }
      scope = scope.parentElement;
    }
    return null;
  }

  function paintAccountHeader() {
    var src = localStorage.getItem('v31_profile_banner') || '';
    var hs = document.querySelectorAll('h1,h2,h3,h4,div');
    for (var i = 0; i < hs.length; i++) {
      if (hs[i].children.length > 0) continue;
      if ((hs[i].textContent || '').trim() !== 'Мій обліковий запис') continue;
      var profile = findAccountProfileCard(hs[i]);
      if (!profile) continue;
      var card = profile.card;
      var strip = profile.strip;
      elevateProfileAvatar(card);
      if (getComputedStyle(strip).position === 'static') strip.style.position = 'relative';
      strip.style.overflow = 'hidden';
      strip.style.borderRadius = '12px 12px 0 0';
      var old = strip.querySelector('.v31-acc-banner');
      if (src.indexOf('data:image/') !== 0) {
        if (old) old.remove();
        continue;
      }
      if (old && old.src === src) continue;
      if (old) old.remove();
      var img = document.createElement('img');
      img.className = 'v31-acc-banner';
      img.src = src;
      img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0;pointer-events:none;border-radius:12px 12px 0 0;';
      strip.insertBefore(img, strip.firstChild);
    }
  }
  document.addEventListener('click', function () {
    setTimeout(paintAccountHeader, 60);
    setTimeout(paintAccountHeader, 240);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(paintAccountHeader, 300);
  });
})();
(function () {
  function isOwnCard(card) {
    if (!card) return false;
    var txt = card.textContent || '';
    if (/Налаштувати ClipsBoost|Редагувати профіль/.test(txt)) return true;
    var ucName = card.querySelector('#ucName');
    var myNick = (
      (typeof currentUser !== 'undefined' && currentUser && (currentUser.nick || currentUser.displayName || currentUser.username)) ||
      (document.getElementById('miniName') && document.getElementById('miniName').textContent) ||
      ''
    ).trim().toLowerCase();
    if (ucName && myNick) {
      return (ucName.textContent || '').trim().toLowerCase() === myNick;
    }
    return false;
  }

  function fixCardLayers(card, allowLocalPhoto) {
    if (!card) return;
    var strip = card.querySelector('#ucBanner, #previewBanner, .profile-banner') || card.firstElementChild;
    if (!strip) return;
    var r = strip.getBoundingClientRect();
    if (r.height < 45 || r.height > 130) return;

    if (getComputedStyle(strip).position === 'static') strip.style.position = 'relative';
    strip.style.zIndex = '0';
    strip.style.overflow = 'hidden';
    strip.style.borderRadius = '12px 12px 0 0';

    var src = localStorage.getItem('v31_profile_banner') || '';
    var img = strip.querySelector('.v31-strip-photo');
    if (allowLocalPhoto && src.indexOf('data:image/') === 0) {
      if (!img) {
        img = document.createElement('img');
        img.className = 'v31-strip-photo';
        strip.insertBefore(img, strip.firstChild);
      }
      if (img.src !== src) img.src = src;
      img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none;z-index:0;';
    } else if (img) {
      img.remove();
    }

    for (var i = 0; i < card.children.length; i++) {
      var child = card.children[i];
      if (child === strip) continue;
      if (getComputedStyle(child).position === 'static') child.style.position = 'relative';
      child.style.zIndex = '4';
    }
    var avas = card.querySelectorAll('.avatar, #ucAvatar, #previewAva, #bigAvatar');
    for (var a = 0; a < avas.length; a++) {
      if (getComputedStyle(avas[a]).position === 'static') avas[a].style.position = 'relative';
      avas[a].style.zIndex = '5';
    }
  }

  function syncBothBanners() {
    var oldB = document.querySelectorAll('.v31-pop-banner, .v31-acc-banner');
    for (var k = 0; k < oldB.length; k++) oldB[k].remove();

    var uc = document.getElementById('userCardModal');
    if (uc && getComputedStyle(uc).display !== 'none') {
      var ucInner = document.getElementById('ucBanner')?.parentElement;
      fixCardLayers(ucInner, isOwnCard(ucInner));
    }

    var btns = document.querySelectorAll('button');
    for (var i = 0; i < btns.length; i++) {
      if ((btns[i].textContent || '').indexOf('Редагувати профіль') !== -1) {
        var pop = btns[i].parentElement && btns[i].parentElement.parentElement;
        fixCardLayers(pop, isOwnCard(pop));
      }
    }

    var hs = document.querySelectorAll('h1,h2,h3,h4,div');
    for (var j = 0; j < hs.length; j++) {
      if (hs[j].children.length === 0 && (hs[j].textContent || '').trim() === 'Мій обліковий запис') {
        fixCardLayers(hs[j].nextElementSibling, true);
        break;
      }
    }
  }

  document.addEventListener('click', function () {
    setTimeout(syncBothBanners, 40);
  });
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(syncBothBanners, 200);
    setTimeout(syncBothBanners, 600);
  });
})();