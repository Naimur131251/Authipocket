// Onno authenticator app-er export file theke account ana.
// Support: 2FAS, Aegis (unencrypted), Bitwarden, Ente (otpauth line),
// LastPass Authenticator. Encrypted export khola jay na — app theke
// plain/unencrypted export nite hobe, import-er por file delete.
const { validateAccountInput } = require('./totp');
const { parseOtpauthLink } = require('./otpauth');

function tryAccount(input, out) {
  try {
    out.push(validateAccountInput(input));
  } catch { /* bhul entry bad */ }
}

function fromTwoFas(data, out) {
  for (const service of data.services || []) {
    tryAccount({
      issuer: service.name || service.otp?.issuer || 'Unknown',
      account: service.otp?.account || service.otp?.label || '',
      secret: service.secret,
      digits: service.otp?.digits,
      period: service.otp?.period,
      algorithm: service.otp?.algorithm,
    }, out);
  }
}

function fromAegis(data, out) {
  const entries = data.db?.entries || data.entries || [];
  for (const entry of entries) {
    if (entry.type && entry.type !== 'totp') continue;
    tryAccount({
      issuer: entry.issuer || 'Unknown',
      account: entry.name || '',
      secret: entry.info?.secret,
      digits: entry.info?.digits,
      period: entry.info?.period,
      algorithm: entry.info?.algo,
    }, out);
  }
}

function fromBitwarden(data, out) {
  for (const item of data.items || []) {
    const totpValue = item.login?.totp;
    if (!totpValue) continue;
    if (String(totpValue).startsWith('otpauth://')) {
      try { out.push(parseOtpauthLink(totpValue)); } catch { /* bad */ }
    } else {
      tryAccount({
        issuer: item.name || 'Unknown',
        account: item.login?.username || '',
        secret: totpValue,
      }, out);
    }
  }
}

function fromLastPass(data, out) {
  const accounts = data.accounts || (Array.isArray(data) ? data : []);
  for (const entry of accounts) {
    tryAccount({
      issuer: entry.issuer || entry.issuerName || 'Unknown',
      account: entry.userName || entry.username || entry.account || '',
      secret: entry.secret || entry.secretKey,
      digits: entry.digits,
      period: entry.period || entry.timeStep,
      algorithm: entry.algorithm,
    }, out);
  }
}

function parseImportFile(text) {
  const accounts = [];
  const trimmed = String(text || '').trim();
  if (!trimmed) throw new Error('File is empty.');

  // Ente / plain otpauth line list
  const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().startsWith('otpauth://'));
  if (lines.length > 0 && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    for (const line of lines) {
      try { accounts.push(parseOtpauthLink(line.trim())); } catch { /* bad */ }
    }
    if (accounts.length === 0) throw new Error('No valid otpauth links found.');
    return { format: 'otpauth list (Ente)', accounts };
  }

  let data;
  try {
    data = JSON.parse(trimmed);
  } catch {
    throw new Error('Could not read this file. Choose a 2FAS, Aegis, Bitwarden, Ente or LastPass export file.');
  }

  if (Array.isArray(data?.services)) fromTwoFas(data, accounts);
  else if (data?.db?.entries || data?.entries) fromAegis(data, accounts);
  else if (Array.isArray(data?.items)) fromBitwarden(data, accounts);
  else if (Array.isArray(data?.accounts) || Array.isArray(data)) fromLastPass(data, accounts);

  if (accounts.length === 0) {
    throw new Error('No TOTP accounts found in this file. If the export is encrypted, export again without encryption.');
  }
  return { format: 'JSON export', accounts };
}

module.exports = { parseImportFile };
