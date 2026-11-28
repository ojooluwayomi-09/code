import { describe, expect, it } from 'vitest';
import { CONTACT_HIDDEN, canSendMessages, maskContacts, needsUnreadReminder, shouldMaskContacts } from './messaging';

describe('contact masking', () => {
  it.each([
    'Call me on 08031234567',
    'Call me on 0803 123 4567',
    'my number: +234 803 123 4567',
    'WhatsApp +234-803-123-4567 please',
    'reach me at (0803) 123-4567',
    'wa.me/2348031234567',
  ])('hides phone numbers: %s', (msg) => {
    const r = maskContacts(msg);
    expect(r.masked).toBe(true);
    expect(r.text).toContain(CONTACT_HIDDEN);
    expect(r.text).not.toMatch(/\d{4}/);
  });

  it('hides emails', () => {
    expect(maskContacts('email me: amara.okafor@gmail.com thanks')).toEqual({ text: `email me: ${CONTACT_HIDDEN} thanks`, masked: true });
  });

  it('leaves normal messages, salaries and dates alone', () => {
    for (const msg of ['Can we talk about the ₦150,000 salary?', 'I taught from 2015 to 2021.', 'Interview on 12/01/2027 at 10am', 'Room 204, Block B']) {
      expect(maskContacts(msg)).toEqual({ text: msg, masked: false });
    }
  });

  it('masks before interview, not from interview on', () => {
    expect(shouldMaskContacts('SHORTLISTED')).toBe(true);
    expect(shouldMaskContacts('INTERVIEW')).toBe(false);
    expect(shouldMaskContacts('HIRED')).toBe(false);
  });

  it('chat closes when the application ends without a hire', () => {
    expect(canSendMessages('VIEWED')).toBe(true);
    expect(canSendMessages('HIRED')).toBe(true);
    expect(canSendMessages('REJECTED')).toBe(false);
    expect(canSendMessages('WITHDRAWN')).toBe(false);
  });
});

describe('unread reminders', () => {
  const t = (min: number) => new Date(Date.UTC(2027, 0, 10, 9, min));
  it('reminds once a message has waited 10 minutes unread', () => {
    expect(needsUnreadReminder({ lastIncomingAt: t(0), lastReadAt: null, lastRemindedAt: null, now: t(9) })).toBe(false);
    expect(needsUnreadReminder({ lastIncomingAt: t(0), lastReadAt: null, lastRemindedAt: null, now: t(10) })).toBe(true);
  });
  it('not if read, already reminded, or nothing came in', () => {
    expect(needsUnreadReminder({ lastIncomingAt: t(0), lastReadAt: t(5), lastRemindedAt: null, now: t(20) })).toBe(false);
    expect(needsUnreadReminder({ lastIncomingAt: t(0), lastReadAt: null, lastRemindedAt: t(10), now: t(30) })).toBe(false);
    expect(needsUnreadReminder({ lastIncomingAt: null, lastReadAt: null, lastRemindedAt: null, now: t(30) })).toBe(false);
  });
  it('a newer message after a reminder can be reminded again', () => {
    expect(needsUnreadReminder({ lastIncomingAt: t(20), lastReadAt: null, lastRemindedAt: t(10), now: t(31) })).toBe(true);
  });
});
