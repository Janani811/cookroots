import {
  generateLoginCode,
  hashLoginCode,
  loginCodeMatches,
  normalizeEmail,
} from './login-code';

const SECRET = 'test-secret';

describe('login codes', () => {
  it('generates six digits, zero-padded', () => {
    for (let i = 0; i < 200; i++)
      expect(generateLoginCode()).toMatch(/^\d{6}$/);
  });

  it('matches only the same code for the same email', () => {
    const hash = hashLoginCode('042913', 'cook@example.com', SECRET);
    expect(loginCodeMatches('042913', 'cook@example.com', hash, SECRET)).toBe(
      true,
    );
    expect(loginCodeMatches('042914', 'cook@example.com', hash, SECRET)).toBe(
      false,
    );
    expect(loginCodeMatches('042913', 'other@example.com', hash, SECRET)).toBe(
      false,
    );
    expect(
      loginCodeMatches('042913', 'cook@example.com', hash, 'other-secret'),
    ).toBe(false);
  });

  it('never stores the code itself', () => {
    expect(hashLoginCode('123456', 'a@b.co', SECRET)).not.toContain('123456');
  });

  it('normalises emails for lookup', () => {
    expect(normalizeEmail('  Cook@Example.COM ')).toBe('cook@example.com');
  });
});
