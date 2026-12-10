import { buildReportEmail } from './report-email';

describe('buildReportEmail', () => {
  const report = {
    id: 'rep-1',
    targetType: 'comment' as const,
    targetId: 'c-1',
    reason: 'harassment' as const,
    details: 'Rude <b>reply</b>',
    excerpt: '<script>alert(1)</script>',
    link: 'https://cookroots.vercel.app/recipes/r-1',
  };

  it('names what was reported and why', () => {
    const email = buildReportEmail(report);
    expect(email.subject).toBe('CookRoots report: Comment (harassment)');
    expect(email.text).toContain('Reporter note: Rude <b>reply</b>');
    expect(email.text).toContain('Link: https://cookroots.vercel.app/recipes/r-1');
  });

  it('escapes user text in the HTML version', () => {
    const { html } = buildReportEmail(report);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Rude &lt;b&gt;reply&lt;/b&gt;');
  });

  it('shows a dash for missing fields', () => {
    const { text } = buildReportEmail({ ...report, details: null, excerpt: null, link: null });
    expect(text).toContain('Reporter note: —');
    expect(text).toContain('Link: —');
  });
});
