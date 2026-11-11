import { isValidEmail } from './email-validation';

describe('isValidEmail', () => {
  it('should accept an address with a domain and TLD', () => {
    expect(isValidEmail('a@b.com')).toBeTrue();
  });

  it('should reject empty, null, undefined and malformed values', () => {
    expect(isValidEmail('')).toBeFalse();
    expect(isValidEmail(null)).toBeFalse();
    expect(isValidEmail(undefined)).toBeFalse();
    expect(isValidEmail('a@b')).toBeFalse();
    expect(isValidEmail('a b@c.com')).toBeFalse();
  });
});
