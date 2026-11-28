import { Global, Injectable, Module } from '@nestjs/common';

/** Inject Clock instead of calling `new Date()` so time-based rules are testable. */
export abstract class Clock {
  abstract now(): Date;
}

/** Nigeria is UTC+1 all year (no daylight saving). */
const WAT_OFFSET_MS = 60 * 60 * 1000;

/** The calendar date in Lagos for an instant, as YYYY-MM-DD. */
export const watDate = (d: Date): string => new Date(d.getTime() + WAT_OFFSET_MS).toISOString().slice(0, 10);

@Injectable()
export class SystemClock extends Clock {
  now(): Date {
    return new Date();
  }
}

@Global()
@Module({ providers: [{ provide: Clock, useClass: SystemClock }], exports: [Clock] })
export class ClockModule {}
