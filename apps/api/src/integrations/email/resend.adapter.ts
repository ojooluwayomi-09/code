import type { EmailMessage, EmailPort } from './email.port';

/** Production: Resend (https://resend.com). The sending domain must be verified in Resend first. */
export class ResendEmailAdapter implements EmailPort {
  constructor(private readonly opts: { apiKey: string; from: string }) {}

  async send(m: EmailMessage): Promise<{ providerRef: string }> {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${this.opts.apiKey}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: `Ready 2 Teach <${this.opts.from}>`, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
    });
    if (!res.ok) throw new Error(`Resend returned ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return { providerRef: ((await res.json()) as { id: string }).id };
  }
}
