import { z } from 'zod';
import { defineRoute } from '../common/route';

export const InterviewModeSchema = z.enum(['IN_PERSON', 'VIDEO', 'PHONE']);
export type InterviewMode = z.infer<typeof InterviewModeSchema>;
export const INTERVIEW_MODE_LABELS: Record<InterviewMode, string> = { IN_PERSON: 'In person', VIDEO: 'Video call', PHONE: 'Phone call' };

export const InterviewStatusSchema = z.enum(['PROPOSED', 'BOOKED', 'CANCELLED']);
export type InterviewStatus = z.infer<typeof InterviewStatusSchema>;

/** A start time with offset, e.g. 2027-01-12T10:00:00+01:00 (Lagos). */
const StartTime = z.string().datetime({ offset: true });

export const ProposeInterviewSchema = z.object({
  mode: InterviewModeSchema,
  durationMinutes: z.number().int().min(15).max(240),
  /** 1–5 options for the teacher to choose from. */
  slots: z.array(StartTime).min(1, 'Add at least one time').max(5, 'Offer at most 5 times'),
  /** Address (in person) or meeting link (video). Not needed for phone calls. */
  location: z.string().trim().max(300).optional(),
  notes: z.string().trim().max(1000).optional(),
}).refine((p) => p.mode === 'PHONE' || (p.location?.length ?? 0) >= 3, {
  message: 'Add the address or meeting link', path: ['location'],
});
export type ProposeInterview = z.infer<typeof ProposeInterviewSchema>;

export const BookInterviewSchema = z.object({ slotId: z.string().uuid() });
export const CancelInterviewSchema = z.object({ reason: z.string().trim().max(300).optional() });

export const InterviewSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  status: InterviewStatusSchema,
  mode: InterviewModeSchema,
  durationMinutes: z.number().int(),
  location: z.string().nullable(),
  notes: z.string().nullable(),
  slots: z.array(z.object({ id: z.string(), startsAt: z.string().datetime() })),
  /** Set once the teacher has picked. */
  bookedStartsAt: z.string().datetime().nullable(),
  cancelledBy: z.enum(['TEACHER', 'SCHOOL']).nullable(),
  cancelReason: z.string().nullable(),
  /** What the viewer may do now. */
  canBook: z.boolean(),
  canCancel: z.boolean(),
  canPropose: z.boolean(),
});
export type Interview = z.infer<typeof InterviewSchema>;

/** For dashboards: booked interviews still to come. */
export const UpcomingInterviewSchema = z.object({
  id: z.string(),
  applicationId: z.string(),
  startsAt: z.string().datetime(),
  mode: InterviewModeSchema,
  location: z.string().nullable(),
  jobTitle: z.string(),
  /** The school (for a teacher) or the teacher (for a school). */
  withName: z.string(),
});
export type UpcomingInterview = z.infer<typeof UpcomingInterviewSchema>;

export const interviewRoutes = {
  /** The application's current interview (either side); `interview` is null if none yet. */
  forApplication: defineRoute({ method: 'GET', path: '/applications/:applicationId/interview', response: z.object({ interview: InterviewSchema.nullable(), canPropose: z.boolean() }), auth: 'session' }),
  /** School team: offer times (replaces earlier unbooked times). Application must be at the interview stage. */
  propose: defineRoute({ method: 'POST', path: '/applications/:applicationId/interview', body: ProposeInterviewSchema, response: InterviewSchema, auth: 'session' }),
  /** Teacher: pick one of the offered times. */
  book: defineRoute({ method: 'POST', path: '/interviews/:interviewId/book', body: BookInterviewSchema, response: InterviewSchema, auth: 'session' }),
  cancel: defineRoute({ method: 'POST', path: '/interviews/:interviewId/cancel', body: CancelInterviewSchema, response: InterviewSchema, auth: 'session' }),
  upcoming: defineRoute({ method: 'GET', path: '/interviews/upcoming', response: z.object({ items: z.array(UpcomingInterviewSchema) }), auth: 'session' }),
};

/** "Add to calendar" file (text/calendar), opened as a normal link. */
export const interviewCalendarPath = (interviewId: string) => `/api/v1/interviews/${interviewId}/calendar.ics`;
