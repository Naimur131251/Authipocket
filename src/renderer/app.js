// Renderer = screen. Default-e app direct khule; master password lock
// shudhu Settings theke chalu korlei unlock screen ashbe.
const lockView = document.getElementById('lockView');
const homeView = document.getElementById('homeView');
const unlockPassword = document.getElementById('unlockPassword');
const unlockBtn = document.getElementById('unlockBtn');
const unlockError = document.getElementById('unlockError');
const accountInfo = document.getElementById('accountInfo');
const lockState = document.getElementById('lockState');
const settingsPassword = document.getElementById('settingsPassword');
const settingsConfirm = document.getElementById('settingsConfirm');
const settingsConfirmWrap = document.getElementById('settingsConfirmWrap');
const toggleLockBtn = document.getElementById('toggleLockBtn');
const lockNowBtn = document.getElementById('lockNowBtn');
const settingsError = document.getElementById('settingsError');
const settingsOk = document.getElementById('settingsOk');

let protectionMode = 'device';

function cleanError(err) {
  return String(err.message || err).replace(/^Error invoking remote method '[^']+': Error: /, '');
}

function render(status) {
  protectionMode = status.protectionMode;
  lockView.hidden = !status.locked;
  homeView.hidden = status.locked;
  unlockPassword.value = '';
  settingsPassword.value = '';
  settingsConfirm.value = '';
  if (status.locked) {
    unlockError.textContent = '';
    unlockPassword.focus();
    return;
  }
  accountInfo.textContent = `Accounts: ${status.accountCount}`;
  const folderInfo = document.getElementById('backupFolderInfo');
  if (folderInfo) {
    folderInfo.textContent = status.backupFolder
      ? `Auto backup: ${status.backupFolder}`
      : 'Auto backup folder set kora nei.';
  }
  if (typeof status.hideCodes === 'boolean' && typeof codesHidden !== 'undefined') {
    codesHidden = status.hideCodes;
    const hb = document.getElementById('hideBtn');
    if (hb) hb.textContent = codesHidden ? 'Show codes' : 'Hide codes';
  }
  const passwordOn = protectionMode === 'password';
  lockState.textContent = passwordOn
    ? 'Master password lock chalu ache. App khulle password chaibe.'
    : 'Lock bondho ache. App direct khulbe, Google Authenticator-er moto.';
  settingsConfirmWrap.hidden = passwordOn;
  toggleLockBtn.textContent = passwordOn ? 'Turn off lock' : 'Turn on lock';
  lockNowBtn.hidden = !passwordOn;
  const npw = document.getElementById('newPasswordWrap');
  const cpb = document.getElementById('changePasswordBtn');
  const pinWrap = document.getElementById('pinWrap');
  if (pinWrap) pinWrap.hidden = !passwordOn;
  const setPinBtn = document.getElementById('setPinBtn');
  if (setPinBtn) setPinBtn.hidden = !passwordOn;
  const removePinBtn = document.getElementById('removePinBtn');
  if (removePinBtn) removePinBtn.hidden = !(passwordOn && status.quickUnlock);
  const pinUnlockWrap = document.getElementById('pinUnlockWrap');
  if (pinUnlockWrap) pinUnlockWrap.hidden = !status.quickUnlock;
  if (npw) npw.hidden = !passwordOn;
  if (cpb) cpb.hidden = !passwordOn;
  const ts = document.getElementById('themeSelect');
  if (ts && status.theme) {
    ts.value = status.theme;
    document.body.classList.toggle('light', status.theme === 'light');
  }
  const als = document.getElementById('autoLockSelect');
  if (als && status.autoLockMinutes !== undefined) als.value = String(status.autoLockMinutes);
  const ss = document.getElementById('sortSelect');
  if (ss && status.sortAccounts) ss.value = status.sortAccounts;
  const ctt = document.getElementById('closeToTray');
  if (ctt) ctt.checked = Boolean(status.closeToTray);
  const sww = document.getElementById('startWithWindows');
  if (sww) sww.checked = Boolean(status.startWithWindows);
}

async function refresh() {
  render(await window.authipocket.vaultStatus());
}

unlockBtn.addEventListener('click', async () => {
  unlockError.textContent = '';
  unlockBtn.disabled = true;
  try {
    render(await window.authipocket.unlockVault(unlockPassword.value));
  } catch (err) {
    unlockError.textContent = cleanError(err);
  } finally {
    unlockBtn.disabled = false;
  }
});
unlockPassword.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') unlockBtn.click();
});

toggleLockBtn.addEventListener('click', async () => {
  settingsError.textContent = '';
  settingsOk.textContent = '';
  const passwordOn = protectionMode === 'password';
  if (!passwordOn && settingsPassword.value !== settingsConfirm.value) {
    settingsError.textContent = 'Dui password mile ni.';
    return;
  }
  toggleLockBtn.disabled = true;
  try {
    const status = passwordOn
      ? await window.authipocket.disablePassword(settingsPassword.value)
      : await window.authipocket.enablePassword(settingsPassword.value);
    render(status);
    settingsOk.textContent = passwordOn ? 'Lock bondho hoyeche.' : 'Lock chalu hoyeche.';
  } catch (err) {
    settingsError.textContent = cleanError(err);
  } finally {
    toggleLockBtn.disabled = false;
  }
});

lockNowBtn.addEventListener('click', async () => {
  render(await window.authipocket.lockVault());
});

refresh().catch((err) => {
  homeView.hidden = false;
  settingsError.textContent = cleanError(err);
});

// --- Step 3: code cards ---
const cardsEl = document.getElementById('cards');
const emptyInfo = document.getElementById('emptyInfo');
const addIssuer = document.getElementById('addIssuer');
const addAccount = document.getElementById('addAccount');
const addSecret = document.getElementById('addSecret');
const addBtn = document.getElementById('addBtn');
const addError = document.getElementById('addError');
let cardTimer = null;

function formatCode(code) {
  const half = Math.ceil(code.length / 2);
  return `${code.slice(0, half)} ${code.slice(half)}`;
}

const searchInput = document.getElementById('search');
const hideBtn = document.getElementById('hideBtn');
const toast = document.getElementById('toast');
const addLink = document.getElementById('addLink');
const addLinkBtn = document.getElementById('addLinkBtn');
let codesHidden = false;
let activeSection = 'All';
let editingId = null;

const AVATAR_COLORS = ['#2dd4bf', '#38bdf8', '#a78bfa', '#fbbf24', '#fb7185', '#4ade80'];
function avatarColor(text) {
  let sum = 0;
  for (const ch of text) sum += ch.charCodeAt(0);
  return AVATAR_COLORS[sum % AVATAR_COLORS.length];
}

function showToast(message) {
  toast.textContent = message;
  setTimeout(() => { toast.textContent = ''; }, 2500);
}

function renderSectionChips(all) {
  const chipsEl = document.getElementById('sectionChips');
  if (!chipsEl) return;
  const groups = [...new Set(all.map((a) => a.group).filter(Boolean))].sort();
  const issuers = [...new Set(all.map((a) => a.issuer))].sort();
  const sections = [
    ['All', 'All'],
    ['Recent', 'Recent'],
    ['Favorites', '★ Favorites'],
    ...groups.map((g) => [`group:${g}`, g]),
    ...issuers.filter((i) => !groups.includes(i)).map((i) => [`issuer:${i}`, i]),
  ];
  if (!sections.some(([key]) => key === activeSection)) activeSection = 'All';
  chipsEl.replaceChildren();
  for (const [key, label] of sections) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = key === activeSection ? 'chip active' : 'chip';
    chip.textContent = label;
    chip.addEventListener('click', () => { activeSection = key; refreshCards(); });
    chipsEl.append(chip);
  }
}

async function refreshCards() {
  if (homeView.hidden) return;
  try {
    const all = await window.authipocket.listAccounts();
    const query = searchInput.value.trim().toLowerCase();
    renderSectionChips(all);
    let sectionAccounts = all;
    if (activeSection === 'Recent') {
      sectionAccounts = all.filter((a) => a.lastUsedAt)
        .sort((x, y) => String(y.lastUsedAt).localeCompare(String(x.lastUsedAt)));
    } else if (activeSection === 'Favorites') {
      sectionAccounts = all.filter((a) => a.favorite);
    } else if (activeSection.startsWith('group:')) {
      sectionAccounts = all.filter((a) => (a.group || '') === activeSection.slice(6));
    } else if (activeSection.startsWith('issuer:')) {
      sectionAccounts = all.filter((a) => a.issuer === activeSection.slice(7));
    }
    const accounts = query
      ? sectionAccounts.filter((a) => `${a.issuer} ${a.account} ${a.group || ''}`.toLowerCase().includes(query))
      : sectionAccounts;
    emptyInfo.hidden = all.length > 0;
    emptyInfo.textContent = 'Ekhono account nei. Niche test account add kore code dekho.';
    if (all.length > 0 && accounts.length === 0) {
      emptyInfo.hidden = false;
      emptyInfo.textContent = activeSection === 'Recent' ? 'Ekhono kono code copy koro ni. Code copy korlei Recent-e ashbe.' : 'Ei section-e kichu pawa gelo na.';
    }
    cardsEl.replaceChildren();
    for (const a of accounts) {
      const card = document.createElement('div');
      card.className = 'card';
      card.draggable = activeSection === 'All' && !query;
      card.dataset.id = a.id;
      card.addEventListener('dragstart', (event) => {
        event.dataTransfer.setData('text/plain', a.id);
        card.classList.add('dragging');
      });
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
      card.addEventListener('dragover', (event) => event.preventDefault());
      card.addEventListener('drop', async (event) => {
        event.preventDefault();
        const draggedId = event.dataTransfer.getData('text/plain');
        if (!draggedId || draggedId === a.id) return;
        const ids = all.map((x) => x.id);
        ids.splice(ids.indexOf(draggedId), 1);
        ids.splice(ids.indexOf(a.id), 0, draggedId);
        render(await window.authipocket.reorderAccounts(ids));
        refreshCards();
      });
      const head = document.createElement('div');
      head.className = 'head';
      const avatar = document.createElement('div');
      avatar.className = 'avatar';
      const serviceKey = a.issuer.toLowerCase().replace(/[^a-z0-9]/g, '');
      const service = typeof SERVICE_ICONS !== 'undefined'
        ? SERVICE_ICONS[serviceKey] || Object.entries(SERVICE_ICONS).find(([k]) => serviceKey.includes(k))?.[1]
        : null;
      if (a.icon) {
        const img = document.createElement('img');
        img.src = a.icon;
        img.alt = '';
        avatar.append(img);
      } else if (service) {
        avatar.classList.add('service-avatar');
        avatar.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="#${service.hex}"><path d="${service.path}"/></svg>`;
      } else {
        avatar.style.background = avatarColor(a.issuer);
        avatar.textContent = (a.issuer[0] || '?').toUpperCase();
      }
      const titles = document.createElement('div');
      const issuer = document.createElement('div');
      issuer.className = 'issuer';
      issuer.textContent = a.issuer;
      const account = document.createElement('div');
      account.className = 'account';
      account.textContent = a.account;
      titles.append(issuer, account);
      if (a.group) {
        const groupTag = document.createElement('div');
        groupTag.className = 'group-tag';
        groupTag.textContent = a.group;
        titles.append(groupTag);
      }
      const star = document.createElement('button');
      star.type = 'button';
      star.className = a.favorite ? 'star active' : 'star';
      star.textContent = a.favorite ? '★' : '☆';
      star.title = 'Favorite';
      star.addEventListener('click', async () => {
        render(await window.authipocket.setAccountMeta(a.id, { favorite: !a.favorite }));
        refreshCards();
      });
      head.append(avatar, titles, star);
      const code = document.createElement('div');
      code.className = codesHidden ? 'code hidden-code' : 'code';
      code.title = 'Click to copy';
      code.textContent = formatCode(a.code);
      code.addEventListener('click', async () => {
        await window.authipocket.copyCode(a.id);
        showToast(`Copied ${a.issuer} code`);
      });
      const meta = document.createElement('div');
      meta.className = 'meta';
      const next = document.createElement('span');
      next.textContent = codesHidden
        ? `${a.secondsRemaining}s`
        : `Next: ${formatCode(a.nextCode)} · ${a.secondsRemaining}s`;
      const actions = document.createElement('span');
      actions.className = 'actions';
      const edit = document.createElement('button');
      edit.className = 'edit';
      edit.type = 'button';
      edit.textContent = 'Edit';
      edit.addEventListener('click', () => {
        editingId = a.id;
        addIssuer.value = a.issuer;
        addAccount.value = a.account;
        document.getElementById('addGroup').value = a.group || '';
        showTab('add');
        addSecret.value = '';
        addSecret.placeholder = 'Secret change hobe na';
        addBtn.textContent = 'Save edit';
        addIssuer.focus();
      });
      const del = document.createElement('button');
      del.className = 'delete';
      del.type = 'button';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        if (del.textContent !== 'Sure?') {
          del.textContent = 'Sure?';
          setTimeout(() => { del.textContent = 'Delete'; }, 3000);
          return;
        }
        render(await window.authipocket.deleteAccount(a.id));
        refreshCards();
      });
      const qrBtn = document.createElement('button');
      qrBtn.className = 'edit';
      qrBtn.type = 'button';
      qrBtn.textContent = 'QR';
      qrBtn.addEventListener('click', async () => {
        const data = await window.authipocket.accountQrLink(a.id);
        document.getElementById('qrTitle').textContent = `${data.issuer} · ${data.account}`;
        const qr = qrcode(0, 'M');
        qr.addData(data.link);
        qr.make();
        document.getElementById('qrBox').innerHTML = qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
        document.getElementById('qrModal').hidden = false;
      });
      actions.append(qrBtn, edit, del);
      meta.append(next, actions);
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${(a.secondsRemaining / a.period) * 100}%`;
      bar.append(fill);
      card.append(head, code, meta, bar);
      cardsEl.append(card);
    }
  } catch {
    // locked thakle card refresh bondho thakbe
  }
}

searchInput.addEventListener('input', refreshCards);

hideBtn.addEventListener('click', async () => {
  codesHidden = !codesHidden;
  hideBtn.textContent = codesHidden ? 'Show codes' : 'Hide codes';
  render(await window.authipocket.setHideCodes(codesHidden));
  refreshCards();
});

addLinkBtn.addEventListener('click', async () => {
  addError.textContent = '';
  addLinkBtn.disabled = true;
  try {
    const status = await window.authipocket.addAccountLink(addLink.value);
    addLink.value = '';
    render(status);
    refreshCards();
    showToast('Account added from link');
  } catch (err) {
    addError.textContent = cleanError(err);
  } finally {
    addLinkBtn.disabled = false;
  }
});

document.addEventListener('keydown', (event) => {
  if (!event.ctrlKey) return;
  const key = event.key.toLowerCase();
  if (key === 'k') { event.preventDefault(); searchInput.focus(); }
  if (key === 'n') { event.preventDefault(); showTab('add'); addIssuer.focus(); }
  if (key === 'l' && protectionMode === 'password' && !homeView.hidden) {
    event.preventDefault();
    lockNowBtn.click();
  }
});

addBtn.addEventListener('click', async () => {
  addError.textContent = '';
  addBtn.disabled = true;
  try {
    const status = editingId
      ? await window.authipocket.updateAccount(editingId, addIssuer.value, addAccount.value, document.getElementById('addGroup').value)
      : await window.authipocket.addAccount({
        issuer: addIssuer.value,
        account: addAccount.value,
        group: document.getElementById('addGroup').value,
        secret: addSecret.value,
      });
    editingId = null;
    addBtn.textContent = 'Add account';
    addSecret.placeholder = 'JBSWY3DPEHPK3PXP';
    addSecret.value = '';
    render(status);
    refreshCards();
  } catch (err) {
    addError.textContent = cleanError(err);
  } finally {
    addBtn.disabled = false;
  }
});

// Proti second-e code/countdown refresh (home screen-e thakle)
cardTimer = setInterval(refreshCards, 1000);
refreshCards();

// --- Step 5: QR import + backup ---
const importQrBtn = document.getElementById('importQrBtn');
const backupPassword = document.getElementById('backupPassword');
const exportBackupBtn = document.getElementById('exportBackupBtn');
const importBackupBtn = document.getElementById('importBackupBtn');
const backupFolderBtn = document.getElementById('backupFolderBtn');
const backupFolderInfo = document.getElementById('backupFolderInfo');
const backupError = document.getElementById('backupError');
const backupOk = document.getElementById('backupOk');

function backupMessage(error, ok) {
  backupError.textContent = error || '';
  backupOk.textContent = ok || '';
}

importQrBtn.addEventListener('click', async () => {
  backupMessage('', '');
  importQrBtn.disabled = true;
  try {
    const result = await window.authipocket.importQrImage();
    if (!result.canceled) {
      render(result.status);
      refreshCards();
      backupMessage('', `Imported ${result.added} account(s), skipped ${result.skipped}. QR image-ta ekhon delete kore dao.`);
    }
  } catch (err) {
    backupMessage(cleanError(err), '');
  } finally {
    importQrBtn.disabled = false;
  }
});

exportBackupBtn.addEventListener('click', async () => {
  backupMessage('', '');
  try {
    const result = await window.authipocket.exportBackup(backupPassword.value);
    if (!result.canceled) {
      backupPassword.value = '';
      backupMessage('', `Backup saved (${result.accountCount} account). Password-ta mone rekho.`);
    }
  } catch (err) {
    backupMessage(cleanError(err), '');
  }
});

importBackupBtn.addEventListener('click', async () => {
  backupMessage('', '');
  try {
    const result = await window.authipocket.importBackup(backupPassword.value);
    if (!result.canceled) {
      backupPassword.value = '';
      render(result.status);
      refreshCards();
      backupMessage('', `Imported ${result.added} account(s), skipped ${result.skipped}.`);
    }
  } catch (err) {
    backupMessage(cleanError(err), '');
  }
});

backupFolderBtn.addEventListener('click', async () => {
  backupMessage('', '');
  try {
    const result = await window.authipocket.chooseBackupFolder();
    render(result.status);
    if (!result.canceled) backupMessage('', 'Auto backup folder set hoyeche.');
  } catch (err) {
    backupMessage(cleanError(err), '');
  }
});

// --- Step 6: settings, auto-lock activity, change password ---
const themeSelect = document.getElementById('themeSelect');
const autoLockSelect = document.getElementById('autoLockSelect');
const sortSelect = document.getElementById('sortSelect');
const newPassword = document.getElementById('newPassword');
const newPasswordWrap = document.getElementById('newPasswordWrap');
const changePasswordBtn = document.getElementById('changePasswordBtn');

function applyTheme(theme) {
  document.body.classList.toggle('light', theme === 'light');
  localStorage.setItem('authipocket-theme', theme);
}
applyTheme(localStorage.getItem('authipocket-theme') || localStorage.getItem('nguard-theme') || 'dark');

themeSelect.addEventListener('change', async () => {
  applyTheme(themeSelect.value);
  render(await window.authipocket.updateSettings({ theme: themeSelect.value }));
});
autoLockSelect.addEventListener('change', async () => {
  render(await window.authipocket.updateSettings({ autoLockMinutes: Number(autoLockSelect.value) }));
  showToast('Auto-lock setting saved');
});
sortSelect.addEventListener('change', async () => {
  render(await window.authipocket.updateSettings({ sortAccounts: sortSelect.value }));
  refreshCards();
});

changePasswordBtn.addEventListener('click', async () => {
  settingsError.textContent = '';
  settingsOk.textContent = '';
  try {
    render(await window.authipocket.changePassword(settingsPassword.value, newPassword.value));
    newPassword.value = '';
    settingsOk.textContent = 'Master password bodle geche.';
  } catch (err) {
    settingsError.textContent = cleanError(err);
  }
});

let lastPing = 0;
for (const eventName of ['mousedown', 'keydown']) {
  document.addEventListener(eventName, () => {
    const now = Date.now();
    if (now - lastPing > 10000) {
      lastPing = now;
      window.authipocket.activity().catch(() => {});
    }
  });
}

window.authipocket.onLocked(() => refresh());

// --- Phase 2 Step 2: tray + start with Windows ---
const closeToTrayBox = document.getElementById('closeToTray');
const startWithWindowsBox = document.getElementById('startWithWindows');
closeToTrayBox.addEventListener('change', async () => {
  render(await window.authipocket.updateAppSettings({ closeToTray: closeToTrayBox.checked }));
  showToast(closeToTrayBox.checked ? 'Close korle tray-te thakbe' : 'Close korle app bondho hobe');
});
startWithWindowsBox.addEventListener('change', async () => {
  render(await window.authipocket.updateAppSettings({ startWithWindows: startWithWindowsBox.checked }));
  showToast(startWithWindowsBox.checked ? 'Windows shuru hole app chalu hobe' : 'Auto start bondho');
});

// --- Phase 2 Step 3: onno app theke import ---
document.getElementById('importOtherBtn').addEventListener('click', async () => {
  backupError.textContent = '';
  backupOk.textContent = '';
  try {
    const result = await window.authipocket.importOtherApp();
    if (result.canceled) return;
    backupOk.textContent = `${result.added} account jog holo, ${result.skipped} duplicate bad. Ebar export file-ta delete kore dao.`;
    refresh();
  } catch (err) {
    backupError.textContent = cleanError(err);
  }
});

// --- Phase 2 Step 4: quick unlock PIN ---
document.getElementById('setPinBtn').addEventListener('click', async () => {
  settingsError.textContent = '';
  settingsOk.textContent = '';
  try {
    render(await window.authipocket.setPin(settingsPassword.value, document.getElementById('quickPin').value));
    document.getElementById('quickPin').value = '';
    settingsOk.textContent = 'Quick unlock PIN set hoyeche. Ebar Lock now diye PIN test koro.';
  } catch (err) {
    settingsError.textContent = cleanError(err);
  }
});
document.getElementById('removePinBtn').addEventListener('click', async () => {
  render(await window.authipocket.removePin());
  settingsOk.textContent = 'Quick unlock PIN muche geche.';
});
document.getElementById('unlockPinBtn').addEventListener('click', async () => {
  unlockError.textContent = '';
  try {
    render(await window.authipocket.unlockPin(document.getElementById('unlockPin').value));
    document.getElementById('unlockPin').value = '';
    refreshCards();
  } catch (err) {
    unlockError.textContent = cleanError(err);
    refresh();
  }
});

// --- Phase 3 Step 1: sidebar tab navigation ---
function showTab(name) {
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.tab === name);
  });
  document.querySelectorAll('.tab-page').forEach((page) => {
    page.classList.toggle('active', page.dataset.page === name);
  });
}
document.querySelectorAll('.nav-item').forEach((item) => {
  item.addEventListener('click', () => showTab(item.dataset.tab));
});

// --- Password show/hide eye ---
document.querySelectorAll('input[type="password"]').forEach((input) => {
  const wrap = document.createElement('span');
  wrap.className = 'pass-wrap';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  const eye = document.createElement('button');
  eye.type = 'button';
  eye.className = 'eye-btn';
  eye.textContent = 'Show';
  eye.setAttribute('aria-label', 'Password dekhao ba lukao');
  eye.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    eye.textContent = showing ? 'Show' : 'Hide';
    input.focus();
  });
  wrap.appendChild(eye);
});

document.getElementById('qrClose').addEventListener('click', () => {
  document.getElementById('qrBox').innerHTML = '';
  document.getElementById('qrModal').hidden = true;
});
