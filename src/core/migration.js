// Google Authenticator export QR-er bhetore thake:
// otpauth-migration://offline?data=<base64 protobuf>
// Protobuf format (Google-er nijer):
//   MigrationPayload { repeated OtpParameters otp_parameters = 1; }
//   OtpParameters { bytes secret=1; string name=2; string issuer=3;
//     Algorithm algorithm=4; DigitCount digits=5; OtpType type=6; int64 counter=7; }
const { base32Encode, validateAccountInput } = require('./totp');

function readVarint(buffer, offset) {
  let result = 0n;
  let shift = 0n;
  let pos = offset;
  while (pos < buffer.length) {
    const byte = buffer[pos];
    pos += 1;
    result |= BigInt(byte & 0x7f) << shift;
    if (!(byte & 0x80)) return { value: result, next: pos };
    shift += 7n;
    if (shift > 63n) throw new Error('Invalid migration data.');
  }
  throw new Error('Invalid migration data.');
}

function parseFields(buffer) {
  const fields = [];
  let pos = 0;
  while (pos < buffer.length) {
    const tag = readVarint(buffer, pos);
    pos = tag.next;
    const fieldNumber = Number(tag.value >> 3n);
    const wireType = Number(tag.value & 7n);
    if (wireType === 0) {
      const v = readVarint(buffer, pos);
      pos = v.next;
      fields.push({ fieldNumber, wireType, value: v.value });
    } else if (wireType === 2) {
      const len = readVarint(buffer, pos);
      pos = len.next;
      const end = pos + Number(len.value);
      if (end > buffer.length) throw new Error('Invalid migration data.');
      fields.push({ fieldNumber, wireType, value: buffer.subarray(pos, end) });
      pos = end;
    } else {
      throw new Error('Invalid migration data.');
    }
  }
  return fields;
}

const ALGORITHMS = { 0: 'SHA1', 1: 'SHA1', 2: 'SHA256', 3: 'SHA512' };

function parseOtpParameters(buffer) {
  const item = {};
  for (const field of parseFields(buffer)) {
    if (field.fieldNumber === 1) item.secretBytes = field.value;
    else if (field.fieldNumber === 2) item.name = field.value.toString('utf8');
    else if (field.fieldNumber === 3) item.issuer = field.value.toString('utf8');
    else if (field.fieldNumber === 4) item.algorithm = Number(field.value);
    else if (field.fieldNumber === 5) item.digits = Number(field.value);
    else if (field.fieldNumber === 6) item.type = Number(field.value);
  }
  return item;
}

function parseMigrationLink(link) {
  let url;
  try {
    url = new URL(String(link || '').trim());
  } catch {
    throw new Error('This is not a valid Google Authenticator export QR.');
  }
  if (url.protocol !== 'otpauth-migration:') {
    throw new Error('This is not a Google Authenticator export QR.');
  }
  const data = url.searchParams.get('data');
  if (!data) throw new Error('Export QR data is missing.');
  const payload = Buffer.from(decodeURIComponent(data), 'base64');

  const accounts = [];
  let skipped = 0;
  for (const field of parseFields(payload)) {
    if (field.fieldNumber !== 1 || field.wireType !== 2) continue;
    const item = parseOtpParameters(field.value);
    // type 1 = HOTP, algorithm 4 = MD5 — dutoi support kori na
    if (!item.secretBytes || item.type === 1 || item.algorithm === 4) {
      skipped += 1;
      continue;
    }
    let account = item.name || 'Account';
    let issuer = item.issuer || '';
    if (!issuer && account.includes(':')) {
      [issuer, account] = account.split(/:(.*)/s).filter((_, i) => i < 2);
    }
    try {
      accounts.push(validateAccountInput({
        issuer: issuer || 'Account',
        account: account.trim(),
        secret: base32Encode(item.secretBytes),
        digits: item.digits === 2 ? 8 : 6,
        period: 30,
        algorithm: ALGORITHMS[item.algorithm] || 'SHA1',
      }));
    } catch {
      skipped += 1;
    }
  }
  if (accounts.length === 0) {
    throw new Error('No importable accounts found in this QR.');
  }
  return { accounts, skipped };
}

module.exports = { parseMigrationLink };
