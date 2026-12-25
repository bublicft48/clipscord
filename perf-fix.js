(function () {
  const maxId = setInterval(() => {}, 60000);
  for (let i = 1; i <= maxId; i++) {
    if (typeof voiceTimerInterval === 'undefined' || i !== voiceTimerInterval) clearInterval(i);
  }
  setInterval(() => {
    if (document.hidden) return;
    if (typeof currentUser !== 'undefined' && currentUser && typeof refreshVoiceVisuals === 'function') {
      refreshVoiceVisuals();
    }
  }, 2000);
})();