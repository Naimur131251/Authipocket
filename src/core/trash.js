// Trash: delete kora account 30 din trash-e thake, tarpor nije thekei
// permanent delete hoye jay. Vault data-r bhetorei thake (encrypted),
// tai secret kokhono plain text-e ber hoy na.
//
// Ei file-ta pure logic: vault data object niye kaj kore, file/IPC jane na.
// Main process save korar dayitto ney.

const TRASH_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const TRASH_RETENTION_MS = TRASH_RETENTION_DAYS * DAY_MS;

// Purono vault-e trash array nai — thakle rekhe dao, na thakle baniye nao.
// Kichu bodlale true ferot dey (main tokhon save kore).
function ensureTrash(data) {
  if (!Array.isArray(data.accounts)) data.accounts = [];
  if (!Array.isArray(data.trash)) {
    data.trash = [];
    return true;
  }
  return false;
}

function deletedTime(item) {
  const time = Date.parse(item?.deletedAt || '');
  return Number.isFinite(time) ? time : null;
}

// Kotodin baki ache (aj delete korle 30, shesh dine 1).
function daysRemaining(item, now = new Date()) {
  const deleted = deletedTime(item);
  if (deleted === null) return TRASH_RETENTION_DAYS;
  const left = deleted + TRASH_RETENTION_MS - now.getTime();
  return Math.max(0, Math.ceil(left / DAY_MS));
}

// 30 din par hoye gele permanent delete. Thik 30 dineo delete hobe.
function purgeExpiredTrash(data, now = new Date()) {
  ensureTrash(data);
  const before = data.trash.length;
  data.trash = data.trash.filter((item) => {
    const deleted = deletedTime(item);
    if (deleted === null) return true; // tarikh na thakle rekhe dao, hariye felo na
    return now.getTime() - deleted < TRASH_RETENTION_MS;
  });
  return before - data.trash.length;
}

// Account accounts theke trash-e pathao. Na pele null.
function moveToTrash(data, id, now = new Date()) {
  ensureTrash(data);
  const index = data.accounts.findIndex((a) => a.id === id);
  if (index === -1) return null;
  const [account] = data.accounts.splice(index, 1);
  const trashed = { ...account, deletedAt: now.toISOString() };
  data.trash.push(trashed);
  return trashed;
}

function isDuplicate(data, candidate) {
  return data.accounts.some(
    (a) => a.issuer === candidate.issuer
      && a.account === candidate.account
      && a.secret === candidate.secret,
  );
}

// Trash theke accounts-e ferot ano. Ek-i account age thekei accounts-e
// thakle (abar import kora hole) seta trash-ei theke jay, duplicate hoy na.
function restoreFromTrash(data, ids) {
  ensureTrash(data);
  const wanted = new Set(Array.isArray(ids) ? ids : []);
  let restored = 0;
  let skipped = 0;
  const remaining = [];
  for (const item of data.trash) {
    if (!wanted.has(item.id)) { remaining.push(item); continue; }
    if (isDuplicate(data, item)) { skipped += 1; remaining.push(item); continue; }
    const { deletedAt, ...account } = item;
    data.accounts.push(account);
    restored += 1;
  }
  data.trash = remaining;
  return { restored, skipped };
}

// Trash theke chirotore muche felo.
function deleteFromTrash(data, ids) {
  ensureTrash(data);
  const wanted = new Set(Array.isArray(ids) ? ids : []);
  const before = data.trash.length;
  data.trash = data.trash.filter((item) => !wanted.has(item.id));
  return before - data.trash.length;
}

// Screen-er jonno trash list: secret jay na, shudhu naam ar baki din.
// Shesh delete kora-ta age dekhabe.
function listTrash(data, now = new Date()) {
  ensureTrash(data);
  return [...data.trash]
    .sort((x, y) => String(y.deletedAt || '').localeCompare(String(x.deletedAt || '')))
    .map((item) => ({
      id: item.id,
      issuer: item.issuer,
      account: item.account,
      group: item.group || '',
      favorite: Boolean(item.favorite),
      deletedAt: item.deletedAt || null,
      daysRemaining: daysRemaining(item, now),
    }));
}

module.exports = {
  TRASH_RETENTION_DAYS,
  TRASH_RETENTION_MS,
  ensureTrash,
  daysRemaining,
  purgeExpiredTrash,
  moveToTrash,
  restoreFromTrash,
  deleteFromTrash,
  listTrash,
};
