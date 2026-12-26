// TOTP code engine (RFC 6238) — Google/Proton Authenticator ja use kore.
// Secret + somoy (30 second-er ghor) -> HMAC -> 6-digit code.
// Ek-i secret ar ek-i somoy hole phone ar PC-te ek-i code ashbe,
// internet lagbe na, shudhu PC-r ghori thik thakte hobe.
const crypto = require('node:crypto');

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function normalizeSecret(secret) {
  return String(secret || '').toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
}

function base32Decode(secret) {
  const clean = normalizeSecret(secret);
  if (!clean || /[^A-Z2-7]/.test(clean)) {
    throw new Error('Secret key is not valid Base32 (A-Z, 2-7).');
  }
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const ch of clean) {
    value = (value << 5) | BASE32.indexOf(ch);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

function hotp(secretBytes, counter, digits = 6, algorithm = 'SHA1') {
  const counterBuffer = Buffer.alloc(8);
  counterBuffer.writeBigUInt64BE(BigInt(counter));
  const hash = crypto.createHmac(algorithm.toLowerCase(), secretBytes)
    .update(counterBuffer).digest();
  const offset = hash[hash.length - 1] & 0x0f;
  const binary = ((hash[offset] & 0x7f) << 24)
    | ((hash[offset + 1] & 0xff) << 16)
    | ((hash[offset + 2] & 0xff) << 8)
    | (hash[offset + 3] & 0xff);
  return String(binary % (10 ** digits)).padStart(digits, '0');
}

function totp(secret, options = {}) {
  const {
    time = Date.now(),
    period = 30,
    digits = 6,
    algorithm = 'SHA1',
  } = options;
  const secretBytes = Buffer.isBuffer(secret) ? secret : base32Decode(secret);
  const counter = Math.floor(time / 1000 / period);
  return {
    code: hotp(secretBytes, counter, digits, algorithm),
    nextCode: hotp(secretBytes, counter + 1, digits, algorithm),
    secondsRemaining: period - (Math.floor(time / 1000) % period),
    period,
  };
}

function validateAccountInput(input) {
  const issuer = String(input?.issuer || '').trim().slice(0, 80);
  const account = String(input?.account || '').trim().slice(0, 120);
  const secret = normalizeSecret(input?.secret);
  const digits = [6, 7, 8].includes(Number(input?.digits)) ? Number(input.digits) : 6;
  const period = Math.min(120, Math.max(15, Number(input?.period) || 30));
  const algorithm = ['SHA1', 'SHA256', 'SHA512'].includes(input?.algorithm)
    ? input.algorithm : 'SHA1';
  if (!issuer) throw new Error('Issuer / service name is required.');
  if (!account) throw new Error('Account name is required.');
  const secretBytes = base32Decode(secret);
  if (secretBytes.length < 10) {
    throw new Error('Secret key is too short. Check the key and try again.');
  }
  return { issuer, account, secret, digits, period, algorithm };
}

module.exports = { normalizeSecret, base32Decode, base32Encode, hotp, totp, validateAccountInput };
