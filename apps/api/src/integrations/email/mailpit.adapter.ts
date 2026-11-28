import type { EmailMessage, EmailPort } from './email.port';

/** Development: hands the email to Mailpit (open http://localhost:8035 to read it). Nothing leaves your machine. */
export class MailpitEmailAdapter implements EmailPort {
  constructor(private readonly opts: { baseUrl: string; from: string }) {}

  async send(m: EmailMessage): Promise<{ providerRef: string }> {
    const res = await fetch(`${this.opts.baseUrl}/api/v1/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ From: { Email: this.opts.from, Name: 'Ready 2 Teach' }, To: [{ Email: m.to }], Subject: m.subject, Text: m.text, HTML: m.html }),
    });
    if (!res.ok) throw new Error(`Mailpit returned ${res.status}`);
    const body = (await res.json()) as { ID?: string };
    return { providerRef: body.ID ?? 'mailpit' };
  }
}
