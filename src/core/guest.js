// Guest mode: onner PC-te nijer account import kore code dekha,
// kintu kichui save hobe na. Account shudhu main process-er memory-te
// thake — vault.json, auto-backup ba disk-er kothao lekha hoy na.
// App bondho / exit / lock holei shob muche jay.
//
// Ei file-ta pure logic: kono file/IPC jane na, tai test kora shohoj.
// Main process guest store-er malik, renderer shudhu code pay.

function createGuestStore() {
  return { active: false, accounts: [] };
}

function isGuestActive(store) {
  return Boolean(store?.active);
}

// Guest mode shuru: age theke kichu thakle muche notun kore shuru.
function enterGuest(store) {
  wipeGuest(store);
  store.active = true;
  return store;
}

// Guest account muche fela: secret reference-gulo age khali kore
// tarpor list fele dao, jate memory-te purono object dhore thakleo
// secret na thake.
function wipeGuest(store) {
  for (const account of store.accounts) {
    account.secret = '';
  }
  store.accounts.length = 0;
}

function exitGuest(store) {
  wipeGuest(store);
  store.active = false;
  return store;
}

function assertGuestActive(store) {
  if (!isGuestActive(store)) throw new Error('Guest mode is not on.');
}

// Import kora account guest list-e jog koro (memory-tei).
// Ek-i account (issuer + account + secret) dubar ashle skip.
function addGuestAccounts(store, incoming, makeId) {
  assertGuestActive(store);
  let added = 0;
  let skipped = 0;
  for (const clean of Array.isArray(incoming) ? incoming : []) {
    const duplicate = store.accounts.some(
      (a) => a.issuer === clean.issuer
        && a.account === clean.account
        && a.secret === clean.secret,
    );
    if (duplicate) { skipped += 1; continue; }
    store.accounts.push({
      id: makeId(),
      issuer: clean.issuer,
      account: clean.account,
      secret: clean.secret,
      digits: clean.digits,
      period: clean.period,
      algorithm: clean.algorithm,
      group: String(clean.group || '').trim().slice(0, 40),
      favorite: Boolean(clean.favorite),
      lastUsedAt: null,
    });
    added += 1;
  }
  return { added, skipped };
}

function findGuestAccount(store, id) {
  if (!isGuestActive(store)) return null;
  return store.accounts.find((a) => a.id === id) || null;
}

// Screen-er jonno guest list: secret jay na, shudhu code (codeFn diye).
function listGuestAccounts(store, codeFn) {
  if (!isGuestActive(store)) return [];
  return store.accounts.map((a) => {
    const result = codeFn(a);
    return {
      id: a.id,
      issuer: a.issuer,
      account: a.account,
      favorite: Boolean(a.favorite),
      group: a.group || '',
      lastUsedAt: a.lastUsedAt || null,
      icon: null,
      code: result.code,
      nextCode: result.nextCode,
      secondsRemaining: result.secondsRemaining,
      period: a.period,
    };
  });
}

module.exports = {
  createGuestStore,
  isGuestActive,
  enterGuest,
  exitGuest,
  wipeGuest,
  addGuestAccounts,
  findGuestAccount,
  listGuestAccounts,
};
