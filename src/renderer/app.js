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
