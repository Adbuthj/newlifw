import { describe, it, expect, vi } from 'vitest';
import { hashPassword, verifyPassword, validatePasswordStrength, sha256, generateSecureToken, encryptSensitive, decryptSensitive, timingSafeEqualStr } from '../src/lib/crypto';

describe('crypto utilities', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('TestPass@123!');
    expect(await verifyPassword('TestPass@123!', hash)).toBe(true);
    expect(await verifyPassword('WrongPass@123!', hash)).toBe(false);
  });

  it('validates password strength correctly', () => {
    expect(validatePasswordStrength('short').valid).toBe(false);
    expect(validatePasswordStrength('password').valid).toBe(false);
    expect(validatePasswordStrength('SecureP@ss2024!').valid).toBe(true);
  });

  it('produces consistent sha256 hashes', () => {
    expect(sha256('hello')).toBe(sha256('hello'));
    expect(sha256('hello')).not.toBe(sha256('world'));
  });

  it('generates non-repeating tokens', () => {
    const a = generateSecureToken();
    const b = generateSecureToken();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThan(20);
  });

  it('encrypts and decrypts sensitive data', () => {
    const original = '+15551234567';
    const encrypted = encryptSensitive(original);
    expect(encrypted).not.toBe(original);
    expect(decryptSensitive(encrypted)).toBe(original);
  });

  it('detects tampered encrypted payload', () => {
    const enc = encryptSensitive('secret');
    const [iv, tag, data] = enc.split('.');
    expect(() => decryptSensitive(`${iv}.${tag}.TAMPERED`)).toThrow();
  });

  it('timingSafeEqualStr compares correctly', () => {
    expect(timingSafeEqualStr('abc', 'abc')).toBe(true);
    expect(timingSafeEqualStr('abc', 'xyz')).toBe(false);
    expect(timingSafeEqualStr('abc', 'ab')).toBe(false);
  });
});

describe('password strength edge cases', () => {
  const cases: [string, boolean][] = [
    ['Aa1!aaaaaaaaa', true],
    ['Aa1!aaaaaaa', false],       // too short
    ['alllowercase1!aa', false],   // no uppercase
    ['ALLUPPERCASE1!AA', false],   // no lowercase
    ['NoSpecialChar1234', false],  // no special
    ['NoNumber!@#$Abcde', false],  // no digit
    ['Admin@Church2024!', true],
  ];
  for (const [pw, valid] of cases) {
    it(`"${pw.slice(0, 12)}…" is ${valid ? 'valid' : 'invalid'}`, () => {
      expect(validatePasswordStrength(pw).valid).toBe(valid);
    });
  }
});
