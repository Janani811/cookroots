import { buildActionEmail } from './action-email';

const TEXT_COLOR = '#292524';
const MUTED_COLOR = '#78716c';
const BORDER_COLOR = '#e7e5e4';
const BG_COLOR = '#f5f4f2';

/**
 * The 6-digit sign-in code. The code is set large and spaced for reading off
 * another screen; the subject line carries it too, so it shows in previews.
 */
export function buildLoginCodeEmail(
  code: string,
  opts: { newAccount: boolean; expiresInMinutes: number },
) {
  const subject = `${code} is your CookRoots code`;
  const heading = opts.newAccount
    ? 'Welcome to CookRoots'
    : 'Your sign-in code';
  const body = opts.newAccount
    ? 'Enter this code in the app to finish creating your account.'
    : 'Enter this code in the app to sign in.';
  const footer =
    `The code expires in ${opts.expiresInMinutes} minutes and works once. ` +
    "If you didn't ask for it, you can ignore this email — nobody can sign in without the code.";

  return {
    subject,
    html: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${BG_COLOR};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:${BG_COLOR};padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="480" cellpadding="0" cellspacing="0" style="max-width:480px;width:100%;background-color:#ffffff;border-radius:12px;border:1px solid ${BORDER_COLOR};overflow:hidden;">
            <tr>
              <td style="padding:28px 32px;border-bottom:1px solid ${BORDER_COLOR};">
                <span style="font-size:20px;font-weight:700;color:${TEXT_COLOR};">CookRoots</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px;font-size:20px;line-height:28px;color:${TEXT_COLOR};">${heading}</h1>
                <p style="margin:0 0 20px;font-size:15px;line-height:22px;color:${MUTED_COLOR};">${body}</p>
                <p style="margin:0;padding:16px 0;text-align:center;font-size:34px;line-height:40px;font-weight:700;letter-spacing:10px;color:${TEXT_COLOR};background-color:${BG_COLOR};border-radius:10px;font-family:'SFMono-Regular',Menlo,Consolas,monospace;">${code}</p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background-color:${BG_COLOR};border-top:1px solid ${BORDER_COLOR};">
                <p style="margin:0;font-size:12px;line-height:18px;color:${MUTED_COLOR};">${footer}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: `${heading}

${body}

${code}

${footer}`,
  };
}

/** Sign-in was requested for an email with no account: point them to sign-up instead. */
export function buildNoAccountEmail(signupUrl: string) {
  return buildActionEmail({
    subject: 'Sign in to CookRoots',
    heading: "We couldn't find your account",
    body:
      'Someone (hopefully you) asked to sign in to CookRoots with this email address, ' +
      "but there's no account for it yet. You can create one in a minute.",
    buttonLabel: 'Create an account',
    url: signupUrl,
    footer: "If this wasn't you, you can ignore this email.",
  });
}
