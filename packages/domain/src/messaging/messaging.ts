import type { ApplicationStatus } from '@r2t/contracts';
import { canSeeContact } from '../application-pipeline';

export const CONTACT_HIDDEN = '[contact hidden until interview]';

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
/** 10+ digits, allowing spaces, dashes, dots, brackets and a leading + between them (e.g. 0803 123 4567, +234-803-123-4567). */
const PHONE = /\+?\d(?:[\s\-().]*\d){9,}/g;

/**
 * Hides phone numbers and email addresses in a message, so contact isn't moved off the platform
 * before the interview stage (ARCHITECTURE §7 "anti-leakage"). Salaries like "₦150,000" are left alone.
 */
export function maskContacts(text: string): { text: string; masked: boolean } {
  let masked = false;
  const hide = () => { masked = true; return CONTACT_HIDDEN; };
  const out = text.replace(EMAIL, hide).replace(PHONE, hide);
  return { text: out, masked };
}

/** Contact details may be shared in chat from the interview stage onward (same rule as the phone number). */
export const shouldMaskContacts = (status: ApplicationStatus): boolean => !canSeeContact(status);

/** Chat goes read-only once the application has ended without a hire. */
export const canSendMessages = (status: ApplicationStatus): boolean => status !== 'REJECTED' && status !== 'WITHDRAWN';

/** Remind someone about an unread message once it has waited this long. */
export const UNREAD_REMINDER_MINUTES = 10;

/**
 * Should this side get an "unread message" alert now?
 * Yes if the other side's latest message is unread, at least UNREAD_REMINDER_MINUTES old,
 * and we haven't already reminded them about it (one reminder per batch of messages).
 */
export function needsUnreadReminder(p: {
  lastIncomingAt: Date | null;
  lastReadAt: Date | null;
  lastRemindedAt: Date | null;
  now: Date;
}): boolean {
  const { lastIncomingAt, lastReadAt, lastRemindedAt, now } = p;
  if (!lastIncomingAt) return false;
  if (lastReadAt && lastReadAt >= lastIncomingAt) return false;
  if (lastRemindedAt && lastRemindedAt >= lastIncomingAt) return false;
  return now.getTime() - lastIncomingAt.getTime() >= UNREAD_REMINDER_MINUTES * 60_000;
}
