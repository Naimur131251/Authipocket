// Vault = encrypted file jekhane account-er secret thakbe.
//
// Design: vault data ekta random "vault key" diye AES-256-GCM encrypt thake.
// Vault key-ta abar wrap (encrypt) kore rakha hoy dui bhabe hote pare:
//   - device mode (default): Windows account-er key diye (Electron safeStorage),
//     tai app password charai direct khule, Google Authenticator-er moto
//   - password mode (optional lock): master password theke scrypt key diye,
//     app khulle password chaibe
// Settings theke jekono somoy mode bodlano jay, account data ek-i thake.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { base32Encode, base32Decode } = require('./totp');

const KDF = { N: 32768, r: 8, p: 1, keyLen: 32, maxmem: 64 * 1024 * 1024 };

function deriveKey(password, salt, params = KDF) {
  return crypto.scryptSync(password, salt, params.keyLen, {
    N: params.N, r: params.r, p: params.p, maxmem: KDF.maxmem,
  });
}

function aesEncrypt(key, plainBuffer) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  return {
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    data: data.toString('base64'),
  };
}

function aesDecrypt(key, box) {
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(box.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(box.tag, 'base64'));
  return Buffer.concat([
    decipher.update(Buffer.from(box.data, 'base64')),
    decipher.final(), // bhul key hole ekhanei error
  ]);
}

function generateVaultKey() {
  return crypto.randomBytes(32);
}

// protection: { mode: 'device', wrappedKey } ba password mode-er object
function encryptVault(data, vaultKey, protection) {
  return {
    version: 2,
    protection,
    cipher: { name: 'aes-256-gcm', ...aesEncrypt(vaultKey, Buffer.from(JSON.stringify(data), 'utf8')) },
  };
}

function decryptVault(vault, vaultKey) {
  if (!vault || vault.version !== 2 || vault.cipher?.name !== 'aes-256-gcm') {
    throw new Error('Vault file format is not supported.');
  }
  return JSON.parse(aesDecrypt(vaultKey, vault.cipher).toString('utf8'));
}

function wrapKeyWithPassword(vaultKey, password) {
  const salt = crypto.randomBytes(16);
  const kek = deriveKey(password, salt);
  return {
    mode: 'password',
    kdf: { name: 'scrypt', salt: salt.toString('base64'), N: KDF.N, r: KDF.r, p: KDF.p, keyLen: KDF.keyLen },
    wrappedKey: aesEncrypt(kek, vaultKey),
  };
}

function unwrapKeyWithPassword(protection, password) {
  const kek = deriveKey(password, Buffer.from(protection.kdf.salt, 'base64'), protection.kdf);
  return aesDecrypt(kek, protection.wrappedKey); // bhul password hole error
}

// Recovery key ("Forgot password"): App lock chalu korar somoy ekta lomba
// random key dekhano hoy ekbar-i. User seta likhe/copy kore nirapod jaygay
// rakhe. Vault key-take oi recovery key diyeo alada kore wrap kore rakha hoy
// (protection.recovery), tai master password bhule geleo recovery key diye
// vault khola jay. Recovery key nije kokhono plaintext-e save hoy na.
const RECOVERY_KEY_BYTES = 25; // 25 byte = 40 base32 character, 10 group x 4

function formatRecoveryKey(rawBytes) {
  const clean = base32Encode(rawBytes);
  return clean.match(/.{4}/g).join('-');
}

// User ja type/paste koruk (choto hater, space, dash shoho/baad diye) setake
// asol bytes-e ferot ano. Bhul format hole error.
function parseRecoveryKey(input) {
  const clean = String(input || '').toUpperCase().replace(/[\s-]/g, '');
  if (!/^[A-Z2-7]{40}$/.test(clean)) {
    throw new Error('Recovery key format is not valid.');
  }
  const raw = base32Decode(clean);
  if (raw.length !== RECOVERY_KEY_BYTES) {
    throw new Error('Recovery key format is not valid.');
  }
  return raw;
}

// Notun recovery key baniye vault key wrap kore dao.
// Ferot: { recoveryKey: user-ke dekhanor string, recovery: save korar object }
function wrapKeyWithRecovery(vaultKey) {
  const raw = crypto.randomBytes(RECOVERY_KEY_BYTES);
  const salt = crypto.randomBytes(16);
  const kek = deriveKey(raw, salt);
  return {
    recoveryKey: formatRecoveryKey(raw),
    recovery: {
      kdf: { name: 'scrypt', salt: salt.toString('base64'), N: KDF.N, r: KDF.r, p: KDF.p, keyLen: KDF.keyLen },
      wrappedKey: aesEncrypt(kek, vaultKey),
    },
  };
}

function unwrapKeyWithRecovery(recovery, input) {
  if (!recovery?.kdf || !recovery?.wrappedKey) {
    throw new Error('No recovery key is set for this vault.');
  }
  const raw = parseRecoveryKey(input);
  const kek = deriveKey(raw, Buffer.from(recovery.kdf.salt, 'base64'), recovery.kdf);
  return aesDecrypt(kek, recovery.wrappedKey); // bhul recovery key hole error
}

function hasRecoveryKey(protection) {
  return Boolean(protection?.recovery?.wrappedKey);
}

// Protection object-e notun recovery wrap bosao (ager ta thakle seta batil
// hoye jay, karon wrap-tai bodle jay). Asol protection bodlay na.
function addRecoveryWrap(protection, vaultKey) {
  const { recoveryKey, recovery } = wrapKeyWithRecovery(vaultKey);
  return { protection: { ...protection, recovery }, recoveryKey };
}

function removeRecoveryWrap(protection) {
  const { recovery, ...rest } = protection || {};
  return rest;
}

// Step 2-er prothom version (version 1) kholar jonno, jodi keu baniye thake
function decryptLegacyVault(vault, password) {
  if (!vault || vault.version !== 1 || vault.kdf?.name !== 'scrypt') {
    throw new Error('Vault file format is not supported.');
  }
  const key = deriveKey(password, Buffer.from(vault.kdf.salt, 'base64'), vault.kdf);
  return JSON.parse(aesDecrypt(key, vault.cipher).toString('utf8'));
}

function emptyVaultData() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    accounts: [],
    trash: [],
    settings: { autoLockMinutes: 5, hideCodes: true, backupFolder: '' },
  };
}

function writeVaultFile(filePath, vaultObject) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(vaultObject, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, filePath); // majhkhane crash holeo purono file nosto hobe na
}

function readVaultObject(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

// Portable encrypted backup (.authipocketbackup; purono .nguardbackup-o import hoy): backup password diye khule,
// jekono PC-te import kora jay. App lock-er password theke alada hote pare.
function createBackup(data, password) {
  const key = generateVaultKey();
  return {
    type: 'authipocket-backup',
    ...encryptVault(
      { accounts: data.accounts, exportedAt: new Date().toISOString() },
      key,
      wrapKeyWithPassword(key, password),
    ),
  };
}

function readBackup(backup, password) {
  if (!backup || (backup.type !== 'authipocket-backup' && backup.type !== 'nguard-backup')) {
    throw new Error('This is not an Authipocket backup file.');
  }
  const key = unwrapKeyWithPassword(backup.protection, password);
  return decryptVault(backup, key);
}

module.exports = {
  createBackup,
  readBackup,
  generateVaultKey,
  encryptVault,
  decryptVault,
  wrapKeyWithPassword,
  unwrapKeyWithPassword,
  wrapKeyWithRecovery,
  unwrapKeyWithRecovery,
  hasRecoveryKey,
  addRecoveryWrap,
  removeRecoveryWrap,
  parseRecoveryKey,
  formatRecoveryKey,
  decryptLegacyVault,
  emptyVaultData,
  writeVaultFile,
  readVaultObject,
};
