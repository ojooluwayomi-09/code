import { Logger } from '@nestjs/common';
import type { EmailMessage, EmailPort } from './email.port';

/** Development/tests without Mailpit: prints the email instead of sending it. */
export class ConsoleEmailAdapter implements EmailPort {
  private readonly logger = new Logger('Email');

  async send(m: EmailMessage): Promise<{ providerRef: string }> {
    this.logger.log(`[console email → ${m.to}] ${m.subject}`);
    return { providerRef: `console-${Date.now()}` };
  }
}
