import { Logger } from '@nestjs/common';
import type { SmsPort } from './sms.port';

/** Development/test adapter: prints the message instead of sending it. */
export class ConsoleSmsAdapter implements SmsPort {
  private readonly logger = new Logger('SMS');
  /** Recent messages, newest last (read by DevSmsController so the sign-in page can show the code). */
  readonly sent: { to: string; message: string; at: Date }[] = [];

  async send(to: string, message: string): Promise<{ providerRef: string }> {
    this.sent.push({ to, message, at: new Date() });
    if (this.sent.length > 200) this.sent.shift();
    this.logger.warn(`[console SMS → ${to}] ${message}`);
    // A plain, eye-catching copy: easy to spot among request logs.
    const line = `  SMS to ${to}: ${message}  `;
    console.log(`\n${'='.repeat(line.length)}\n${line}\n${'='.repeat(line.length)}\n`);
    return { providerRef: `console-${Date.now()}` };
  }
}
