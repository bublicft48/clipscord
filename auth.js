const { initializeApp } = require('firebase/app');
const { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } = require('firebase/auth');
const { getDatabase, ref, set, get, update, onValue, onDisconnect, push } = require('firebase/database');

const fs = require('fs');
const path = require('path');
const SESSION_FILE = path.join(process.env.APPDATA || '.', 'clipscord_session.json');

function saveRememberedSession(uidKey) {
  try {
    if (uidKey) fs.writeFileSync(SESSION_FILE, JSON.stringify({ uid: uidKey }), 'utf8');
    else if (fs.existsSync(SESSION_FILE)) fs.unlinkSync(SESSION_FILE);
  } catch (e) {}
}

function loadRememberedSession() {
  try {
    if (fs.existsSync(SESSION_FILE)) {
      return JSON.parse(fs.readFileSync(SESSION_FILE, 'utf8')).uid || null;
    }
  } catch (e) {}
  return null;
}


const firebaseConfig = {
  apiKey: "AIzaSyCTrJu30IU6nICzH10e5nbnFAFixH4ZCyM",
  authDomain: "clipscord" + ".firebaseapp.com",
  databaseURL: ["https://", "clipscord-default-rtdb", ".europe-west1.firebasedatabase.app"].join(""),
  projectId: "clipscord",
  storageBucket: "clipscord.firebasestorage.app",
  messagingSenderId: "439603778256",
  appId: "1:439603778256:web:c2d13ae377865aabf0c4d5"
};

const fbApp = initializeApp(firebaseConfig);
const auth = getAuth(fbApp);
const db = getDatabase(fbApp);

let isRegisterMode = false;
let currentUser = null;
let allUsersCache = {};
let friendsTab = 'online';
let activeDmPartner = null;
let detectedGameTitle = '';

function loginToEmail(login) {
  return encodeURIComponent(login.trim().toLowerCase()).replace(/%/g, '_') + '@clipscord.app';
}

function toggleAuthMode() {
  isRegisterMode = !isRegisterMode;
  document.getElementById('authTitle').innerText = isRegisterMode ? 'Створити обліковий запис' : 'З поверненням!';
  document.getElementById('authSub').innerText = isRegisterMode ? 'Ваш акаунт збережеться в хмарі назавжди' : 'Увійдіть у свій хмарний акаунт Clipscord';
  document.getElementById('authSubmitBtn').innerText = isRegisterMode ? 'Зареєструватися' : 'Увійти';
  document.getElementById('authSwitchText').innerText = isRegisterMode ? 'Вже маєш акаунт?' : 'Потрібен обліковий запис?';
  document.getElementById('authSwitchLink').innerText = isRegisterMode ? 'Увійти' : 'Зареєструватися';
}

async function submitAuth() {
  const login = document.getElementById('authLoginInput').value.trim();
  const pass = document.getElementById('authPassInput').value.trim();
  if (!login || pass.length < 6) return alert('Введи нікнейм та пароль (мінімум 6 символів)!');

  const btn = document.getElementById('authSubmitBtn');
  btn.disabled = true; btn.innerText = 'Зачекайте...';
  const uidKey = login.toLowerCase().replace(/[.#$\[\]]/g, '_');
  const email = loginToEmail(login);

  try {
    if (isRegisterMode) {
      const snap = await get(ref(db, 'users/' + uidKey));
      if (snap.exists()) throw new Error('Цей нікнейм уже зайнятий!');
      await createUserWithEmailAndPassword(auth, email, pass);
      const regDate = new Date().toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });
      const profile = {
        uid: uidKey, login, nick: login, statusText: 'У мережі', presence: 'online',
        bio: '', bannerColor: '#5865f2', avatar: null, regDate, game: '',
        friends: {}, incomingRequests: {}, outgoingRequests: {}, servers: {}, activeServerId: null
      };
      await set(ref(db, 'users/' + uidKey), profile);
    } else {
      await signInWithEmailAndPassword(auth, email, pass);
    }

    if (document.getElementById('rememberMeCheck').checked) {
      saveRememberedSession(uidKey);
    } else {
      saveRememberedSession(null);
    }
    await bootCloudSession(uidKey);
  } catch (e) {
    alert('Помилка: ' + e.message);
    btn.disabled = false;
    btn.innerText = isRegisterMode ? 'Зареєструватися' : 'Увійти';
  }
}

async function bootCloudSession(uidKey) {
  const snap = await get(ref(db, 'users/' + uidKey));
  if (!snap.exists()) {
    document.getElementById('splashScreen').style.display = 'none';
    document.getElementById('authScreen').style.display = 'flex';
    return;
  }
  currentUser = snap.val();
  currentUser.friends = currentUser.friends || {};
  currentUser.incomingRequests = currentUser.incomingRequests || {};
  currentUser.outgoingRequests = currentUser.outgoingRequests || {};
  currentUser.servers = currentUser.servers || {};

  const myRef = ref(db, 'users/' + uidKey);
  await update(myRef, { presence: currentUser.presence === 'offline' ? 'online' : (currentUser.presence || 'online') });
  onDisconnect(ref(db, 'users/' + uidKey + '/presence')).set('offline');
  onDisconnect(ref(db, 'users/' + uidKey + '/game')).set('');

  onValue(ref(db, 'users'), (snapshot) => {
    allUsersCache = snapshot.val() || {};
    if (allUsersCache[uidKey]) {
      currentUser = {
        ...allUsersCache[uidKey],
        friends: allUsersCache[uidKey].friends || {},
        incomingRequests: allUsersCache[uidKey].incomingRequests || {},
        outgoingRequests: allUsersCache[uidKey].outgoingRequests || {},
        servers: allUsersCache[uidKey].servers || {}
      };
      applyMyProfileUI();
      renderServersBar();
      renderFriendsUI();
      listenForDmNotifications();

    }
  });

  document.getElementById('splashScreen').style.display = 'none';
  document.getElementById('authScreen').style.display = 'none';
  document.getElementById('appShell').style.display = 'flex';
  initAppAfterLogin();
}
async function logoutAccount() {
  if (currentUser) await update(ref(db, 'users/' + currentUser.uid), { presence: 'offline', game: '' }).catch(() => {});
  await signOut(auth).catch(() => {});
  saveRememberedSession(null);
  location.reload();
}

function toggleStatusMenu() {
  const m = document.getElementById('statusPickerMenu');
  m.style.display = m.style.display === 'none' ? 'block' : 'none';
}

async function setPresenceState(state) {
  document.getElementById('statusPickerMenu').style.display = 'none';
  if (!currentUser) return;
  await update(ref(db, 'users/' + currentUser.uid), { presence: state });
}

function applyMyProfileUI() {
  if (!currentUser) return;
  document.getElementById('displayName').innerText = currentUser.nick;
  document.getElementById('cardName').innerText = currentUser.nick;
  const sub = currentUser.game ? `🎮 Грає в ${currentUser.game}` : (currentUser.statusText || 'У мережі');
  document.getElementById('customStatusDisplay').innerText = sub;

  const dot = document.getElementById('miniStatusDot');
  dot.className = 'status-dot ' + (currentUser.presence || 'online');

  const html = currentUser.avatar ? `<img src="${currentUser.avatar}">` : currentUser.nick[0].toUpperCase();
  ['miniAvatar', 'bigAvatar', 'previewAva'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  });
  document.getElementById('previewNick').innerText = currentUser.nick;
  document.getElementById('regDateLabel').innerText = currentUser.regDate || 'Нещодавно';
  document.getElementById('previewBanner').style.background = currentUser.bannerColor || '#5865f2';
}

function switchFriendsTab(tab) {
  friendsTab = tab;
  ['online', 'all', 'pending', 'add'].forEach(t => {
    const el = document.getElementById('ftab-' + t);
    if (el) el.classList.toggle('active', t === tab);
  });
  document.getElementById('addFriendBox').style.display = tab === 'add' ? 'flex' : 'none';
  renderFriendsUI();
}

async function sendFriendRequest() {
  const inp = document.getElementById('addFriendInput');
  const targetRaw = inp.value.trim();
  if (!targetRaw) return;
  const targetUid = targetRaw.toLowerCase().replace(/[.#$\[\]]/g, '_');
  if (targetUid === currentUser.uid) return alert('Не можна додати самого себе!');
  if (!allUsersCache[targetUid]) return alert('Користувача з таким нікнеймом не знайдено в хмарі!');
  if (currentUser.friends[targetUid]) return alert('Цей користувач уже у вас в друзях!');

  await update(ref(db, `users/${targetUid}/incomingRequests`), { [currentUser.uid]: true });
  await update(ref(db, `users/${currentUser.uid}/outgoingRequests`), { [targetUid]: true });
  inp.value = '';
  alert(`Запит у друзі надіслано користувачу ${allUsersCache[targetUid].nick}!`);
}

async function acceptFriendRequest(fromUid) {
  await update(ref(db, `users/${currentUser.uid}/friends`), { [fromUid]: true });
  await update(ref(db, `users/${fromUid}/friends`), { [currentUser.uid]: true });
  await update(ref(db, `users/${currentUser.uid}/incomingRequests`), { [fromUid]: null });
  await update(ref(db, `users/${fromUid}/outgoingRequests`), { [currentUser.uid]: null });
}

async function declineFriendRequest(otherUid) {
  await update(ref(db, `users/${currentUser.uid}/incomingRequests`), { [otherUid]: null });
  await update(ref(db, `users/${currentUser.uid}/outgoingRequests`), { [otherUid]: null });
  await update(ref(db, `users/${otherUid}/incomingRequests`), { [currentUser.uid]: null });
  await update(ref(db, `users/${otherUid}/outgoingRequests`), { [currentUser.uid]: null });
}

async function removeFriend(friendUid) {
  if (!confirm('Видалити друга зі списку?')) return;
  await update(ref(db, `users/${currentUser.uid}/friends`), { [friendUid]: null });
  await update(ref(db, `users/${friendUid}/friends`), { [currentUser.uid]: null });
}

function openUserCard(uid) {
  const u = allUsersCache[uid];
  if (!u) return;
  document.getElementById('ucBanner').style.background = u.bannerColor || '#5865f2';
  document.getElementById('ucAvatar').innerHTML = u.avatar ? `<img src="${u.avatar}">` : u.nick[0].toUpperCase();
  document.getElementById('ucNick').innerText = u.nick;
  document.getElementById('ucStatus').innerText = u.game ? `🎮 Грає в ${u.game}` : (u.statusText || 'У мережі');
  document.getElementById('ucBio').innerText = u.bio || 'Користувач ще не додав опис.';
  document.getElementById('ucRegDate').innerText = u.regDate || 'Невідомо';
  document.getElementById('userCardModal').style.display = 'flex';
}
function closeUserCardModal() { document.getElementById('userCardModal').style.display = 'none'; }

function renderFriendsUI() {
  if (!currentUser) return;
  const friendUids = Object.keys(currentUser.friends || {});
  const incUids = Object.keys(currentUser.incomingRequests || {});
  const outUids = Object.keys(currentUser.outgoingRequests || {});

  const badge = document.getElementById('pendingBadge');
  badge.style.display = incUids.length > 0 ? 'inline-block' : 'none';
  badge.innerText = incUids.length;

  const dmBox = document.getElementById('dmFriendsList');
  if (friendUids.length === 0) {
    dmBox.innerHTML = '<div style="font-size:12px;color:var(--text-muted);padding:8px;">Поки немає друзів</div>';
  } else {
    dmBox.innerHTML = friendUids.map(uid => {
      const u = allUsersCache[uid] || { nick: uid, presence: 'offline', statusText: '' };
      const pState = u.presence || 'offline';
      const ava = u.avatar ? `<img src="${u.avatar}">` : u.nick[0].toUpperCase();
      const sub = u.game ? `🎮 ${u.game}` : (pState === 'offline' ? 'Не в мережі' : (u.statusText || 'У мережі'));
      const active = activeDmPartner === uid ? 'active' : '';
      return `<div class="channel ${active}" onclick="openDirectChat('${uid}')" style="justify-content:flex-start;gap:8px;">
        <div class="ava-wrap">
          <div class="avatar" style="width:28px;height:28px;font-size:12px;">${ava}</div>
          <span class="status-dot ${pState}"></span>
        </div>
        <div style="overflow:hidden;">
          <div style="font-size:13px;font-weight:600;">${u.nick}</div>
          <div style="font-size:10px;color:var(--text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${sub}</div>
        </div>
      </div>`;
    }).join('');
  }

  const box = document.getElementById('friendsListContainer');
  const hdr = document.getElementById('friendsListHeader');

  if (friendsTab === 'pending') {
    hdr.innerText = `ОЧІКУЮТЬ — ${incUids.length + outUids.length}`;
    let html = '';
    incUids.forEach(uid => {
      const u = allUsersCache[uid] || { nick: uid };
      html += `<div class="friend-row"><div><b>${u.nick}</b> <span style="font-size:12px;color:#23a559;">(Вхідний запит)</span></div>
        <div style="display:flex;gap:6px;"><button class="mini-btn" onclick="acceptFriendRequest('${uid}')" title="Прийняти">✅</button><button class="mini-btn" onclick="declineFriendRequest('${uid}')" title="Відхилити">❌</button></div></div>`;
    });
    outUids.forEach(uid => {
      const u = allUsersCache[uid] || { nick: uid };
      html += `<div class="friend-row"><div><b>${u.nick}</b> <span style="font-size:12px;color:var(--text-muted);">(Вихідний запит)</span></div>
        <button class="mini-btn" onclick="declineFriendRequest('${uid}')" title="Скасувати">❌</button></div>`;
    });
    box.innerHTML = html || '<div class="sys-msg">Немає активних запитів у друзі.</div>';
    return;
  }

  const filtered = friendUids.filter(uid => {
    const u = allUsersCache[uid];
    if (friendsTab === 'online') return u && u.presence && u.presence !== 'offline';
    return true;
  });

  hdr.innerText = (friendsTab === 'online' ? 'У МЕРЕЖІ — ' : 'УСІ ДРУЗІ — ') + filtered.length;
  if (filtered.length === 0) {
    box.innerHTML = '<div class="sys-msg">Тут поки порожньо. Натисніть «Додати в друзі» зверху!</div>';
    return;
  }

  box.innerHTML = filtered.map(uid => {
    const u = allUsersCache[uid] || { nick: uid, presence: 'offline', statusText: '' };
    const pState = u.presence || 'offline';
    const ava = u.avatar ? `<img src="${u.avatar}">` : u.nick[0].toUpperCase();
    const sub = u.game ? `🎮 Грає в ${u.game}` : (pState === 'offline' ? 'Не в мережі' : (u.statusText || 'У мережі'));
    return `<div class="friend-row">
      <div style="display:flex;align-items:center;gap:10px;cursor:pointer;" onclick="openUserCard('${uid}')">
        <div class="ava-wrap"><div class="avatar">${ava}</div><span class="status-dot ${pState}"></span></div>
        <div><div style="font-weight:600;">${u.nick}</div><div style="font-size:12px;color:var(--text-sub);">${sub}</div></div>
      </div>
      <div style="display:flex;gap:6px;">
        <button class="mini-btn" onclick="openDirectChat('${uid}')" title="Написати">💬</button>
        <button class="mini-btn" onclick="removeFriend('${uid}')" title="Видалити">🗑️</button>
      </div>
    </div>`;
  }).join('');
}
let dmNotifInitialized = {};

function listenForDmNotifications() {
  if (!currentUser) return;
  Object.keys(currentUser.friends || {}).forEach(friendUid => {
    if (dmNotifInitialized[friendUid]) return;
    dmNotifInitialized[friendUid] = true;
    const dmId = 'dm_' + [currentUser.uid, friendUid].sort().join('_');
    let firstLoad = true;
    onValue(ref(db, `chats/${dmId}/messages`), (snap) => {
      if (typeof window.updateUnreadForChat === 'function') {
        window.updateUnreadForChat(`chats/${dmId}`, Object.entries(snap.val() || {}));
      }
      if (firstLoad) { firstLoad = false; return; }
      const msgs = snap.val();
      if (!msgs) return;
      const lastMsg = Object.values(msgs).pop();
      if (!lastMsg || lastMsg.uid === currentUser.uid) return;
      if (currentUser.presence === 'dnd') return;
      if (document.hasFocus() && activeDmPartner === friendUid) return;

      playMessagePing();
      const notif = new Notification(lastMsg.author, {
        body: lastMsg.text || '📷 Надіслав(ла) фото',
        icon: 'icon.ico'
      });
      notif.onclick = () => {
        ipcRenderer.send('focus-main-window');
        openDirectChat(friendUid);
      };
    });
  });
}

function playMessagePing() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.18);
    osc.start(); osc.stop(ctx.currentTime + 0.18);
  } catch (e) {}
}
