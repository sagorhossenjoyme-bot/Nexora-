import assert from 'node:assert/strict';
import test from 'node:test';
import { CeoStore } from './ceoStore.ts';

test('loginWithVerifiedGoogle rejects unverified Gmail addresses', () => {
  const store = new CeoStore();
  const result = store.loginWithVerifiedGoogle({
    email: 'sagorhossenjoy.me@gmail.com',
    displayName: 'CEO Sagor',
    emailVerified: false,
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.error, /verified/i);
  }
});

test('loginWithVerifiedGoogle rejects unauthorized Gmail accounts', () => {
  const store = new CeoStore();
  const result = store.loginWithVerifiedGoogle({
    email: 'other.user@gmail.com',
    displayName: 'Other User',
    emailVerified: true,
  });
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.status, 403);
    assert.match(result.error, /access denied/i);
  }
});

test('loginWithVerifiedGoogle issues a verifiable CEO session token for the configured Gmail', () => {
  const prevEmail = process.env.CEO_EMAIL;
  delete process.env.CEO_EMAIL;
  try {
    const store = new CeoStore();
    const result = store.loginWithVerifiedGoogle({
      email: '  SagorHossenJoy.me@Gmail.com ',
      displayName: 'Sagor Hossen',
      emailVerified: true,
    });
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.ok(result.sessionToken.includes('.'));
      assert.equal(result.session.email, 'sagorhossenjoy.me@gmail.com');
      assert.equal(result.session.role, 'ceo');
      assert.equal(result.session.twoFactorVerified, true);
      const verified = store.verifyCeoBearerToken(result.sessionToken);
      assert.ok(verified);
      assert.equal(verified?.email, 'sagorhossenjoy.me@gmail.com');
    }
  } finally {
    if (prevEmail !== undefined) {
      process.env.CEO_EMAIL = prevEmail;
    }
  }
});
