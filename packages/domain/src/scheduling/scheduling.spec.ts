import { describe, expect, it } from 'vitest';
import { checkSlots, dueReminder } from './scheduling';

const now = new Date('2027-01-10T09:00:00Z');
const at = (hours: number) => new Date(now.getTime() + hours * 3_600_000);

describe('interview slots', () => {
  it('accepts 1–5 well-spaced future slots', () => {
    expect(checkSlots([at(24), at(26), at(48)], 30, now)).toBe('NONE');
  });
  it('rejects none or more than five', () => {
    expect(checkSlots([], 30, now)).toBe('TOO_MANY');
    expect(checkSlots([1, 2, 3, 4, 5, 6].map((h) => at(24 + h)), 30, now)).toBe('TOO_MANY');
  });
  it('needs at least an hour of notice and at most 60 days', () => {
    expect(checkSlots([at(0.5)], 30, now)).toBe('TOO_SOON');
    expect(checkSlots([at(24 * 61)], 30, now)).toBe('TOO_FAR');
  });
  it('rejects duplicates and slots that overlap the interview length', () => {
    expect(checkSlots([at(24), at(24)], 30, now)).toBe('DUPLICATE');
    expect(checkSlots([at(24), at(24.25)], 30, now)).toBe('OVERLAP');
    expect(checkSlots([at(24.5), at(24)], 30, now)).toBe('NONE');
  });
});

describe('interview reminders', () => {
  it('24 hours before, then 1 hour before, once each', () => {
    expect(dueReminder({ startsAt: at(30), now, sent24h: false, sent1h: false })).toBeNull();
    expect(dueReminder({ startsAt: at(23), now, sent24h: false, sent1h: false })).toBe('24H');
    expect(dueReminder({ startsAt: at(23), now, sent24h: true, sent1h: false })).toBeNull();
    expect(dueReminder({ startsAt: at(0.5), now, sent24h: true, sent1h: false })).toBe('1H');
    expect(dueReminder({ startsAt: at(0.5), now, sent24h: true, sent1h: true })).toBeNull();
  });
  it('booked at short notice: only the 1-hour reminder; none once it has started', () => {
    expect(dueReminder({ startsAt: at(0.5), now, sent24h: false, sent1h: false })).toBe('1H');
    expect(dueReminder({ startsAt: at(-0.1), now, sent24h: false, sent1h: false })).toBeNull();
  });
});
