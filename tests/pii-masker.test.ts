import { describe, it, expect } from 'vitest';
import { maskPII } from '../src/analysis/pii-masker.js';

describe('maskPII', () => {
  it('masks email addresses', () => {
    expect(maskPII('user test@example.com logged in')).toBe('user [EMAIL] logged in');
  });

  it('masks Korean phone numbers', () => {
    expect(maskPII('call 010-1234-5678')).toBe('call [PHONE]');
    expect(maskPII('call 01012345678')).toBe('call [PHONE]');
  });

  it('masks resident registration numbers', () => {
    expect(maskPII('rrn: 900101-1234567')).toBe('rrn: [RRN]');
  });

  it('masks JWT tokens', () => {
    const jwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123_def456';
    expect(maskPII(`token: ${jwt}`)).toBe('token: [JWT]');
  });

  it('masks IP addresses', () => {
    expect(maskPII('connecting from 192.168.1.100')).toBe('connecting from [IP]');
  });

  it('masks credit card numbers', () => {
    expect(maskPII('card: 4111-1111-1111-1111')).toBe('card: [CARD]');
  });

  it('handles text with no PII', () => {
    const clean = 'ERROR: NullPointerException at line 42';
    expect(maskPII(clean)).toBe(clean);
  });

  it('masks multiple PII types in same text', () => {
    const text = 'user test@example.com from 10.0.0.1 called 010-9999-8888';
    const masked = maskPII(text);
    expect(masked).toBe('user [EMAIL] from [IP] called [PHONE]');
  });
});
