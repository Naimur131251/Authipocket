// Authipocket export link/QR payload.
//
// Format: authipocket://export?d=<base64url>
//   byte 0 = 0 -> deflate(compact JSON)
//   byte 0 = 1 -> salt(16) + iv(12) + tag(16) + AES-256-GCM(deflate(compact JSON))
//                 key = scrypt(password, salt) — same KDF strength as the vault.
// Compact JSON: {"v":1,"a":[[issuer, account, secretB64url, digits?, period?,
//   algorithmCode?, group?, favorite?], ...]} — trailing defaults are trimmed
// (digits 6, period 30, SHA1, no group, not favorite) and secrets are stored
// as raw bytes so many accounts still fit in ONE QR code.
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const { base32Decode, base32Encode, validateAccountInput } = require('./totp');

const PREFIX = 'authipocket://export?d=';
const KDF = { N: 32768, r: 8, p: 1, keyLen: 32, maxmem: 64 * 1024 * 1024 };
const ALGORITHMS = ['SHA1', 'SHA256', 'SHA512'];
const DEFAULTS = [null, null, null, 6, 30, 0, '', 0];

function encodeAccount(a) {
  const tuple = [
    String(a.issuer || ''),
    String(a.account || ''),
    base32Decode(a.secret).toString('base64url'),
    [6, 7, 8].includes(Number(a.digits)) ? Number(a.digits) : 6,
    Math.min(120, Math.max(15, Number(a.period) || 30)),
    Math.max(0, ALGORITHMS.indexOf(a.algorithm || 'SHA1')),
    String(a.group || '').trim().slice(0, 40),
    a.favorite ? 1 : 0,
  ];
  while (tuple.length > 3 && tuple[tuple.length - 1] === DEFAULTS[tuple.length - 1]) {
    tuple.pop();
  }
  return tuple;
}

function decodeAccount(tuple) {
  if (!Array.isArray(tuple) || tuple.length < 3) throw new Error('Invalid export entry.');
  const [issuer, account, secretB64, digits, period, algoCode, group, favorite] = tuple;
  const clean = validateAccountInput({
    issuer,
    account,
    secret: base32Encode(Buffer.from(String(secretB64 || ''), 'base64url')),
    digits: digits ?? 6,
    period: period ?? 30,
    algorithm: ALGORITHMS[algoCode] || 'SHA1',
  });
  return {
    ...clean,
    group: String(group || '').trim().slice(0, 40),
    favorite: Boolean(favorite),
  };
}

function createExportLink(accounts, password) {
  const list = Array.isArray(accounts) ? accounts : [];
  if (list.length === 0) throw new Error('Select at least one account to export.');
  const plain = zlib.deflateRawSync(
    Buffer.from(JSON.stringify({ v: 1, a: list.map(encodeAccount) }), 'utf8'),
    { level: 9 },
  );
  let payload;
  if (password) {
    if (typeof password !== 'string' || password.length < 8 || password.length > 256) {
      throw new Error('Export password must be at least 8 characters (or leave it empty).');
    }
    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const key = crypto.scryptSync(password, salt, KDF.keyLen, KDF);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(plain), cipher.final()]);
    payload = Buffer.concat([Buffer.from([1]), salt, iv, cipher.getAuthTag(), data]);
  } else {
    payload = Buffer.concat([Buffer.from([0]), plain]);
  }
  return {
    link: PREFIX + payload.toString('base64url'),
    accountCount: list.length,
    protected: Boolean(password),
  };
}

function extractPayload(text) {
  const trimmed = String(text || '').trim();
  let data = null;
  if (trimmed.toLowerCase().startsWith('authipocket://')) {
    let url;
    try {
      url = new URL(trimmed);
    } catch {
      throw new Error('This export link is not valid.');
    }
    if (url.hostname !== 'export') throw new Error('This export link is not valid.');
    data = url.searchParams.get('d');
  } else if (/^[A-Za-z0-9_-]+$/.test(trimmed)) {
    data = trimmed; // bare payload, prefix got lost while copying
  }
  if (!data || !/^[A-Za-z0-9_-]+$/.test(data)) {
    throw new Error('This is not an Authipocket export link.');
  }
  const payload = Buffer.from(data, 'base64url');
  if (payload.length < 2 || (payload[0] !== 0 && payload[0] !== 1)) {
    throw new Error('This is not an Authipocket export link.');
  }
  return payload;
}

function isExportLink(text) {
  return String(text || '').trim().toLowerCase().startsWith('authipocket://export');
}

function exportNeedsPassword(text) {
  return extractPayload(text)[0] === 1;
}

// Returns { needsPassword: true } when protected and no password given,
// otherwise { accounts, skipped } with validated account objects.
function parseExportLink(text, password) {
  const payload = extractPayload(text);
  let plain;
  if (payload[0] === 1) {
    if (!password) return { needsPassword: true };
    if (payload.length < 1 + 16 + 12 + 16 + 1) {
      throw new Error('This export link is damaged.');
    }
    const salt = payload.subarray(1, 17);
    const iv = payload.subarray(17, 29);
    const tag = payload.subarray(29, 45);
    const key = crypto.scryptSync(String(password), salt, KDF.keyLen, KDF);
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(tag);
      plain = Buffer.concat([decipher.update(payload.subarray(45)), decipher.final()]);
    } catch {
      throw new Error('Wrong export password.');
    }
  } else {
    plain = payload.subarray(1);
  }
  let parsed;
  try {
    parsed = JSON.parse(zlib.inflateRawSync(plain).toString('utf8'));
  } catch {
    throw new Error('This export link is damaged.');
  }
  if (!parsed || parsed.v !== 1 || !Array.isArray(parsed.a)) {
    throw new Error('This export link is not supported.');
  }
  const accounts = [];
  let skipped = 0;
  for (const tuple of parsed.a) {
    try {
      accounts.push(decodeAccount(tuple));
    } catch {
      skipped += 1;
    }
  }
  if (accounts.length === 0) throw new Error('No importable accounts found in this export.');
  return { accounts, skipped };
}

module.exports = { createExportLink, parseExportLink, isExportLink, exportNeedsPassword };
