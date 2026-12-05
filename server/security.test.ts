import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateVerificationSecret,
  hashPassword,
  signPayload,
  SlidingWindowRateLimiter,
  verifyPassword,
  verifySecretWithSalt,
  verifySignedPayload,
} from './security';

test('scrypt password hashing and verification works and rejects wrong passwords', () => {
  const hash = hashPassword('SuperStrongAdminPass123!');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('SuperStrongAdminPass123!', hash), true);
  assert.equal(verifyPassword('WrongPassword!', hash), false);
});

test('verification OTP secret hashes securely without storing plaintext', () => {
  const { code, salt, hash } = generateVerificationSecret();
  assert.match(code, /^\d{6}$/);
  assert.notEqual(hash, code);
  assert.equal(verifySecretWithSalt(code, salt, hash), true);
  assert.equal(verifySecretWithSalt('000000', salt, hash), code === '000000');
});

test('HMAC signed payload detects tampering', () => {
  const token = signPayload({ adminId: 'adm_1', role: 'SUPER_ADMIN', exp: 9999999999999 });
  const verified = verifySignedPayload<{ adminId: string }>(token);
  assert.equal(verified?.adminId, 'adm_1');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifySignedPayload(tampered), null);
});

test('sliding window rate limiter enforces request ceilings per window', () => {
  const limiter = new SlidingWindowRateLimiter();
  const base = 1_000_000;
  assert.equal(limiter.check('ip:1', 2, 10_000, base).allowed, true);
  assert.equal(limiter.check('ip:1', 2, 10_000, base + 100).allowed, true);
  assert.equal(limiter.check('ip:1', 2, 10_000, base + 200).allowed, false);
  assert.equal(limiter.check('ip:1', 2, 10_000, base + 10_500).allowed, true);
});
