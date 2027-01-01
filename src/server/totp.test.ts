import assert from 'node:assert/strict';
import test from 'node:test';
import {
  base32Decode,
  base32Encode,
  buildOtpauthUri,
  computeTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from './totp';

test('Base32 encode/decode round-trips accurately', () => {
  const original = Buffer.from('12345678901234567890', 'utf8');
  const encoded = base32Encode(original);
  assert.equal(encoded, 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
  assert.deepEqual(base32Decode(encoded), original);
});

test('computeTotpCode matches RFC 6238 SHA-1 test vector', () => {
  // RFC 6238 Appendix B: secret = "12345678901234567890", T = 59s => 8-digit 94287082, 6-digit 287082
  const secret = base32Encode(Buffer.from('12345678901234567890', 'utf8'));
  const code = computeTotpCode(secret, 59 * 1000, 30, 6);
  assert.equal(code, '287082');
});

test('verifyTotpCode accepts current/adjacent 30s step and rejects wrong or malformed codes', () => {
  const secret = generateTotpSecret();
  const now = 1_700_000_000_000;
  const currentCode = computeTotpCode(secret, now);
  const prevStepCode = computeTotpCode(secret, now - 30_000);
  const farCode = computeTotpCode(secret, now - 120_000);

  assert.equal(verifyTotpCode(secret, currentCode, now, 1), true);
  assert.equal(verifyTotpCode(secret, prevStepCode, now, 1), true);
  assert.equal(verifyTotpCode(secret, farCode, now, 1), false);
  assert.equal(verifyTotpCode(secret, '12345', now, 1), false);
  assert.equal(verifyTotpCode(secret, 'abcdef', now, 1), false);
  assert.equal(verifyTotpCode(secret, '000000' === currentCode ? '111111' : '000000', now, 1), false);
});

test('buildOtpauthUri encodes issuer, account, and secret cleanly', () => {
  const secret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  const uri = buildOtpauthUri({ secret, accountEmail: 'sagor@nexora.tube', issuer: 'NEXORA CEO Portal' });
  assert.ok(uri.startsWith('otpauth://totp/'));
  assert.ok(uri.includes(`secret=${secret}`));
  assert.ok(uri.includes('digits=6'));
  assert.ok(uri.includes('period=30'));
});
