const test = require('node:test');
const assert = require('node:assert/strict');
const {
  generateVaultKey, encryptVault, decryptVault,
  wrapKeyWithPassword, unwrapKeyWithPassword, emptyVaultData,
} = require('../src/core/vault');

test('vault encrypt/decrypt with vault key', () => {
  const data = emptyVaultData();
  data.accounts.push({ id: '1', issuer: 'Test', account: 'coder', secret: 'JBSWY3DPEHPK3PXP' });
  const key = generateVaultKey();
  const vault = encryptVault(data, key, { mode: 'device', wrappedKey: 'device-wrapped' });
  assert.equal(JSON.stringify(vault).includes('JBSWY3DPEHPK3PXP'), false);
  assert.deepEqual(decryptVault(vault, key), data);
});

test('password lock: correct password unwraps key, wrong does not', () => {
  const key = generateVaultKey();
  const protection = wrapKeyWithPassword(key, 'correct horse battery');
  assert.deepEqual(unwrapKeyWithPassword(protection, 'correct horse battery'), key);
  assert.throws(() => unwrapKeyWithPassword(protection, 'wrong-password'));
});
