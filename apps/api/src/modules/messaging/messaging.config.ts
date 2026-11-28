import type { SchoolMemberRole } from '@r2t/contracts';

export const MESSAGING_CONFIG = {
  /** School team roles that can read and send messages. */
  schoolRoles: ['OWNER', 'ADMIN', 'RECRUITER'] as readonly SchoolMemberRole[],
  /** Messages returned when a conversation is opened (newest last). */
  historyLimit: 200,
  /** How often the unread-reminder check runs. */
  reminderCheckEveryMs: 60_000,
  /** Only conversations active in this window are checked for reminders. */
  reminderLookbackHours: 48,
} as const;
