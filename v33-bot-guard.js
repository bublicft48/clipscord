(function () {
  var ns = 'http://w3.org';
  const svg =
    '<svg class="clipsbot-avatar-svg" width="100%" height="100%" viewBox="0 0 48 48" xmlns="' + ns + '" aria-hidden="true">' +
    '<path d="M24 4v5" stroke="#c7d2fe" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="24" cy="4" r="2.5" fill="#22d3ee"/>' +
    '<rect x="5" y="10" width="38" height="33" rx="12" fill="#5865f2"/>' +
    '<rect x="9" y="14" width="30" height="25" rx="9" fill="#242a66"/>' +
    '<circle cx="18" cy="25" r="3.2" fill="#67e8f9"/>' +
    '<circle cx="30" cy="25" r="3.2" fill="#67e8f9"/>' +
    '<path d="M17 33c3.5 3 10.5 3 14 0" fill="none" stroke="#e0e7ff" stroke-width="2.5" stroke-linecap="round"/>' +
    '<path d="M5 22H2m44 0h-3" stroke="#a5b4fc" stroke-width="3" stroke-linecap="round"/>' +
    '</svg>';

  window.CLIPSCORD_BOT_AVATAR_SVG = svg;
  window.getClipsBotAvatarMarkup = function () { return svg; };
  window.getClipsBotAvatarSrc = function () {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };
  const playerCover = document.getElementById('v14Cover');
  if (playerCover) playerCover.src = window.getClipsBotAvatarSrc();

  function isPlayerOpen() {
    var box = document.getElementById('clipsBotPlayerBox');
    return !!(box && getComputedStyle(box).display !== 'none' && box.getBoundingClientRect().height > 24);
  }

  function getMyNick() {
    if (typeof currentUser !== 'undefined' && currentUser) {
      return (currentUser.displayName || currentUser.username || currentUser.nick || '').trim();
    }
    return '';
  }

  function findStageTile(nick) {
    if (!nick) return null;
    var nodes = document.querySelectorAll('span, div');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length > 0 || (el.textContent || '').trim() !== nick) continue;
      var r0 = el.getBoundingClientRect();
      if (r0.left < 270 || r0.width === 0) continue;
      if (el.closest('#messagesList, #settingsModal, #clipsBotPlayerBox, #v33BotStageTile')) continue;
      var card = el.parentElement;
      for (var d = 0; d < 4 && card && card.parentElement; d++) {
        var r = card.getBoundingClientRect();
        if (r.width >= 140 && r.height >= 100 && r.left >= 260) {
          return card;
        }
        card = card.parentElement;
      }
    }
    return null;
  }

  function syncBotPresence() {
    var active = isPlayerOpen();
    var stage = document.getElementById('v33BotStageTile');
    var sideRow = document.getElementById('v33BotVoiceRow');

    if (!active) {
      if (stage) stage.remove();
      if (sideRow) sideRow.remove();
      return;
    }

    var nick = getMyNick();

    var userTile = findStageTile(nick);
    if (userTile && userTile.parentElement) {
      var grid = userTile.parentElement;
      if (!stage) {
        var tr = userTile.getBoundingClientRect();
        stage = document.createElement('div');
        stage.id = 'v33BotStageTile';
        stage.dataset.uid = 'clipsbot_music';
        stage.style.cssText =
          'position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;' +
          'width:' + Math.round(tr.width) + 'px;height:' + Math.round(tr.height) + 'px;' +
          'border-radius:14px;background:#181b26;border:1px solid rgba(88,101,242,0.5);box-sizing:border-box;flex-shrink:0;animation:none;transition:none;';
        stage.innerHTML =
          '<div style="width:64px;height:64px;border-radius:50%;overflow:hidden;border:2px solid #5865f2;">' + svg + '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#f8fafc;">' +
            '<span>сліпсбот</span>' +
            '<span style="font-size:10px;font-weight:800;padding:1px 5px;border-radius:4px;background:#5865f2;color:#fff;">BOT</span>' +
          '</div>';
      }
      if (stage.parentElement !== grid) {
        grid.appendChild(stage);
      }
    } else if (stage) {
      stage.remove();
    }

    var vc = document.getElementById('voiceChannelsContainer');
    if (vc && nick) {
      var hasNative = false;
      var els = vc.querySelectorAll('span, div');
      for (var i = 0; i < els.length; i++) {
        if (!els[i].closest('#v33BotVoiceRow') && els[i].children.length === 0 && /^clipsbot/i.test((els[i].textContent || '').trim())) {
          hasNative = true;
          var pr = els[i].parentElement;
          if (pr) {
            var sibs = pr.querySelectorAll('div, span');
            for (var s = 0; s < sibs.length; s++) {
              var av = sibs[s];
              if (av === els[i] || av.dataset.v33Ava === '1' || av.classList.contains('v29-santa-hat')) continue;
              var ar = av.getBoundingClientRect();
              if (ar.width >= 16 && ar.width <= 38 && Math.abs(ar.width - ar.height) <= 6) {
                av.innerHTML = svg;
                av.style.background = 'transparent';
                av.dataset.v33Ava = '1';
                break;
              }
            }
          }
        }
      }
      if (hasNative) {
        if (sideRow) sideRow.remove();
      } else if (!sideRow || !vc.contains(sideRow)) {
        for (var j = 0; j < els.length; j++) {
          if (els[j].children.length === 0 && (els[j].textContent || '').trim() === nick) {
            var host = els[j].parentElement;
            while (host && host.parentElement && host.parentElement !== vc && getComputedStyle(host.parentElement).flexDirection === 'row') {
              host = host.parentElement;
            }
            if (host && host.parentElement) {
              if (!sideRow) {
                sideRow = document.createElement('div');
                sideRow.id = 'v33BotVoiceRow';
                sideRow.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;box-sizing:border-box;padding:4px 8px 4px 22px;font-size:13px;color:#e2e8f0;animation:none;transition:none;';
                sideRow.innerHTML =
                  '<span style="width:22px;height:22px;border-radius:50%;overflow:hidden;display:inline-flex;flex-shrink:0;">' + svg + '</span>' +
                  '<span style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">сліпсбот</span>' +
                  '<span style="font-size:10px;font-weight:800;padding:1px 5px;border-radius:4px;background:#5865f2;color:#fff;flex-shrink:0;">BOT</span>';
              }
              host.insertAdjacentElement('afterend', sideRow);
            }
            break;
          }
        }
      }
    }
  }

  var queued = false;
  function scheduleSync() {
    if (queued) return;
    queued = true;
    queueMicrotask(function () {
      queued = false;
      syncBotPresence();
    });
  }

  function startObserver() {
    syncBotPresence();
    var vc = document.getElementById('voiceChannelsContainer');
    if (vc) {
      new MutationObserver(scheduleSync).observe(vc, { childList: true, subtree: true });
    }
    var box = document.getElementById('clipsBotPlayerBox');
    if (box) {
      new MutationObserver(scheduleSync).observe(box, { attributes: true, attributeFilter: ['style', 'class'] });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startObserver);
  else startObserver();
  document.addEventListener('click', function () { setTimeout(scheduleSync, 60); });
})();