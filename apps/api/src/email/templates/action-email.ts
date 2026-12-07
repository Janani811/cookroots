const BRAND_COLOR = '#EA580C';
const TEXT_COLOR = '#292524';
const MUTED_COLOR = '#78716c';
const BORDER_COLOR = '#e7e5e4';
const BG_COLOR = '#f5f4f2';

/**
 * Shared layout for one-button transactional emails (password reset, email
 * verification): heading, paragraph, button, plain link, footer note.
 */
export function buildActionEmail(opts: {
  subject: string;
  heading: string;
  body: string;
  buttonLabel: string;
  url: string;
  footer: string;
}): { subject: string; html: string; text: string } {
  const { subject, heading, body, buttonLabel, url, footer } = opts;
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
                <span style="font-size:20px;font-weight:700;color:${TEXT_COLOR};">🍳 CookRoots</span>
              </td>
            </tr>
            <tr>
              <td style="padding:32px;">
                <h1 style="margin:0 0 12px;font-size:20px;line-height:28px;color:${TEXT_COLOR};">
                  ${heading}
                </h1>
                <p style="margin:0 0 24px;font-size:15px;line-height:22px;color:${MUTED_COLOR};">
                  ${body}
                </p>
                <table role="presentation" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="border-radius:8px;background-color:${BRAND_COLOR};">
                      <a
                        href="${url}"
                        style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;"
                      >
                        ${buttonLabel}
                      </a>
                    </td>
                  </tr>
                </table>
                <p style="margin:28px 0 0;font-size:13px;line-height:20px;color:${MUTED_COLOR};">
                  Or copy and paste this link into your browser:<br />
                  <a href="${url}" style="color:${BRAND_COLOR};word-break:break-all;">${url}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px;background-color:${BG_COLOR};border-top:1px solid ${BORDER_COLOR};">
                <p style="margin:0;font-size:12px;line-height:18px;color:${MUTED_COLOR};">
                  ${footer}
                </p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`,
    text: `${subject}

${body}

${url}

${footer}`,
  };
}
