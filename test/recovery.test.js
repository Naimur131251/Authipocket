const test = require('node:test');
const assert = require('node:assert/strict');
const {
  generateVaultKey, encryptVault, decryptVault, emptyVaultData,
  wrapKeyWithPassword, unwrapKeyWithPassword,
  wrapKeyWithRecovery, unwrapKeyWithRecovery,
  hasRecoveryKey, addRecoveryWrap, removeRecoveryWrap,
} = require('../src/core/vault');

test('recovery key format: 10 groups of 4 base32 characters', () => {
  const { recoveryKey } = wrapKeyWithRecovery(generateVaultKey());
  assert.match(recoveryKey, /^([A-Z2-7]{4}-){9}[A-Z2-7]{4}$/);
});

test('recovery wrap/unwrap round-trip returns the vault key', () => {
  const key = generateVaultKey();
  const { recoveryKey, recovery } = wrapKeyWithRecovery(key);
  assert.deepEqual(unwrapKeyWithRecovery(recovery, recoveryKey), key);
  // User choto hater / space diye type korleo cholbe
  assert.deepEqual(
    unwrapKeyWithRecovery(recovery, recoveryKey.toLowerCase().replace(/-/g, ' ')),
    key,
  );
});

test('wrong recovery key fails, invalid format fails', () => {
  const { recovery } = wrapKeyWithRecovery(generateVaultKey());
  const other = wrapKeyWithRecovery(generateVaultKey());
  assert.throws(() => unwrapKeyWithRecovery(recovery, other.recoveryKey));
  assert.throws(() => unwrapKeyWithRecovery(recovery, 'not-a-key'));
  assert.throws(() => unwrapKeyWithRecovery(recovery, ''));
  assert.throws(() => unwrapKeyWithRecovery(null, other.recoveryKey));
});

test('recovery key is never stored in plaintext', () => {
  const key = generateVaultKey();
  const { protection, recoveryKey } = addRecoveryWrap(
    wrapKeyWithPassword(key, 'correct horse battery'), key,
  );
  const saved = JSON.stringify(protection);
  assert.equal(saved.includes(recoveryKey), false);
  assert.equal(saved.includes(recoveryKey.replace(/-/g, '')), false);
  assert.equal(hasRecoveryKey(protection), true);
});

test('password and recovery both unwrap the same vault key', () => {
  const data = emptyVaultData();
  data.accounts.push({ id: '1', issuer: 'Test', account: 'coder', secret: 'JBSWY3DPEHPK3PXP' });
  const key = generateVaultKey();
  const { protection, recoveryKey } = addRecoveryWrap(
    wrapKeyWithPassword(key, 'correct horse battery'), key,
  );
  const vault = encryptVault(data, key, protection);
  const byPassword = unwrapKeyWithPassword(vault.protection, 'correct horse battery');
  const byRecovery = unwrapKeyWithRecovery(vault.protection.recovery, recoveryKey);
  assert.deepEqual(decryptVault(vault, byPassword), data);
  assert.deepEqual(decryptVault(vault, byRecovery), data);
});

test('regenerating recovery key invalidates the old one', () => {
  const key = generateVaultKey();
  const first = addRecoveryWrap(wrapKeyWithPassword(key, 'correct horse battery'), key);
  const second = addRecoveryWrap(first.protection, key);
  assert.notEqual(second.recoveryKey, first.recoveryKey);
  assert.throws(
    () => unwrapKeyWithRecovery(second.protection.recovery, first.recoveryKey),
  );
  assert.deepEqual(
    unwrapKeyWithRecovery(second.protection.recovery, second.recoveryKey), key,
  );
  // Password wrap bodlay ni
  assert.deepEqual(
    unwrapKeyWithPassword(second.protection, 'correct horse battery'), key,
  );
});

test('changing master password keeps the recovery key valid', () => {
  const key = generateVaultKey();
  const { protection, recoveryKey } = addRecoveryWrap(
    wrapKeyWithPassword(key, 'old password here'), key,
  );
  // main.js-er changePassword ja kore: notun password wrap + purono recovery
  const changed = wrapKeyWithPassword(key, 'new password here');
  if (hasRecoveryKey(protection)) changed.recovery = protection.recovery;
  assert.throws(() => unwrapKeyWithPassword(changed, 'old password here'));
  assert.deepEqual(unwrapKeyWithPassword(changed, 'new password here'), key);
  assert.deepEqual(unwrapKeyWithRecovery(changed.recovery, recoveryKey), key);
});

test('turning lock off removes recovery (device protection has none)', () => {
  const key = generateVaultKey();
  const { protection } = addRecoveryWrap(
    wrapKeyWithPassword(key, 'correct horse battery'), key,
  );
  const stripped = removeRecoveryWrap(protection);
  assert.equal(hasRecoveryKey(stripped), false);
  assert.equal('recovery' in stripped, false);
  // Device mode protection-e recovery field-i thake na
  assert.equal(hasRecoveryKey({ mode: 'device', wrappedKey: 'x' }), false);
  assert.equal(hasRecoveryKey(null), false);
  assert.equal(hasRecoveryKey(undefined), false);
});

test('old vaults without recovery still work (backward compatible)', () => {
  const key = generateVaultKey();
  const protection = wrapKeyWithPassword(key, 'correct horse battery');
  assert.equal(hasRecoveryKey(protection), false);
  assert.deepEqual(unwrapKeyWithPassword(protection, 'correct horse battery'), key);
  // Pore recovery jog kora jay
  const added = addRecoveryWrap(protection, key);
  assert.equal(hasRecoveryKey(added.protection), true);
  assert.deepEqual(
    unwrapKeyWithRecovery(added.protection.recovery, added.recoveryKey), key,
  );
});
