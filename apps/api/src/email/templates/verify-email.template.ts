import { buildActionEmail } from './action-email';

export function buildVerifyEmail(verifyUrl: string, name: string) {
  return buildActionEmail({
    subject: 'Confirm your email for CookRoots',
    heading: `Welcome to CookRoots, ${escapeHtml(name)}!`,
    body:
      'Please confirm this is your email address so you can start sharing ' +
      'recipes, comments and photos. This link expires in 24 hours.',
    buttonLabel: 'Verify my email',
    url: verifyUrl,
    footer:
      "If you didn't create a CookRoots account, you can safely ignore this email.",
  });
}

/** Names are user input; keep them from injecting markup into the email. */
function escapeHtml(s: string) {
  return s.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ] ?? c,
  );
}
