import type { EmailMessage, EmailPort } from './email.port';

/** Development and the online demo: hands the email to Mailpit (a test inbox). Nothing reaches a real mailbox. */
export class MailpitEmailAdapter implements EmailPort {
  constructor(private readonly opts: { baseUrl: string; from: string }) {}

  async send(m: EmailMessage): Promise<{ providerRef: string }> {
    // A password-protected Mailpit (e.g. the online demo) is given as http://user:pass@host:port.
    const url = new URL(`${this.opts.baseUrl.replace(/\/$/, '')}/api/v1/send`);
    const auth = url.username ? `Basic ${Buffer.from(`${decodeURIComponent(url.username)}:${decodeURIComponent(url.password)}`).toString('base64')}` : null;
    url.username = '';
    url.password = '';
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(auth ? { authorization: auth } : {}) },
      body: JSON.stringify({ From: { Email: this.opts.from, Name: 'Ready 2 Teach' }, To: [{ Email: m.to }], Subject: m.subject, Text: m.text, HTML: m.html }),
    });
    if (!res.ok) throw new Error(`Mailpit returned ${res.status}`);
    const body = (await res.json()) as { ID?: string };
    return { providerRef: body.ID ?? 'mailpit' };
  }
}
