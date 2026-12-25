(function () {
  function isMobileWidth() {
    return window.innerWidth <= 860;
  }

  function closeMobileDrawers() {
    document.body.classList.remove('v56-drawer-open');
    var bd = document.getElementById('v56MobBackdrop');
    if (bd) bd.classList.remove('open');
    var ms = document.getElementById('membersSidebar');
    if (ms && isMobileWidth()) {
      ms.classList.remove('mob-members-open');
      ms.style.setProperty('display', 'none', 'important');
    }
  }

  function openMobileDrawer() {
    var ms = document.getElementById('membersSidebar');
    if (ms && isMobileWidth()) {
      ms.classList.remove('mob-members-open');
      ms.style.setProperty('display', 'none', 'important');
    }
    document.body.classList.add('v56-drawer-open');
    var bd = document.getElementById('v56MobBackdrop');
    if (bd) bd.classList.add('open');
  }

  function toggleMobileDrawer() {
    if (document.body.classList.contains('v56-drawer-open')) closeMobileDrawers();
    else openMobileDrawer();
  }

  function mountMobileControls() {
    var tb = document.querySelector('.top-bar');
    if (tb && !document.getElementById('v56MobMenuBtn')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'v56MobMenuBtn';
      btn.title = 'Меню каналів і серверів';
      btn.textContent = '☰';
      btn.onclick = function (e) {
        e.stopPropagation();
        toggleMobileDrawer();
      };
      tb.insertBefore(btn, tb.firstChild);
    }

    if (!document.getElementById('v56MobBackdrop')) {
      var bd = document.createElement('div');
      bd.id = 'v56MobBackdrop';
      bd.onclick = closeMobileDrawers;
      document.body.appendChild(bd);
    }

    var ms = document.getElementById('membersSidebar');
    if (ms && !document.getElementById('v56MobCloseMembers')) {
      var closeMs = document.createElement('button');
      closeMs.type = 'button';
      closeMs.id = 'v56MobCloseMembers';
      closeMs.textContent = '✕ Закрити список';
      closeMs.style.cssText = 'margin:0 0 8px 0;padding:7px 10px;border:0;border-radius:8px;background:#2b2d31;color:#fff;font-size:12px;font-weight:800;cursor:pointer;';
      closeMs.onclick = function () {
        ms.classList.remove('mob-members-open');
        ms.style.setProperty('display', 'none', 'important');
        var bd2 = document.getElementById('v56MobBackdrop');
        if (bd2) bd2.classList.remove('open');
      };
      ms.insertBefore(closeMs, ms.firstChild);
    }

    var scrBtn = document.getElementById('screenBtn');
    if (scrBtn && (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function')) {
      scrBtn.style.display = 'none';
    }
  }

  document.addEventListener('click', function (e) {
    if (!isMobileWidth()) return;
    var target = e.target;
    if (!target || !target.closest) return;

    if (target.closest('#mobMembersBtn, #v18MembersToggle')) {
      setTimeout(function () {
        var ms = document.getElementById('membersSidebar');
        var bd = document.getElementById('v56MobBackdrop');
        if (!ms) return;
        var open = ms.classList.contains('mob-members-open') || getComputedStyle(ms).display !== 'none';
        if (open) {
          document.body.classList.remove('v56-drawer-open');
          if (bd) bd.classList.add('open');
        } else if (bd) {
          bd.classList.remove('open');
        }
      }, 30);
      return;
    }

    if (target.closest('#textChannelsContainer .channel, #voiceChannelsContainer .channel, #dmFriendsList .channel, #nav-friends, #nav-bots, #nav-boost, #v46ShopNavBtn, .sidebar .mini-btn')) {
      setTimeout(closeMobileDrawers, 60);
    }
  }, true);

  var touchStartX = 0;
  var touchStartY = 0;
  document.addEventListener('touchstart', function (e) {
    if (!e.touches || !e.touches.length) return;
    var t = e.touches.item(0);
    touchStartX = t.clientX;
    touchStartY = t.clientY;
  }, { passive: true });

  document.addEventListener('touchend', function (e) {
    if (!isMobileWidth() || !e.changedTouches || !e.changedTouches.length) return;
    var t = e.changedTouches.item(0);
    var dx = t.clientX - touchStartX;
    var dy = Math.abs(t.clientY - touchStartY);
    if (dy > 55) return;
    if (touchStartX < 28 && dx > 65) openMobileDrawer();
    else if (dx < -65 && document.body.classList.contains('v56-drawer-open')) closeMobileDrawers();
  }, { passive: true });

  window.v56CloseMobileDrawers = closeMobileDrawers;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountMobileControls);
  else mountMobileControls();
  setInterval(mountMobileControls, 1000);
})();