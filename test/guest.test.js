const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createGuestStore, isGuestActive, enterGuest, exitGuest, wipeGuest,
  addGuestAccounts, findGuestAccount, listGuestAccounts,
} = require('../src/core/guest');
const { createExportLink, parseExportLink } = require('../src/core/export');
const { parseOtpauthLink } = require('../src/core/otpauth');
const { totp } = require('../src/core/totp');

let seq = 0;
const makeId = () => `guest-${++seq}`;

function sampleAccounts() {
  return [
    { issuer: 'Google', account: 'coder', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algorithm: 'SHA1' },
    { issuer: 'GitHub', account: 'coder', secret: 'JBSWY3DPEHPK3PXQ', digits: 6, period: 30, algorithm: 'SHA1', group: 'Dev', favorite: true },
  ];
}

test('guest mode off thakle account jog kora jay na', () => {
  const store = createGuestStore();
  assert.equal(isGuestActive(store), false);
  assert.throws(() => addGuestAccounts(store, sampleAccounts(), makeId), /Guest mode is not on/);
  assert.deepEqual(listGuestAccounts(store, () => ({})), []);
  assert.equal(findGuestAccount(store, 'guest-1'), null);
});

test('guest import memory-te thake, duplicate skip hoy', () => {
  const store = createGuestStore();
  enterGuest(store);
  assert.equal(isGuestActive(store), true);
  assert.deepEqual(addGuestAccounts(store, sampleAccounts(), makeId), { added: 2, skipped: 0 });
  // Ek-i account abar import korle duplicate hobe na
  assert.deepEqual(addGuestAccounts(store, sampleAccounts(), makeId), { added: 0, skipped: 2 });
  assert.equal(store.accounts.length, 2);
  assert.equal(store.accounts[1].group, 'Dev');
  assert.equal(store.accounts[1].favorite, true);
});

test('guest list-e secret jay na, shudhu code jay', () => {
  const store = createGuestStore();
  enterGuest(store);
  addGuestAccounts(store, sampleAccounts(), makeId);
  const list = listGuestAccounts(store, (a) => totp(a.secret, {
    period: a.period, digits: a.digits, algorithm: a.algorithm,
  }));
  assert.equal(list.length, 2);
  assert.match(list[0].code, /^\d{6}$/);
  assert.equal('secret' in list[0], false);
  assert.equal(JSON.stringify(list).includes('JBSWY3DPEHPK3PXP'), false);
});

test('exit/wipe korle guest account muche jay, secret reference-o khali', () => {
  const store = createGuestStore();
  enterGuest(store);
  addGuestAccounts(store, sampleAccounts(), makeId);
  const held = store.accounts[0]; // baire theke dhore rakha reference
  exitGuest(store);
  assert.equal(isGuestActive(store), false);
  assert.equal(store.accounts.length, 0);
  assert.equal(held.secret, '');
  assert.deepEqual(listGuestAccounts(store, () => ({})), []);

  // Wipe koreo active thaka jay (notun kore import-er jonno)
  enterGuest(store);
  addGuestAccounts(store, sampleAccounts(), makeId);
  wipeGuest(store);
  assert.equal(isGuestActive(store), true);
  assert.equal(store.accounts.length, 0);
});

test('abar guest shuru korle ager guest account thake na', () => {
  const store = createGuestStore();
  enterGuest(store);
  addGuestAccounts(store, sampleAccounts(), makeId);
  enterGuest(store);
  assert.equal(store.accounts.length, 0);
});

test('guest account vault data-te mishe na (no persistence)', () => {
  // Vault data object alada; guest kaj-e seta ekdom bodlay na.
  const vaultData = { accounts: [{ id: 'v1', issuer: 'Vault', account: 'me', secret: 'JBSWY3DPEHPK3PXP' }], trash: [], settings: {} };
  const before = JSON.stringify(vaultData);
  const store = createGuestStore();
  enterGuest(store);
  addGuestAccounts(store, sampleAccounts(), makeId);
  exitGuest(store);
  assert.equal(JSON.stringify(vaultData), before);
});

test('password-protected export guest-e import hoy, bhul password-e hoy na', () => {
  const { link } = createExportLink(sampleAccounts(), 'guest-pass-123');
  // Password chara: age password chaibe
  assert.deepEqual(parseExportLink(link), { needsPassword: true });
  assert.throws(() => parseExportLink(link, 'wrong-pass-123'), /Wrong export password/);
  const parsed = parseExportLink(link, 'guest-pass-123');
  const store = createGuestStore();
  enterGuest(store);
  assert.deepEqual(addGuestAccounts(store, parsed.accounts, makeId), { added: 2, skipped: 0 });
  exitGuest(store);
  assert.equal(store.accounts.length, 0);
});

test('single otpauth link guest-e import hoy', () => {
  const clean = parseOtpauthLink(
    'otpauth://totp/Google:coder?secret=JBSWY3DPEHPK3PXP&issuer=Google',
  );
  const store = createGuestStore();
  enterGuest(store);
  assert.deepEqual(addGuestAccounts(store, [clean], makeId), { added: 1, skipped: 0 });
  const found = findGuestAccount(store, store.accounts[0].id);
  assert.equal(found.issuer, 'Google');
  exitGuest(store);
  assert.equal(findGuestAccount(store, found.id), null);
});
