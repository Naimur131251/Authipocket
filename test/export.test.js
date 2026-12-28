const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {
  createExportLink, parseExportLink, isExportLink, exportNeedsPassword,
} = require('../src/core/export');
const { base32Encode } = require('../src/core/totp');

function sampleAccounts(count) {
  const issuers = ['Google', 'GitHub', 'Facebook', 'Microsoft', 'Amazon'];
  return Array.from({ length: count }, (_, i) => ({
    issuer: issuers[i % issuers.length],
    account: `user${i}@example.com`,
    secret: base32Encode(crypto.randomBytes(20)),
    digits: 6,
    period: 30,
    algorithm: 'SHA1',
    group: i % 3 ? 'Work' : '',
    favorite: i % 5 === 0,
  }));
}

test('export without password: round-trip keeps accounts', () => {
  const accounts = sampleAccounts(3);
  accounts[1].digits = 8;
  accounts[1].period = 60;
  accounts[1].algorithm = 'SHA256';
  const { link, accountCount, protected: isProtected } = createExportLink(accounts);
  assert.equal(accountCount, 3);
  assert.equal(isProtected, false);
  assert.equal(isExportLink(link), true);
  assert.equal(exportNeedsPassword(link), false);
  const parsed = parseExportLink(link);
  assert.equal(parsed.skipped, 0);
  assert.deepEqual(parsed.accounts, accounts);
});

test('export with password: needs password, correct opens, wrong fails', () => {
  const accounts = sampleAccounts(2);
  const { link, protected: isProtected } = createExportLink(accounts, 'correct-password');
  assert.equal(isProtected, true);
  assert.equal(exportNeedsPassword(link), true);
  assert.deepEqual(parseExportLink(link), { needsPassword: true });
  assert.throws(() => parseExportLink(link, 'wrong-password'), /Wrong export password/);
  assert.deepEqual(parseExportLink(link, 'correct-password').accounts, accounts);
  // secrets must not be visible in the link itself
  assert.equal(link.includes(accounts[0].secret), false);
});

test('export rejects empty selection and short password', () => {
  assert.throws(() => createExportLink([]), /Select at least one/);
  assert.throws(() => createExportLink(sampleAccounts(1), 'short'), /at least 8/);
});

test('parse rejects non-export text', () => {
  assert.throws(() => parseExportLink('hello world'), /not an Authipocket export/);
  assert.throws(() => parseExportLink('authipocket://export?d=AAAA'), /damaged|not an Authipocket export/);
});

test('20 accounts fit in one QR code (plain and protected)', () => {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer', 'qrcode.js'), 'utf8'),
    ctx,
  );
  for (const password of [null, 'correct-password']) {
    const { link } = createExportLink(sampleAccounts(20), password);
    const qr = ctx.qrcode(0, 'L');
    qr.addData(link);
    qr.make(); // throws if it cannot fit in a single QR
    assert.ok(qr.getModuleCount() > 0);
    assert.equal(parseExportLink(link, password).accounts.length, 20);
  }
});
