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
let guestMode = false;

function cleanError(err) {
  return String(err.message || err).replace(/^Error invoking remote method '[^']+': Error: /, '');
}

function render(status) {
  protectionMode = status.protectionMode;
  guestMode = Boolean(status.guestMode);
  lockView.hidden = !status.locked;
  homeView.hidden = status.locked;
  // Guest mode: banner, sidebar state, ar vault-e lekha jay emon
  // page/button bondho. Shudhu Accounts + Import khola thake.
  document.getElementById('guestBanner').hidden = !guestMode;
  document.getElementById('vaultState').textContent = guestMode
    ? '● Guest mode' : '● Vault open';
  document.getElementById('guestToggleBtn').textContent = guestMode
    ? 'Exit Guest mode' : 'Start Guest mode';
  for (const id of ['exportCard', 'exportTitle', 'exportBtn', 'backupFolderBtn', 'backupFolderInfo', 'importOtherWrap', 'importOtherBtn']) {
    document.getElementById(id).hidden = guestMode;
  }
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.disabled = guestMode && !['accounts', 'import'].includes(item.dataset.tab);
  });
  unlockPassword.value = '';
  settingsPassword.value = '';
  settingsConfirm.value = '';
  if (status.locked) {
    unlockError.textContent = '';
    document.getElementById('forgotBtn').hidden = !status.hasRecoveryKey;
    document.getElementById('passwordUnlockWrap').hidden = false;
    document.getElementById('recoveryUnlockWrap').hidden = true;
    document.getElementById('recoveryKeyInput').value = '';
    unlockPassword.focus();
    return;
  }
  accountInfo.textContent = guestMode
    ? `Guest accounts: ${status.guestAccountCount} · Nothing saved`
    : status.trashCount > 0
      ? `Accounts: ${status.accountCount} · Trash: ${status.trashCount}`
      : `Accounts: ${status.accountCount}`;
  const trashBadge = document.getElementById('trashCount');
  if (trashBadge) {
    trashBadge.hidden = guestMode || !(status.trashCount > 0);
    trashBadge.textContent = status.trashCount > 0 ? String(status.trashCount) : '';
  }
  const folderInfo = document.getElementById('backupFolderInfo');
  if (folderInfo) {
    folderInfo.textContent = status.backupFolder
      ? `Auto backup folder: ${status.backupFolder}`
      : 'No auto-backup folder selected.';
  }
  if (!guestMode && typeof status.hideCodes === 'boolean' && typeof codesHidden !== 'undefined') {
    codesHidden = status.hideCodes;
    const hb = document.getElementById('hideBtn');
    if (hb) hb.textContent = codesHidden ? 'Show codes' : 'Hide codes';
  }
  const passwordOn = protectionMode === 'password';
  lockState.textContent = passwordOn
    ? 'App lock is on. Your password will be required when the app opens.'
    : 'App lock is off. The app opens directly, like Google Authenticator.';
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
  const recoveryState = document.getElementById('recoveryState');
  const recoveryKeyBtn = document.getElementById('recoveryKeyBtn');
  if (recoveryState && recoveryKeyBtn) {
    recoveryState.hidden = !passwordOn;
    recoveryKeyBtn.hidden = !passwordOn;
    recoveryState.textContent = status.hasRecoveryKey
      ? 'Recovery key is set. If you forget your master password, use "Forgot password?" on the lock screen with your saved recovery key. Regenerating creates a new key and the old one stops working.'
      : 'No recovery key yet. Create one so you can get back in if you forget your master password.';
    recoveryKeyBtn.textContent = status.hasRecoveryKey
      ? 'Regenerate recovery key' : 'Create recovery key';
  }
  if (status.mustResetPassword) openResetPasswordModal();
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
  const spp = document.getElementById('screenshotProtection');
  if (spp) spp.checked = status.screenshotProtection !== false;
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
    settingsError.textContent = 'The two passwords do not match.';
    return;
  }
  toggleLockBtn.disabled = true;
  try {
    const status = passwordOn
      ? await window.authipocket.disablePassword(settingsPassword.value)
      : await window.authipocket.enablePassword(settingsPassword.value);
    render(status);
    settingsOk.textContent = passwordOn ? 'App lock turned off.' : 'App lock turned on.';
    if (status.recoveryKey) showRecoveryModal(status.recoveryKey);
  } catch (err) {
    settingsError.textContent = cleanError(err);
  } finally {
    toggleLockBtn.disabled = false;
  }
});

lockNowBtn.addEventListener('click', async () => {
  render(await window.authipocket.lockVault());
});

// --- Guest mode: onner PC-te code, kichu save na kore ---
async function startGuest() {
  render(await window.authipocket.enterGuest());
  activeSection = 'All';
  showTab('import');
  refreshCards();
  showToast('Guest mode on — import your export QR or link');
}
async function exitGuest() {
  render(await window.authipocket.exitGuest());
  activeSection = 'All';
  showTab('accounts');
  refreshCards();
  showToast('Guest mode off — guest accounts deleted');
}
document.getElementById('guestStartLockBtn').addEventListener('click', startGuest);
document.getElementById('guestExitBtn').addEventListener('click', exitGuest);
document.getElementById('guestToggleBtn').addEventListener('click', () => {
  if (guestMode) exitGuest(); else startGuest();
});

// --- Recovery key ("Forgot password") ---
const recoveryModal = document.getElementById('recoveryModal');
const recoveryKeyText = document.getElementById('recoveryKeyText');
const recoverySavedCheck = document.getElementById('recoverySavedCheck');
const recoveryDoneBtn = document.getElementById('recoveryDoneBtn');
const recoveryCopyBtn = document.getElementById('recoveryCopyBtn');

function showRecoveryModal(key) {
  recoveryKeyText.textContent = key;
  recoverySavedCheck.checked = false;
  recoveryDoneBtn.disabled = true;
  recoveryCopyBtn.textContent = 'Copy recovery key';
  recoveryModal.hidden = false;
}

recoveryCopyBtn.addEventListener('click', async () => {
  await window.authipocket.copyText(recoveryKeyText.textContent);
  recoveryCopyBtn.textContent = 'Copied ✓';
  setTimeout(() => { recoveryCopyBtn.textContent = 'Copy recovery key'; }, 1500);
});
recoverySavedCheck.addEventListener('change', () => {
  recoveryDoneBtn.disabled = !recoverySavedCheck.checked;
});
recoveryDoneBtn.addEventListener('click', () => {
  recoveryModal.hidden = true;
  recoveryKeyText.textContent = ''; // screen theke key muche dao
  recoverySavedCheck.checked = false;
});

// App lock page theke recovery key banano / notun kore banano
document.getElementById('recoveryKeyBtn').addEventListener('click', async () => {
  settingsError.textContent = '';
  settingsOk.textContent = '';
  if (!settingsPassword.value) {
    settingsError.textContent = 'Enter your current master password above first.';
    settingsPassword.focus();
    return;
  }
  try {
    const status = await window.authipocket.createRecoveryKey(settingsPassword.value);
    render(status);
    settingsOk.textContent = 'New recovery key created. Save it now — the old one no longer works.';
    if (status.recoveryKey) showRecoveryModal(status.recoveryKey);
  } catch (err) {
    settingsError.textContent = cleanError(err);
  }
});

// Lock screen: "Forgot password?" -> recovery key form
document.getElementById('forgotBtn').addEventListener('click', () => {
  unlockError.textContent = '';
  document.getElementById('passwordUnlockWrap').hidden = true;
  document.getElementById('recoveryUnlockWrap').hidden = false;
  document.getElementById('recoveryKeyInput').focus();
});
document.getElementById('recoveryBackBtn').addEventListener('click', () => {
  unlockError.textContent = '';
  document.getElementById('recoveryUnlockWrap').hidden = true;
  document.getElementById('passwordUnlockWrap').hidden = false;
  unlockPassword.focus();
});
const recoveryUnlockBtn = document.getElementById('recoveryUnlockBtn');
recoveryUnlockBtn.addEventListener('click', async () => {
  unlockError.textContent = '';
  recoveryUnlockBtn.disabled = true;
  try {
    // render() mustResetPassword dekhle notun password-er modal khulbe
    render(await window.authipocket.unlockRecovery(
      document.getElementById('recoveryKeyInput').value,
    ));
    document.getElementById('recoveryKeyInput').value = '';
    refreshCards();
  } catch (err) {
    unlockError.textContent = cleanError(err);
  } finally {
    recoveryUnlockBtn.disabled = false;
  }
});
document.getElementById('recoveryKeyInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') recoveryUnlockBtn.click();
});

// Recovery diye kholar por notun master password (modal bondho kora jay na)
const resetPasswordModal = document.getElementById('resetPasswordModal');
function openResetPasswordModal() {
  if (!resetPasswordModal.hidden) return;
  document.getElementById('resetPassword').value = '';
  document.getElementById('resetConfirm').value = '';
  document.getElementById('resetError').textContent = '';
  resetPasswordModal.hidden = false;
  document.getElementById('resetPassword').focus();
}
const resetSaveBtn = document.getElementById('resetSaveBtn');
resetSaveBtn.addEventListener('click', async () => {
  const resetError = document.getElementById('resetError');
  resetError.textContent = '';
  const next = document.getElementById('resetPassword').value;
  if (next !== document.getElementById('resetConfirm').value) {
    resetError.textContent = 'The two passwords do not match.';
    return;
  }
  resetSaveBtn.disabled = true;
  try {
    const status = await window.authipocket.resetPasswordAfterRecovery(next);
    resetPasswordModal.hidden = true;
    document.getElementById('resetPassword').value = '';
    document.getElementById('resetConfirm').value = '';
    render(status);
    refreshCards();
    if (status.recoveryKey) showRecoveryModal(status.recoveryKey);
  } catch (err) {
    resetError.textContent = cleanError(err);
  } finally {
    resetSaveBtn.disabled = false;
  }
});
document.getElementById('resetConfirm').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') resetSaveBtn.click();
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
let copiedId = null;
let copiedUntil = 0;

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

// Confirmation popup: Delete / permanent delete-er age jiggesh kore.
let confirmResolve = null;
function closeConfirm(answer) {
  document.getElementById('confirmModal').hidden = true;
  if (confirmResolve) { confirmResolve(answer); confirmResolve = null; }
}
function openConfirm({ title, text, okText }) {
  document.getElementById('confirmTitle').textContent = title;
  document.getElementById('confirmText').textContent = text;
  document.getElementById('confirmOk').textContent = okText;
  document.getElementById('confirmModal').hidden = false;
  document.getElementById('confirmCancel').focus();
  return new Promise((resolve) => { confirmResolve = resolve; });
}
document.getElementById('confirmOk').addEventListener('click', () => closeConfirm(true));
document.getElementById('confirmCancel').addEventListener('click', () => closeConfirm(false));
document.getElementById('confirmModal').addEventListener('click', (event) => {
  if (event.target.id === 'confirmModal') closeConfirm(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !document.getElementById('confirmModal').hidden) closeConfirm(false);
});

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
    emptyInfo.textContent = guestMode
      ? 'No guest accounts yet. Import your export QR or link from Import & backup.'
      : 'No accounts yet. Add an account to see its code here.';
    if (all.length > 0 && accounts.length === 0) {
      emptyInfo.hidden = false;
      emptyInfo.textContent = activeSection === 'Recent' ? 'No codes copied yet. Copied codes will appear here.' : 'Nothing found in this section.';
    }
    cardsEl.replaceChildren();
    for (const a of accounts) {
      const card = document.createElement('div');
      card.className = 'card';
      card.draggable = !guestMode && activeSection === 'All' && !query;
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
      // Guest card read-only: star/edit/delete nai, shudhu code copy.
      if (guestMode) head.append(avatar, titles);
      else head.append(avatar, titles, star);
      const code = document.createElement('div');
      code.className = codesHidden ? 'code hidden-code' : 'code';
      code.title = 'Click to copy';
      code.textContent = formatCode(a.code);
      const copiedPill = document.createElement('span');
      copiedPill.className = 'copied-pill';
      copiedPill.textContent = 'Copied \u2713';
      if (a.id === copiedId && Date.now() < copiedUntil) copiedPill.classList.add('show');
      code.addEventListener('click', async () => {
        await window.authipocket.copyCode(a.id);
        copiedId = a.id;
        copiedUntil = Date.now() + 1500;
        copiedPill.classList.add('show');
        setTimeout(() => copiedPill.classList.remove('show'), 1500);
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
        addSecret.placeholder = 'Secret key cannot be changed';
        addBtn.textContent = 'Save edit';
        addIssuer.focus();
      });
      const del = document.createElement('button');
      del.className = 'delete';
      del.type = 'button';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        const ok = await openConfirm({
          title: 'Move to Trash?',
          text: `"${a.issuer} · ${a.account}" will move to Trash and stay there for 30 days. You can restore it from Trash any time before that.`,
          okText: 'Move to Trash',
        });
        if (!ok) return;
        render(await window.authipocket.deleteAccount(a.id));
        refreshCards();
        showToast(`Moved ${a.issuer} to Trash`);
      });
      if (!guestMode) actions.append(edit, del);
      meta.append(next, actions);
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${(a.secondsRemaining / a.period) * 100}%`;
      bar.append(fill);
      card.append(head, code, meta, bar, copiedPill);
      cardsEl.append(card);
    }
  } catch {
    // pause card refresh while locked
  }
}

searchInput.addEventListener('input', refreshCards);

hideBtn.addEventListener('click', async () => {
  codesHidden = !codesHidden;
  hideBtn.textContent = codesHidden ? 'Show codes' : 'Hide codes';
  // Guest mode-e hide obostha save hoy na, shudhu screen-e thake.
  if (!guestMode) render(await window.authipocket.setHideCodes(codesHidden));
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
  if (key === 'n' && !guestMode) { event.preventDefault(); showTab('add'); addIssuer.focus(); }
  if (key === 'l' && guestMode && !homeView.hidden) {
    event.preventDefault();
    exitGuest();
  }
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

// --- Import & export ---
const importQrBtn = document.getElementById('importQrBtn');
const importLinkInput = document.getElementById('importLink');
const importLinkBtn = document.getElementById('importLinkBtn');
const importPasswordWrap = document.getElementById('importPasswordWrap');
const importPassword = document.getElementById('importPassword');
const backupFolderBtn = document.getElementById('backupFolderBtn');
const backupError = document.getElementById('backupError');
const backupOk = document.getElementById('backupOk');

function backupMessage(error, ok) {
  backupError.textContent = error || '';
  backupOk.textContent = ok || '';
}

function handleImportResult(result, doneNote) {
  if (!result || result.canceled) return;
  if (result.needsPassword) {
    importPasswordWrap.hidden = false;
    importPassword.value = '';
    importPassword.focus();
    backupMessage('', 'This export is password-protected. Enter its password to import.');
    return;
  }
  importPasswordWrap.hidden = true;
  importPassword.value = '';
  if (result.status) render(result.status);
  refreshCards();
  if (guestMode) showTab('accounts');
  backupMessage('', `Imported ${result.added} account(s), skipped ${result.skipped}.${doneNote || ''}`);
}

importQrBtn.addEventListener('click', async () => {
  backupMessage('', '');
  importQrBtn.disabled = true;
  try {
    handleImportResult(
      await window.authipocket.importQrImage(),
      ' Please delete the QR image now.',
    );
  } catch (err) {
    backupMessage(cleanError(err), '');
  } finally {
    importQrBtn.disabled = false;
  }
});

importLinkBtn.addEventListener('click', async () => {
  backupMessage('', '');
  if (!importLinkInput.value.trim()) {
    backupMessage('Paste an export link first.', '');
    return;
  }
  importLinkBtn.disabled = true;
  try {
    const result = await window.authipocket.importLink(importLinkInput.value);
    handleImportResult(result);
    if (!result.needsPassword && !result.canceled) importLinkInput.value = '';
  } catch (err) {
    backupMessage(cleanError(err), '');
  } finally {
    importLinkBtn.disabled = false;
  }
});

document.getElementById('importPasswordBtn').addEventListener('click', async () => {
  backupMessage('', '');
  try {
    handleImportResult(
      await window.authipocket.importPendingPassword(importPassword.value),
      ' Please delete the QR image now.',
    );
    importLinkInput.value = '';
  } catch (err) {
    backupMessage(cleanError(err), '');
    importPassword.focus();
  }
});
importPassword.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('importPasswordBtn').click();
});
document.getElementById('importPasswordCancel').addEventListener('click', async () => {
  await window.authipocket.cancelPendingImport();
  importPasswordWrap.hidden = true;
  importPassword.value = '';
  backupMessage('', '');
});

backupFolderBtn.addEventListener('click', async () => {
  backupMessage('', '');
  try {
    const result = await window.authipocket.chooseBackupFolder();
    render(result.status);
    if (!result.canceled) {
      backupMessage('', `Auto backup folder set: ${result.status.backupFolder}`);
    }
  } catch (err) {
    backupMessage(cleanError(err), '');
  }
});

// Export: checklist + select all + optional password -> one QR + link
const exportModal = document.getElementById('exportModal');
const exportList = document.getElementById('exportList');
const exportSelectAll = document.getElementById('exportSelectAll');
const exportPassword = document.getElementById('exportPassword');
const exportError = document.getElementById('exportError');
const exportResult = document.getElementById('exportResult');

function exportCheckboxes() {
  return [...exportList.querySelectorAll('input[type="checkbox"]')];
}
function syncSelectAll() {
  const boxes = exportCheckboxes();
  const checked = boxes.filter((b) => b.checked).length;
  exportSelectAll.checked = boxes.length > 0 && checked === boxes.length;
  exportSelectAll.indeterminate = checked > 0 && checked < boxes.length;
}
exportSelectAll.addEventListener('change', () => {
  for (const box of exportCheckboxes()) box.checked = exportSelectAll.checked;
  syncSelectAll();
});

document.getElementById('exportBtn').addEventListener('click', async () => {
  exportError.textContent = '';
  exportResult.hidden = true;
  exportPassword.value = '';
  document.getElementById('exportQrBox').innerHTML = '';
  document.getElementById('exportLink').value = '';
  exportList.replaceChildren();
  try {
    const accounts = await window.authipocket.listAccounts();
    if (accounts.length === 0) {
      exportError.textContent = 'No accounts to export yet.';
    }
    for (const a of accounts) {
      const label = document.createElement('label');
      label.className = 'export-item';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = true;
      box.value = a.id;
      box.addEventListener('change', syncSelectAll);
      const who = document.createElement('span');
      who.className = 'who';
      const issuer = document.createElement('strong');
      issuer.textContent = a.issuer;
      const account = document.createElement('span');
      account.textContent = a.account;
      who.append(issuer, account);
      label.append(box, who);
      exportList.append(label);
    }
    syncSelectAll();
    exportModal.hidden = false;
  } catch (err) {
    backupMessage(cleanError(err), '');
  }
});

document.getElementById('exportCreateBtn').addEventListener('click', async () => {
  exportError.textContent = '';
  const ids = exportCheckboxes().filter((b) => b.checked).map((b) => b.value);
  if (ids.length === 0) {
    exportError.textContent = 'Select at least one account.';
    return;
  }
  try {
    const result = await window.authipocket.createExport(ids, exportPassword.value);
    exportResult.hidden = false;
    document.getElementById('exportLink').value = result.link;
    const qrBox = document.getElementById('exportQrBox');
    const qrNote = document.getElementById('exportQrNote');
    try {
      const qr = qrcode(0, 'L');
      qr.addData(result.link);
      qr.make();
      qrBox.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
      qrBox.hidden = false;
      qrNote.textContent = result.protected
        ? `One QR for ${result.accountCount} account(s), protected by your password. Scan it with Authipocket's Import, or copy the link below.`
        : `One QR for ${result.accountCount} account(s). Scan it with Authipocket's Import, or copy the link below.`;
    } catch {
      qrBox.innerHTML = '';
      qrBox.hidden = true;
      qrNote.textContent = `Too many accounts (${result.accountCount}) to fit in one QR code. Use the export link below instead, or export fewer accounts.`;
    }
  } catch (err) {
    exportError.textContent = cleanError(err);
  }
});

document.getElementById('exportCopyBtn').addEventListener('click', async () => {
  const link = document.getElementById('exportLink').value;
  if (!link) return;
  await window.authipocket.copyText(link);
  showToast('Export link copied');
});

document.getElementById('exportClose').addEventListener('click', () => {
  exportModal.hidden = true;
  exportPassword.value = '';
  document.getElementById('exportQrBox').innerHTML = '';
  document.getElementById('exportLink').value = '';
  exportResult.hidden = true;
});

// --- Trash: 30 din, restore, permanent delete (ekta ekta / select all) ---
const trashList = document.getElementById('trashList');
const trashSelectAll = document.getElementById('trashSelectAll');
const trashEmpty = document.getElementById('trashEmpty');
const trashError = document.getElementById('trashError');
const trashOk = document.getElementById('trashOk');
const trashRestoreBtn = document.getElementById('trashRestoreBtn');
const trashDeleteBtn = document.getElementById('trashDeleteBtn');

function trashCheckboxes() {
  return [...trashList.querySelectorAll('input[type="checkbox"]')];
}
function syncTrashSelectAll() {
  const boxes = trashCheckboxes();
  const checked = boxes.filter((b) => b.checked).length;
  trashSelectAll.checked = boxes.length > 0 && checked === boxes.length;
  trashSelectAll.indeterminate = checked > 0 && checked < boxes.length;
  trashSelectAll.disabled = boxes.length === 0;
  trashRestoreBtn.disabled = checked === 0;
  trashDeleteBtn.disabled = checked === 0;
}
trashSelectAll.addEventListener('change', () => {
  for (const box of trashCheckboxes()) box.checked = trashSelectAll.checked;
  syncTrashSelectAll();
});

async function refreshTrash() {
  if (homeView.hidden) return;
  trashError.textContent = '';
  try {
    const items = await window.authipocket.listTrash();
    trashList.replaceChildren();
    trashList.hidden = items.length === 0;
    trashEmpty.hidden = items.length > 0;
    for (const item of items) {
      const row = document.createElement('div');
      row.className = 'trash-item';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.value = item.id;
      box.setAttribute('aria-label', `Select ${item.issuer} ${item.account}`);
      box.addEventListener('change', syncTrashSelectAll);
      const who = document.createElement('span');
      who.className = 'who';
      const issuer = document.createElement('strong');
      issuer.textContent = item.issuer;
      const account = document.createElement('span');
      account.textContent = item.account;
      who.append(issuer, account);
      const days = document.createElement('span');
      days.className = item.daysRemaining <= 3 ? 'trash-days soon' : 'trash-days';
      days.textContent = item.daysRemaining === 1
        ? '1 day left'
        : `${item.daysRemaining} days left`;
      const actions = document.createElement('span');
      actions.className = 'trash-actions';
      const restore = document.createElement('button');
      restore.type = 'button';
      restore.className = 'restore';
      restore.textContent = 'Restore';
      restore.addEventListener('click', async () => {
        trashError.textContent = '';
        trashOk.textContent = '';
        try {
          const result = await window.authipocket.restoreTrash([item.id]);
          render(result.status);
          if (result.restored > 0) {
            trashOk.textContent = `Restored ${item.issuer}.`;
            refreshCards();
          } else {
            trashError.textContent = 'This account is already in your accounts, so it stayed in Trash.';
          }
          refreshTrash();
        } catch (err) {
          trashError.textContent = cleanError(err);
        }
      });
      const delForever = document.createElement('button');
      delForever.type = 'button';
      delForever.className = 'delete-forever';
      delForever.textContent = 'Delete forever';
      delForever.addEventListener('click', async () => {
        const ok = await openConfirm({
          title: 'Delete forever?',
          text: `"${item.issuer} · ${item.account}" will be permanently deleted. This cannot be undone.`,
          okText: 'Delete forever',
        });
        if (!ok) return;
        trashError.textContent = '';
        trashOk.textContent = '';
        try {
          const result = await window.authipocket.deleteTrash([item.id]);
          render(result.status);
          trashOk.textContent = `Permanently deleted ${item.issuer}.`;
          refreshTrash();
        } catch (err) {
          trashError.textContent = cleanError(err);
        }
      });
      actions.append(restore, delForever);
      row.append(box, who, days, actions);
      trashList.append(row);
    }
    syncTrashSelectAll();
  } catch (err) {
    trashError.textContent = cleanError(err);
  }
}

trashRestoreBtn.addEventListener('click', async () => {
  const ids = trashCheckboxes().filter((b) => b.checked).map((b) => b.value);
  if (ids.length === 0) return;
  trashError.textContent = '';
  trashOk.textContent = '';
  trashRestoreBtn.disabled = true;
  try {
    const result = await window.authipocket.restoreTrash(ids);
    render(result.status);
    trashOk.textContent = result.skipped > 0
      ? `Restored ${result.restored} account(s). ${result.skipped} already in your accounts, stayed in Trash.`
      : `Restored ${result.restored} account(s).`;
    refreshCards();
    refreshTrash();
  } catch (err) {
    trashError.textContent = cleanError(err);
    syncTrashSelectAll();
  }
});

trashDeleteBtn.addEventListener('click', async () => {
  const ids = trashCheckboxes().filter((b) => b.checked).map((b) => b.value);
  if (ids.length === 0) return;
  const ok = await openConfirm({
    title: 'Delete forever?',
    text: `${ids.length} account(s) will be permanently deleted. This cannot be undone.`,
    okText: 'Delete forever',
  });
  if (!ok) return;
  trashError.textContent = '';
  trashOk.textContent = '';
  trashDeleteBtn.disabled = true;
  try {
    const result = await window.authipocket.deleteTrash(ids);
    render(result.status);
    trashOk.textContent = `Permanently deleted ${result.deleted} account(s).`;
    refreshTrash();
  } catch (err) {
    trashError.textContent = cleanError(err);
    syncTrashSelectAll();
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
  if (guestMode) return; // guest mode-e kichu save hoy na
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
    settingsOk.textContent = 'Master password changed.';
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

window.authipocket.onLocked(async () => {
  await refresh();
  if (!guestMode) showTab('accounts');
  refreshCards();
});

// --- Phase 2 Step 2: tray + start with Windows ---
const closeToTrayBox = document.getElementById('closeToTray');
const startWithWindowsBox = document.getElementById('startWithWindows');
closeToTrayBox.addEventListener('change', async () => {
  render(await window.authipocket.updateAppSettings({ closeToTray: closeToTrayBox.checked }));
  showToast(closeToTrayBox.checked ? 'The app will keep running in the system tray' : 'The app will close completely');
});
startWithWindowsBox.addEventListener('change', async () => {
  render(await window.authipocket.updateAppSettings({ startWithWindows: startWithWindowsBox.checked }));
  showToast(startWithWindowsBox.checked ? 'The app will start with Windows' : 'Auto-start turned off');
});
const screenshotProtectionBox = document.getElementById('screenshotProtection');
screenshotProtectionBox.addEventListener('change', async () => {
  render(await window.authipocket.updateAppSettings({ screenshotProtection: screenshotProtectionBox.checked }));
  showToast(screenshotProtectionBox.checked ? 'Screenshot protection turned on' : 'Screenshot protection turned off');
});

// --- Import from other app / old backup file ---
document.getElementById('importOtherBtn').addEventListener('click', async () => {
  backupMessage('', '');
  try {
    handleImportResult(
      await window.authipocket.importOtherApp(),
      ' Please delete the export file now.',
    );
  } catch (err) {
    backupMessage(cleanError(err), '');
  }
});

// --- Phase 2 Step 4: quick unlock PIN ---
document.getElementById('setPinBtn').addEventListener('click', async () => {
  settingsError.textContent = '';
  settingsOk.textContent = '';
  try {
    render(await window.authipocket.setPin(settingsPassword.value, document.getElementById('quickPin').value));
    document.getElementById('quickPin').value = '';
    settingsOk.textContent = 'Quick-unlock PIN is set. Use Lock now to test it.';
  } catch (err) {
    settingsError.textContent = cleanError(err);
  }
});
document.getElementById('removePinBtn').addEventListener('click', async () => {
  render(await window.authipocket.removePin());
  settingsOk.textContent = 'Quick unlock PIN removed.';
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
  // Guest mode-e shudhu Accounts + Import & backup.
  if (guestMode && !['accounts', 'import'].includes(name)) name = 'accounts';
  document.querySelectorAll('.nav-item').forEach((item) => {
    item.classList.toggle('active', item.dataset.tab === name);
  });
  document.querySelectorAll('.tab-page').forEach((page) => {
    page.classList.toggle('active', page.dataset.page === name);
  });
  if (name === 'trash') refreshTrash();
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
  eye.setAttribute('aria-label', 'Show or hide password');
  eye.addEventListener('click', () => {
    const showing = input.type === 'text';
    input.type = showing ? 'password' : 'text';
    eye.textContent = showing ? 'Show' : 'Hide';
    input.focus();
  });
  wrap.appendChild(eye);
});

