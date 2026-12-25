(function () {
  async function grantOwnerTurbo() {
    if (typeof currentUser === 'undefined' || !currentUser) return false;
    const id = (currentUser.uid || '').toLowerCase();
    const nk = (currentUser.nick || '').toLowerCase();
    if (id !== 'cl1pse' && nk !== 'cl1pse') return true;
    if (currentUser.boostTier !== 'turbo') {
      const patch = { boostTier: 'turbo', boostSince: currentUser.boostSince || Date.now() };
      await update(ref(db, 'users/' + currentUser.uid), patch).catch(() => {});
      Object.assign(currentUser, patch);
      if (typeof applyMyProfileUI === 'function') applyMyProfileUI();
    }
    return true;
  }
  const wait = setInterval(async () => {
    if (await grantOwnerTurbo()) clearInterval(wait);
  }, 600);
})();