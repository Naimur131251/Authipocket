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
  const passwordOn = protectionMode === 'password';
  lockState.textContent = passwordOn
    ? 'Master password lock chalu ache. App khulle password chaibe.'
    : 'Lock bondho ache. App direct khulbe, Google Authenticator-er moto.';
  settingsConfirmWrap.hidden = passwordOn;
  toggleLockBtn.textContent = passwordOn ? 'Turn off lock' : 'Turn on lock';
  lockNowBtn.hidden = !passwordOn;
}

async function refresh() {
  render(await window.nguard.vaultStatus());
}

unlockBtn.addEventListener('click', async () => {
  unlockError.textContent = '';
  unlockBtn.disabled = true;
  try {
    render(await window.nguard.unlockVault(unlockPassword.value));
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
      ? await window.nguard.disablePassword(settingsPassword.value)
      : await window.nguard.enablePassword(settingsPassword.value);
    render(status);
    settingsOk.textContent = passwordOn ? 'Lock bondho hoyeche.' : 'Lock chalu hoyeche.';
  } catch (err) {
    settingsError.textContent = cleanError(err);
  } finally {
    toggleLockBtn.disabled = false;
  }
});

lockNowBtn.addEventListener('click', async () => {
  render(await window.nguard.lockVault());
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

async function refreshCards() {
  if (homeView.hidden) return;
  try {
    const accounts = await window.nguard.listAccounts();
    emptyInfo.hidden = accounts.length > 0;
    cardsEl.replaceChildren();
    for (const a of accounts) {
      const card = document.createElement('div');
      card.className = 'card';
      const issuer = document.createElement('div');
      issuer.className = 'issuer';
      issuer.textContent = a.issuer;
      const account = document.createElement('div');
      account.className = 'account';
      account.textContent = a.account;
      const code = document.createElement('div');
      code.className = 'code';
      code.textContent = formatCode(a.code);
      const meta = document.createElement('div');
      meta.className = 'meta';
      const next = document.createElement('span');
      next.textContent = `Next: ${formatCode(a.nextCode)} · ${a.secondsRemaining}s`;
      const del = document.createElement('button');
      del.className = 'delete';
      del.type = 'button';
      del.textContent = 'Delete';
      del.addEventListener('click', async () => {
        render(await window.nguard.deleteAccount(a.id));
        refreshCards();
      });
      meta.append(next, del);
      const bar = document.createElement('div');
      bar.className = 'bar';
      const fill = document.createElement('div');
      fill.className = 'bar-fill';
      fill.style.width = `${(a.secondsRemaining / a.period) * 100}%`;
      bar.append(fill);
      card.append(issuer, account, code, meta, bar);
      cardsEl.append(card);
    }
  } catch {
    // locked thakle card refresh bondho thakbe
  }
}

addBtn.addEventListener('click', async () => {
  addError.textContent = '';
  addBtn.disabled = true;
  try {
    const status = await window.nguard.addAccount({
      issuer: addIssuer.value,
      account: addAccount.value,
      secret: addSecret.value,
    });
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
