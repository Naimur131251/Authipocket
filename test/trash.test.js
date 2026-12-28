const test = require('node:test');
const assert = require('node:assert/strict');
const {
  TRASH_RETENTION_MS, ensureTrash, daysRemaining, purgeExpiredTrash,
  moveToTrash, restoreFromTrash, deleteFromTrash, listTrash,
} = require('../src/core/trash');

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-28T12:00:00.000Z');

function sampleData() {
  return {
    accounts: [
      { id: 'a1', issuer: 'Google', account: 'coder', secret: 'JBSWY3DPEHPK3PXP', digits: 6, period: 30, algorithm: 'SHA1' },
      { id: 'a2', issuer: 'GitHub', account: 'coder', secret: 'JBSWY3DPEHPK3PXQ', digits: 6, period: 30, algorithm: 'SHA1' },
    ],
    settings: {},
  };
}

test('purono vault-e trash array na thakleo kaj kore (backward compatible)', () => {
  const data = sampleData(); // trash nai
  assert.equal(ensureTrash(data), true);
  assert.deepEqual(data.trash, []);
  assert.equal(ensureTrash(data), false); // dwitiyobar bodlay na
});

test('delete korle account trash-e jay, accounts theke sore jay', () => {
  const data = sampleData();
  const moved = moveToTrash(data, 'a1', NOW);
  assert.equal(moved.id, 'a1');
  assert.equal(moved.deletedAt, NOW.toISOString());
  assert.deepEqual(data.accounts.map((a) => a.id), ['a2']);
  assert.deepEqual(data.trash.map((a) => a.id), ['a1']);
  // Na thaka account delete korte gele kichu bodlay na
  assert.equal(moveToTrash(data, 'nai', NOW), null);
  assert.equal(data.accounts.length, 1);
  assert.equal(data.trash.length, 1);
});

test('trash list-e secret jay na, baki din dekhay', () => {
  const data = sampleData();
  moveToTrash(data, 'a1', NOW);
  const list = listTrash(data, NOW);
  assert.equal(list.length, 1);
  assert.equal(list[0].issuer, 'Google');
  assert.equal(list[0].daysRemaining, 30);
  assert.equal('secret' in list[0], false);
  assert.equal(JSON.stringify(list).includes('JBSWY3DPEHPK3PXP'), false);
  // 10 din pore 20 din baki
  assert.equal(daysRemaining(data.trash[0], new Date(NOW.getTime() + 10 * DAY)), 20);
});

test('restore korle account ferot ashe, deletedAt thake na', () => {
  const data = sampleData();
  moveToTrash(data, 'a1', NOW);
  moveToTrash(data, 'a2', NOW);
  const result = restoreFromTrash(data, ['a1']);
  assert.deepEqual(result, { restored: 1, skipped: 0 });
  assert.deepEqual(data.accounts.map((a) => a.id), ['a1']);
  assert.equal('deletedAt' in data.accounts[0], false);
  assert.deepEqual(data.trash.map((a) => a.id), ['a2']);
});

test('ek-i account accounts-e thakle restore duplicate banay na', () => {
  const data = sampleData();
  moveToTrash(data, 'a1', NOW);
  // Trash-e thaka obosthay abar import kore felle
  data.accounts.push({ id: 'a3', issuer: 'Google', account: 'coder', secret: 'JBSWY3DPEHPK3PXP' });
  const result = restoreFromTrash(data, ['a1']);
  assert.deepEqual(result, { restored: 0, skipped: 1 });
  assert.equal(data.accounts.length, 2); // a2 + a3
  assert.deepEqual(data.trash.map((a) => a.id), ['a1']); // trash-ei theke gelo
});

test('permanent delete shudhu select kora-guloi muche', () => {
  const data = sampleData();
  moveToTrash(data, 'a1', NOW);
  moveToTrash(data, 'a2', NOW);
  assert.equal(deleteFromTrash(data, ['a1']), 1);
  assert.deepEqual(data.trash.map((a) => a.id), ['a2']);
  assert.equal(deleteFromTrash(data, ['a2', 'nai']), 1);
  assert.equal(data.trash.length, 0);
});

test('30 din par hole automatic permanent delete (boundary shoho)', () => {
  const data = sampleData();
  moveToTrash(data, 'a1', NOW);
  moveToTrash(data, 'a2', NOW);
  // 29 din 23 ghonta: ekhono thakbe
  const almost = new Date(NOW.getTime() + TRASH_RETENTION_MS - 60 * 60 * 1000);
  assert.equal(purgeExpiredTrash(data, almost), 0);
  assert.equal(data.trash.length, 2);
  assert.equal(daysRemaining(data.trash[0], almost), 1);
  // Thik 30 dine: delete hobe
  const exact = new Date(NOW.getTime() + TRASH_RETENTION_MS);
  assert.equal(purgeExpiredTrash(data, exact), 2);
  assert.equal(data.trash.length, 0);
  // Accounts-e haat pore na
  assert.equal(data.accounts.length, 0); // duitai trash-e chilo
});
