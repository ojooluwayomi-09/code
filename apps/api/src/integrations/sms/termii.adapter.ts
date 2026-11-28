import type { SmsPort } from './sms.port';

interface TermiiOptions {
  apiKey: string;
  senderId: string;
  baseUrl: string;
}

/**
 * Termii (Nigerian SMS provider). Uses the DND-safe "dnd" channel so OTPs reach
 * numbers on Do-Not-Disturb. Confirm channel/sender ID on your Termii account before go-live.
 */
export class TermiiSmsAdapter implements SmsPort {
  constructor(private readonly options: TermiiOptions) {}

  async send(to: string, message: string): Promise<{ providerRef: string }> {
    const res = await fetch(`${this.options.baseUrl}/api/sms/send`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        api_key: this.options.apiKey,
        to: to.replace('+', ''),
        from: this.options.senderId,
        sms: message,
        type: 'plain',
        channel: 'dnd',
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Termii send failed with HTTP ${res.status}`);
    const data = (await res.json()) as { message_id?: string };
    return { providerRef: data.message_id ?? 'unknown' };
  }
}
