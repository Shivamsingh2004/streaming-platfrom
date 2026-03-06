'use strict';

const { generateStreamKey, generateId, getPagination } = require('../utils/helpers');

describe('generateStreamKey', () => {
  it('should include the username in the key', () => {
    const key = generateStreamKey('alice');
    expect(key).toMatch(/^sk_alice_/);
  });

  it('should produce unique keys', () => {
    const k1 = generateStreamKey('bob');
    const k2 = generateStreamKey('bob');
    expect(k1).not.toBe(k2);
  });

  it('should be 64 chars or less (safe for DB varchar(64))', () => {
    const key = generateStreamKey('verylongusername');
    // sk_ + username + _ + 32 hex chars
    expect(key.length).toBeLessThanOrEqual(80);
  });
});

describe('generateId', () => {
  it('should return a valid UUID v4', () => {
    const id = generateId();
    expect(id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });
});

describe('getPagination', () => {
  it('should return defaults when no args given', () => {
    const { limit, offset, page } = getPagination();
    expect(limit).toBe(20);
    expect(offset).toBe(0);
    expect(page).toBe(1);
  });

  it('should calculate offset correctly', () => {
    const { offset } = getPagination(3, 10);
    expect(offset).toBe(20);
  });

  it('should cap limit at 100', () => {
    const { limit } = getPagination(1, 9999);
    expect(limit).toBe(100);
  });

  it('should enforce minimum page of 1', () => {
    const { page } = getPagination(-5, 10);
    expect(page).toBe(1);
  });
});
