const test = require('node:test');
const assert = require('node:assert/strict');
const { base32Decode, base32Encode, hotp, totp } = require('../src/core/totp');

test('base32 roundtrip', () => {
  const bytes = Buffer.from('12345678901234567890');
  assert.deepEqual(base32Decode(base32Encode(bytes)), bytes);
  assert.equal(base32Encode(bytes), 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
});

test('RFC 4226 HOTP test vectors', () => {
  const secret = Buffer.from('12345678901234567890');
  const expected = ['755224', '287082', '359152', '969429', '338314',
    '254676', '287922', '162583', '399871', '520489'];
  expected.forEach((code, counter) => {
    assert.equal(hotp(secret, counter), code);
  });
});

test('RFC 6238 TOTP test vectors (8 digit)', () => {
  const cases = [
    { time: 59000, algorithm: 'SHA1', secret: '12345678901234567890', code: '94287082' },
    { time: 59000, algorithm: 'SHA256', secret: '12345678901234567890123456789012', code: '46119246' },
    { time: 59000, algorithm: 'SHA512', secret: '1234567890123456789012345678901234567890123456789012345678901234', code: '90693936' },
    { time: 1111111109000, algorithm: 'SHA1', secret: '12345678901234567890', code: '07081804' },
  ];
  for (const c of cases) {
    const result = totp(Buffer.from(c.secret), {
      time: c.time, digits: 8, algorithm: c.algorithm,
    });
    assert.equal(result.code, c.code);
  }
});
