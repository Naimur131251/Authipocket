const test = require('node:test');
const assert = require('node:assert/strict');
const { parseOtpauthLink } = require('../src/core/otpauth');

test('parse otpauth totp link', () => {
  const account = parseOtpauthLink(
    'otpauth://totp/GitHub:coder%40example.com?secret=JBSWY3DPEHPK3PXP&issuer=GitHub&digits=6&period=30',
  );
  assert.equal(account.issuer, 'GitHub');
  assert.equal(account.account, 'coder@example.com');
  assert.equal(account.secret, 'JBSWY3DPEHPK3PXP');
});

test('reject hotp and bad links', () => {
  assert.throws(() => parseOtpauthLink('otpauth://hotp/Test:coder?secret=JBSWY3DPEHPK3PXP&counter=1'));
  assert.throws(() => parseOtpauthLink('https://example.com'));
});
