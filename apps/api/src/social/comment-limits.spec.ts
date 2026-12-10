import { checkCommentLimits, COMMENT_LIMITS, countLinks } from './comment-limits';

const calm = { lastMinute: 0, lastHour: 0, duplicate: false };

describe('checkCommentLimits', () => {
  it('allows a normal comment', () => {
    expect(checkCommentLimits('Lovely recipe!', calm)).toEqual({ ok: true });
  });

  it('allows up to the link limit and rejects more', () => {
    expect(checkCommentLimits('see https://a.com and www.b.com', calm).ok).toBe(true);
    const result = checkCommentLimits('https://a.com https://b.com http://c.com', calm);
    expect(result).toMatchObject({ ok: false, status: 400 });
  });

  it('rejects a duplicate', () => {
    expect(checkCommentLimits('hi', { ...calm, duplicate: true })).toMatchObject({ ok: false, status: 409 });
  });

  it('rate limits per minute and per hour', () => {
    expect(checkCommentLimits('hi', { ...calm, lastMinute: COMMENT_LIMITS.perMinute })).toMatchObject({ ok: false, status: 429 });
    expect(checkCommentLimits('hi', { ...calm, lastHour: COMMENT_LIMITS.perHour })).toMatchObject({ ok: false, status: 429 });
    expect(checkCommentLimits('hi', { ...calm, lastMinute: COMMENT_LIMITS.perMinute - 1 }).ok).toBe(true);
  });
});

describe('countLinks', () => {
  it('counts http(s) and www links', () => {
    expect(countLinks('no links here')).toBe(0);
    expect(countLinks('http://x.io, https://y.io/path www.z.com')).toBe(3);
  });
});
