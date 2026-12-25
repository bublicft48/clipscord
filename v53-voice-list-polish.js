(function () {
  function injectCss() {
    if (document.getElementById('v53VoiceListCss')) return;
    var st = document.createElement('style');
    st.id = 'v53VoiceListCss';
    st.textContent =
      '#voiceChannelsContainer .voice-sub-user {' +
        'display: flex !important;' +
        'align-items: center !important;' +
        'gap: 6px !important;' +
      '}' +
      '#voiceChannelsContainer .voice-sub-user svg {' +
        'flex-shrink: 0 !important;' +
        'width: 14px !important;' +
        'height: 14px !important;' +
      '}' +
      '#rcard_clipsbot_music, .user-card[data-uid="clipsbot_music"] {' +
        'cursor: pointer !important;' +
        'height: auto !important;' +
        'min-height: 180px !important;' +
        'max-height: 280px !important;' +
        'align-self: center !important;' +
      '}' +
      '.user-card.v53-card-focus {' +
        'position: fixed !important;' +
        'margin: 0 !important;' +
        'max-width: none !important;' +
        'max-height: none !important;' +
        'box-sizing: border-box !important;' +
        'z-index: 9410 !important;' +
        'border-radius: 14px !important;' +
      '}' +
      '#clipsBotPlayerBox {' +
        'width: 100% !important;' +
        'max-width: 100% !important;' +
        'box-sizing: border-box !important;' +
        'overflow: hidden !important;' +
        'padding: 10px !important;' +
      '}' +
      '#clipsBotPlayerBox img {' +
        'width: 40px !important;' +
        'height: 40px !important;' +
        'min-width: 40px !important;' +
        'border-radius: 8px !important;' +
        'object-fit: cover !important;' +
        'flex-shrink: 0 !important;' +
      '}' +
      '#clipsBotPlayerBox input[type="range"] {' +
        'width: 100% !important;' +
        'max-width: 100% !important;' +
        'box-sizing: border-box !important;' +
      '}';
    document.head.appendChild(st);
  }

  function replaceBotText(rootEl) {
    if (!rootEl) return;
    var walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    var node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && node.nodeValue.indexOf('clipsbot_music') !== -1) {
        node.nodeValue = node.nodeValue.replace(/clipsbot_music/g, 'сліпсбот');
      }
    }
  }

  function dedupMicIconsInRow(row) {
    var svgs = Array.from(row.querySelectorAll('svg'));
    if (svgs.length <= 1) return;
    var micSvgs = [];
    var deafSvgs = [];
    svgs.forEach(function (svg) {
      var html = (svg.innerHTML || '').replace(/\s+/g, '');
      if (/headphones|318v-6a9|a99001180/i.test(html)) {
        deafSvgs.push(svg);
      } else if (/M121a33|v7a33|M1910v2|mic/i.test(html) || svg.parentElement !== row) {
        micSvgs.push(svg);
      }
    });
    if (micSvgs.length > 1) {
      micSvgs.slice(1).forEach(function (dup) { dup.remove(); });
    }
    if (deafSvgs.length > 1) {
      deafSvgs.slice(1).forEach(function (dup) { dup.remove(); });
    }
  }

  function fitCard(card) {
    if (!card || !card.classList.contains('v53-card-focus')) return;
    var host = card.parentElement;
    var r = host ? host.getBoundingClientRect() : null;
    var left = r && r.left > 0 ? Math.round(r.left) + 12 : 324;
    var top = r && r.top > 40 ? Math.round(r.top) + 10 : 88;
    var right = r && r.right > left + 120 ? Math.round(window.innerWidth - r.right) + 12 : 16;
    var bottom = 92;
    card.style.setProperty('left', left + 'px', 'important');
    card.style.setProperty('top', top + 'px', 'important');
    card.style.setProperty('width', Math.max(240, window.innerWidth - left - right) + 'px', 'important');
    card.style.setProperty('height', Math.max(180, window.innerHeight - top - bottom) + 'px', 'important');
  }

  function clearFocus(card) {
    if (!card) return;
    card.classList.remove('v53-card-focus');
    card.style.removeProperty('left');
    card.style.removeProperty('top');
    card.style.removeProperty('width');
    card.style.removeProperty('height');
  }

  function cleanAll() {
    injectCss();
    var container = document.getElementById('voiceChannelsContainer');
    if (container) {
      container.querySelectorAll('.voice-sub-user').forEach(function (row) {
        replaceBotText(row);
        dedupMicIconsInRow(row);
      });
    }
    var botCard = document.getElementById('rcard_clipsbot_music') || document.querySelector('.user-card[data-uid="clipsbot_music"]');
    if (botCard) {
      botCard.dataset.uid = 'clipsbot_music';
      replaceBotText(botCard);
    }
  }

  document.addEventListener('click', function (e) {
    var botCard = e.target.closest && e.target.closest('#rcard_clipsbot_music, .user-card[data-uid="clipsbot_music"]');
    if (botCard && !e.target.closest('button, input, select')) {
      injectCss();
      if (botCard.classList.contains('v53-card-focus')) {
        clearFocus(botCard);
      } else {
        botCard.classList.add('v53-card-focus');
        fitCard(botCard);
      }
    }
    cleanAll();
    requestAnimationFrame(cleanAll);
  }, true);

  window.addEventListener('resize', function () {
    document.querySelectorAll('.user-card.v53-card-focus').forEach(fitCard);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      document.querySelectorAll('.user-card.v53-card-focus').forEach(clearFocus);
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', cleanAll);
  else cleanAll();
  setInterval(function () {
    if (!document.hidden) cleanAll();
  }, 250);
})();