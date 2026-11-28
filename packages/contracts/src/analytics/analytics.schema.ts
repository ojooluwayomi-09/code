import { z } from 'zod';
import { defineRoute } from '../common/route';

export const ViewTargetSchema = z.enum(['TEACHER', 'JOB']);
export type ViewTarget = z.infer<typeof ViewTargetSchema>;

/**
 * Recorded by the web server when a public page is shown. Counted at most once per viewer per day.
 * `visitorKey` is a one-way hash the web server makes for signed-out visitors (no IP is stored).
 */
export const RecordViewSchema = z.object({
  target: ViewTargetSchema,
  slug: z.string().min(1).max(120),
  visitorKey: z.string().regex(/^[a-f0-9]{16,64}$/),
});
export type RecordView = z.infer<typeof RecordViewSchema>;

export const TeacherViewStatsSchema = z.object({
  last7Days: z.number().int(),
  last30Days: z.number().int(),
  /** Different schools whose team viewed the profile in the last 30 days. */
  schoolsLast30Days: z.number().int(),
});
export type TeacherViewStats = z.infer<typeof TeacherViewStatsSchema>;

export const JobViewStatsSchema = z.object({
  /** Per job ID. */
  stats: z.record(z.string(), z.object({ last7Days: z.number().int(), total: z.number().int() })),
});
export type JobViewStats = z.infer<typeof JobViewStatsSchema>;

export const analyticsRoutes = {
  recordView: defineRoute({ method: 'POST', path: '/analytics/views', body: RecordViewSchema, response: z.object({ ok: z.literal(true) }), auth: 'public' }),
  myProfileViews: defineRoute({ method: 'GET', path: '/analytics/teachers/me', response: TeacherViewStatsSchema, auth: 'session' }),
  schoolJobViews: defineRoute({ method: 'GET', path: '/schools/:schoolId/job-views', response: JobViewStatsSchema, auth: 'session' }),
};
