import test from 'node:test';
import assert from 'node:assert/strict';
const { issueToken, tokenHash, validToken, strongPassword, hashPassword, verifyPassword } = await import(process.env.LEVIEN_AUTH_TEST_MODULE);
test('session tokens use 256 random bits and hash separately', () => {
  const a = issueToken(), b = issueToken();
  assert.equal(validToken(a), true); assert.equal(a.length, 43); assert.notEqual(a, b);
  assert.equal(tokenHash(a).length, 64); assert.notEqual(tokenHash(a), a);
});
test('invalid cookie input is rejected before lookup', () => {
  for (const value of ['', 'abc', 'x'.repeat(5000), '../token', 'a'.repeat(42)]) assert.equal(validToken(value), false);
});
test('password policy preserves complexity and bcrypt byte limit', () => {
  assert.equal(strongPassword('LongEnough1!'), true);
  for (const value of ['weak', 'lowercase123!', 'NOLOWERCASE1!', 'NoSymbols123', 'Ab1!'+ 'é'.repeat(40)]) assert.equal(strongPassword(value), false);
});
test('password hashes verify only the correct password', async () => {
  const hash = await hashPassword('LongEnough1!');
  assert.equal(await verifyPassword('LongEnough1!', hash), true);
  assert.equal(await verifyPassword('Different1!', hash), false);
  assert.equal(await verifyPassword('LongEnough1!', 'not-a-hash'), false);
  assert.equal(await verifyPassword('x'.repeat(73), hash), false);
});
