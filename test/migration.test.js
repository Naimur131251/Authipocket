const test = require('node:test');
const assert = require('node:assert/strict');
const { parseMigrationLink } = require('../src/core/migration');
const { createBackup, readBackup, emptyVaultData } = require('../src/core/vault');

// Test-er jonno chhoto protobuf encoder
function varint(n) {
  const bytes = [];
  let value = BigInt(n);
  do {
    let byte = Number(value & 0x7fn);
    value >>= 7n;
    if (value) byte |= 0x80;
    bytes.push(byte);
  } while (value);
  return Buffer.from(bytes);
}
function fieldBytes(num, buffer) {
  return Buffer.concat([varint((num << 3) | 2), varint(buffer.length), buffer]);
}
function fieldVarint(num, value) {
  return Buffer.concat([varint((num << 3) | 0), varint(value)]);
}

test('parse Google migration export link', () => {
  const otp = Buffer.concat([
    fieldBytes(1, Buffer.from('12345678901234567890')),
    fieldBytes(2, Buffer.from('coder@example.com')),
    fieldBytes(3, Buffer.from('GitHub')),
    fieldVarint(4, 1), // SHA1
    fieldVarint(5, 1), // 6 digits
    fieldVarint(6, 2), // TOTP
  ]);
  const payload = fieldBytes(1, otp);
  const link = `otpauth-migration://offline?data=${encodeURIComponent(payload.toString('base64'))}`;
  const { accounts, skipped } = parseMigrationLink(link);
  assert.equal(skipped, 0);
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].issuer, 'GitHub');
  assert.equal(accounts[0].account, 'coder@example.com');
  assert.equal(accounts[0].secret, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
});

test('encrypted backup roundtrip and wrong password', () => {
  const data = emptyVaultData();
  data.accounts.push({
    id: '1', issuer: 'GitHub', account: 'coder',
    secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algorithm: 'SHA1',
  });
  const backup = createBackup(data, 'backup-password');
  assert.equal(JSON.stringify(backup).includes('JBSWY3DPEHPK3PXP'), false);
  assert.equal(readBackup(backup, 'backup-password').accounts.length, 1);
  assert.throws(() => readBackup(backup, 'wrong-password'));
});
