const base = 'https://www.gstatic.com' + '/firebasejs/10.12.2/';
const [{ initializeApp }, { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut }, { getDatabase, ref, set, get, update, onValue, onDisconnect, push }] = await Promise.all([
  import(base + 'firebase-app.js'),
  import(base + 'firebase-auth.js'),
  import(base + 'firebase-database.js')
]);

window.__FB_WEB__ = {
  initializeApp, getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut,
  getDatabase, ref, set, get, update, onValue, onDisconnect, push
};
window.dispatchEvent(new Event('fb-web-ready'));