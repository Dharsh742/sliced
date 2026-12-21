// Access rules for private trips. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidOwnerId, canAccess, newShareCode } from '../utils/owner.js';

test('owner IDs must look like random IDs', () => {
  assert.ok(isValidOwnerId('3f2b8c1e-9a4d-4e6b-8f1a-2c3d4e5f6a7b')); // crypto.randomUUID()
  assert.ok(isValidOwnerId('a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6'));     // 32 hex fallback
  assert.ok(!isValidOwnerId(''));
  assert.ok(!isValidOwnerId(undefined));
  assert.ok(!isValidOwnerId('short'));
  assert.ok(!isValidOwnerId('has spaces in it but is long enough'));
  assert.ok(!isValidOwnerId('{"$ne":null}-injection-attempt'));
});

test('only devices listed on a trip can access it', () => {
  const trip = { ownerIds: ['device-aaaaaaaaaaaaaaaa', 'device-bbbbbbbbbbbbbbbb'] };
  assert.ok(canAccess(trip, 'device-aaaaaaaaaaaaaaaa'));
  assert.ok(canAccess(trip, 'device-bbbbbbbbbbbbbbbb'));
  assert.ok(!canAccess(trip, 'device-cccccccccccccccc'));
  assert.ok(!canAccess(trip, undefined));
});

test('old trips with no owners are hidden from everyone', () => {
  assert.ok(!canAccess({}, 'device-aaaaaaaaaaaaaaaa'));
  assert.ok(!canAccess({ ownerIds: [] }, 'device-aaaaaaaaaaaaaaaa'));
});

test('share codes are random and URL-safe', () => {
  const codes = new Set(Array.from({ length: 500 }, newShareCode));
  assert.equal(codes.size, 500);
  for (const c of codes) assert.match(c, /^[A-Za-z0-9_-]{10}$/);
});
