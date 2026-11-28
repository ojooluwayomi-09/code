import { Inject, Injectable } from '@nestjs/common';
import { InjectConfig, type AppConfig } from '../../../core/config/config.module';
import { Clock } from '../../../core/time/clock';
import { EMAIL_PORT, type EmailPort } from '../../../integrations';
import { IDENTITY_CONFIG } from '../identity.config';
import type { AuthTokenPurpose } from '../identity.types';
import { AuthTokensRepository } from '../infrastructure/auth-tokens.repository';
import { generateLinkToken, hashToken } from '../infrastructure/secrets';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/**
 * Account emails (confirm address, reset password). Sent straight away rather than through the
 * notifications module: they're part of signing in, and identity can't depend on modules that depend on it.
 */
@Injectable()
export class AuthEmails {
  constructor(
    private readonly tokens: AuthTokensRepository,
    @Inject(EMAIL_PORT) private readonly email: EmailPort,
    private readonly clock: Clock,
    @InjectConfig() private readonly config: AppConfig,
  ) {}

  private async link(userId: string, purpose: AuthTokenPurpose, path: string, ttlMs: number): Promise<string> {
    const token = generateLinkToken();
    await this.tokens.create(userId, purpose, hashToken(token), new Date(this.clock.now().getTime() + ttlMs));
    return `${this.config.WEB_ORIGIN}${path}?token=${token}`;
  }

  private async send(to: string, subject: string, intro: string, button: string, url: string, outro: string): Promise<void> {
    const text = `${intro}\n\n${button}: ${url}\n\n${outro}`;
    const html = `<!doctype html><html><body style="margin:0;background:#f6f7fb;font-family:Arial,Helvetica,sans-serif;color:#1d2433">
<table role="presentation" width="100%"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:12px;padding:28px">
<tr><td style="font-size:13px;font-weight:bold;letter-spacing:2px;color:#b7791f;text-transform:uppercase">Ready 2 Teach</td></tr>
<tr><td style="padding-top:12px;font-size:20px;font-weight:bold;color:#1a2b6d">${esc(subject)}</td></tr>
<tr><td style="padding-top:10px;font-size:15px;line-height:1.5">${esc(intro)}</td></tr>
<tr><td style="padding-top:20px"><a href="${esc(url)}" style="display:inline-block;background:#1a2b6d;color:#fff;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">${esc(button)}</a></td></tr>
<tr><td style="padding-top:20px;font-size:12px;color:#6b7280">${esc(outro)}</td></tr></table></td></tr></table></body></html>`;
    await this.email.send({ to, subject, text, html });
  }

  async sendVerification(userId: string, to: string): Promise<void> {
    const url = await this.link(userId, 'VERIFY_EMAIL', '/verify-email', IDENTITY_CONFIG.verifyEmailTtlHours * 3_600_000);
    await this.send(to, 'Confirm your email address', 'Welcome to Ready 2 Teach! Please confirm this is your email address.', 'Confirm email', url,
      `This link works for ${IDENTITY_CONFIG.verifyEmailTtlHours} hours. If you didn't create an account, you can ignore this email.`);
  }

  async sendPasswordReset(userId: string, to: string): Promise<void> {
    const url = await this.link(userId, 'RESET_PASSWORD', '/reset-password', IDENTITY_CONFIG.resetPasswordTtlMinutes * 60_000);
    await this.send(to, 'Reset your password', 'Someone (hopefully you) asked to reset the password for your Ready 2 Teach account.', 'Choose a new password', url,
      `This link works for ${IDENTITY_CONFIG.resetPasswordTtlMinutes} minutes and only once. If you didn't ask, ignore this email: your password stays the same.`);
  }
}
