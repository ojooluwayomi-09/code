import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ErrorCode, normalizeNigerianPhone } from '@r2t/contracts';
import { AppError } from '../../core/http/app-error';
import { Public } from '../../core/security/decorators';
import { ConsoleSmsAdapter } from './console.adapter';
import { SMS_PORT, type SmsPort } from './sms.port';

const notFound = () => new AppError(ErrorCode.NOT_FOUND, 404, 'Not found');

/**
 * DEVELOPMENT ONLY: the last text "sent" to a number, so the sign-in page can show the code
 * (no real SMS is sent in development). Answers 404 unless the console SMS adapter is in use,
 * and production refuses to start with that adapter, so this can never expose a real code.
 */
@Public()
@Controller('dev/sms')
export class DevSmsController {
  constructor(@Inject(SMS_PORT) private readonly sms: SmsPort) {}

  @Get('latest')
  latest(@Query('phone') phone?: string): { message: string; code: string | null } {
    if (!(this.sms instanceof ConsoleSmsAdapter)) throw notFound();
    const to = normalizeNigerianPhone(phone ?? '');
    const last = to ? [...this.sms.sent].reverse().find((m) => m.to === to) : undefined;
    if (!last) throw notFound();
    return { message: last.message, code: /\b(\d{6})\b/.exec(last.message)?.[1] ?? null };
  }
}
