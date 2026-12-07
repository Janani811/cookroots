import { buildActionEmail } from './action-email';

export function buildPasswordResetEmail(resetUrl: string) {
  return buildActionEmail({
    subject: 'Reset your CookRoots password',
    heading: 'Reset your password',
    body:
      'We received a request to reset the password for your CookRoots account. ' +
      'Click the button below to choose a new one. This link expires in 1 hour.',
    buttonLabel: 'Reset password',
    url: resetUrl,
    footer:
      "If you didn't request a password reset, you can safely ignore this email — " +
      "your password won't be changed.",
  });
}
