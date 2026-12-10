import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, Transporter } from 'nodemailer';
import { buildPasswordResetEmail } from './templates/password-reset.template';
import { buildVerifyEmail } from './templates/verify-email.template';
import {
  buildLoginCodeEmail,
  buildNoAccountEmail,
} from './templates/login-code.template';

type EmailContent = { subject: string; html: string; text: string };

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const port = this.config.get<string>('SMTP_PORT');
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');

    this.transporter =
      host && port && user && pass
        ? createTransport({
            host,
            port: Number(port),
            secure: Number(port) === 465,
            auth: { user, pass },
          })
        : null;
    this.from = this.config.get<string>(
      'EMAIL_FROM',
      user ?? 'no-reply@cookroots.app',
    );
  }

  /**
   * Returns `sent: false` whenever real email isn't configured (or fails),
   * signaling callers to fall back to dev-mode (display the link directly).
   */
  sendPasswordResetEmail(to: string, resetUrl: string) {
    return this.send(
      to,
      buildPasswordResetEmail(resetUrl),
      'password reset',
      resetUrl,
    );
  }

  sendVerificationEmail(to: string, name: string, verifyUrl: string) {
    return this.send(
      to,
      buildVerifyEmail(verifyUrl, name),
      'verification',
      verifyUrl,
    );
  }

  /** The code itself is never logged; in local dev the API returns it instead. */
  sendLoginCodeEmail(
    to: string,
    code: string,
    opts: { newAccount: boolean; expiresInMinutes: number },
  ) {
    return this.send(
      to,
      buildLoginCodeEmail(code, opts),
      'sign-in code',
      '(code withheld from logs)',
    );
  }

  sendNoAccountEmail(to: string, signupUrl: string) {
    return this.send(
      to,
      buildNoAccountEmail(signupUrl),
      'no-account notice',
      signupUrl,
    );
  }

  /** Internal alerts (e.g. content reports) with ready-made content. */
  sendRaw(to: string, content: EmailContent, kind: string) {
    return this.send(to, content, kind, '(internal alert)');
  }

  private async send(
    to: string,
    content: EmailContent,
    kind: string,
    link: string,
  ): Promise<{ sent: boolean }> {
    if (!this.transporter) {
      this.logger.warn(
        `SMTP not configured — skipping ${kind} email. Link for ${to}: ${link}`,
      );
      return { sent: false };
    }

    try {
      await this.transporter.sendMail({ from: this.from, to, ...content });
      return { sent: true };
    } catch (err) {
      this.logger.error(
        `Failed to send ${kind} email to ${to}: ${err instanceof Error ? err.message : err}`,
      );
      return { sent: false };
    }
  }
}
