let activeServerData = null;
let currentChannel = null;
let activeChatPath = null;
let chatUnsubscribe = null;
let typingUnsubscribe = null;
let serverUnsubscribe = null;
let typingTimeout = null;
let typingPublishTimeout = null;
let typingDisplayTimeout = null;
let typingLastSentAt = 0;
let typingLastInputAt = 0;
let typingPath = '';
let replyingToMsg = null;
let pendingChannelType = 'text';
let editingOldChannelName = null;

function playSound(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(type === 'join' ? 440 : 520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(type === 'join' ? 660 : 320, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
    osc.start(); osc.stop(ctx.currentTime + 0.15);
  } catch (e) {}
}

function openSettings() {
  document.getElementById('nickInput').value = currentUser.nick;
  document.getElementById('statusInput').value = currentUser.statusText || '';
  document.getElementById('bioInput').value = currentUser.bio || '';
  document.getElementById('bannerColorInput').value = currentUser.bannerColor || '#5865f2';
  populateMediaDevices();
  document.getElementById('settingsOverlay').style.display = 'flex';
}
function closeSettings() {
  if (testMicStream) toggleMicTest();
  if (testCamStream) toggleCamTest();
  document.getElementById('settingsOverlay').style.display = 'none';
}


function switchSettingsTab(tab) {
  ['account', 'appearance', 'voice', 'updates'].forEach(t => {
    document.getElementById('stab-' + t).classList.toggle('active', t === tab);
    document.getElementById('spane-' + t).style.display = t === tab ? 'flex' : 'none';
  });
}

async function saveProfileSettings() {
  const nick = document.getElementById('nickInput').value.trim() || currentUser.login;
  const statusText = document.getElementById('statusInput').value.trim() || 'У мережі';
  const bio = document.getElementById('bioInput').value.trim();
  const bannerColor = document.getElementById('bannerColorInput').value;
  await update(ref(db, 'users/' + currentUser.uid), { nick, statusText, bio, bannerColor });
  alert('Профіль успішно збережено в хмарі!');
}

function uploadAvatar(e) {
  const file = e.target.files[0]; if (!file) return;
  const img = new Image();
  img.onload = async () => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 96;
    c.getContext('2d').drawImage(img, 0, 0, 96, 96);
    const avatar = c.toDataURL('image/jpeg', 0.75);
    await update(ref(db, 'users/' + currentUser.uid), { avatar });
  };
  img.src = URL.createObjectURL(file);
}

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  localStorage.setItem('clipscord_theme', theme);
}
function toggleAnimations(enabled) {
  document.body.classList.toggle('no-anim', !enabled);
  localStorage.setItem('clipscord_anim', enabled ? '1' : '0');
}

function manualCheckUpdates() {
  document.getElementById('updateStatusBox').innerText = '⏳ Перевірка оновлень...';
  ipcRenderer.send('check-for-updates-manual');
}
function installUpdateNow() { ipcRenderer.send('install-update-now'); }

ipcRenderer.on('update-progress', (_, data) => {
  const box = document.getElementById('updateStatusBox');
  if (box) box.innerText = data.status;
  if (data.ready) document.getElementById('installUpdateBtn').style.display = 'inline-block';
});

ipcRenderer.on('detected-game', async (_, gameName) => {
  if (!currentUser || gameName === detectedGameTitle) return;
  detectedGameTitle = gameName;
  await update(ref(db, 'users/' + currentUser.uid), { game: gameName }).catch(() => {});
});

function openServerModal() { document.getElementById('serverModal').style.display = 'flex'; }
function closeServerModal() { document.getElementById('serverModal').style.display = 'none'; }

let allServersCache = {};

function renderServersBar() {
  if (typeof currentUser === "undefined" || !currentUser) return;
  const list = document.getElementById('serversList');
  const srvs = currentUser.servers || {};
  list.innerHTML = Object.entries(srvs).map(([id, name]) => {
    const active = id === currentUser.activeServerId ? 'active' : '';
    const srvObj = allServersCache[id] || (activeServerData && activeServerData.id === id ? activeServerData : null);
    const inner = (srvObj && srvObj.icon) ? `<img src="${srvObj.icon}">` : name[0].toUpperCase();
    return `<div class="server-icon ${active}" onclick="switchServer('${id}')" title="${name} (${id})">${inner}</div>`;
  }).join('');
  document.getElementById('homeServerBtn').classList.toggle('active', !currentUser.activeServerId);
}


async function openHomeView() {
  if (serverUnsubscribe) { serverUnsubscribe(); serverUnsubscribe = null; }
  activeServerData = null;
  window.clipsBotController?.onServerSnapshot(null);
  activeDmPartner = null;
  if (currentUser && currentUser.activeServerId) {
    await update(ref(db, 'users/' + currentUser.uid), { activeServerId: null });
  }
  document.getElementById('homeSidebarContent').style.display = 'flex';
  document.getElementById('serverSidebarContent').style.display = 'none';
  const msHide = document.getElementById('membersSidebar'); if (msHide) { msHide.classList.remove('mob-members-open', 'open', 'active', 'visible', 'show'); msHide.style.setProperty('display', 'none', 'important'); }
  document.getElementById('chatScreen').style.display = 'none';
  document.getElementById('voiceScreen').style.display = 'none';
  document.getElementById('friendsScreen').style.display = 'flex';
  document.getElementById('friendsTopTabs').style.display = 'flex';
  document.getElementById('dmCallActions').style.display = 'none';
  document.getElementById('topTitle').innerText = '👥 Друзі';
  renderFriendsUI();
}
async function createServer() {
  const name = document.getElementById('newServerNameInput').value.trim();
  if (!name) return alert('Введи назву сервера!');
  const code = 'SRV-' + Math.floor(1000 + Math.random() * 9000);
  await set(ref(db, 'servers/' + code), {
    id: code, name, owner: currentUser.uid,
    members: { [currentUser.uid]: true },
    textChannels: {}, voiceChannels: {}, voiceState: {}
  });
  await update(ref(db, `users/${currentUser.uid}/servers`), { [code]: name });
  document.getElementById('newServerNameInput').value = '';
  closeServerModal();
  switchServer(code);
}

async function joinServerByCode() {
  const code = document.getElementById('joinServerCodeInput').value.trim().toUpperCase();
  if (!code) return alert('Встав код запрошення!');
  const snap = await get(ref(db, 'servers/' + code));
  if (!snap.exists()) return alert('Сервер із таким кодом не знайдено!');
  const srv = snap.val();
  await update(ref(db, `servers/${code}/members`), { [currentUser.uid]: true });
  await update(ref(db, `users/${currentUser.uid}/servers`), { [code]: srv.name });
  document.getElementById('joinServerCodeInput').value = '';
  closeServerModal();
  switchServer(code);
}

async function switchServer(id) {
  if (serverUnsubscribe) { serverUnsubscribe(); serverUnsubscribe = null; }
  window.clipsBotController?.onServerSnapshot(null);
  activeDmPartner = null;
  await update(ref(db, 'users/' + currentUser.uid), { activeServerId: id });

  document.getElementById('homeSidebarContent').style.display = 'none';
  document.getElementById('serverSidebarContent').style.display = 'flex';
  const msShow = document.getElementById('membersSidebar'); if (msShow) msShow.style.setProperty('display', 'block', 'important');
  document.getElementById('friendsScreen').style.display = 'none';
  document.getElementById('friendsTopTabs').style.display = 'none';
  document.getElementById('dmCallActions').style.display = 'none';

  let firstOpened = false;
  serverUnsubscribe = onValue(ref(db, 'servers/' + id), (snap) => {
    activeServerData = snap.val();
    window.clipsBotController?.onServerSnapshot(activeServerData);
    if (!activeServerData) return openHomeView();
    document.getElementById('currentServerName').innerText = activeServerData.name;
    const strip = document.getElementById('serverBannerStrip');
    if (strip) {
      if (activeServerData.bannerColor) { strip.style.display = 'block'; strip.style.background = activeServerData.bannerColor; }
      else strip.style.display = 'none';
    }
    if (typeof activeCallContext !== 'undefined' && activeCallContext?.type === 'server' && activeCallContext.serverId === activeServerData.id && activeCallContext.channelName && !(activeServerData.voiceChannels || {})[activeCallContext.channelName] && typeof leaveVoice === 'function') { leaveVoice(true); }
    renderChannels();
    renderServerMembers();
    renderServerRolesUI();
    if (!firstOpened) {
      firstOpened = true;
      const tList = Object.keys(activeServerData.textChannels || {});
      if (tList.length > 0) switchTextChannel(tList[0]);
      else {
        currentChannel = null;
        document.getElementById('topTitle').innerText = activeServerData.name;
        document.getElementById('chatScreen').style.display = 'flex';
        document.getElementById('voiceScreen').style.display = 'none';
        document.getElementById('messagesList').innerHTML = '<div class="sys-msg">Сервер порожній! Натисни <b>+</b> зліва біля категорій, щоб створити канал.</div>';
      }
    }
  });
}

function getMyServerPerm() {
  if (!activeServerData || !currentUser) return 'basic';
  if (activeServerData.owner === currentUser.uid) return 'admin';
  const roleId = (activeServerData.memberRoles || {})[currentUser.uid];
  const role = roleId && (activeServerData.roles || {})[roleId];
  return role ? role.perm : 'basic';
}

function switchSrvSettingsTab(tab) {
  ['general', 'roles', 'members'].forEach(t => {
    document.getElementById('srvTab-' + t).classList.toggle('active', t === tab);
    document.getElementById('srvPane-' + t).style.display = t === tab ? 'flex' : 'none';
  });
  renderServerRolesUI();
}

function openServerSettings() {
  if (!activeServerData) return;
  if (getMyServerPerm() !== 'admin') return alert('Тільки Власник або Адмін сервера може відкривати налаштування!');
  document.getElementById('editServerNameInput').value = activeServerData.name;
  document.getElementById('editServerBannerInput').value = activeServerData.bannerColor || '#5865f2';
  document.getElementById('editServerCodeReadonly').value = activeServerData.id;
  switchSrvSettingsTab('general');
  document.getElementById('serverSettingsModal').style.display = 'flex';
}
function closeServerSettings() { document.getElementById('serverSettingsModal').style.display = 'none'; }

async function saveServerSettings() {
  const newName = document.getElementById('editServerNameInput').value.trim();
  const bannerColor = document.getElementById('editServerBannerInput').value;
  if (activeServerData && newName) {
    await update(ref(db, 'servers/' + activeServerData.id), { name: newName, bannerColor });
    await update(ref(db, `users/${currentUser.uid}/servers`), { [activeServerData.id]: newName });
  }
  closeServerSettings();
}

function uploadServerIcon(e) {
  const file = e.target.files[0]; if (!file || !activeServerData) return;
  const img = new Image();
  img.onload = async () => {
    const c = document.createElement('canvas'); c.width = 96; c.height = 96;
    c.getContext('2d').drawImage(img, 0, 0, 96, 96);
    await update(ref(db, 'servers/' + activeServerData.id), { icon: c.toDataURL('image/jpeg', 0.75) });
    alert('Аватарку сервера оновлено!');
  };
  img.src = URL.createObjectURL(file);
}


async function deleteCurrentServer() {
  if (!activeServerData || !confirm(`Вийти / видалити сервер "${activeServerData.name}"?`)) return;
  const id = activeServerData.id;
  await update(ref(db, `users/${currentUser.uid}/servers`), { [id]: null });
  await update(ref(db, `servers/${id}/members`), { [currentUser.uid]: null });
  closeServerSettings();
  openHomeView();
}

function copyInviteCode() {
  if (!activeServerData) return;
  navigator.clipboard.writeText(activeServerData.id);
  const btn = document.getElementById('inviteCopyBtn');
  btn.innerText = '✅'; setTimeout(() => btn.innerText = '🔗', 1500);
}

function createNewChannel(type = 'text') {
  editingOldChannelName = null;
  selectChannelType(type);
  document.getElementById('newChannelNameInput').value = '';
  document.getElementById('channelModal').style.display = 'flex';
  setTimeout(() => document.getElementById('newChannelNameInput').focus(), 50);
}
function closeChannelModal() { document.getElementById('channelModal').style.display = 'none'; }
function selectChannelType(type) {
  pendingChannelType = type;
  document.getElementById('typeTextBtn').style.background = type === 'text' ? 'var(--accent)' : '#4e5058';
  document.getElementById('typeVoiceBtn').style.background = type === 'voice' ? 'var(--accent)' : '#4e5058';
}

async function confirmCreateChannel() {
  const raw = document.getElementById('newChannelNameInput').value.trim();
  if (!raw || !activeServerData) return;
  const clean = raw.toLowerCase().replace(/\s+/g, '-');
  const folder = pendingChannelType === 'text' ? 'textChannels' : 'voiceChannels';
  if (editingOldChannelName && editingOldChannelName !== clean) {
    await update(ref(db, `servers/${activeServerData.id}/${folder}`), { [editingOldChannelName]: null });
  }
  await update(ref(db, `servers/${activeServerData.id}/${folder}`), { [clean]: true });
  editingOldChannelName = null;
  closeChannelModal();
  if (pendingChannelType === 'text') switchTextChannel(clean);
}

function renameChannel(type, oldName) {
  editingOldChannelName = oldName;
  selectChannelType(type);
  document.getElementById('newChannelNameInput').value = oldName;
  document.getElementById('channelModal').style.display = 'flex';
}

async function deleteChannel(type, name) {
  if (!activeServerData || !confirm(`Видалити канал "${name}"?`)) return;
  const folder = type === 'text' ? 'textChannels' : 'voiceChannels';
  await update(ref(db, `servers/${activeServerData.id}/${folder}`), { [name]: null });
}

function renderChannels() {
  if (!activeServerData) return;
  const tList = Object.keys(activeServerData.textChannels || {});
  const vList = Object.keys(activeServerData.voiceChannels || {});
  const voiceParticipants = new Map(
    Object.entries(activeServerData.voiceState || {}).filter(([, channel]) => !!channel)
  );
  const voiceContext = typeof activeCallContext !== 'undefined' ? activeCallContext : null;
  if (lkRoom?.state === 'connected' && voiceContext?.type === 'server' &&
      voiceContext.serverId === activeServerData.id && voiceContext.channelName) {
    if (currentUser?.uid) voiceParticipants.set(currentUser.uid, voiceContext.channelName);
    lkRoom.remoteParticipants.forEach(participant => {
      voiceParticipants.set(participant.identity, voiceContext.channelName);
    });
  }
  const vState = Object.fromEntries(voiceParticipants);

  document.getElementById('textChannelsContainer').innerHTML = tList.map(ch =>
    `<div class="channel ${currentChannel === ch ? 'active' : ''}" onclick="switchTextChannel('${ch}')">
      <span># ${ch}</span>
      <div class="ch-actions" onclick="event.stopPropagation()">
        <span class="ch-act-btn" onclick="renameChannel('text','${ch}')">✏️</span>
        <span class="ch-act-btn" onclick="deleteChannel('text','${ch}')">🗑️</span>
      </div>
    </div>`
  ).join('');

  document.getElementById('voiceChannelsContainer').innerHTML = vList.map(ch => {
    const usersInRoom = Object.entries(vState).filter(([_, r]) => r === ch).map(([uid]) => {
      const u = uid === 'clipsbot_music'
        ? { nick: activeServerData.bots?.clipsbot_music?.name || 'ClipsBot', avatar: 'clipsbot' }
        : (allUsersCache[uid] || { nick: uid, avatar: null });
      const ava = uid === 'clipsbot_music' && window.getClipsBotAvatarMarkup
        ? window.getClipsBotAvatarMarkup()
        : (u.avatar && u.avatar !== 'clipsbot' ? `<img src="${u.avatar}">` : (u.nick[0] || '?').toUpperCase());
      return `<div class="voice-sub-user" data-uid="${uid}"><div class="voice-sub-ava">${ava}</div><span>${u.nick}</span></div>`;
    }).join('');
    return `<div class="channel" onclick="connectLiveKitMedia('srv_${activeServerData.id}_${ch}', '${ch}', 'server')">
      <span>🔊 ${ch}</span>
      <div class="ch-actions" onclick="event.stopPropagation()">
        <span class="ch-act-btn" onclick="renameChannel('voice','${ch}')">✏️</span>
        <span class="ch-act-btn" onclick="deleteChannel('voice','${ch}')">🗑️</span>
      </div>
    </div><div class="voice-sub-list">${usersInRoom}</div>`;
  }).join('');
  renderVoiceMembersSidebar();
  renderVoiceKickButtons();
}

function renderVoiceMembersSidebar() {
  const sidebar = document.getElementById('membersSidebar');
  if (!sidebar || !activeServerData) return;
  let section = document.getElementById('voiceMembersSidebar');
  if (!section) {
    section = document.createElement('div');
    section.id = 'voiceMembersSidebar';
    section.style.cssText = 'margin-bottom:14px;';
    section.innerHTML = '<div class="members-title">У ГОЛОСІ — <span id="voiceMembersCount">0</span></div><div id="voiceMembersList" style="display:flex;flex-direction:column;gap:8px;"></div>';
    const membersList = document.getElementById('serverMembersList');
    sidebar.insertBefore(section, membersList || null);
  }
  const list = document.getElementById('voiceMembersList');
  const count = document.getElementById('voiceMembersCount');
  if (!list || !count) return;
  const participantsById = new Map(
    Object.entries(activeServerData.voiceState || {}).filter(([, channel]) => !!channel)
  );
  const context = typeof activeCallContext !== 'undefined' ? activeCallContext : null;
  if (lkRoom?.state === 'connected' && context?.type === 'server' &&
      context.serverId === activeServerData.id && context.channelName) {
    if (currentUser?.uid) participantsById.set(currentUser.uid, context.channelName);
    lkRoom.remoteParticipants.forEach(participant => {
      participantsById.set(participant.identity, context.channelName);
    });
  }
  const participants = Array.from(participantsById.entries());
  count.textContent = String(participants.length);
  list.replaceChildren();
  participants.forEach(([uid, channel]) => {
    const bot = uid === 'clipsbot_music';
    const user = bot
      ? { nick: activeServerData.bots?.clipsbot_music?.name || 'ClipsBot', avatar: 'clipsbot' }
      : (allUsersCache[uid] || { nick: uid });
    const row = document.createElement('div');
    row.className = 'member-item';
    row.dataset.uid = uid;
    row.style.cssText = 'border-left:2px solid #23a559;padding-left:6px;';
    const avaWrap = document.createElement('div');
    avaWrap.className = 'ava-wrap';
    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    if (bot && window.getClipsBotAvatarMarkup) {
      avatar.innerHTML = window.getClipsBotAvatarMarkup();
    } else if (user.avatar && user.avatar !== 'clipsbot') {
      const image = document.createElement('img');
      image.src = user.avatar;
      avatar.appendChild(image);
    } else {
      avatar.textContent = (user.nick || uid).charAt(0).toUpperCase();
    }
    const dot = document.createElement('span');
    dot.className = 'status-dot online';
    avaWrap.append(avatar, dot);
    const info = document.createElement('div');
    info.style.overflow = 'hidden';
    const name = document.createElement('div');
    name.className = 'member-name';
    name.textContent = user.nick || uid;
    if (bot) {
      const badge = document.createElement('span');
      badge.className = 'bot-tag-badge';
      badge.textContent = 'BOT';
      name.appendChild(badge);
    }
    const channelLabel = document.createElement('div');
    channelLabel.className = 'member-sub';
    channelLabel.textContent = `🔊 ${channel}`;
    info.append(name, channelLabel);
    row.append(avaWrap, info);
    if (!bot) row.onclick = () => openUserCard(uid);
    list.appendChild(row);
  });
}

async function createServerRole() {
  if (!activeServerData || getMyServerPerm() !== 'admin') return;
  const name = document.getElementById('newRoleNameInput').value.trim();
  if (!name) return alert('Введи назву ролі!');
  const color = document.getElementById('newRoleColorInput').value;
  const perm = document.getElementById('newRolePermSelect').value;
  const roleId = 'role_' + Date.now();
  await update(ref(db, `servers/${activeServerData.id}/roles`), { [roleId]: { name, color, perm } });
  document.getElementById('newRoleNameInput').value = '';
}

async function deleteServerRole(roleId) {
  if (!activeServerData || getMyServerPerm() !== 'admin') return;
  await update(ref(db, `servers/${activeServerData.id}/roles`), { [roleId]: null });
}

async function assignMemberRole(uid, roleId) {
  if (!activeServerData || getMyServerPerm() !== 'admin') return;
  await update(ref(db, `servers/${activeServerData.id}/memberRoles`), { [uid]: roleId || null });
}

function renderServerRolesUI() {
  if (!activeServerData) return;
  const roles = activeServerData.roles || {};
  const mRoles = activeServerData.memberRoles || {};
  const permLabels = { basic: '🟢 Базовий', mod: '🔵 Модератор', admin: '👑 Адмін' };

  const rList = document.getElementById('serverRolesList');
  if (rList) {
    const entries = Object.entries(roles);
    rList.innerHTML = entries.length === 0
      ? '<div class="sys-msg">Ролей поки немає. Створіть першу роль вище!</div>'
      : entries.map(([rid, r]) => `<div class="role-row">
          <div><span class="role-badge" style="background:${r.color};">${r.name}</span> <span style="font-size:12px;color:var(--text-sub);margin-left:6px;">${permLabels[r.perm] || ''}</span></div>
          <button class="mini-btn" onclick="deleteServerRole('${rid}')" title="Видалити роль">🗑️</button>
        </div>`).join('');
  }

  const mList = document.getElementById('serverMembersRolesList');
  if (mList) {
    const uids = Object.keys(activeServerData.members || {});
    mList.innerHTML = uids.map(uid => {
      const u = allUsersCache[uid] || { nick: uid };
      const curRole = mRoles[uid] || '';
      const opts = `<option value="">Без ролі (Базовий)</option>` + Object.entries(roles).map(([rid, r]) =>
        `<option value="${rid}" ${curRole === rid ? 'selected' : ''}>${r.name} (${permLabels[r.perm]})</option>`
      ).join('');
      return `<div class="role-row">
        <b>${u.nick}</b>
        <select class="modal-input" style="width:190px;padding:5px;margin:0;" onchange="assignMemberRole('${uid}', this.value)">${opts}</select>
      </div>`;
    }).join('');
  }
}

function renderServerMembers() {
  if (!activeServerData) return;
  const uids = Object.keys(activeServerData.members || {});
  const roles = activeServerData.roles || {};
  const mRoles = activeServerData.memberRoles || {};
  document.getElementById('onlineCount').innerText = uids.length;

  document.getElementById('serverMembersList').innerHTML = uids.map(uid => {
    const u = allUsersCache[uid] || { nick: uid, presence: 'offline', statusText: '' };
    const pState = u.presence || 'offline';
    const ava = u.avatar ? `<img src="${u.avatar}">` : u.nick[0].toUpperCase();
    const role = roles[mRoles[uid]];
    const nickColor = role ? role.color : (activeServerData.owner === uid ? '#f1c40f' : '');
    const badge = role ? `<span class="role-badge" style="background:${role.color};margin-left:5px;">${role.name}</span>`
      : (activeServerData.owner === uid ? `<span class="role-badge" style="background:#f1c40f;color:#000;margin-left:5px;">OWNER</span>` : '');
    const sub = u.game ? `🎮 ${u.game}` : (pState === 'offline' ? 'Не в мережі' : (u.statusText || 'У мережі'));
    return `<div class="member-item" onclick="openUserCard('${uid}')">
      <div class="ava-wrap"><div class="avatar">${ava}</div><span class="status-dot ${pState}"></span></div>
      <div style="overflow:hidden;">
        <div class="member-name" style="color:${nickColor};">${u.nick}${badge}</div>
        <div class="member-sub">${sub}</div>
      </div>
    </div>`;
  }).join('');
}

function switchTextChannel(ch) {
  currentChannel = ch;
  activeDmPartner = null;
  document.getElementById('friendsScreen').style.display = 'none';
  document.getElementById('voiceScreen').style.display = 'none';
  document.getElementById('chatScreen').style.display = 'flex';
  document.getElementById('topTitle').innerText = '# ' + ch;
  document.getElementById('chatInput').placeholder = 'Написати в # ' + ch + '...';
  renderChannels();
  subscribeToChat(`chats/srv_${activeServerData.id}_${ch}`);
}

function openDirectChat(friendUid) {
  activeDmPartner = friendUid;
  currentChannel = null;
  const partner = allUsersCache[friendUid] || { nick: friendUid };
  document.getElementById('friendsScreen').style.display = 'none';
  document.getElementById('voiceScreen').style.display = 'none';
  document.getElementById('chatScreen').style.display = 'flex';
  document.getElementById('friendsTopTabs').style.display = 'none';
  document.getElementById('dmCallActions').style.display = 'flex';
  const msHide = document.getElementById('membersSidebar'); if (msHide) { msHide.classList.remove('mob-members-open', 'open', 'active', 'visible', 'show'); msHide.style.setProperty('display', 'none', 'important'); }
  document.getElementById('topTitle').innerText = '@ ' + partner.nick;
  document.getElementById('chatInput').placeholder = 'Написати @' + partner.nick + '...';
  renderFriendsUI();
  const dmId = 'dm_' + [currentUser.uid, friendUid].sort().join('_');
  subscribeToChat(`chats/${dmId}`);
}

function renderMessageBody(raw) {
  return typeof window.renderSafeMessageMarkdown === 'function'
    ? window.renderSafeMessageMarkdown(raw)
    : String(raw || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

async function acceptInviteCard(code) {
  if (typeof currentUser === "undefined" || !currentUser) return;
  if (currentUser.servers && currentUser.servers[code]) return switchServer(code);
  const snap = await get(ref(db, 'servers/' + code));
  if (!snap.exists()) return alert('Сервер не знайдено або його видалили!');
  const srv = snap.val();
  await update(ref(db, `servers/${code}/members`), { [currentUser.uid]: true });
  await update(ref(db, `users/${currentUser.uid}/servers`), { [code]: srv.name });
  switchServer(code);
}


function subscribeToChat(path) {
  const previousPath = activeChatPath;
  if (chatUnsubscribe) { chatUnsubscribe(); chatUnsubscribe = null; }
  if (typingUnsubscribe) { typingUnsubscribe(); typingUnsubscribe = null; }
  if (previousPath && currentUser) {
    set(ref(db, `${previousPath}/typing/${currentUser.uid}`), null).catch(error => {
      console.error('Could not clear previous typing state:', error);
    });
  }
  clearTimeout(typingTimeout);
  clearTimeout(typingPublishTimeout);
  clearTimeout(typingDisplayTimeout);
  typingPath = '';
  typingLastSentAt = 0;
  activeChatPath = path;
  cancelReply();

  let firstChatSnapshot = true;
  chatUnsubscribe = onValue(ref(db, path + '/messages'), (snap) => {
    const msgs = snap.val() || {};
    const list = document.getElementById('messagesList');
    const entries = Object.entries(msgs);
    const wasAtBottom = list.scrollHeight - list.scrollTop - list.clientHeight < 60;
    const oldScrollTop = list.scrollTop;
    const getMessageTs = window.chatMessageTimestamp || ((id, message) => Number(message.ts) || 0);
    const latestTs = entries.reduce((max, [id, message]) => Math.max(max, getMessageTs(id, message)), 0);
    const chatScreen = document.getElementById('chatScreen');
    const chatVisible = chatScreen && getComputedStyle(chatScreen).display !== 'none';
    if (typeof window.updateUnreadForChat === 'function') window.updateUnreadForChat(path, entries);
    if (entries.length === 0) {
      list.innerHTML = '<div class="sys-msg">Початок історії повідомлень. Напишіть перше повідомлення!</div>';
      if (chatVisible && firstChatSnapshot && typeof window.markChatRead === 'function') {
        window.markChatRead(path, Date.now());
      }
      firstChatSnapshot = false;
      return;
    }
    if (chatVisible && (firstChatSnapshot || wasAtBottom) && typeof window.markChatRead === 'function') {
      window.markChatRead(path, latestTs || Date.now());
    }
    firstChatSnapshot = false;
    const lastReadTs = typeof window.getChatLastReadTimestamp === 'function'
      ? window.getChatLastReadTimestamp(path)
      : 0;
    const firstUnreadIndex = entries.findIndex(([id, message]) =>
      message.uid !== currentUser.uid && getMessageTs(id, message) > lastReadTs);
    const myPerm = getMyServerPerm();
    const roles = (activeServerData && activeServerData.roles) || {};
    const mRoles = (activeServerData && activeServerData.memberRoles) || {};
    const escapeHtml = window.escapeChatHtml || (value => String(value || '').replace(/[&<>"']/g, ch =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));

    list.innerHTML = entries.map(([msgId, m], idx) => {
      const replyHtml = m.replyTo ? `<div class="msg-reply-quote">↩️ <b>${escapeHtml(m.replyTo.author)}:</b> ${escapeHtml(m.replyTo.text)}</div>` : '';
      let safeImage = '';
      if (typeof m.img === 'string') {
        if (/^data:image\/(?:jpeg|png|gif|webp);base64,/i.test(m.img)) safeImage = escapeHtml(m.img);
        else {
          try {
            const imageUrl = new URL(m.img);
            if (imageUrl.protocol === 'https:') safeImage = escapeHtml(imageUrl.href);
          } catch (error) {
            safeImage = '';
          }
        }
      }
      const imgHtml = safeImage ? `<br><img src="${safeImage}" class="chat-img" loading="lazy">` : '';
      const editedHtml = m.edited ? '<span class="msg-edited">(відредаговано)</span>' : '';
      const reacts = m.reactions ? Object.entries(m.reactions).map(([em, users]) => {
        const count = Object.keys(users).length;
        return count > 0 ? `<span class="react-chip" onclick="toggleReaction('${msgId}','${em}')">${em} ${count}</span>` : '';
      }).join('') : '';
      const authorRole = roles[mRoles[m.uid]];
      const authorColor = authorRole ? authorRole.color : (activeServerData && activeServerData.owner === m.uid ? '#f1c40f' : '');
      const canDel = m.uid === currentUser.uid || myPerm === 'mod' || myPerm === 'admin';
      const delBtn = canDel ? `<span class="ch-act-btn" onclick="deleteChatMessage('${msgId}')" title="Видалити повідомлення">🗑️</span>` : '';
      const unreadDivider = idx === firstUnreadIndex ? '<div class="new-messages-divider"><span>НОВІ ПОВІДОМЛЕННЯ</span></div>' : '';
      const botAuthor = m.uid === 'clipsbot_music' || !!m.isBot;
      const authorName = escapeHtml(String(m.author || '').replace(/\s*\[BOT\]$/i, ''));
      const authorBadge = botAuthor ? '<span class="bot-tag-badge">BOT</span>' : '';
      const authorAction = m.uid === 'clipsbot_music' ? '' : `onclick="openMessageProfileCard('${m.uid}', this)"`;
      const botMetaHtml = m.botMeta?.type === 'search_results' && Array.isArray(m.botMeta.tracks)
        ? m.botMeta.tracks.map((track, trackIndex) => {
          const safeUrl = value => {
            try {
              const url = new URL(value);
              return url.protocol === 'https:' ? url.href : '';
            } catch (error) {
              return '';
            }
          };
          const cover = safeUrl(track.cover);
          const preview = safeUrl(track.previewUrl);
          if (!preview) return '';
          return `<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--bg-input);border:1px solid var(--border);border-radius:10px;padding:8px 10px;margin-top:6px;">
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              ${cover ? `<img src="${escapeHtml(cover)}" alt="" style="width:36px;height:36px;border-radius:6px;flex-shrink:0;">` : ''}
              <div style="font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${trackIndex + 1}. ${escapeHtml(track.title)}</div>
            </div>
            <button class="call-btn v7-bot-play" type="button" style="width:auto;margin:0;padding:6px 12px;background:#23a559;font-size:12px;flex-shrink:0;" data-title="${escapeHtml(track.title)}" data-preview="${escapeHtml(preview)}" data-cover="${escapeHtml(cover)}">▶️ Грати</button>
          </div>`;
        }).join('')
        : '';
      return `${unreadDivider}<div class="msg-item" data-message-id="${msgId}">
        <div class="msg-actions">
          <span class="ch-act-btn v7-reply-btn" data-message-id="${msgId}" title="Відповісти">↩️</span>
          <span class="ch-act-btn" onclick="toggleReaction('${msgId}','🔥')">🔥</span>
          <span class="ch-act-btn" onclick="toggleReaction('${msgId}','😂')">😂</span>
          <span class="ch-act-btn" onclick="toggleReaction('${msgId}','👍')">👍</span>
          ${delBtn}
        </div>
        ${replyHtml}
        <div class="msg-head"><span class="msg-author" style="color:${authorColor};" ${authorAction}>${authorName}${authorBadge}</span><span class="msg-time">${escapeHtml(m.time)} ${editedHtml}</span></div>
        <div class="msg-text">${renderMessageBody(m.text)}${botMetaHtml}${imgHtml}</div>
        <div class="msg-reactions">${reacts}</div>
      </div>`;
    }).join('');

    if (wasAtBottom) list.scrollTop = list.scrollHeight;
    else list.scrollTop = Math.min(oldScrollTop, list.scrollHeight - list.clientHeight);
  });

  typingUnsubscribe = onValue(ref(db, path + '/typing'), (snap) => {
    const data = snap.val() || {};
    const now = Date.now();
    renderTypingIndicator(data, now);
  });
}

function renderTypingIndicator(data, now) {
  const bar = document.getElementById('typingIndicator');
  if (!bar) return;
  const typingUsers = Object.entries(data || {})
    .filter(([uid, info]) => uid !== currentUser?.uid && info && now - Number(info.ts) < 5000)
    .map(([, info]) => String(info.nick || 'Користувач'));
  clearTimeout(typingDisplayTimeout);
  if (!typingUsers.length) {
    bar.style.display = 'none';
    bar.replaceChildren();
    bar.dataset.label = '';
    return;
  }
  const label = typingUsers.length > 1
    ? `${typingUsers.slice(0, 3).join(', ')} друкують`
    : `${typingUsers[0]} друкує`;
  if (bar.dataset.label !== label) {
    bar.dataset.label = label;
    bar.replaceChildren(document.createTextNode(`✍️ ${label} `));
    const dots = document.createElement('span');
    dots.className = 'typing-dots';
    dots.textContent = '•••';
    bar.appendChild(dots);
  }
  bar.style.display = 'flex';
  const nextExpiry = Math.min(...Object.values(data)
    .filter(info => info && now - Number(info.ts) < 5000)
    .map(info => Number(info.ts) + 5000 - now));
  typingDisplayTimeout = setTimeout(() => renderTypingIndicator(data, Date.now()), Math.max(50, nextExpiry));
}
async function deleteChatMessage(msgId) {
  if (!activeChatPath) return;
  await set(ref(db, `${activeChatPath}/messages/${msgId}`), null);
}

function handleTypingInput() {
  if (!activeChatPath || !currentUser) return;
  const path = activeChatPath;
  const input = document.getElementById('chatInput');
  if (!input?.value.trim()) {
    clearChatTyping(path);
    return;
  }
  typingPath = path;
  typingLastInputAt = Date.now();
  const publish = () => {
    typingPublishTimeout = null;
    if (path !== activeChatPath || path !== typingPath ||
        Date.now() - typingLastInputAt >= 5000 || !input.value.trim()) return;
    const now = Date.now();
    typingLastSentAt = now;
    set(ref(db, `${path}/typing/${currentUser.uid}`), { nick: currentUser.nick, ts: now }).catch(error => {
      console.error('Could not update typing state:', error);
    });
  };
  const wait = 2500 - (Date.now() - typingLastSentAt);
  if (wait <= 0) publish();
  else if (!typingPublishTimeout) typingPublishTimeout = setTimeout(publish, wait);
  clearTimeout(typingTimeout);
  typingTimeout = setTimeout(() => {
    clearChatTyping(path);
  }, 5000);
}

function clearChatTyping(path = activeChatPath) {
  clearTimeout(typingTimeout);
  clearTimeout(typingPublishTimeout);
  typingTimeout = null;
  typingPublishTimeout = null;
  typingPath = '';
  if (!path || !currentUser) return;
  set(ref(db, `${path}/typing/${currentUser.uid}`), null).catch(error => {
    console.error('Could not clear typing state:', error);
  });
}

function setReply(msgId, author, text) {
  replyingToMsg = { msgId, author, text };
  document.getElementById('replyPreviewText').innerText = `Відповідь для ${author}: ${text}`;
  document.getElementById('replyPreviewBar').style.display = 'flex';
  document.getElementById('chatInput').focus();
}
function cancelReply() {
  replyingToMsg = null;
  document.getElementById('replyPreviewBar').style.display = 'none';
}

async function toggleReaction(msgId, emoji) {
  if (!activeChatPath) return;
  const rRef = ref(db, `${activeChatPath}/messages/${msgId}/reactions/${emoji}/${currentUser.uid}`);
  const snap = await get(rRef);
  await set(rRef, snap.exists() ? null : true);
}
function toggleEmoji() { const p = document.getElementById('emojiPicker'); p.style.display = p.style.display === 'flex' ? 'none' : 'flex'; }
function addEmoji(e) { document.getElementById('chatInput').value += e; toggleEmoji(); }

async function pushChatMessage(path, payload) {
  if (!path || !currentUser) return;
  const messageRef = push(ref(db, `${path}/messages`));
  const message = { ...payload, ts: Number(payload.ts) || Date.now() };
  await update(ref(db, path), {
    [`messages/${messageRef.key}`]: message,
    lastMessage: {
      id: messageRef.key,
      uid: message.uid,
      author: message.author,
      ts: message.ts,
      text: message.text || '',
      isBot: !!message.isBot
    }
  });
  return messageRef;
}

async function sendMessage() {
  if (!activeChatPath) return;
  const input = document.getElementById('chatInput'), text = input.value.trim();
  if (!text) return;
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await pushChatMessage(activeChatPath, {
    uid: currentUser.uid, author: currentUser.nick, text, time, replyTo: replyingToMsg || null
  });
  input.value = '';
  clearChatTyping();
  cancelReply();
}

function sendImage(e) {
  if (!activeChatPath) return;
  const file = e.target.files[0]; if (!file) return;
  const img = new Image();
  img.onload = async () => {
    const c = document.createElement('canvas'), s = Math.min(1, 500 / img.width);
    c.width = img.width * s; c.height = img.height * s;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const url = c.toDataURL('image/jpeg', 0.75);
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await push(ref(db, activeChatPath + '/messages'), { uid: currentUser.uid, author: currentUser.nick, text: '', img: url, time });
  };
  img.src = URL.createObjectURL(file);
}

async function toggleMic() {
  isMuted = !isMuted;
  if (lkRoom && lkRoom.state === 'connected') await lkRoom.localParticipant.setMicrophoneEnabled(!isMuted);
  document.getElementById('micBtn').classList.toggle('off', isMuted);
  document.getElementById('sideMicBtn').classList.toggle('muted', isMuted);
  document.getElementById('micBtn').innerText = isMuted ? '🔇' : '🎤';
  document.getElementById('sideMicBtn').innerText = isMuted ? '🔇' : '🎤';
  const myMuteBadge = document.getElementById('myCardMuteIcon');
  if (myMuteBadge) myMuteBadge.style.display = isMuted ? 'inline' : 'none';
}

function toggleDeafen() {
  if (typeof window.toggleDeafenCore === 'function') return window.toggleDeafenCore();
  isDeafened = !isDeafened;
  Object.keys(remotePeers).forEach(id => {
    if (remotePeers[id].gainNode) {
      remotePeers[id].gainNode.gain.value = (isDeafened || remotePeers[id].muted) ? 0 : (remotePeers[id].vol ?? 1.0);
    }
    const aud = document.getElementById('raud_' + id);
    if (aud) aud.muted = isDeafened || remotePeers[id].muted;
  });
  if (screenGainNode) {
    screenGainNode.gain.value = isDeafened ? 0 : parseFloat(document.getElementById('screenVolSlider')?.value || '1');
  }
  document.getElementById('deafenBtn').classList.toggle('muted', isDeafened);
  document.getElementById('deafenBtn').innerText = isDeafened ? '🔇' : '🎧';
}


function changeVolume() {
  friendVolume = parseFloat(document.getElementById('volSlider').value);
  Object.keys(remotePeers).forEach(id => { const el = document.getElementById('raud_' + id); if (el) el.volume = friendVolume; });
  document.getElementById('volVal').innerText = Math.round(friendVolume * 100) + '%';
}

async function toggleCamera() {
  const v = document.getElementById('myCamVideo'), btn = document.getElementById('camBtn');
  if (!isCamOn) {
    try {
          const prefs = getAudioVideoPrefs();
      await lkRoom.localParticipant.setCameraEnabled(true, prefs.camId ? { deviceId: { exact: prefs.camId } } : undefined);

      const pub = lkRoom.localParticipant.getTrackPublication(Track.Source.Camera);
      if (pub && pub.track) { pub.track.attach(v); v.style.display = 'block'; isCamOn = true; btn.classList.add('active'); }
    } catch (e) { alert('Не вдалося увімкнути вебку: ' + e.message); }
  } else {
    if (lkRoom && lkRoom.state === 'connected') await lkRoom.localParticipant.setCameraEnabled(false).catch(() => {});
    v.srcObject = null; v.style.display = 'none'; isCamOn = false; btn.classList.remove('active');
  }
}

async function leaveVoice(silent = false) {
  window.clipsBotController?.onVoiceLeaving();
  if (!silent) playSound('leave');
  if (!silent) localStorage.removeItem('clipscord_last_voice');
  if (activeCallContext && activeCallContext.type === 'server' && currentUser && currentUser.activeServerId) {
    await update(ref(db, `servers/${currentUser.activeServerId}/voiceState`), { [currentUser.uid]: null }).catch(() => {});
  }
  if (typeof stopWatchingScreen === 'function') stopWatchingScreen();
  if (isSharing && typeof stopScreen === 'function') await stopScreen();
  if (typeof cleanupVoiceMedia === 'function') cleanupVoiceMedia();
  activeCallContext = null;
  if (lkRoom) { await lkRoom.disconnect().catch(() => {}); lkRoom = null; }
  window.clipsBotController?.onVoiceContextChanged();
  document.getElementById('myCamVideo').style.display = 'none';
  document.getElementById('screenWrapper').style.display = 'none';
  isCamOn = false; isSharing = false;
  document.getElementById('camBtn').classList.remove('active');
  document.getElementById('screenBtn').classList.remove('active');
  document.getElementById('voiceBar').style.display = 'none';
  document.getElementById('voiceScreen').style.display = 'none';
  if (!silent) {
    if (activeDmPartner) openDirectChat(activeDmPartner);
    else if (activeServerData && currentChannel) switchTextChannel(currentChannel);
    else openHomeView();
  }
}

function toggleSoundpad() {
  const bar = document.getElementById('soundpadBar'), btn = document.getElementById('spToggleBtn');
  const open = bar.style.display === 'flex';
  bar.style.display = open ? 'none' : 'flex';
  btn.classList.toggle('active', !open);
}

let isSoundpadMuted = false;

function toggleSoundpadMute() {
  isSoundpadMuted = !isSoundpadMuted;
  const btn = document.getElementById('spMuteBtn');
  if (btn) btn.innerText = isSoundpadMuted ? '🔕 Звук: ВИМК' : '🔔 Звук: ВКЛ';
}


function playMeme(type, fromFriend = false) {  if (fromFriend && isSoundpadMuted) return;

  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.connect(gain); gain.connect(ctx.destination); gain.gain.setValueAtTime(0.25, ctx.currentTime);
  if (type === 'bruh') { osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(65, ctx.currentTime + 0.45); gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45); osc.start(); osc.stop(ctx.currentTime + 0.45); }
  else if (type === 'airhorn') { osc.type = 'sawtooth'; osc.frequency.setValueAtTime(480, ctx.currentTime); gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5); osc.start(); osc.stop(ctx.currentTime + 0.5); }
  else if (type === 'win') { osc.type = 'triangle'; osc.frequency.setValueAtTime(523, ctx.currentTime); osc.frequency.setValueAtTime(659, ctx.currentTime + 0.12); osc.frequency.setValueAtTime(784, ctx.currentTime + 0.24); gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.45); osc.start(); osc.stop(ctx.currentTime + 0.45); }
  else if (type === 'sad') { osc.type = 'sine'; osc.frequency.setValueAtTime(392, ctx.currentTime); osc.frequency.exponentialRampToValueAtTime(261, ctx.currentTime + 0.6); gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.6); osc.start(); osc.stop(ctx.currentTime + 0.6); }
  if (!fromFriend && lkRoom && lkRoom.state === 'connected') {
    lkRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ type: 'sound', sound: type })), { reliable: true }).catch(() => {});
  }
}

function initAppAfterLogin() {
  listenForIncomingCalls();
  onValue(ref(db, 'servers'), (snap) => {
    allServersCache = snap.val() || {};
    renderServersBar();
  });
  openHomeView();

  const lastVoiceRaw = localStorage.getItem('clipscord_last_voice');
  if (lastVoiceRaw) {
    try {
      const lv = JSON.parse(lastVoiceRaw);
      setTimeout(async () => {
        if (lv.callType === 'server' && lv.serverId && typeof switchServer === 'function') {
          await switchServer(lv.serverId);
          setTimeout(() => connectLiveKitMedia(`srv_${lv.serverId}_${lv.labelTitle}`, lv.labelTitle, 'server'), 500);
        } else if (lv.roomId) {
          connectLiveKitMedia(lv.roomId, lv.labelTitle, lv.callType || 'dm');
        }
      }, 900);
    } catch (e) {}
  }
}



window.addEventListener('DOMContentLoaded', () => {
  const savedTheme = localStorage.getItem('clipscord_theme');
  if (savedTheme) applyTheme(savedTheme);
  if (localStorage.getItem('clipscord_anim') === '0') {
    document.body.classList.add('no-anim');
    document.getElementById('animToggleCheck').checked = false;
  }
  setTimeout(async () => {
        const savedUid = loadRememberedSession();
    if (savedUid) await bootCloudSession(savedUid);
    else {
      document.getElementById('splashScreen').style.display = 'none';
      document.getElementById('authScreen').style.display = 'flex';
    }
  }, 900);
});
let gifSearchTimer = null;

function toggleGifPicker() {
  const gp = document.getElementById('gifPicker');
  const ep = document.getElementById('emojiPicker');
  if (ep) ep.style.display = 'none';
  const show = gp.style.display !== 'flex';
  gp.style.display = show ? 'flex' : 'none';
  if (show) loadGifsFromApi('');
}

function filterGifs(q) {
  clearTimeout(gifSearchTimer);
  gifSearchTimer = setTimeout(() => loadGifsFromApi(q), 300);
}

async function loadGifsFromApi(q) {
  const grid = document.getElementById('gifGrid');
  grid.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:var(--text-sub);text-align:center;padding:12px;">Завантаження GIF...</div>';
  try {
    const query = (q || '').trim();
    const base = 'https://giphy.com';
    const key = 'dc6zaTOxFJmzC';
    const url = query
      ? base + 'search?api_key=' + key + '&q=' + encodeURIComponent(query) + '&limit=16&rating=pg-13'
      : base + 'trending?api_key=' + key + '&limit=16&rating=pg-13';
    const res = await fetch(url);
    const json = await res.json();
    const items = json.data || [];
    if (!items.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:var(--text-sub);text-align:center;padding:12px;">Нічого не знайдено або встав пряме посилання .gif і натисни Enter</div>';
      return;
    }
    grid.innerHTML = items.map(g => {
      const tiny = g.images?.fixed_width_small?.url || g.images?.fixed_width?.url;
      const full = g.images?.fixed_width?.url || tiny;
      return `<img src="${tiny}" onclick="sendGifMessage('${full}')" style="width:100%;height:88px;object-fit:cover;border-radius:6px;cursor:pointer;border:2px solid transparent;" onmouseover="this.style.borderColor='#5865f2'" onmouseout="this.style.borderColor='transparent'">`;
    }).join('');
  } catch (e) {
    grid.innerHTML = '<div style="grid-column:1/-1;font-size:12px;color:var(--text-sub);text-align:center;padding:12px;">Встав пряме посилання .gif вище і натисни Enter!</div>';
  }
}

async function sendGifMessage(url) {
  document.getElementById('gifPicker').style.display = 'none';
  if (!activeChatPath || !currentUser) return;
  const payload = {
    uid: currentUser.uid,
    author: currentUser.nick,
    img: url,
    time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  await push(ref(db, `${activeChatPath}/messages`), payload);
}

function sendCustomGifUrl(val) {
  const url = (val || '').trim();
  if (url.startsWith('http://') || url.startsWith('https://')) {
    document.getElementById('gifSearchInput').value = '';
    sendGifMessage(url);
  }
}
let lbScale = 1, lbX = 0, lbY = 0, lbDragging = false, lbStartX = 0, lbStartY = 0;

function openImageLightbox(src) {
  const box = document.getElementById('imageLightbox');
  const img = document.getElementById('lightboxImg');
  if (!box || !img) return;
  img.src = src;
  lbScale = 1; lbX = 0; lbY = 0;
  updateLightboxTransform();
  box.style.display = 'flex';
}

function closeImageLightbox() {
  const box = document.getElementById('imageLightbox');
  if (box) box.style.display = 'none';
}

function zoomLightbox(delta) {
  lbScale = Math.min(5, Math.max(0.4, +(lbScale + delta).toFixed(2)));
  if (lbScale === 1) { lbX = 0; lbY = 0; }
  updateLightboxTransform();
}

function resetLightboxZoom() {
  lbScale = 1; lbX = 0; lbY = 0;
  updateLightboxTransform();
}

function updateLightboxTransform() {
  const img = document.getElementById('lightboxImg');
  if (img) img.style.transform = `translate(${lbX}px, ${lbY}px) scale(${lbScale})`;
}

document.addEventListener('click', (e) => {
  const msgImg = e.target.closest('.msg-text img, .msg-img');
  if (msgImg && msgImg.src) openImageLightbox(msgImg.src);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeImageLightbox();
});

window.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('imageLightbox');
  const img = document.getElementById('lightboxImg');
  if (!box || !img) return;

  box.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomLightbox(e.deltaY < 0 ? 0.25 : -0.25);
  }, { passive: false });

  img.addEventListener('mousedown', (e) => {
    if (lbScale <= 1) return;
    lbDragging = true;
    lbStartX = e.clientX - lbX;
    lbStartY = e.clientY - lbY;
    img.style.cursor = 'grabbing';
  });

  window.addEventListener('mousemove', (e) => {
    if (!lbDragging) return;
    lbX = e.clientX - lbStartX;
    lbY = e.clientY - lbStartY;
    updateLightboxTransform();
  });

  window.addEventListener('mouseup', () => {
    lbDragging = false;
    img.style.cursor = 'grab';
  });
});

renderServersBar=function(){if(!currentUser)return;const list=document.getElementById('serversList'),srvs=currentUser.servers||{};list.innerHTML=Object.entries(srvs).map(([id,name])=>{const active=id===currentUser.activeServerId?'active':'';const srvObj=allServersCache[id]||(activeServerData&&activeServerData.id===id?activeServerData:null);const inner=(srvObj&&srvObj.icon)?`<img src="${srvObj.icon}">`:name[0].toUpperCase();const vState=(srvObj&&srvObj.voiceState)||{},vEnt=Object.entries(vState).filter(([_,ch])=>!!ch);let badge='',tip=`${name} (${id})`;if(vEnt.length>0){const who=vEnt.map(([u,ch])=>`${allUsersCache[u]?.nick||u} (🔊 ${ch})`).join(', ');tip=`${name} • У войсі: ${who}`;badge=`<span style="position:absolute;bottom:-2px;right:-2px;background:#23a559;color:#fff;font-size:10px;width:18px;height:18px;border-radius:50%;display:flex;align-items:center;justify-content:center;border:2px solid var(--bg-rail);">🔊</span>`;}return `<div class="server-icon ${active}" style="position:relative;" onclick="switchServer('${id}')" title="${tip}">${inner}${badge}</div>`;}).join('');document.getElementById('homeServerBtn').classList.toggle('active',!currentUser.activeServerId);};
const _origSwitchServer=switchServer;switchServer=async function(id){await _origSwitchServer(id);setTimeout(async()=>{if((!lkRoom||lkRoom.state!=='connected')&&currentUser)await update(ref(db,`servers/${id}/voiceState`),{[currentUser.uid]:null}).catch(()=>{});},1200);};
const _origInitAppAfterLogin=initAppAfterLogin;initAppAfterLogin=function(){_origInitAppAfterLogin();if(!currentUser)return;onValue(ref(db,`activeVoiceSession/${currentUser.uid}`),(snap)=>{const val=snap.val();if(val&&val.deviceId&&val.deviceId!==deviceSessionId&&lkRoom&&lkRoom.state==='connected')leaveVoice(true);});};

// === ЧИСТИЙ ПАТЧ v4 (SVG-іконки, статус у каналі, демка 720/1080p, файли та ClipsBoost) ===
const SVG_MIC_ON='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/></svg>';
const SVG_MIC_OFF='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#da373c" stroke-width="2.4"><line x1="2" y1="2" x2="22" y2="22"/><path d="M18.89 13.23A7.12 7.12 0 0 0 19 12v-2"/><path d="M5 10v2a7 7 0 0 0 12 5"/><path d="M15 9.34V5a3 3 0 0 0-5.68-1.33"/><path d="M9 9v3a3 3 0 0 0 5.12 2.12"/><line x1="12" y1="19" x2="12" y2="22"/></svg>';
const SVG_DEAF_ON='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>';
const SVG_DEAF_OFF='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#da373c" stroke-width="2.4"><line x1="2" y1="2" x2="22" y2="22"/><path d="M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"/></svg>';

function refreshVoiceVisuals(){
  ['micBtn','sideMicBtn'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=isMuted?SVG_MIC_OFF:SVG_MIC_ON;});
  const d=document.getElementById('deafenBtn');if(d)d.innerHTML=isDeafened?SVG_DEAF_OFF:SVG_DEAF_ON;
  const mb=document.getElementById('myCardMuteIcon');
  if(mb){mb.style.display=(isMuted||isDeafened)?'inline-flex':'none';mb.style.gap='3px';mb.style.marginLeft='6px';mb.innerHTML=(isDeafened?SVG_DEAF_OFF:'')+SVG_MIC_OFF;}
  if((typeof currentUser !== "undefined" && currentUser?.activeServerId)&&activeCallContext?.type==='server'){
    update(ref(db,`servers/${currentUser.activeServerId}/voiceFlags`),{[currentUser.uid]:{muted:!!isMuted,deafened:!!isDeafened,sharing:!!isSharing}}).catch(()=>{});
  }
  const flags=(activeServerData&&activeServerData.voiceFlags)||{};
  document.querySelectorAll('.voice-sub-user').forEach(row=>{
    const nick=row.querySelector('span')?.textContent?.trim();
    const uid=Object.keys(allUsersCache).find(k=>allUsersCache[k]?.nick===nick)||(nick===(typeof currentUser !== "undefined" && currentUser?.nick)?currentUser.uid:null);
    const f=uid?(uid===(typeof currentUser !== "undefined" && currentUser?.uid)?{muted:isMuted,deafened:isDeafened}:(flags[uid]||{})):{};
    let box=row.querySelector('.vsub-icons');
    if(!box){box=document.createElement('span');box.className='vsub-icons';box.style.cssText='margin-left:auto;display:inline-flex;gap:4px;align-items:center;';row.appendChild(box);}
    const liveTag=f.sharing?'<span style="background:#da373c;color:#fff;font-size:9px;font-weight:900;padding:1px 5px;border-radius:4px;letter-spacing:.3px;">LIVE</span>':'';box.innerHTML=liveTag+(f.deafened?SVG_DEAF_OFF:'')+((f.muted||f.deafened)?SVG_MIC_OFF:'');
  });
}

const _oMic=toggleMic;toggleMic=async function(){await _oMic();refreshVoiceVisuals();};
const _oDeaf=toggleDeafen;toggleDeafen=async function(){await _oDeaf();refreshVoiceVisuals();};


let streamPreset={res:'720',fps:'30'};
function setStreamPreset(t,v){streamPreset[t]=v;document.getElementById('sqRes720')?.classList.toggle('active',streamPreset.res==='720');document.getElementById('sqRes1080')?.classList.toggle('active',streamPreset.res==='1080');document.getElementById('sqFps30')?.classList.toggle('active',streamPreset.fps==='30');document.getElementById('sqFps60')?.classList.toggle('active',streamPreset.fps==='60');}
function openBoostStore(){openSettings();switchSettingsTab('boost');}
const _oTab=switchSettingsTab;switchSettingsTab=function(t){['account','boost','appearance','voice','updates'].forEach(x=>{document.getElementById('stab-'+x)?.classList.toggle('active',x===t);const p=document.getElementById('spane-'+x);if(p)p.style.display=x===t?'flex':'none';});};
// === ПОВНИЙ АВТОМАТ DONATELLO API (X-Token) ===
const DONATELLO_TOKEN = '3afa30aab8a7fa1a0689bead7eefd486';
donatelloStoreUrl = ['https://donatello', '.to/', 'cl1pseez'].join('');

function openDonatelloDonate(tier) {
  try { require('electron').shell.openExternal(donatelloStoreUrl); } catch (e) { window.open(donatelloStoreUrl, '_blank'); }
  alert('1. На сторінці Donatello вкажіть ваш точний нікнейм (' + (currentUser?.nick || '') + ') у полі "Ім\'я".\n2. Оплатіть ' + (tier === 'turbo' ? '100 грн (ClipsTurbo)' : '50 грн (ClipsBoost)') + '.\n3. Поверніться сюди і натисніть "🔄 Перевірити оплату"!');
}

async function verifyDonatelloPayment() {
  if (!currentUser) return;
  const btn = document.getElementById('verifyDonateBtn');
  if (btn) { btn.disabled = true; btn.innerText = '⏳ Перевірка...'; }
  try {
    const res = await fetch(['https://donatello', '.to/api/v1/donates'].join(''), {
      headers: { 'X-Token': DONATELLO_TOKEN }
    });
    const data = await res.json();
    const list = data.content || data.data || (Array.isArray(data) ? data : []);
    const myNick = (currentUser.nick || '').trim().toLowerCase();
    const myLogin = (currentUser.login || '').trim().toLowerCase();

    let matched = null;
    for (const d of list) {
      const pubId = String(d.pubId || d.id || '');
      if (!pubId) continue;
      const client = String(d.clientName || d.name || '').trim().toLowerCase();
      const msg = String(d.message || '').trim().toLowerCase();
      const amount = parseFloat(d.amount || 0);
      if (amount >= 50 && (client === myNick || client === myLogin || msg.includes(myNick))) {
        const usedSnap = await get(ref(db, 'usedDonates/' + pubId));
        if (!usedSnap.exists()) { matched = { pubId, amount }; break; }
      }
    }

    if (!matched) {
      alert('Свіжого невикористаного донату від 50 грн з ніком "' + currentUser.nick + '" поки не знайдено. Зачекайте 10-15 секунд після оплати і натисніть ще раз!');
    } else {
      const newTier = matched.amount >= 100 ? 'turbo' : 'boost';
      await set(ref(db, 'usedDonates/' + matched.pubId), { uid: currentUser.uid, amount: matched.amount, tier: newTier, ts: Date.now() });
      await update(ref(db, 'users/' + currentUser.uid), { boostTier: newTier, boostSince: Date.now() });
      alert('🎉 Дякуємо за підтримку (' + matched.amount + ' грн)! Вам автоматично активовано ' + (newTier === 'turbo' ? '🚀 ClipsTurbo!' : '⚡ ClipsBoost!'));
      switchSettingsTab('boost');
    }
  } catch (e) {
    alert('Помилка перевірки Donatello API: ' + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.innerText = '🔄 Перевірити оплату'; }
  }
}
// === ОПТИМІЗАЦІЯ + CTRL+V СКРІНШОТИ + DRAG & DROP ФАЙЛІВ ===
window.addEventListener('paste', (e) => {
  if (!activeChatPath) return;
  const items = e.clipboardData?.items || [];
  for (const item of items) {
    if (item.kind === 'file') {
      const file = item.getAsFile();
      if (file) {
        e.preventDefault();
        handleImgSelect({ target: { files: [file], value: '' } });
        break;
      }
    }
  }
});

window.addEventListener('DOMContentLoaded', () => {
  const chatEl = document.getElementById('chatScreen');
  if (!chatEl) return;
  chatEl.addEventListener('dragover', (e) => { e.preventDefault(); chatEl.style.outline = '2px dashed #5865f2'; });
  chatEl.addEventListener('dragleave', () => { chatEl.style.outline = 'none'; });
  chatEl.addEventListener('drop', (e) => {
    e.preventDefault(); chatEl.style.outline = 'none';
    const file = e.dataTransfer?.files?.[0];
    if (file && activeChatPath) handleImgSelect({ target: { files: [file], value: '' } });
  });
});
// === ЧАСТИНА 2: Живі ефекти ClipsBoost/Turbo всюди, картка профілю з діями, редагування та закріплення повідомлень ===
function applyNickFxToEl(el, u) {
  if (!el || !u) return;
  const st = u.boostNickStyle || 'none';
  el.classList.remove('nick-fx-rainbow', 'nick-fx-chrome', 'nick-fx-gold', 'nick-fx-neon');
  el.style.background = ''; el.style.webkitBackgroundClip = ''; el.style.webkitTextFillColor = '';
  if (st === 'rainbow') el.classList.add('nick-fx-rainbow');
  else if (st === 'chrome') el.classList.add('nick-fx-chrome');
  else if (st === 'gold') el.classList.add('nick-fx-gold');
  else if (st === 'neon') el.classList.add('nick-fx-neon');
  else if (st === 'custom') {
    el.style.background = `linear-gradient(90deg,${u.boostColor1 || '#ff73fa'},${u.boostColor2 || '#00d4ff'})`;
    el.style.webkitBackgroundClip = 'text';
    el.style.webkitTextFillColor = 'transparent';
  }
}

function applyAvaFrameToEl(el, u) {
  if (!el || !u) return;
  el.classList.remove('ava-frame-neon', 'ava-frame-gold', 'ava-frame-rainbow');
  if (u.boostFrame === 'neon') el.classList.add('ava-frame-neon');
  else if (u.boostFrame === 'gold') el.classList.add('ava-frame-gold');
  else if (u.boostFrame === 'rainbow') el.classList.add('ava-frame-rainbow');
}

const _origApplyMyProfileUI = applyMyProfileUI;
applyMyProfileUI = function() {
  _origApplyMyProfileUI();
  if (!currentUser) return;
  applyNickFxToEl(document.getElementById('displayName'), currentUser);
  applyNickFxToEl(document.getElementById('cardName'), currentUser);
  ['miniAvatar', 'bigAvatar', 'previewAva'].forEach(id => applyAvaFrameToEl(document.getElementById(id), currentUser));
};

const _origOpenUserCard = openUserCard;
openUserCard = function(uid) {
  _origOpenUserCard(uid);
  const u = allUsersCache[uid];
  if (!u) return;
  const nickEl = document.getElementById('ucNick');
  if (nickEl) {
    nickEl.innerHTML = getStyledNickHtml(u);
  }
  applyAvaFrameToEl(document.getElementById('ucAvatar'), u);
  let actBox = document.getElementById('ucQuickActions');
  if (!actBox) {
    actBox = document.createElement('div');
    actBox.id = 'ucQuickActions';
    actBox.style.cssText = 'display:flex;gap:8px;margin-top:12px;';
    document.getElementById('ucRegDate')?.parentElement?.appendChild(actBox);
  }
  if (uid !== currentUser?.uid) {
    actBox.innerHTML = `<button class="call-btn" style="flex:1;margin:0;padding:8px;" onclick="closeUserCardModal();openDirectChat('${uid}')">💬 Написати</button><button class="upload-btn" style="flex:1;margin:0;padding:8px;background:#23a559;" onclick="closeUserCardModal();openDirectChat('${uid}');setTimeout(()=>startDirectCall(false),250)">📞 Подзвонити</button>`;
  } else {
    actBox.innerHTML = `<button class="call-btn" style="flex:1;margin:0;padding:8px;background:var(--boost-grad);" onclick="closeUserCardModal();openBoostStore()">⚡ Налаштувати ClipsBoost</button>`;
  }
};

async function editChatMessage(msgId, oldText) {
  if (!activeChatPath) return;
  const next = window.v54Ask('Редагувати повідомлення:', oldText);
  if (next === null || !next.trim() || next.trim() === oldText) return;
  await update(ref(db, `${activeChatPath}/messages/${msgId}`), {
    text: next.trim(), edited: true, editedAt: Date.now()
  });
}

async function pinChatMessage(author, text) {
  if (!activeChatPath) return;
  await set(ref(db, `${activeChatPath}/pinned`), { author, text: text || '📷 Вкладення' });
}

async function unpinChatMessage() {
  if (!activeChatPath) return;
  await set(ref(db, `${activeChatPath}/pinned`), null);
}

const _origSubscribeToChat = subscribeToChat;
subscribeToChat = function(path) {
  _origSubscribeToChat(path);
  onValue(ref(db, path + '/pinned'), (s) => {
    const p = s.val();
    const b = document.getElementById('pinnedMsgBanner');
    const t = document.getElementById('pinnedMsgText');
    if (!b || !t) return;
    if (p && p.text) {
      const escape = window.escapeChatHtml || (value => String(value || '').replace(/[&<>"']/g, ch =>
        ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));
      b.style.display = 'flex';
      t.innerHTML = `📌 <b>${escape(p.author)}:</b> ${escape(p.text)}`;
    }
    else b.style.display = 'none';
  });
};

// Підмальовуємо живі ефекти ClipsBoost/Turbo, кнопки редагування/закріплення та оптимізуємо картинки в чаті
const _chatObs = new MutationObserver(() => {
  document.querySelectorAll('.msg-item').forEach(item => {
    if (item.dataset.v4Styled) return;
    item.dataset.v4Styled = '1';
    const authEl = item.querySelector('.msg-author');
    if (authEl) {
      const nick = authEl.textContent.trim();
      const u = Object.values(allUsersCache).find(x => x.nick === nick);
      if (u) authEl.innerHTML = getStyledNickHtml(u);
    }
    item.querySelectorAll('img').forEach(im => { im.loading = 'lazy'; });
    const acts = item.querySelector('.msg-actions');
    const delBtn = acts?.querySelector('[title*="Видалити"]');
    if (acts && delBtn && !acts.querySelector('.v4-edit-btn')) {
      const m = delBtn.getAttribute('onclick')?.match(/deleteChatMessage\('([^']+)'\)/);
      if (m) {
        const msgId = m[1];
        const txt = item.querySelector('.msg-text')?.textContent?.trim() || '';
        const editSpan = document.createElement('span');
        editSpan.className = 'ch-act-btn v4-edit-btn';
        editSpan.title = 'Редагувати';
        editSpan.innerText = '✏️';
        editSpan.onclick = () => editChatMessage(msgId, txt);
        const pinSpan = document.createElement('span');
        pinSpan.className = 'ch-act-btn';
        pinSpan.title = 'Закріпити зверху';
        pinSpan.innerText = '📌';
        pinSpan.onclick = () => pinChatMessage(authEl?.textContent || 'User', txt);
        acts.prepend(pinSpan);
        acts.prepend(editSpan);
      }
    }
  });
});
window.addEventListener('DOMContentLoaded', () => {
  const ml = document.getElementById('messagesList');
  if (ml) _chatObs.observe(ml, { childList: true });
});
const _origOpenUserCardStatus = openUserCard;
openUserCard = function(uid) {
  _origOpenUserCardStatus(uid);
  const u = allUsersCache[uid];
  const stEl = document.getElementById('ucStatus');
  if (!u || !stEl) return;
  const p = u.presence || 'offline';
  if (p === 'offline') {
    stEl.style.color = '#8e929b';
    stEl.innerText = '⚫ Не в мережі';
  } else {
    stEl.style.color = p === 'dnd' ? '#da373c' : (p === 'idle' ? '#f0b232' : '#23a559');
    stEl.innerText = u.game ? ('🎮 Грає в ' + u.game) : (u.statusText || '🟢 У мережі');
  }
};
window.addEventListener('DOMContentLoaded', () => {
  const modal = document.getElementById('userCardModal');
  if (!modal) return;
  new MutationObserver(() => {
    if (modal.style.display === 'none') return;
    const nick = document.getElementById('ucNick')?.textContent?.trim();
    const st = document.getElementById('ucStatus');
    if (!nick || !st || typeof allUsersCache === 'undefined') return;
    const u = Object.values(allUsersCache).find(x => x.nick === nick);
    if (u && (u.presence || 'offline') === 'offline' && st.innerText !== '⚫ Не в мережі') {
      st.style.color = '#8e929b';
      st.innerText = '⚫ Не в мережі';
    }
  }).observe(modal, { attributes: true, attributeFilter: ['style'] });
});
// === ВІДСУТНІ ФУНКЦІЇ CLIPSBOOST ТА ВКЛАДЕНЬ (ДЛЯ ПК І ANDROID) ===
function getStyledNickHtml(u) {
  if (!u) return '';
  const st = u.boostNickStyle || 'none';
  const cls = st === 'rainbow' ? 'nick-fx-rainbow' : st === 'chrome' ? 'nick-fx-chrome' : st === 'gold' ? 'nick-fx-gold' : st === 'neon' ? 'nick-fx-neon' : '';
  const inline = st === 'custom' ? `background:linear-gradient(90deg,${u.boostColor1 || '#ff73fa'},${u.boostColor2 || '#00d4ff'});-webkit-background-clip:text;-webkit-text-fill-color:transparent;` : '';
  const badge = u.boostTier === 'turbo' ? '<span class="boost-badge-pill turbo">🚀 TURBO</span>' : (u.boostTier === 'boost' ? '<span class="boost-badge-pill">⚡ BOOST</span>' : '');
  return `<span class="${cls}" style="${inline}">${u.nick}</span>${badge}`;
}
function previewBoostStyle() {
  const st = document.getElementById('boostNickStyleSelect')?.value || 'none';
  const c1 = document.getElementById('boostColor1')?.value || '#ff73fa';
  const c2 = document.getElementById('boostColor2')?.value || '#00d4ff';
  const prev = document.getElementById('boostNickPreview');
  if (!prev) return;
  prev.innerText = currentUser?.nick || 'User';
  prev.className = st === 'rainbow' ? 'nick-fx-rainbow' : st === 'chrome' ? 'nick-fx-chrome' : st === 'gold' ? 'nick-fx-gold' : st === 'neon' ? 'nick-fx-neon' : '';
  if (st === 'custom') { prev.style.background = `linear-gradient(90deg,${c1},${c2})`; prev.style.webkitBackgroundClip = 'text'; prev.style.webkitTextFillColor = 'transparent'; }
  else { prev.style.background = ''; prev.style.webkitBackgroundClip = ''; prev.style.webkitTextFillColor = ''; }
}
async function saveMyBoostStyle() {
  if (!currentUser) return;
  const st = document.getElementById('boostNickStyleSelect')?.value || 'none';
  const fr = document.getElementById('boostFrameSelect')?.value || 'none';
  const c1 = document.getElementById('boostColor1')?.value || '#ff73fa';
  const c2 = document.getElementById('boostColor2')?.value || '#00d4ff';
  await update(ref(db, `users/${currentUser.uid}`), { boostNickStyle: st, boostFrame: fr, boostColor1: c1, boostColor2: c2 });
  alert('Стиль профілю збережено!');
}
function handleImgSelect(e) { sendImage(e); }
// === ЗАХИСТ CLIPSBOOST / CLIPSTURBO БЕЗ ОБХОДУ + ШТОРКА УЧАСНИКІВ НА ТЕЛЕФОНІ ===
function getStyledNickHtml(u) {
  if (!u) return '';
  const tier = u.boostTier || 'none';
  let st = u.boostNickStyle || 'none';
  if (tier === 'none') st = 'none';
  if (tier === 'boost' && ['rainbow', 'chrome', 'custom'].includes(st)) st = 'none';
  const cls = st === 'rainbow' ? 'nick-fx-rainbow' : st === 'chrome' ? 'nick-fx-chrome' : st === 'gold' ? 'nick-fx-gold' : st === 'neon' ? 'nick-fx-neon' : '';
  const inline = st === 'custom' ? `background:linear-gradient(90deg,${u.boostColor1 || '#ff73fa'},${u.boostColor2 || '#00d4ff'});-webkit-background-clip:text;-webkit-text-fill-color:transparent;` : '';
  const badge = tier === 'turbo' ? '<span class="boost-badge-pill turbo">🚀 TURBO</span>' : (tier === 'boost' ? '<span class="boost-badge-pill">⚡ BOOST</span>' : '');
  const nick = typeof window.escapeChatHtml === 'function'
    ? window.escapeChatHtml(u.nick)
    : String(u.nick || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  return `<span class="${cls}" style="${inline}">${nick}</span>${badge}`;
}

saveMyBoostStyle = async function() {
  if (!currentUser) return;
  const tier = currentUser.boostTier || 'none';
  const st = document.getElementById('boostNickStyleSelect')?.value || 'none';
  const fr = document.getElementById('boostFrameSelect')?.value || 'none';
  const c1 = document.getElementById('boostColor1')?.value || '#ff73fa';
  const c2 = document.getElementById('boostColor2')?.value || '#00d4ff';

  if (tier === 'none' && (st !== 'none' || fr !== 'none')) {
    alert('🔒 Цей ефект доступний лише з підпискою ⚡ ClipsBoost (50 грн) або 🚀 ClipsTurbo (100 грн)!');
    if (document.getElementById('boostNickStyleSelect')) document.getElementById('boostNickStyleSelect').value = 'none';
    if (document.getElementById('boostFrameSelect')) document.getElementById('boostFrameSelect').value = 'none';
    previewBoostStyle();
    return;
  }
  if (tier === 'boost' && (['rainbow', 'chrome', 'custom'].includes(st) || fr === 'rainbow')) {
    alert('🔒 Райдужний RGB, Рідкий Хром та свій градієнт доступні у 🚀 ClipsTurbo (100 грн)!');
    return;
  }
  await update(ref(db, `users/${currentUser.uid}`), { boostNickStyle: st, boostFrame: fr, boostColor1: c1, boostColor2: c2 });
  alert('✅ Стиль профілю збережено!');
};

window.toggleMobileMembers = function() {
  const ms = document.getElementById('membersSidebar');
  if (!ms) return;
  const open = ms.classList.toggle('mob-members-open');
  if (open && typeof renderServerMembers === 'function') renderServerMembers();
};

window.addEventListener('DOMContentLoaded', () => {
  const tb = document.querySelector('.top-bar');
  if (tb && !tb.querySelector('#mobMembersBtn')) {
    const btn = document.createElement('button');
    btn.id = 'mobMembersBtn';
    btn.className = 'mini-btn';
    btn.innerHTML = '👥'; btn.style.display = 'none';
    btn.title = 'Учасники сервера';
    btn.style.cssText = 'margin-left:auto;display:none;font-size:16px;';
    btn.onclick = () => window.toggleMobileMembers();
    tb.appendChild(btn);
  }
  setInterval(() => {
    const b = document.getElementById('mobMembersBtn');
    if (b) b.style.display = (window.innerWidth <= 768 && typeof activeServerData !== 'undefined' && activeServerData) ? 'inline-flex' : 'none';
  }, 500);
});
// === ПІДСВІТКА CLIPSBOOST / CLIPSTURBO СКРІЗЬ (ДРУЗІ, ЛІВИЙ СПИСОК DM, УЧАСНИКИ СЕРВЕРА, ВОЙС) ===
function isBoostActive(u) {
  return u && (u.boostTier === 'boost' || u.boostTier === 'turbo');
}

const _origApplyMyProfileUIv5 = applyMyProfileUI;
applyMyProfileUI = function() {
  _origApplyMyProfileUIv5();
  const dn = document.getElementById('displayName');
  const cn = document.getElementById('cardName');
  if (dn && currentUser) {
    dn.innerHTML = getStyledNickHtml(currentUser);
  }
  if (cn && currentUser) {
    cn.innerHTML = getStyledNickHtml(currentUser);
  }
  ['miniAvatar', 'bigAvatar', 'previewAva'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('ava-frame-neon', 'ava-frame-gold', 'ava-frame-rainbow');
    if (isBoostActive(currentUser) && currentUser.boostFrame && currentUser.boostFrame !== 'none') {
      el.classList.add('ava-frame-' + currentUser.boostFrame);
    }
  });
};

const _origRenderFriendsUIv5 = renderFriendsUI;
renderFriendsUI = function() {
  _origRenderFriendsUIv5();
  if (!currentUser) return;
  document.querySelectorAll('#dmFriendsList .channel').forEach(row => {
    const m = row.getAttribute('onclick')?.match(/openDirectChat\('([^']+)'\)/);
    if (!m) return;
    const u = allUsersCache[m[1]];
    if (!u) return;
    const nameDiv = row.children[1]?.querySelector('div:first-child');
    if (nameDiv) nameDiv.innerHTML = getStyledNickHtml(u);
    const ava = row.querySelector('.avatar');
    if (ava && isBoostActive(u) && u.boostFrame && u.boostFrame !== 'none') ava.classList.add('ava-frame-' + u.boostFrame);
  });
  document.querySelectorAll('#friendsListContainer .friend-row').forEach(row => {
    const m = row.querySelector('[onclick*="openUserCard"]')?.getAttribute('onclick')?.match(/openUserCard\('([^']+)'\)/);
    if (!m) return;
    const u = allUsersCache[m[1]];
    if (!u) return;
    const nameDiv = row.querySelector('div[style*="font-weight:600"]');
    if (nameDiv) nameDiv.innerHTML = getStyledNickHtml(u);
    const ava = row.querySelector('.avatar');
    if (ava && isBoostActive(u) && u.boostFrame && u.boostFrame !== 'none') ava.classList.add('ava-frame-' + u.boostFrame);
  });
};

const _origRenderServerMembersv5 = renderServerMembers;
renderServerMembers = function() {
  _origRenderServerMembersv5();
  document.querySelectorAll('#serverMembersList .member-item').forEach(row => {
    const m = row.getAttribute('onclick')?.match(/openUserCard\('([^']+)'\)/);
    if (!m) return;
    const u = allUsersCache[m[1]];
    if (!u) return;
    const nm = row.querySelector('.member-name');
    if (nm && isBoostActive(u) && u.boostNickStyle && u.boostNickStyle !== 'none') {
      const badgeHtml = nm.querySelector('.role-badge')?.outerHTML || '';
      nm.innerHTML = getStyledNickHtml(u) + badgeHtml;
    }
    const ava = row.querySelector('.avatar');
    if (ava && isBoostActive(u) && u.boostFrame && u.boostFrame !== 'none') ava.classList.add('ava-frame-' + u.boostFrame);
  });
};

const _origRenderChannelsv5 = renderChannels;
renderChannels = function() {
  _origRenderChannelsv5();
  document.querySelectorAll('.voice-sub-user').forEach(row => {
    const sp = row.querySelector('span');
    if (!sp) return;
    const nick = sp.textContent.trim();
    const u = Object.values(allUsersCache).find(x => x.nick === nick);
    if (u) sp.innerHTML = getStyledNickHtml(u);
    const ava = row.querySelector('.voice-sub-ava');
    if (ava && u && isBoostActive(u) && u.boostFrame && u.boostFrame !== 'none') ava.classList.add('ava-frame-' + u.boostFrame);
  });
};
applyNickFxToEl = function(el, u) {
  if (!el || !u) return;
  el.classList.remove('nick-fx-rainbow', 'nick-fx-chrome', 'nick-fx-gold', 'nick-fx-neon');
  el.style.background = ''; el.style.webkitBackgroundClip = ''; el.style.webkitTextFillColor = '';
  if (!isBoostActive(u)) return;
  const st = u.boostNickStyle || 'none';
  if (st === 'rainbow') el.classList.add('nick-fx-rainbow');
  else if (st === 'chrome') el.classList.add('nick-fx-chrome');
  else if (st === 'gold') el.classList.add('nick-fx-gold');
  else if (st === 'neon') el.classList.add('nick-fx-neon');
  else if (st === 'custom') {
    el.style.background = `linear-gradient(90deg,${u.boostColor1 || '#ff73fa'},${u.boostColor2 || '#00d4ff'})`;
    el.style.webkitBackgroundClip = 'text';
    el.style.webkitTextFillColor = 'transparent';
  }
};
// === ХВИЛЯ 1: Аватарки в чаті, лічильники непрочитаних, пошук та опитування ===
let unreadDmCounts = {};

function toggleChatSearch() {
  const inp = document.getElementById('chatSearchInp');
  if (!inp) return;
  const show = inp.style.display === 'none';
  inp.style.display = show ? 'inline-block' : 'none';
  if (show) inp.focus(); else { inp.value = ''; filterChatMessages(''); }
}

function filterChatMessages(q) {
  const term = (q || '').trim().toLowerCase();
  document.querySelectorAll('#messagesList .msg-item').forEach(el => {
    el.style.display = !term || el.textContent.toLowerCase().includes(term) ? '' : 'none';
  });
}

async function createChatPoll() {
  if (!activeChatPath || !currentUser) return;
  const q = window.v54Ask('Питання для опитування (напр. У що йдемо грати?):');
  if (!q || !q.trim()) return;
  const rawOpts = window.v54Ask('Варіанти відповідей через кому (напр. CS2, Dota 2, Minecraft):');
  if (!rawOpts || !rawOpts.trim()) return;
  const opts = rawOpts.split(',').map(s => s.trim()).filter(Boolean).slice(0, 6);
  if (opts.length < 2) return alert('Вкажіть хоча б 2 варіанти через кому!');
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  await push(ref(db, activeChatPath + '/messages'), {
    uid: currentUser.uid, author: currentUser.nick, text: '', time,
    poll: { question: q.trim(), options: opts, votes: {} }
  });
}

window.voteChatPoll = async function(msgId, optIdx) {
  if (!activeChatPath || !currentUser) return;
  await set(ref(db, `${activeChatPath}/messages/${msgId}/poll/votes/${currentUser.uid}`), optIdx);
};

const _origOpenDirectChatW1 = openDirectChat;
openDirectChat = function(friendUid) {
  unreadDmCounts[friendUid] = 0;
  _origOpenDirectChatW1(friendUid);
  const sb = document.getElementById('chatSearchBtn');
  if (sb) sb.style.display = 'inline-flex';
};

const _origSwitchTextChannelW1 = switchTextChannel;
switchTextChannel = function(ch) {
  _origSwitchTextChannelW1(ch);
  const sb = document.getElementById('chatSearchBtn');
  if (sb) sb.style.display = 'inline-flex';
};

const _origOpenHomeViewW1 = openHomeView;
openHomeView = function() {
  _origOpenHomeViewW1();
  const sb = document.getElementById('chatSearchBtn');
  const si = document.getElementById('chatSearchInp');
  if (sb) sb.style.display = 'none';
  if (si) { si.style.display = 'none'; si.value = ''; }
};

// Покращуємо рендер повідомлень: аватарки зліва + групування + картки опитувань
const _origSubChatW1 = subscribeToChat;
subscribeToChat = function(path) {
  _origSubChatW1(path);
  onValue(ref(db, path + '/messages'), (snap) => {
    const msgs = snap.val() || {};
    const list = document.getElementById('messagesList');
    const items = list.querySelectorAll('.msg-item');
    const entries = Object.entries(msgs);
    let prevUid = null;
    entries.forEach(([msgId, m], idx) => {
      const el = items[idx];
      if (!el || el.dataset.avaDone) return;
      el.dataset.avaDone = '1';
      const isClipsBot = m.uid === 'clipsbot_music';
      const u = isClipsBot
        ? { uid: m.uid, nick: 'ClipsBot', avatar: 'clipsbot' }
        : (allUsersCache[m.uid] || { nick: m.author, avatar: null });
      if (m.poll) {
        const votes = m.poll.votes || {};
        const total = Object.keys(votes).length;
        const optsHtml = (m.poll.options || []).map((opt, i) => {
          const cnt = Object.values(votes).filter(v => v === i).length;
          const pct = total > 0 ? Math.round((cnt / total) * 100) : 0;
          const mine = votes[currentUser?.uid] === i ? 'border-color:#23a559;' : '';
          const escape = window.escapeChatHtml || (value => String(value || '').replace(/[&<>"']/g, ch =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));
          return `<div class="poll-opt" style="${mine}" data-poll-message="${msgId}" data-poll-option="${i}"><div class="poll-fill" style="width:${pct}%"></div><span>${escape(opt)}</span><span>${cnt} (${pct}%)</span></div>`;
        }).join('');
        const txtEl = el.querySelector('.msg-text');
        if (txtEl) {
          const escape = window.escapeChatHtml || (value => String(value || '').replace(/[&<>"']/g, ch =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));
          txtEl.innerHTML = `<div class="poll-card"><div style="font-weight:800;font-size:14px;">📊 ${escape(m.poll.question)}</div>${optsHtml}<div style="font-size:11px;color:var(--text-muted);">Усього голосів: ${total}</div></div>`;
        }
      }
      if (prevUid === m.uid && !m.replyTo) {
        el.classList.add('grouped-msg');
        const hd = el.querySelector('.msg-head');
        if (hd) hd.style.display = 'none';
      } else {
        el.classList.add('with-ava');
        const avaHtml = isClipsBot && window.getClipsBotAvatarMarkup
          ? window.getClipsBotAvatarMarkup()
          : (u.avatar && u.avatar !== 'clipsbot' ? `<img src="${u.avatar}">` : (u.nick?.[0] || '?').toUpperCase());
        const bodyWrap = document.createElement('div');
        bodyWrap.className = 'msg-body-col';
        while (el.firstChild) bodyWrap.appendChild(el.firstChild);
        const avaCol = document.createElement('div');
        avaCol.className = 'msg-ava-col';
        if (isBoostActive(u) && u.boostFrame && u.boostFrame !== 'none') avaCol.classList.add('ava-frame-' + u.boostFrame);
        avaCol.innerHTML = avaHtml;
        avaCol.onclick = isClipsBot ? null : () => openUserCard(m.uid);
        el.appendChild(avaCol);
        el.appendChild(bodyWrap);
      }
      prevUid = m.uid;
    });
  });
};

// Лічильники непрочитаних на друзях зліва
const _origRenderFriendsW1 = renderFriendsUI;
renderFriendsUI = function() {
  _origRenderFriendsW1();
  document.querySelectorAll('#dmFriendsList .channel').forEach(row => {
    const m = row.getAttribute('onclick')?.match(/openDirectChat\('([^']+)'\)/);
    if (!m) return;
    const cnt = unreadDmCounts[m[1]] || 0;
    if (cnt > 0 && !row.querySelector('.unread-badge')) {
      const b = document.createElement('span');
      b.className = 'unread-badge';
      b.innerText = cnt > 9 ? '9+' : cnt;
      row.appendChild(b);
    }
  });
};

const _origPlayPingW1 = playMessagePing;
playMessagePing = function() {
  _origPlayPingW1();
  if (typeof renderFriendsUI === 'function') renderFriendsUI();
};
// === ХВИЛЯ 2: Кастомний Soundpad (MP3/WAV з лімітами підписки) + Watch Together (YouTube) ===
let customSounds = [];
try { customSounds = JSON.parse(localStorage.getItem('clipscord_custom_sounds') || '[]'); } catch (e) {}

function renderCustomSoundpad() {
  const box = document.getElementById('customSoundpadList');
  if (!box) return;
  box.innerHTML = customSounds.map((s, idx) =>
    `<div style="display:inline-flex;align-items:center;gap:2px;"><button class="sp-btn" onclick="playCustomSound(${idx})">🔊 ${s.name}</button><button class="mini-btn" style="width:20px;height:20px;font-size:10px;color:#da373c;" onclick="removeCustomSound(${idx})" title="Видалити">✕</button></div>`
  ).join('');
}

window.uploadCustomSound = function(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const tier = currentUser?.boostTier || 'none';
  const maxSounds = tier === 'turbo' ? 25 : (tier === 'boost' ? 10 : 3);
  if (customSounds.length >= maxSounds) {
    alert(`Ліміт власних звуків для вашого тарифу: ${maxSounds} шт. (у ⚡ ClipsBoost до 10, у 🚀 ClipsTurbo до 25)!`);
    e.target.value = '';
    return;
  }
  if (file.size > 1.5 * 1024 * 1024) {
    alert('Оберіть короткий аудіофайл (мем) до 1.5 МБ!');
    e.target.value = '';
    return;
  }
  const name = window.v54Ask('Назва кнопки для цього звуку:', file.name.replace(/\.[^.]+$/, '').slice(0, 14));
  if (!name || !name.trim()) return;
  const reader = new FileReader();
  reader.onload = () => {
    customSounds.push({ name: name.trim(), data: reader.result });
    localStorage.setItem('clipscord_custom_sounds', JSON.stringify(customSounds));
    renderCustomSoundpad();
  };
  reader.readAsDataURL(file);
  e.target.value = '';
};

window.removeCustomSound = function(idx) {
  customSounds.splice(idx, 1);
  localStorage.setItem('clipscord_custom_sounds', JSON.stringify(customSounds));
  renderCustomSoundpad();
};

window.playCustomSound = function(idx) {
  const item = customSounds[idx];
  if (!item) return;
  const audio = new Audio(item.data);
  audio.volume = 0.7;
  audio.play().catch(() => {});
  if (lkRoom && lkRoom.state === 'connected') {
    lkRoom.localParticipant.publishData(new TextEncoder().encode(JSON.stringify({ type: 'custom_sound', data: item.data })), { reliable: true }).catch(() => {});
  }
};

function parseYoutubeEmbed(url) {
  const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? `https://youtube.com{m[1]}?autoplay=1&rel=0` : null;
}

window.startWatchTogether = async function() {
  const raw = window.v54Ask('Вставте посилання на відео YouTube для спільного перегляду:');
  if (!raw) return;
  const embedUrl = parseYoutubeEmbed(raw.trim());
  if (!embedUrl) return alert('Невірне посилання на YouTube! Скопіюйте посилання на ролик.');
  applyWatchTogetherUI(embedUrl, currentUser?.nick || 'Учасник');
  if (activeCallContext?.serverId && activeCallContext?.channelName) {
    await set(ref(db, `servers/${activeCallContext.serverId}/watchTogether/${activeCallContext.channelName}`), {
      url: embedUrl, by: currentUser?.nick || 'User', ts: Date.now()
    });
  }
};

window.stopWatchTogether = async function() {
  applyWatchTogetherUI(null);
  if (activeCallContext?.serverId && activeCallContext?.channelName) {
    await set(ref(db, `servers/${activeCallContext.serverId}/watchTogether/${activeCallContext.channelName}`), null);
  }
};

function applyWatchTogetherUI(embedUrl, byNick = '') {
  const box = document.getElementById('watchTogetherBox');
  const frame = document.getElementById('wtFrame');
  const ttl = document.getElementById('wtTitle');
  if (!box || !frame) return;
  if (embedUrl) {
    box.style.display = 'flex';
    if (frame.src !== embedUrl) frame.src = embedUrl;
    if (ttl) ttl.innerText = `📺 Watch Together — увімкнув ${byNick}`;
  } else {
    box.style.display = 'none';
    frame.src = '';
  }
}

window.addEventListener('DOMContentLoaded', () => {
  renderCustomSoundpad();
  
});
// === ХВИЛЯ 3: Бейджі досягнень (Творець, Саппортер) + GIF-банер профілю (ClipsTurbo) ===
const _origOpenSettingsW3 = openSettings;
openSettings = function() {
  _origOpenSettingsW3();
  const gifInp = document.getElementById('bannerGifInput');
  if (gifInp && currentUser) gifInp.value = currentUser.bannerGif || '';
};

const _origSaveProfileW3 = saveProfileSettings;
saveProfileSettings = async function() {
  await _origSaveProfileW3();
  const gifUrl = document.getElementById('bannerGifInput')?.value.trim() || '';
  if (gifUrl && currentUser?.boostTier !== 'turbo') {
    alert('🔒 Живий GIF-банер профілю доступний лише з підпискою 🚀 ClipsTurbo (100 грн)!');
    return;
  }
  await update(ref(db, 'users/' + currentUser.uid), { bannerGif: gifUrl });
};

const _origApplyProfileW3 = applyMyProfileUI;
applyMyProfileUI = function() {
  _origApplyProfileW3();
  const pb = document.getElementById('previewBanner');
  if (pb && currentUser) {
    if (currentUser.boostTier === 'turbo' && currentUser.bannerGif) {
      pb.style.background = `url('${currentUser.bannerGif}') center/cover no-repeat`;
    } else {
      pb.style.background = currentUser.bannerColor || '#5865f2';
    }
  }
};

const _origOpenUserCardW3 = openUserCard;
openUserCard = function(uid) {
  _origOpenUserCardW3(uid);
  const u = allUsersCache[uid];
  if (!u) return;
  const ucb = document.getElementById('ucBanner');
  if (ucb) {
    if (u.boostTier === 'turbo' && u.bannerGif) ucb.style.background = `url('${u.bannerGif}') center/cover no-repeat`;
    else ucb.style.background = u.bannerColor || '#5865f2';
  }
  const bRow = document.getElementById('ucBadgesRow');
  if (bRow) {
    let badges = '';
    const isCreator = ['cl1p', 'cl1pse', 'admin'].some(k => (u.uid || '').toLowerCase().includes(k) || (u.nick || '').toLowerCase().includes(k));
    if (isCreator) badges += '<span class="achieve-badge creator">👑 Творець Clipscord</span>';
    if (u.boostTier === 'turbo') badges += '<span class="achieve-badge">🚀 Turbo Саппортер</span>';
    else if (u.boostTier === 'boost') badges += '<span class="achieve-badge">⚡ Boost Саппортер</span>';
    bRow.innerHTML = badges;
  }
};
// Voice call duration timer.
let voiceTimerInterval = null, voiceJoinedAt = 0;

function startVoiceCallTimer() {
  clearInterval(voiceTimerInterval);
  voiceJoinedAt = Date.now();
  voiceTimerInterval = setInterval(() => {
    const el = document.getElementById('voiceCallTimer');
    if (!el) return;
    const sec = Math.floor((Date.now() - voiceJoinedAt) / 1000);
    const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    const pad = n => String(n).padStart(2, '0');
    el.innerText = h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
  }, 1000);
}

const _origConnLkBot = connectLiveKitMedia;
connectLiveKitMedia = async function(roomId, labelTitle, callType) {
  await _origConnLkBot(roomId, labelTitle, callType);
  startVoiceCallTimer();
};

const _origLeaveVoiceBot = leaveVoice;
leaveVoice = async function(silent = false) {
  clearInterval(voiceTimerInterval);
  await _origLeaveVoiceBot(silent);
};

let voiceMediaRec = null, voiceRecChunks = [], isRecordingVoiceNote = false;
window.toggleVoiceMessageRecord = async function() {
  if (!activeChatPath || !currentUser) return;
  const btn = document.getElementById('voiceNoteBtn');
  if (!isRecordingVoiceNote) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceRecChunks = []; voiceMediaRec = new MediaRecorder(stream);
      voiceMediaRec.ondataavailable = e => { if (e.data.size > 0) voiceRecChunks.push(e.data); };
      voiceMediaRec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        const rd = new FileReader();
        rd.onload = async () => { await push(ref(db, activeChatPath + '/messages'), { uid: currentUser.uid, author: currentUser.nick, text: '', voiceAudio: rd.result, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }); };
        rd.readAsDataURL(new Blob(voiceRecChunks, { type: 'audio/webm' }));
      };
      voiceMediaRec.start(); isRecordingVoiceNote = true; if (btn) { btn.style.background = '#da373c'; btn.style.color = '#fff'; }
    } catch (e) { alert('Немає доступу до мікрофона: ' + e.message); }
  } else {
    isRecordingVoiceNote = false; if (btn) { btn.style.background = ''; btn.style.color = ''; }
    if (voiceMediaRec && voiceMediaRec.state !== 'inactive') voiceMediaRec.stop();
  }
};
const _origTyp = handleTypingInput;
handleTypingInput = function() {
  _origTyp();
  const inp = document.getElementById('chatInput'), box = document.getElementById('mentionAutocomplete');
  if (!inp || !box) return;
  const m = inp.value.match(/@([a-zA-Zа-яА-ЯіІїЇєЄ0-9_]*)$/);
  if (!m) { box.style.display = 'none'; return; }
  const list = [{ nick: 'everyone' }, ...Object.values(allUsersCache || {})].filter(u => u.nick && u.nick.toLowerCase().includes(m[1].toLowerCase())).slice(0, 6);
  box.style.display = list.length ? 'flex' : 'none';
  box.innerHTML = list.map(u => `<div class="mention-item" onclick="insertMention('${u.nick}')">@${u.nick}</div>`).join('');
};
window.insertMention = function(n) { const i = document.getElementById('chatInput'); if (i) { i.value = i.value.replace(/@([a-zA-Zа-яА-ЯіІїЇєЄ0-9_]*)$/, '@' + n + ' '); i.focus(); } const b = document.getElementById('mentionAutocomplete'); if (b) b.style.display = 'none'; };
window.toggleVoiceMessageRecord = async function() {
  if (!activeChatPath || !currentUser) return;
  const btn = document.getElementById('voiceNoteBtn');
  if (!isRecordingVoiceNote) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      voiceRecChunks = [];
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
      voiceMediaRec = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 32000 }) : new MediaRecorder(stream);
      voiceMediaRec.ondataavailable = e => { if (e.data && e.data.size > 0) voiceRecChunks.push(e.data); };
      voiceMediaRec.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (!voiceRecChunks.length) return alert('Не вдалося записати звук з мікрофона.');
        const blob = new Blob(voiceRecChunks, { type: mime || 'audio/webm' });
        const rd = new FileReader();
        rd.onload = async () => {
          try {
            await push(ref(db, activeChatPath + '/messages'), {
              uid: currentUser.uid, author: currentUser.nick, text: '',
              voiceAudio: rd.result, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            });
          } catch (err) { alert('Помилка відправки голосового: ' + err.message); }
        };
        rd.readAsDataURL(blob);
      };
      voiceMediaRec.start(250);
      isRecordingVoiceNote = true;
      if (btn) { btn.style.background = '#da373c'; btn.style.color = '#fff'; }
    } catch (e) { alert('Дозвольте доступ до мікрофона в налаштуваннях телефона: ' + e.message); }
  } else {
    isRecordingVoiceNote = false;
    if (btn) { btn.style.background = ''; btn.style.color = ''; }
    if (voiceMediaRec && voiceMediaRec.state !== 'inactive') voiceMediaRec.stop();
  }
};
// === ГАРАНТОВАНИЙ РЕНДЕР ГОЛОСОВИХ ПОВІДОМЛЕНЬ, ОПИТУВАНЬ ТА ХРЕСТИКІВ-НУЛИКІВ ===
const _origSubChatFinal = subscribeToChat;
subscribeToChat = function(path) {
  _origSubChatFinal(path);
  onValue(ref(db, path + '/messages'), (snap) => {
    setTimeout(() => {
      const msgs = snap.val() || {};
      const list = document.getElementById('messagesList');
      if (!list) return;
      const items = list.querySelectorAll('.msg-item');
      Object.entries(msgs).forEach(([msgId, m], idx) => {
        const el = items[idx];
        if (!el) return;
        const txtEl = el.querySelector('.msg-text');
        if (m.voiceAudio && /^data:audio\/(?:webm|ogg|mp4|mpeg)(?:;[a-z0-9._=-]+)*;base64,/i.test(m.voiceAudio) && txtEl && !txtEl.querySelector('audio')) {
          const safeAudio = window.escapeChatHtml ? window.escapeChatHtml(m.voiceAudio) : m.voiceAudio;
          txtEl.innerHTML = `<div style="display:flex;align-items:center;gap:8px;margin-top:4px;background:var(--bg-side);border:1px solid var(--border);padding:8px 12px;border-radius:10px;width:fit-content;"><span style="font-size:12px;font-weight:700;color:#23a559;">🎙️ Голосове:</span><audio controls src="${safeAudio}" style="height:32px;max-width:240px;"></audio></div>`;
        }
      });
    }, 60);
  });
};
const _origOpenUserCardTester = openUserCard;
openUserCard = function(uid) {
  _origOpenUserCardTester(uid);
  const u = allUsersCache[uid];
  const bRow = document.getElementById('ucBadgesRow');
  if (!u || !bRow) return;
  const isTester = ['eneli'].some(k => (u.uid || '').toLowerCase().includes(k) || (u.nick || '').toLowerCase().includes(k));
  if (isTester && !bRow.innerHTML.includes('Головний тестувальник')) {
    bRow.innerHTML += '<span class="achieve-badge tester">🧪 Головний тестувальник Clipscord</span>';
  }
};
// === АУДИТ-ФІКС: Watch Together YouTube + /roll, /coin, /ttt + підсвітка @згадок ===
parseYoutubeEmbed = function(url) {
  const m = String(url || '').match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? (['https://www.youtube', '.com/embed/'].join('') + m[1] + '?autoplay=1&rel=0') : null;
};

window.playTttMove = async function(msgId, idx) {
  if (!activeChatPath || !currentUser) return;
  const snap = await get(ref(db, `${activeChatPath}/messages/${msgId}/ttt`));
  const g = snap.val();
  if (!g || g.winner || g.board[idx]) return;
  if (!g.playerO && g.playerX !== currentUser.uid) g.playerO = currentUser.uid;
  const isX = g.turn === 'X' && g.playerX === currentUser.uid;
  const isO = g.turn === 'O' && g.playerO === currentUser.uid;
  if (!isX && !isO) return;
  g.board[idx] = g.turn;
  const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for (const [a,b,c] of wins) {
    if (g.board[a] && g.board[a] === g.board[b] && g.board[a] === g.board[c]) g.winner = currentUser.nick;
  }
  if (!g.winner && !g.board.includes('')) g.winner = 'Нічия';
  g.turn = g.turn === 'X' ? 'O' : 'X';
  await set(ref(db, `${activeChatPath}/messages/${msgId}/ttt`), g);
};

const _origSendAudit = sendMessage;
sendMessage = async function() {
  const inp = document.getElementById('chatInput');
  const raw = (inp?.value || '').trim();
  const low = raw.toLowerCase();
  if (low === '/roll' || low === '/dice') {
    inp.value = `🎲 ${currentUser?.nick} викинув(ла): ${Math.floor(Math.random() * 100) + 1} (із 100)`;
  } else if (low === '/coin') {
    inp.value = `🪙 ${currentUser?.nick} підкинув(ла) монетку: ${Math.random() < 0.5 ? '🦅 Орел' : '🪙 Решка'}`;
  } else if (low === '/ttt') {
    inp.value = '';
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    await push(ref(db, activeChatPath + '/messages'), {
      uid: currentUser.uid, author: currentUser.nick, text: '', time,
      ttt: { board: ['','','','','','','','',''], turn: 'X', playerX: currentUser.uid, playerO: null, winner: null }
    });
    return;
  }
  await _origSendAudit();
};

const _origSubAudit = subscribeToChat;
subscribeToChat = function(path) {
  _origSubAudit(path);
  onValue(ref(db, path + '/messages'), (snap) => {
    setTimeout(() => {
      const msgs = snap.val() || {};
      const items = document.querySelectorAll('#messagesList .msg-item');
      Object.entries(msgs).forEach(([msgId, m], idx) => {
        const el = items[idx];
        if (!el) return;
        const txtEl = el.querySelector('.msg-text');
        if (m.ttt && txtEl && !txtEl.querySelector('.ttt-grid')) {
          const g = m.ttt;
          const st = g.winner ? `🏆 Переможець: <b>${g.winner}</b>` : `Хід: <b>${g.turn}</b>`;
          const escape = window.escapeChatHtml || (value => String(value || '').replace(/[&<>"']/g, ch =>
            ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])));
          const safeWinner = g.winner ? escape(g.winner) : '';
          const safeTurn = escape(g.turn);
          const safeState = g.winner ? `🏆 Переможець: <b>${safeWinner}</b>` : `Хід: <b>${safeTurn}</b>`;
          const cells = g.board.map((v, i) => `<button class="ttt-cell" data-ttt-message="${msgId}" data-ttt-cell="${i}">${escape(v)}</button>`).join('');
          txtEl.innerHTML = `<div class="poll-card"><div style="font-weight:800;">❌⭕ Хрестики-нулики</div><div style="font-size:12px;color:var(--text-sub);">${safeState}</div><div class="ttt-grid">${cells}</div></div>`;
        }
        if (m.text && currentUser && (m.text.includes('@' + currentUser.nick) || m.text.includes('@everyone'))) el.classList.add('mentioned-me');
        if (txtEl && !el.dataset.mentionStyled && !m.voiceAudio && !m.ttt && !m.poll && !m.isBot) {
          el.dataset.mentionStyled = '1';
          txtEl.innerHTML = txtEl.innerHTML.replace(/(@[a-zA-Zа-яА-ЯіІїЇєЄ0-9_]+)/g, '<span class="mention-tag">$1</span>');
        }
      });
    }, 80);
  });
};
// === КІК БОТА ТА УЧАСНИКІВ ІЗ ГОЛОСОВОГО КАНАЛУ БЕЗ БАГІВ ===
window.kickFromVoiceChannel = async function(targetUid, event) {
  if (event) event.stopPropagation();
  if (!activeServerData) return;
  if (targetUid === 'clipsbot_music') {
    await window.clipsBotController?.stop();
    return;
  }
  const perm = getMyServerPerm();
  if (perm !== 'admin' && perm !== 'mod') return alert('Тільки Власник, Адмін або Модератор може виганяти з голосового каналу!');
  await update(ref(db, `servers/${activeServerData.id}/voiceState`), { [targetUid]: null });
  await update(ref(db, `servers/${activeServerData.id}/voiceFlags`), { [targetUid]: null });
  await set(ref(db, `servers/${activeServerData.id}/voiceKicks/${targetUid}`), Date.now());
};

function renderVoiceKickButtons() {
  if (!activeServerData || !currentUser) return;
  const perm = getMyServerPerm();
  const canKick = perm === 'admin' || perm === 'mod' || activeServerData.owner === currentUser.uid;
  document.querySelectorAll('.voice-sub-user').forEach(row => {
    const uid = row.dataset.uid;
    if (!uid || uid === currentUser.uid) return;
    if (uid !== 'clipsbot_music' && !canKick) return;
    let kBtn = row.querySelector('.vsub-kick-btn');
    if (!kBtn) {
      kBtn = document.createElement('span');
      kBtn.className = 'vsub-kick-btn';
      kBtn.innerText = '✖';
      kBtn.title = uid === 'clipsbot_music' ? 'Вигнати бота' : 'Вигнати з голосового каналу';
      kBtn.style.cssText = 'margin-left:6px;color:#da373c;font-weight:900;font-size:12px;cursor:pointer;padding:1px 5px;border-radius:4px;background:rgba(218,55,60,0.16);';
      kBtn.onclick = (e) => window.kickFromVoiceChannel(uid, e);
      row.appendChild(kBtn);
    }
  });
}

// Слухач примусового відключення (якщо тебе вигнали з каналу)
let lastHandledKickTs = 0;
window.addEventListener('DOMContentLoaded', () => {
  setInterval(async () => {
    if (!activeServerData || !currentUser || !lkRoom || lkRoom.state !== 'connected') return;
    const kTs = activeServerData.voiceKicks?.[currentUser.uid] || 0;
    if (kTs && kTs > lastHandledKickTs && (Date.now() - kTs < 15000)) {
      lastHandledKickTs = kTs;
      await set(ref(db, `servers/${activeServerData.id}/voiceKicks/${currentUser.uid}`), null).catch(() => {});
      await leaveVoice();
      alert('⚠️ Модератор або адміністратор відключив вас від голосового каналу.');
    }
  }, 800);
});
const _origOpenUserCardUwu = openUserCard;
openUserCard = function(uid) {
  _origOpenUserCardUwu(uid);
  const u = allUsersCache[uid];
  const bRow = document.getElementById('ucBadgesRow');
  if (!u || !bRow) return;
  const isUwu = ['uwugril'].some(k => (u.uid || '').toLowerCase().includes(k) || (u.nick || '').toLowerCase().includes(k));
  if (isUwu && !bRow.innerHTML.includes('Головний баг Clipscord')) {
    bRow.innerHTML += '<span class="achieve-badge uwu">🐛 Головний баг Clipscord</span>';
  }
};
// === АВТОПЕРЕВІРКА СТАРОЇ ВЕРСІЇ КЛІЄНТА (ПК ТА ANDROID) ===
const CLIENT_APP_VERSION = '4.4.0';

async function checkOutdatedClientBanner() {
  try {
    const apiUrl = ['https://api.github', '.com/repos/bublicft48/clipscord/releases/latest'].join('');
    const res = await fetch(apiUrl);
    if (!res.ok) return;
    const data = await res.json();
    const latestTag = String(data.tag_name || '').replace(/^v/i, '').trim();
    if (latestTag && latestTag !== CLIENT_APP_VERSION) {
      if (document.getElementById('outdatedVerBanner')) return;
      const bar = document.createElement('div');
      bar.id = 'outdatedVerBanner';
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;background:linear-gradient(90deg,#da373c,#f0b232);color:#fff;font-size:12px;font-weight:800;padding:7px 14px;z-index:9990;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 4px 16px rgba(0,0,0,0.5);';
      bar.innerHTML = `<span>⚠️ Ви сидите на старій версії Clipscord (${CLIENT_APP_VERSION})! Вийшла нова версія v${latestTag}.</span><button onclick="triggerClientUpdateAction()" style="background:#fff;color:#111;border:none;border-radius:6px;padding:3px 10px;font-weight:800;cursor:pointer;">🔄 Оновити</button>`;
      document.body.appendChild(bar);
    }
  } catch (e) {}
}

window.triggerClientUpdateAction = function() {
  const isMob = /Android|iPhone|iPad/i.test(navigator.userAgent);
  if (isMob) {
    window.open(['https://github', '.com/bublicft48/clipscord/releases/latest'].join(''), '_system');
  } else {
    openSettings();
    switchSettingsTab('updates');
    manualCheckUpdates();
  }
};

window.addEventListener('DOMContentLoaded', () => {
  // checkOutdatedClientBanner disabled on startup
});


// === СПІЛЬНИЙ ТАЙМЕР ГОЛОСОВОГО КАНАЛУ ДЛЯ ВСІХ УЧАСНИКІВ ===
const _origConnSharedTimer = connectLiveKitMedia;
connectLiveKitMedia = async function(roomId, labelTitle, callType = 'server') {
  await _origConnSharedTimer(roomId, labelTitle, callType);
  if (callType === 'server' && activeServerData) {
    const startSnap = await get(ref(db, `servers/${activeServerData.id}/voiceStartTime/${labelTitle}`));
    if (!startSnap.exists()) {
      await set(ref(db, `servers/${activeServerData.id}/voiceStartTime/${labelTitle}`), Date.now());
    }
  }
};

const _origLeaveSharedTimer = leaveVoice;
leaveVoice = async function(silent = false) {
  const srvId = activeServerData?.id;
  const chName = activeCallContext?.type === 'server' ? activeCallContext.channelName : null;
  await _origLeaveSharedTimer(silent);
  if (srvId && chName) {
    const vsSnap = await get(ref(db, `servers/${srvId}/voiceState`));
    const vs = vsSnap.val() || {};
    const stillInRoom = Object.entries(vs).some(([uid, r]) => uid !== 'clipsbot_music' && r === chName);
    if (!stillInRoom) {
      await set(ref(db, `servers/${srvId}/voiceStartTime/${chName}`), null).catch(() => {});
    }
  }
};

window.addEventListener('DOMContentLoaded', () => {
  setInterval(() => {
    if (!activeServerData) return;
    const vState = activeServerData.voiceState || {};
    const vStarts = activeServerData.voiceStartTime || {};
    const pad = n => String(n).padStart(2, '0');
    document.querySelectorAll('#voiceChannelsContainer .channel').forEach(row => {
      const sp = row.querySelector('span');
      if (!sp) return;
      const chName = sp.textContent.replace(/^🔊\s*/, '').trim();
      const hasPeople = Object.entries(vState).some(([uid, r]) => uid !== 'clipsbot_music' && r === chName);
      const startTs = vStarts[chName];
      let badge = row.querySelector('.vch-shared-timer');
      if (hasPeople && startTs) {
        const sec = Math.max(0, Math.floor((Date.now() - startTs) / 1000));
        const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
        const fmt = h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'vch-shared-timer';
          badge.style.cssText = 'margin-left:auto;margin-right:6px;font-size:11px;font-weight:800;color:#23a559;background:rgba(35,165,89,0.14);padding:1px 6px;border-radius:6px;';
          const acts = row.querySelector('.ch-actions');
          if (acts) row.insertBefore(badge, acts); else row.appendChild(badge);
        }
        if (badge.innerText !== fmt) badge.innerText = fmt;
      } else if (badge) {
        badge.remove();
      }
    });
  }, 1000);
});
// === СИСТЕМА БОТІВ CLIPSCORD (КАТАЛОГ, ДОДАВАННЯ НА СЕРВЕР, ПЕРЕВІРКА ТА БІРКА BOT) ===
const OFFICIAL_BOTS = [
  { id: 'clipsbot_music', name: 'ClipsBot', avatar: 'icon.ico', desc: 'Музичний бот для голосових каналів (!msearch, !mplay, !mskip, !mstop).' }
];

window.openBotsModal = function() {
  if (window.toggleMobileMenu) window.toggleMobileMenu(false);
  const sel = document.getElementById('botTargetServerSelect');
  const modal = document.getElementById('botsModal');
  if (!sel || !modal || !currentUser) return;
  const entries = Object.entries(currentUser.servers || {});
  if (!entries.length) return alert('Спочатку створіть або приєднайтесь до сервера!');
  const curSrvId = activeServerData?.id || currentUser.activeServerId || entries[0][0];
  sel.innerHTML = entries.map(([id, name]) => `<option value="${id}" ${id === curSrvId ? 'selected' : ''}>${name} (${id})</option>`).join('');
  modal.style.display = 'flex';
  renderBotsCatalog();
};

window.closeBotsModal = function() {
  const modal = document.getElementById('botsModal');
  if (modal) modal.style.display = 'none';
};

window.renderBotsCatalog = async function() {
  const sel = document.getElementById('botTargetServerSelect');
  const box = document.getElementById('botsCatalogList');
  if (!sel || !box) return;
  const srvId = sel.value;
  const snap = await get(ref(db, `servers/${srvId}/bots`));
  const addedBots = snap.val() || {};
  const allList = [...OFFICIAL_BOTS];
  Object.entries(addedBots).forEach(([bid, b]) => {
    if (bid !== 'clipsbot_music' && b) allList.push({ id: bid, name: b.name, avatar: 'icon.ico', desc: `Власний бот • Команда: ${b.cmd || '!info'}` });
  });
  box.innerHTML = allList.map(b => {
    const isAdded = !!addedBots[b.id];
    const btnHtml = isAdded
      ? `<button class="call-btn" style="width:auto;margin:0;padding:7px 14px;background:#da373c;font-size:12px;" onclick="toggleBotOnServer('${srvId}','${b.id}',false)">Прибрати</button>`
      : `<button class="call-btn" style="width:auto;margin:0;padding:7px 14px;background:#23a559;font-size:12px;" onclick="toggleBotOnServer('${srvId}','${b.id}',true)">➕ Додати</button>`;
    return `<div class="bot-card-item"><div style="display:flex;align-items:center;gap:12px;min-width:0;"><img src="${b.avatar}" style="width:42px;height:42px;border-radius:12px;flex-shrink:0;"><div style="min-width:0;"><div style="font-size:15px;font-weight:800;">${b.name}<span class="bot-tag-badge">BOT</span></div><div style="font-size:12px;color:var(--text-sub);margin-top:2px;">${b.desc}</div></div></div><div style="flex-shrink:0;">${btnHtml}</div></div>`;
  }).join('');
};

window.toggleBotOnServer = async function(srvId, botId, add) {
  if (add) {
    const meta = OFFICIAL_BOTS.find(x => x.id === botId) || { id: botId, name: 'ClipsBot', avatar: 'icon.ico' };
    const avatar = botId === 'clipsbot_music' ? (window.getClipsBotAvatarSrc?.() || meta.avatar) : meta.avatar;
    await set(ref(db, `servers/${srvId}/bots/${botId}`), { id: botId, name: meta.name, avatar, addedAt: Date.now() });
  } else {
    const server = activeServerData?.id === srvId ? activeServerData : null;
    const removedBot = server?.bots?.[botId];
    const wasMusicBot = botId === 'clipsbot_music' || removedBot?.botType === 'music';
    const hasOtherMusicBot = Object.entries(server?.bots || {}).some(([id, bot]) =>
      id !== botId && bot && bot.botType === 'music');
    await set(ref(db, `servers/${srvId}/bots/${botId}`), null);
    if (wasMusicBot) {
      const patch = { [`voiceState/${botId}`]: null };
      if (!hasOtherMusicBot) {
        patch.botState = null;
        Object.keys(server?.voiceState || {}).forEach(uid => {
          if (uid === 'clipsbot_music' || uid.startsWith('mbot_') || server?.bots?.[uid]?.botType === 'music') {
            patch[`voiceState/${uid}`] = null;
          }
        });
      }
      await update(ref(db, `servers/${srvId}`), patch);
    }
  }
  renderBotsCatalog();
};

window.createCustomServerBot = async function() {
  const sel = document.getElementById('botTargetServerSelect');
  const name = document.getElementById('customBotNameInput')?.value.trim();
  const cmd = document.getElementById('customBotCmdInput')?.value.trim();
  const reply = document.getElementById('customBotReplyInput')?.value.trim();
  if (!sel?.value || !name || !cmd || !reply) return alert('Заповніть ім\'я бота, команду та відповідь!');
  const botId = 'cbot_' + Date.now();
  await set(ref(db, `servers/${sel.value}/bots/${botId}`), { id: botId, name, avatar: 'icon.ico', cmd: cmd.toLowerCase(), reply, addedAt: Date.now() });
  document.getElementById('customBotNameInput').value = '';
  document.getElementById('customBotCmdInput').value = '';
  document.getElementById('customBotReplyInput').value = '';
  renderBotsCatalog();
};

const _origSendBotGuard = sendMessage;
sendMessage = async function() {
  const inp = document.getElementById('chatInput');
  const raw = (inp?.value || '').trim();
  const low = raw.toLowerCase();
  if (activeServerData?.bots && raw) {
    const matchedBot = Object.values(activeServerData.bots).find(b =>
      b && b.botType !== 'music' && b.cmd && low === b.cmd.toLowerCase());
    if (matchedBot) {
      await _origSendBotGuard();
      if (activeChatPath) {
        await push(ref(db, activeChatPath + '/messages'), {
          uid: matchedBot.id,
          author: matchedBot.name,
          text: matchedBot.reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isBot: true
        });
      }
      return;
    }
  }
  await _origSendBotGuard();
};

const _origRenderMembersBots = renderServerMembers;
renderServerMembers = function() {
  _origRenderMembersBots();
  if (!activeServerData) return;
  document.getElementById('serverBotsList')?.remove();
  const bots = Object.entries(activeServerData.bots || {})
    .filter(([id, bot]) => bot && id !== 'clipsbot_music' && bot.id !== 'clipsbot_music')
    .map(([, bot]) => bot);
  if (!bots.length) return;
  const listEl = document.getElementById('serverMembersList');
  const cntEl = document.getElementById('onlineCount');
  if (cntEl) cntEl.innerText = parseInt(cntEl.innerText || '0', 10) + bots.length;
  if (listEl) {
    const botList = document.createElement('div');
    botList.id = 'serverBotsList';
    botList.innerHTML = bots.map(b => `<div class="member-item" style="border-left:2px solid #5865f2;padding-left:6px;"><div class="ava-wrap"><div class="avatar"><img src="${b.avatar || 'icon.ico'}"></div><span class="status-dot online"></span></div><div style="overflow:hidden;"><div class="member-name" style="color:#a5b4fc;">${b.name}<span class="bot-tag-badge">BOT</span></div><div class="member-sub">Бот сервера</div></div></div>`).join('');
    listEl.appendChild(botList);
  }
};
window.toggleBotTypeFields = function() {
  const t = document.getElementById('customBotTypeSelect')?.value || 'music';
  const cmdInp = document.getElementById('customBotCmdInput');
  const repInp = document.getElementById('customBotReplyInput');
  if (cmdInp) cmdInp.placeholder = t === 'music' ? 'Префікс музики (напр. v!)' : 'Команда в чаті (напр. !info)';
  if (repInp) repInp.style.display = t === 'chat' ? 'block' : 'none';
};

renderBotsCatalog = async function() {
  const sel = document.getElementById('botTargetServerSelect');
  const box = document.getElementById('botsCatalogList');
  if (!sel || !box) return;
  const srvId = sel.value;
  const snap = await get(ref(db, `servers/${srvId}/bots`));
  const addedBots = snap.val() || {};

  const musicBots = [...OFFICIAL_BOTS];
  const chatBots = [];

  Object.entries(addedBots).forEach(([bid, b]) => {
    if (!b || bid === 'clipsbot_music') return;
    if (b.botType === 'music') {
      musicBots.push({ id: bid, name: b.name, avatar: 'icon.ico', desc: `Музичний бот • Команди: ${b.cmd}search, ${b.cmd}play, ${b.cmd}queue, ${b.cmd}pause, ${b.cmd}resume, ${b.cmd}skip, ${b.cmd}stop` });
    } else {
      chatBots.push({ id: bid, name: b.name, avatar: 'icon.ico', desc: `Чат-бот • Команда: ${b.cmd}` });
    }
  });

  const renderCard = (b) => {
    const isAdded = !!addedBots[b.id];
    const avatar = b.id === 'clipsbot_music'
      ? (window.getClipsBotAvatarSrc?.() || b.avatar)
      : b.avatar;
    const btnHtml = isAdded
      ? `<button class="call-btn" style="width:auto;margin:0;padding:7px 14px;background:#da373c;font-size:12px;" onclick="toggleBotOnServer('${srvId}','${b.id}',false)">Прибрати</button>`
      : `<button class="call-btn" style="width:auto;margin:0;padding:7px 14px;background:#23a559;font-size:12px;" onclick="toggleBotOnServer('${srvId}','${b.id}',true)">➕ Додати</button>`;
    return `<div class="bot-card-item"><div style="display:flex;align-items:center;gap:12px;min-width:0;"><img src="${avatar}" onerror="this.onerror=null;this.src='icon.ico'" style="width:42px;height:42px;border-radius:12px;flex-shrink:0;"><div style="min-width:0;"><div style="font-size:15px;font-weight:800;">${b.name}<span class="bot-tag-badge">BOT</span></div><div style="font-size:12px;color:var(--text-sub);margin-top:2px;">${b.desc}</div></div></div><div style="flex-shrink:0;">${btnHtml}</div></div>`;
  };

  let html = `<div class="field-label" style="margin:2px 0;color:#23a559;">🎵 МУЗИЧНІ БОТИ (${musicBots.length})</div>` + musicBots.map(renderCard).join('');
  if (chatBots.length > 0) {
    html += `<div class="field-label" style="margin:8px 0 2px 0;color:#a5b4fc;">💬 ЧАТ-БОТИ (${chatBots.length})</div>` + chatBots.map(renderCard).join('');
  }
  box.innerHTML = html;
};

createCustomServerBot = async function() {
  const sel = document.getElementById('botTargetServerSelect');
  const botType = document.getElementById('customBotTypeSelect')?.value || 'music';
  const name = document.getElementById('customBotNameInput')?.value.trim();
  const cmd = document.getElementById('customBotCmdInput')?.value.trim();
  const reply = document.getElementById('customBotReplyInput')?.value.trim();
  if (!sel?.value || !name || !cmd) return alert('Вкажіть ім\'я бота та префікс / команду!');
  if (botType === 'chat' && !reply) return alert('Вкажіть відповідь для чат-бота!');

  const botId = (botType === 'music' ? 'mbot_' : 'cbot_') + Date.now();
  await set(ref(db, `servers/${sel.value}/bots/${botId}`), {
    id: botId, botType, name, avatar: 'icon.ico', cmd: cmd.toLowerCase(), reply: reply || '', addedAt: Date.now()
  });
  document.getElementById('customBotNameInput').value = '';
  document.getElementById('customBotCmdInput').value = '';
  document.getElementById('customBotReplyInput').value = '';
  renderBotsCatalog();
};

const _origSendMusicAlias = sendMessage;
sendMessage = async function() {
  const input = document.getElementById('chatInput');
  const raw = (input?.value || '').trim();
  if (/^(?:!m|m!)(?:play|search|skip|stop|pause|resume|queue|help)\b/i.test(raw)) {
    return _origSendMusicAlias.apply(this, arguments);
  }
  const lower = raw.toLowerCase();
  const entry = Object.entries(activeServerData?.bots || {}).find(([, bot]) =>
    bot && bot.botType === 'music' && bot.cmd && lower.startsWith(bot.cmd.toLowerCase()));
  if (!entry) return _origSendMusicAlias.apply(this, arguments);

  const [botId, bot] = entry;
  const rest = raw.slice(bot.cmd.length).trim();
  const command = rest.match(/^(search|play|skip|stop|pause|resume|queue|help)\b(?:\s+([\s\S]*))?$/i);
  await _origSendMusicAlias.apply(this, arguments);
  if (!command) return;
  await window.clipsBotController?.executeCustomMusicCommand(
    command[1].toLowerCase(),
    (command[2] || '').trim(),
    botId,
    bot.name
  );
};

function isNewerVer(remote, local) {
  const a = String(remote).split('.').map(Number), b = String(local).split('.').map(Number);
  for (let i = 0; i < 3; i++) { if ((a[i] || 0) > (b[i] || 0)) return true; if ((a[i] || 0) < (b[i] || 0)) return false; }
  return false;
}
checkOutdatedClientBanner = async function() {
  try {
    const res = await fetch(['https://api.github', '.com/repos/bublicft48/clipscord/releases/latest'].join(''));
    if (!res.ok) return;
    const data = await res.json();
    const latestTag = String(data.tag_name || '').replace(/^v/i, '').trim();
    if (latestTag && isNewerVer(latestTag, CLIENT_APP_VERSION) && !document.getElementById('outdatedVerBanner')) {
      const bar = document.createElement('div');
      bar.id = 'outdatedVerBanner';
      bar.style.cssText = 'position:fixed;top:0;left:0;right:0;background:linear-gradient(90deg,#da373c,#f0b232);color:#fff;font-size:12px;font-weight:800;padding:7px 14px;z-index:9990;display:flex;align-items:center;justify-content:center;gap:10px;box-shadow:0 4px 16px rgba(0,0,0,0.5);';
      bar.innerHTML = `<span>⚠️ Ви сидите на старій версії Clipscord (${CLIENT_APP_VERSION})! Вийшла нова версія v${latestTag}.</span><button onclick="triggerClientUpdateAction()" style="background:#fff;color:#111;border:none;border-radius:6px;padding:3px 10px;font-weight:800;cursor:pointer;">🔄 Оновити</button><span onclick="this.parentElement.remove()" style="cursor:pointer;margin-left:6px;opacity:0.8;">✕</span>`;
      document.body.appendChild(bar);
    }
  } catch (e) {}
};
(function () {
  function syncMembersToggleBtn() {
    var onServer = typeof activeServerData !== 'undefined' && !!activeServerData &&
      (typeof activeDmPartner === 'undefined' || !activeDmPartner);
    var btns = document.querySelectorAll('.top-bar button, .top-bar [role="button"], .top-bar span');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      var meta = ((b.id || '') + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '')).toLowerCase();
      if (!/member|учасник/.test(meta) || (b.textContent || '').indexOf('👥') !== -1) { if ((b.textContent || '').indexOf('👥') !== -1) b.style.setProperty('display', 'none', 'important'); continue; }
      if (onServer) {
        b.style.setProperty('display', 'inline-flex', 'important');
        b.style.setProperty('visibility', 'visible', 'important');
        b.style.setProperty('opacity', '1', 'important');
      } else {
        b.style.setProperty('display', 'none', 'important');
      }
    }
  }

  if (typeof window.switchServer === 'function') {
    var _origSrv = window.switchServer;
    window.switchServer = async function () {
      var res = await _origSrv.apply(this, arguments);
      setTimeout(syncMembersToggleBtn, 30);
      requestAnimationFrame(syncMembersToggleBtn);
      return res;
    };
  }
  if (typeof window.renderChannels === 'function') {
    var _origCh = window.renderChannels;
    window.renderChannels = function () {
      var res = _origCh.apply(this, arguments);
      syncMembersToggleBtn();
      return res;
    };
  }
  if (typeof window.openHomeView === 'function') {
    var _origHome = window.openHomeView;
    window.openHomeView = async function () {
      var res = await _origHome.apply(this, arguments);
      syncMembersToggleBtn();
      return res;
    };
  }
  if (typeof window.openDirectChat === 'function') {
    var _origDm = window.openDirectChat;
    window.openDirectChat = function () {
      var res = _origDm.apply(this, arguments);
      syncMembersToggleBtn();
      return res;
    };
  }
  window.addEventListener('DOMContentLoaded', function () {
    syncMembersToggleBtn();
    requestAnimationFrame(syncMembersToggleBtn);
  });
})();
(function () {
  document.addEventListener('click', function (e) {
    var row = e.target.closest('#friendsListContainer .friend-row');
    if (!row) return;
    if (e.target.closest('[onclick*="removeFriend"], [onclick*="deleteFriend"], [title*="Видалити"]')) return;
    if (e.target.closest('[onclick*="openDirectChat"]')) return;
    var html = row.innerHTML || '';
    var m = html.match(/openDirectChat\('([^']+)'\)/) || html.match(/openUserCard\('([^']+)'\)/);
    if (m && m[1] && typeof openDirectChat === 'function') {
      openDirectChat(m[1]);
    }
  });
})();
(function () {
  function syncPinsUi() {
    var friends = document.getElementById('friendsScreen');
    var inFriends = !!(friends && getComputedStyle(friends).display !== 'none');

    var pinBtns = document.querySelectorAll('.top-bar button, .top-bar [role="button"]');
    for (var i = 0; i < pinBtns.length; i++) {
      var b = pinBtns[i];
      var meta = ((b.id || '') + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '') + ' ' + (b.textContent || '')).toLowerCase();
      if (/pin|закріп/.test(meta)) {
        b.style.setProperty('display', inFriends ? 'none' : 'inline-flex', 'important');
      }
    }

    if (inFriends) {
      var nodes = document.querySelectorAll('div');
      for (var j = 0; j < nodes.length; j++) {
        var el = nodes[j];
        if (el.children.length === 0 && (el.textContent || '').trim() === 'Закріплені повідомлення') {
          var pop = el.parentElement;
          if (pop && getComputedStyle(pop).position === 'fixed') {
            pop.style.display = 'none';
          }
        }
      }
    }
  }

  ['openHomeView', 'openDirectChat', 'switchTextChannel', 'switchServer'].forEach(function (fn) {
    if (typeof window[fn] !== 'function') return;
    var orig = window[fn];
    window[fn] = function () {
      var res = orig.apply(this, arguments);
      syncPinsUi();
      return res;
    };
  });

  window.addEventListener('DOMContentLoaded', syncPinsUi);
})();
(function () {
  var NOTES_KEY = 'v40_friend_notes';
  var PINS_KEY = 'v40_dm_pins';

  function readJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || '') || fallback; }
    catch (e) { return fallback; }
  }

  function applyDmPinsAndNotes() {
    var list = document.getElementById('dmFriendsList');
    if (!list) return;
    var notes = readJson(NOTES_KEY, {});
    var pins = readJson(PINS_KEY, []);
    var rows = Array.from(list.querySelectorAll('.channel'));
    if (!rows.length) return;

    rows.forEach(function (row) {
      var m = (row.getAttribute('onclick') || '').match(/openDirectChat\('([^']+)'\)/);
      if (!m) return;
      var uid = m[1];
      row.dataset.dmUid = uid;
      var nameBox = row.children[1] && row.children[1].querySelector('div:first-child');
      if (nameBox) {
        if (!nameBox.dataset.origHtml) nameBox.dataset.origHtml = nameBox.innerHTML;
        var alias = (notes[uid] || '').trim();
        var pinTag = pins.indexOf(uid) !== -1 ? '<span style="margin-right:4px;font-size:11px;">📌</span>' : '';
        if (alias) {
          var safeAlias = alias.replace(/[&<>"']/g, function (c) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
          });
          nameBox.innerHTML = pinTag + '<span>' + safeAlias + '</span>';
        } else {
          nameBox.innerHTML = pinTag + nameBox.dataset.origHtml;
        }
      }
    });

    rows.sort(function (a, b) {
      var ia = pins.indexOf(a.dataset.dmUid || '');
      var ib = pins.indexOf(b.dataset.dmUid || '');
      if (ia === -1 && ib === -1) return 0;
      if (ia === -1) return 1;
      if (ib === -1) return -1;
      return ia - ib;
    });
    rows.forEach(function (r) { list.appendChild(r); });
  }

  function ensureDmMenu() {
    var m = document.getElementById('v40DmCtxMenu');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'v40DmCtxMenu';
    m.style.cssText =
      'position:fixed;z-index:205000;display:none;flex-direction:column;gap:4px;' +
      'min-width:215px;padding:8px;border-radius:12px;background:#1b1d24;' +
      'border:1px solid rgba(255,255,255,0.14);box-shadow:0 14px 36px rgba(0,0,0,0.62);color:#f2f3f5;';
    document.body.appendChild(m);
    return m;
  }

  function makeBtn(label, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText =
      'width:100%;text-align:left;padding:8px 10px;border:0;border-radius:8px;' +
      'background:transparent;color:#e2e8f0;font-size:12.5px;font-weight:600;cursor:pointer;';
    b.onmouseenter = function () { b.style.background = 'rgba(88,101,242,0.28)'; };
    b.onmouseleave = function () { b.style.background = 'transparent'; };
    b.onclick = onClick;
    return b;
  }

  document.addEventListener('contextmenu', function (e) {
    var row = e.target.closest && e.target.closest('#dmFriendsList .channel');
    if (!row) return;
    var match = (row.getAttribute('onclick') || '').match(/openDirectChat\('([^']+)'\)/);
    var uid = row.dataset.dmUid || (match && match[1]);
    if (!uid) return;
    e.preventDefault();
    e.stopPropagation();

    var menu = ensureDmMenu();
    menu.innerHTML = '';
    var pins = readJson(PINS_KEY, []);
    var notes = readJson(NOTES_KEY, {});
    var isPinned = pins.indexOf(uid) !== -1;

    menu.appendChild(makeBtn('👤 Подивитися профіль', function () {
      menu.style.display = 'none';
      if (typeof openUserCard === 'function') openUserCard(uid);
    }));
    menu.appendChild(makeBtn('💬 Написати повідомлення', function () {
      menu.style.display = 'none';
      if (typeof openDirectChat === 'function') openDirectChat(uid);
    }));
    menu.appendChild(makeBtn('📞 Розпочати виклик', function () {
      menu.style.display = 'none';
      if (typeof openDirectChat === 'function') openDirectChat(uid);
      setTimeout(function () {
        if (typeof startDirectCall === 'function') startDirectCall(false);
      }, 220);
    }));
    menu.appendChild(makeBtn(isPinned ? '📍 Відкріпити чат' : '📌 Закріпити чат', function () {
      menu.style.display = 'none';
      var nextPins = readJson(PINS_KEY, []).filter(function (x) { return x !== uid; });
      if (!isPinned) nextPins.unshift(uid);
      localStorage.setItem(PINS_KEY, JSON.stringify(nextPins));
      applyDmPinsAndNotes();
    }));
    menu.appendChild(makeBtn('✏️ Додати нік друга', function () {
      menu.style.display = 'none';
      var prev = document.getElementById('v40AliasModal');
      if (prev) prev.remove();
      var cur = (readJson(NOTES_KEY, {})[uid] || '').trim();
      var modal = document.createElement('div');
      modal.id = 'v40AliasModal';
      modal.style.cssText = 'position:fixed;inset:0;z-index:215000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px;';
      modal.innerHTML =
        '<div style="width:min(380px,94vw);background:#1b1d24;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:16px;color:#f2f3f5;display:flex;flex-direction:column;gap:10px;box-shadow:0 18px 48px rgba(0,0,0,.6);">' +
          '<div style="font-size:15px;font-weight:800;">Локальний нік друга</div>' +
          '<div style="font-size:12px;color:#94a3b8;">Видно тільки тобі на цьому ПК.</div>' +
          '<input id="v40AliasInput" type="text" placeholder="Введи свій підпис..." style="width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:#11131a;color:#f8fafc;outline:none;font-size:13px;">' +
          '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px;">' +
            '<button type="button" id="v40AliasReset" style="padding:7px 11px;border:0;border-radius:8px;background:#3f4148;color:#fca5a5;font-weight:700;cursor:pointer;margin-right:auto;">Скинути</button>' +
            '<button type="button" id="v40AliasCancel" style="padding:7px 12px;border:0;border-radius:8px;background:#3f4148;color:#e2e8f0;font-weight:700;cursor:pointer;">Скасувати</button>' +
            '<button type="button" id="v40AliasSave" style="padding:7px 14px;border:0;border-radius:8px;background:#23a559;color:#fff;font-weight:700;cursor:pointer;">Зберегти</button>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);
      var inp = modal.querySelector('#v40AliasInput');
      inp.value = cur;
      setTimeout(function () { inp.focus(); inp.select(); }, 20);
      function saveVal(val) {
        var updated = readJson(NOTES_KEY, {});
        if (val && val.trim()) updated[uid] = val.trim();
        else delete updated[uid];
        localStorage.setItem(NOTES_KEY, JSON.stringify(updated));
        applyDmPinsAndNotes();
        modal.remove();
      }
      modal.onclick = function (ev) { if (ev.target === modal) modal.remove(); };
      modal.querySelector('#v40AliasCancel').onclick = function () { modal.remove(); };
      modal.querySelector('#v40AliasReset').onclick = function () { saveVal(''); };
      modal.querySelector('#v40AliasSave').onclick = function () { saveVal(inp.value); };
      inp.onkeydown = function (ev) {
        if (ev.key === 'Enter') saveVal(inp.value);
        else if (ev.key === 'Escape') modal.remove();
      };
    }));

    menu.style.left = Math.min(window.innerWidth - 230, e.clientX) + 'px';
    menu.style.top = Math.min(window.innerHeight - 220, e.clientY) + 'px';
    menu.style.display = 'flex';
  });

  document.addEventListener('click', function (e) {
    var m = document.getElementById('v40DmCtxMenu');
    if (m && m.style.display === 'flex' && !e.target.closest('#v40DmCtxMenu')) {
      m.style.display = 'none';
    }
  });

  if (typeof window.renderFriendsUI === 'function') {
    var _origRf = window.renderFriendsUI;
    window.renderFriendsUI = function () {
      var res = _origRf.apply(this, arguments);
      applyDmPinsAndNotes();
      return res;
    };
  }
  window.addEventListener('DOMContentLoaded', function () {
    setTimeout(applyDmPinsAndNotes, 250);
  });
})();
(function () {
  var BOOKMARKS_KEY = 'v41_msg_bookmarks';

  function readBookmarks() {
    try { return JSON.parse(localStorage.getItem(BOOKMARKS_KEY) || '[]') || []; }
    catch (e) { return []; }
  }

  function ensureMsgMenu() {
    var m = document.getElementById('v41MsgCtxMenu');
    if (m) return m;
    m = document.createElement('div');
    m.id = 'v41MsgCtxMenu';
    m.style.cssText =
      'position:fixed;z-index:206000;display:none;flex-direction:column;gap:3px;' +
      'width:248px;padding:8px;border-radius:12px;background:#1e1f22;' +
      'border:1px solid rgba(255,255,255,0.12);box-shadow:0 16px 40px rgba(0,0,0,0.68);' +
      'color:#dbdee1;font-size:13px;';
    document.body.appendChild(m);
    return m;
  }

  function addSep(menu) {
    var s = document.createElement('div');
    s.style.cssText = 'height:1px;background:rgba(255,255,255,0.08);margin:4px 2px;';
    menu.appendChild(s);
  }

  function addItem(menu, icon, label, onClick, danger) {
    var b = document.createElement('button');
    b.type = 'button';
    b.style.cssText =
      'width:100%;display:flex;align-items:center;gap:9px;text-align:left;padding:7px 9px;' +
      'border:0;border-radius:7px;background:transparent;cursor:pointer;font-size:12.5px;font-weight:600;' +
      'color:' + (danger ? '#f23f42' : '#dbdee1') + ';';
    b.innerHTML = '<span style="width:16px;text-align:center;flex-shrink:0;">' + icon + '</span><span>' + label + '</span>';
    b.onmouseenter = function () {
      b.style.background = danger ? 'rgba(242,63,66,0.18)' : 'rgba(88,101,242,0.32)';
      b.style.color = danger ? '#ff6b6e' : '#ffffff';
    };
    b.onmouseleave = function () {
      b.style.background = 'transparent';
      b.style.color = danger ? '#f23f42' : '#dbdee1';
    };
    b.onclick = function () {
      menu.style.display = 'none';
      onClick();
    };
    menu.appendChild(b);
  }

  function openEditModal(msgId, oldText) {
    var prev = document.getElementById('v41EditModal');
    if (prev) prev.remove();
    var modal = document.createElement('div');
    modal.id = 'v41EditModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:216000;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;padding:16px;';
    modal.innerHTML =
      '<div style="width:min(420px,94vw);background:#1b1d24;border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:16px;color:#f2f3f5;display:flex;flex-direction:column;gap:10px;box-shadow:0 18px 48px rgba(0,0,0,.6);">' +
        '<div style="font-size:15px;font-weight:800;">Редагувати повідомлення</div>' +
        '<textarea id="v41EditInput" rows="3" style="width:100%;box-sizing:border-box;padding:9px 11px;border-radius:8px;border:1px solid rgba(255,255,255,.18);background:#11131a;color:#f8fafc;outline:none;font-size:13px;resize:vertical;"></textarea>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
          '<button type="button" id="v41EditCancel" style="padding:7px 12px;border:0;border-radius:8px;background:#3f4148;color:#e2e8f0;font-weight:700;cursor:pointer;">Скасувати</button>' +
          '<button type="button" id="v41EditSave" style="padding:7px 14px;border:0;border-radius:8px;background:#23a559;color:#fff;font-weight:700;cursor:pointer;">Зберегти</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);
    var inp = modal.querySelector('#v41EditInput');
    inp.value = oldText;
    setTimeout(function () { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }, 20);
    async function save() {
      var next = inp.value.trim();
      if (next && next !== oldText && typeof activeChatPath !== 'undefined' && activeChatPath) {
        await update(ref(db, activeChatPath + '/messages/' + msgId), {
          text: next, edited: true, editedAt: Date.now()
        }).catch(function () {});
      }
      modal.remove();
    }
    modal.onclick = function (ev) { if (ev.target === modal) modal.remove(); };
    modal.querySelector('#v41EditCancel').onclick = function () { modal.remove(); };
    modal.querySelector('#v41EditSave').onclick = save;
    inp.onkeydown = function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); save(); }
      else if (ev.key === 'Escape') modal.remove();
    };
  }

  document.addEventListener('contextmenu', function (e) {
    var msgEl = e.target.closest && e.target.closest('#messagesList .msg-item');
    if (!msgEl) return;
    var msgId = msgEl.dataset.messageId || '';
    if (!msgId) return;
    e.preventDefault();
    e.stopPropagation();

    var menu = ensureMsgMenu();
    menu.innerHTML = '';

    var author = (msgEl.querySelector('.msg-author')?.textContent || 'Учасник').replace(/BOT$/i, '').trim();
    var textEl = msgEl.querySelector('.msg-text');
    var rawText = (textEl?.textContent || '').trim();
    var canDelete = !!msgEl.querySelector('[title*="Видалити"]');
    var canEdit = !!msgEl.querySelector('.v4-edit-btn');

    var reactRow = document.createElement('div');
    reactRow.style.cssText = 'display:grid;grid-template-columns:repeat(4,1fr);gap:6px;padding:2px 2px 4px;';
    ['🔥', '😂', '👍', '❤️'].forEach(function (em) {
      var rb = document.createElement('button');
      rb.type = 'button';
      rb.textContent = em;
      rb.style.cssText = 'height:34px;border:0;border-radius:8px;background:#2b2d31;font-size:17px;cursor:pointer;';
      rb.onmouseenter = function () { rb.style.background = '#404249'; };
      rb.onmouseleave = function () { rb.style.background = '#2b2d31'; };
      rb.onclick = function () {
        menu.style.display = 'none';
        if (typeof toggleReaction === 'function') toggleReaction(msgId, em);
      };
      reactRow.appendChild(rb);
    });
    menu.appendChild(reactRow);
    addSep(menu);

    addItem(menu, '↩️', 'Відповісти', function () {
      if (typeof setReply === 'function') setReply(msgId, author, rawText.slice(0, 120));
    });
    if (canEdit) {
      addItem(menu, '✏️', 'Редагувати', function () {
        openEditModal(msgId, rawText);
      });
    }
    addItem(menu, '↪️', 'Переслати в поле вводу', function () {
      var inp = document.getElementById('chatInput');
      if (inp) {
        inp.value = '> ' + author + ': ' + rawText;
        inp.focus();
      }
    });
    addSep(menu);

    addItem(menu, '📋', 'Копіювати текст', function () {
      if (rawText) navigator.clipboard.writeText(rawText).catch(function () {});
    });
    addItem(menu, '📌', 'Закріпити повідомлення', function () {
      if (typeof pinChatMessage === 'function') pinChatMessage(author, rawText);
    });
    var saved = readBookmarks();
    var isSaved = saved.some(function (x) { return x.id === msgId; });
    addItem(menu, '🔖', isSaved ? 'Прибрати із закладок' : 'Додати до закладок', function () {
      var next = readBookmarks().filter(function (x) { return x.id !== msgId; });
      if (!isSaved) next.unshift({ id: msgId, author: author, text: rawText, ts: Date.now() });
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next.slice(0, 50)));
    });
    addSep(menu);

    addItem(menu, '🔗', 'Скопіювати посилання', function () {
      var link = 'clipscord://' + (typeof activeChatPath !== 'undefined' ? activeChatPath : 'chat') + '/' + msgId;
      navigator.clipboard.writeText(link).catch(function () {});
    });
    addItem(menu, '🔊', 'Озвучити повідомлення', function () {
      if (!rawText || !window.speechSynthesis) return;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(rawText);
      u.lang = 'uk-UA';
      window.speechSynthesis.speak(u);
    });

    if (canDelete) {
      addSep(menu);
      addItem(menu, '🗑️', 'Видалити повідомлення', function () {
        if (typeof deleteChatMessage === 'function') deleteChatMessage(msgId);
      }, true);
    }

    menu.style.display = 'flex';
    var mw = menu.offsetWidth || 248;
    var mh = menu.offsetHeight || 360;
    menu.style.left = Math.max(8, Math.min(window.innerWidth - mw - 8, e.clientX)) + 'px';
    menu.style.top = Math.max(8, Math.min(window.innerHeight - mh - 8, e.clientY)) + 'px';
  }, true);

  document.addEventListener('click', function (e) {
    var m = document.getElementById('v41MsgCtxMenu');
    if (m && m.style.display === 'flex' && !e.target.closest('#v41MsgCtxMenu')) {
      m.style.display = 'none';
    }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      var m = document.getElementById('v41MsgCtxMenu');
      if (m) m.style.display = 'none';
    }
  });
})();
(function () {
  var pending = [];
  var bypass = false;

  function injectDraftCss() {
    if (document.getElementById('v43AttachCss')) return;
    var st = document.createElement('style');
    st.id = 'v43AttachCss';
    st.textContent =
      '#v43AttachTray{display:none;flex-wrap:wrap;gap:10px;padding:10px 12px;margin:0 0 8px 0;border-radius:12px 12px 4px 4px;background:#232428;border:1px solid rgba(255,255,255,0.09);}' +
      '.v43-att-card{position:relative;width:196px;padding:10px;border-radius:10px;background:#2b2d31;border:1px solid rgba(255,255,255,0.08);display:flex;flex-direction:column;gap:8px;box-sizing:border-box;}' +
      '.v43-att-tools{position:absolute;top:-10px;right:-8px;display:inline-flex;align-items:center;gap:2px;padding:3px 5px;border-radius:8px;background:#1e1f22;border:1px solid rgba(255,255,255,0.12);box-shadow:0 6px 16px rgba(0,0,0,0.5);z-index:2;}' +
      '.v43-att-btn{width:24px;height:24px;border:0;border-radius:6px;background:transparent;color:#dbdee1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;font-size:13px;padding:0;}' +
      '.v43-att-btn:hover{background:rgba(255,255,255,0.1);color:#fff;}' +
      '.v43-att-btn.del{color:#f23f42;}' +
      '.v43-att-btn.del:hover{background:rgba(242,63,66,0.18);}' +
      '.v43-att-thumb{width:100%;height:112px;border-radius:8px;overflow:hidden;background:#111214;display:flex;align-items:center;justify-content:center;position:relative;}' +
      '.v43-att-thumb img{width:100%;height:100%;object-fit:cover;display:block;}' +
      '.v43-att-card.spoiler .v43-att-thumb img{opacity:0.14;}' +
      '.v43-att-spoiler-tag{display:none;position:absolute;padding:4px 10px;border-radius:99px;background:#111214;color:#fff;font-size:11px;font-weight:800;letter-spacing:0.5px;}' +
      '.v43-att-card.spoiler .v43-att-spoiler-tag{display:inline-block;}' +
      '.v43-att-name{font-size:12px;color:#dbdee1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}';
    document.head.appendChild(st);
  }

  function ensureTray() {
    injectDraftCss();
    var inp = document.getElementById('chatInput');
    if (!inp) return null;
    var box = inp.closest('.chat-input-box') || inp.parentElement;
    if (!box || !box.parentElement) return null;
    var tray = document.getElementById('v43AttachTray');
    if (!tray) {
      tray = document.createElement('div');
      tray.id = 'v43AttachTray';
    }
    if (tray.nextElementSibling !== box) {
      box.parentElement.insertBefore(tray, box);
    }
    return tray;
  }

  function clearPending() {
    pending.forEach(function (item) {
      try { URL.revokeObjectURL(item.url); } catch (e) {}
    });
    pending = [];
    renderTray();
  }

  function renderTray() {
    var tray = ensureTray();
    if (!tray) return;
    tray.innerHTML = '';
    if (!pending.length) {
      tray.style.display = 'none';
      return;
    }
    tray.style.display = 'flex';
    pending.forEach(function (item, idx) {
      var card = document.createElement('div');
      card.className = 'v43-att-card' + (item.spoiler ? ' spoiler' : '');
      card.innerHTML =
        '<div class="v43-att-tools">' +
          '<button type="button" class="v43-att-btn sp" title="Спойлер">👁</button>' +
          '<button type="button" class="v43-att-btn ed" title="Змінити назву файлу">✏️</button>' +
          '<button type="button" class="v43-att-btn del" title="Прибрати">🗑</button>' +
        '</div>' +
        '<div class="v43-att-thumb">' +
          '<img src="' + item.url + '" alt="">' +
          '<span class="v43-att-spoiler-tag">SPOILER</span>' +
        '</div>' +
        '<div class="v43-att-name"></div>';
      card.querySelector('.v43-att-name').textContent = item.name;
      card.querySelector('.sp').onclick = function () {
        item.spoiler = !item.spoiler;
        renderTray();
      };
      card.querySelector('.ed').onclick = function () {
        var nameEl = card.querySelector('.v43-att-name');
        var ed = document.createElement('input');
        ed.type = 'text';
        ed.value = item.name;
        ed.style.cssText = 'width:100%;box-sizing:border-box;background:#1e1f22;color:#fff;border:1px solid #5865f2;border-radius:6px;padding:3px 6px;font-size:12px;outline:none;';
        nameEl.replaceWith(ed);
        ed.focus();
        ed.select();
        function done() {
          var v = ed.value.trim();
          if (v) item.name = v;
          renderTray();
        }
        ed.onblur = done;
        ed.onkeydown = function (ev) {
          if (ev.key === 'Enter') done();
          else if (ev.key === 'Escape') renderTray();
        };
      };
      card.querySelector('.del').onclick = function () {
        try { URL.revokeObjectURL(item.url); } catch (e) {}
        pending.splice(idx, 1);
        renderTray();
      };
      tray.appendChild(card);
    });
  }

  function flushPending() {
    if (!pending.length) return;
    var batch = pending.slice();
    pending = [];
    renderTray();
    batch.forEach(function (item) {
      var target = item.input;
      if (!target || !document.body.contains(target)) return;
      var finalName = item.spoiler && !/^SPOILER_/i.test(item.name) ? ('SPOILER_' + item.name) : item.name;
      var fileObj = new File([item.file], finalName, { type: item.file.type, lastModified: item.file.lastModified });
      var dt = new DataTransfer();
      dt.items.add(fileObj);
      bypass = true;
      try {
        target.files = dt.files;
        target.dispatchEvent(new Event('change', { bubbles: true }));
      } finally {
        bypass = false;
      }
      try { URL.revokeObjectURL(item.url); } catch (e) {}
    });
  }

  document.addEventListener('change', function (e) {
    if (bypass) return;
    var inp = e.target;
    if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return;
    if (inp.closest('#settingsModal, #v31PhotoRow, #v39CropModal')) return;
    var meta = ((inp.id || '') + ' ' + (inp.name || '') + ' ' + (inp.getAttribute('onchange') || '')).toLowerCase();
    if (/avatar|banner|icon|аватар|банер/.test(meta)) return;
    var files = Array.from(inp.files || []).filter(function (f) { return /^image\//i.test(f.type || ''); });
    if (!files.length) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    files.forEach(function (f) {
      pending.push({
        file: f,
        name: f.name || 'image.png',
        url: URL.createObjectURL(f),
        spoiler: false,
        input: inp
      });
    });
    inp.value = '';
    renderTray();
    var chatInp = document.getElementById('chatInput');
    if (chatInp) chatInp.focus();
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'chatInput' && e.key === 'Enter' && !e.shiftKey && pending.length) {
      setTimeout(flushPending, 40);
    }
  }, true);

  ['switchTextChannel', 'openDirectChat', 'openHomeView'].forEach(function (fn) {
    if (typeof window[fn] !== 'function') return;
    var orig = window[fn];
    window[fn] = function () {
      clearPending();
      return orig.apply(this, arguments);
    };
  });
})();
(function () {
  var LOCAL_KEY = 'v44_total_minutes_';
  var SECS_KEY = 'v44_total_secs_';
  var cachedMins = {};

  function resolveMyUid() {
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) {
      return String(currentUser.uid);
    }
    if (window.currentUser && window.currentUser.uid) {
      return String(window.currentUser.uid);
    }
    var saved = String(localStorage.getItem('v38_seen_uid') || localStorage.getItem('lastUid') || '').trim();
    if (saved) return saved;
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i) || '';
      if (k.indexOf('v46_eco_') === 0 && k.length > 8) return k.slice(8);
    }
    return 'local_user';
  }

  function formatDuration(totalMins) {
    var m = Math.max(0, Math.floor(Number(totalMins) || 0));
    var h = Math.floor(m / 60);
    var rem = m % 60;
    if (h <= 0) return rem + ' хв';
    return h + ' год ' + rem + ' хв';
  }

  function getLocalSecs(uid) {
    var s = Number(localStorage.getItem(SECS_KEY + uid) || 0);
    if (Number.isFinite(s) && s > 0) return Math.floor(s);
    var m = Number(localStorage.getItem(LOCAL_KEY + uid) || 0);
    return Number.isFinite(m) && m > 0 ? Math.floor(m) * 60 : 0;
  }

  function setLocalSecs(uid, secs) {
    var safeSecs = Math.max(0, Math.floor(Number(secs) || 0));
    var mins = Math.floor(safeSecs / 60);
    cachedMins[uid] = mins;
    try {
      localStorage.setItem(SECS_KEY + uid, String(safeSecs));
      localStorage.setItem(LOCAL_KEY + uid, String(mins));
    } catch (e) {}
    return mins;
  }

  async function fetchUserMins(uid) {
    if (!uid) return 0;
    var best = Math.max(cachedMins[uid] || 0, Math.floor(getLocalSecs(uid) / 60));
    if (typeof allUsersCache !== 'undefined' && allUsersCache[uid] && typeof allUsersCache[uid].totalMinutes === 'number') {
      best = Math.max(best, Math.floor(allUsersCache[uid].totalMinutes));
    }
    if (typeof get === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      try {
        var snap = await get(ref(db, 'users/' + uid + '/totalMinutes'));
        if (snap && snap.exists()) {
          var remote = Math.floor(Number(snap.val()) || 0);
          if (remote > best) {
            best = remote;
            setLocalSecs(uid, remote * 60);
          }
        }
      } catch (e) {}
    }
    cachedMins[uid] = best;
    return best;
  }

  var lastTick = Date.now();
  async function tickMyTime() {
    var now = Date.now();
    var delta = Math.max(1, Math.min(120, Math.round((now - lastTick) / 1000)));
    lastTick = now;

    var uid = resolveMyUid();
    if (!uid) return;
    var prevMins = Math.floor(getLocalSecs(uid) / 60);
    var nextMins = setLocalSecs(uid, getLocalSecs(uid) + delta);

    if (typeof currentUser !== 'undefined' && currentUser && currentUser.uid === uid) {
      currentUser.totalMinutes = nextMins;
    }
    if (typeof allUsersCache !== 'undefined' && allUsersCache[uid]) {
      allUsersCache[uid].totalMinutes = nextMins;
    }
    if (nextMins > prevMins && typeof update === 'function' && typeof ref === 'function' && typeof db !== 'undefined') {
      update(ref(db, 'users/' + uid), { totalMinutes: nextMins }).catch(function () {});
    }
  }

  function renderBadge(host, mins, id) {
    if (!host) return;
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('div');
      el.id = id;
      el.style.cssText =
        'display:inline-flex;align-items:center;gap:6px;margin-top:6px;' +
        'padding:4px 9px;border-radius:8px;background:rgba(88,101,242,0.16);' +
        'border:1px solid rgba(88,101,242,0.35);color:#c7d2fe;font-size:11.5px;font-weight:700;';
      host.appendChild(el);
    }
    el.textContent = '⏱ У Clipscord: ' + formatDuration(mins);
  }

  async function showOnUserCard(uid) {
    var targetUid = uid || resolveMyUid();
    var modal = document.getElementById('userCardModal');
    if (!modal || getComputedStyle(modal).display === 'none') return;
    var host = modal.querySelector('#ucBio')?.parentElement || modal.querySelector('#ucBanner')?.parentElement || modal;
    renderBadge(host, await fetchUserMins(targetUid), 'v44UcPlaytime');
  }

  async function showOnMyAccount() {
    var uid = resolveMyUid();
    if (!uid) return;
    var hs = document.querySelectorAll('h1,h2,h3,h4,div');
    for (var i = 0; i < hs.length; i++) {
      if (hs[i].children.length === 0 && (hs[i].textContent || '').trim() === 'Мій обліковий запис') {
        var card = hs[i].nextElementSibling;
        if (card) renderBadge(card, await fetchUserMins(uid), 'v44MyPlaytime');
        break;
      }
    }
  }

  if (typeof window.openUserCard === 'function') {
    var _origUc = window.openUserCard;
    window.openUserCard = function (uid) {
      var oldPt = document.getElementById('v44UcPlaytime'); if (oldPt) oldPt.remove();
      var res = _origUc.apply(this, arguments);
      setTimeout(function () { showOnUserCard(uid); }, 60);
      return res;
    };
  }

  document.addEventListener('click', function () {
    setTimeout(showOnMyAccount, 90);
    setTimeout(function () { showOnUserCard(''); }, 90);
  });

  tickMyTime(); setInterval(tickMyTime, 5000);
})();
(function () {
  function hideExtraPurpleTopBarIcon() {
    var bar = document.querySelector('.top-bar');
    if (!bar) return;
    var items = bar.querySelectorAll('button, span, div, [role="button"]');
    var seenSearch = false;
    for (var i = 0; i < items.length; i++) {
      var el = items[i];
      var txt = (el.textContent || '').trim();
      if (txt.indexOf('Пошук / Фільтр') !== -1) {
        seenSearch = true;
        continue;
      }
      if (seenSearch) continue;
      if (txt === '👥' || (el.children.length <= 1 && el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().width <= 38 && el.getBoundingClientRect().left > 440)) {
        if (txt.indexOf('#') === -1) {
          el.style.setProperty('display', 'none', 'important');
        }
      }
    }
  }
  document.addEventListener('click', function () {
    hideExtraPurpleTopBarIcon();
    requestAnimationFrame(hideExtraPurpleTopBarIcon);
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hideExtraPurpleTopBarIcon);
  else hideExtraPurpleTopBarIcon();
})();