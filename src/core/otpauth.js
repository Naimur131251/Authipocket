// otpauth:// link parse — QR code-er bhetore thaka link tai eta.
// Format: otpauth://totp/Issuer:account?secret=...&issuer=Issuer&digits=6&period=30&algorithm=SHA1
const { validateAccountInput } = require('./totp');

function parseOtpauthLink(link) {
  let url;
  try {
    url = new URL(String(link || '').trim());
  } catch {
    throw new Error('This is not a valid otpauth link.');
  }
  if (url.protocol !== 'otpauth:') {
    throw new Error('Link must start with otpauth://');
  }
  if (url.hostname !== 'totp') {
    throw new Error('Only TOTP accounts are supported (not HOTP).');
  }
  const label = decodeURIComponent(url.pathname.replace(/^\//, ''));
  let labelIssuer = '';
  let account = label;
  if (label.includes(':')) {
    [labelIssuer, account] = label.split(/:(.*)/s).filter((_, i) => i < 2);
    account = account || label;
  }
  const issuer = url.searchParams.get('issuer') || labelIssuer || 'Account';
  return validateAccountInput({
    issuer,
    account: account.trim(),
    secret: url.searchParams.get('secret') || '',
    digits: url.searchParams.get('digits'),
    period: url.searchParams.get('period'),
    algorithm: (url.searchParams.get('algorithm') || 'SHA1').toUpperCase(),
  });
}

module.exports = { parseOtpauthLink };
