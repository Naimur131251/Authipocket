const test = require('node:test');
const assert = require('node:assert/strict');
const { parseImportFile } = require('../src/core/importers');

const SECRET = 'JBSWY3DPEHPK3PXP';

test('2FAS export', () => {
  const { accounts } = parseImportFile(JSON.stringify({
    services: [{ name: 'GitHub', secret: SECRET, otp: { account: 'coder', digits: 6, period: 30, algorithm: 'SHA1' } }],
  }));
  assert.equal(accounts[0].issuer, 'GitHub');
  assert.equal(accounts[0].secret, SECRET);
});

test('Aegis export', () => {
  const { accounts } = parseImportFile(JSON.stringify({
    db: { entries: [{ type: 'totp', issuer: 'Google', name: 'coder@gmail.com', info: { secret: SECRET, algo: 'SHA1', digits: 6, period: 30 } }] },
  }));
  assert.equal(accounts[0].account, 'coder@gmail.com');
});

test('Bitwarden export', () => {
  const { accounts } = parseImportFile(JSON.stringify({
    items: [{ name: 'Facebook', login: { username: 'coder', totp: SECRET } }],
  }));
  assert.equal(accounts[0].issuer, 'Facebook');
});

test('Ente otpauth list', () => {
  const { accounts } = parseImportFile(`otpauth://totp/Ente:coder?secret=${SECRET}&issuer=Ente`);
  assert.equal(accounts[0].issuer, 'Ente');
});

test('LastPass export', () => {
  const { accounts } = parseImportFile(JSON.stringify({
    accounts: [{ issuer: 'Amazon', userName: 'coder', secret: SECRET }],
  }));
  assert.equal(accounts[0].issuer, 'Amazon');
});
