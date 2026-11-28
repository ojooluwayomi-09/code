import type { ApplicationNote, TeacherApplication, TimelineEntry } from '@r2t/contracts';
import { nextStatuses } from '@r2t/domain';
import type { JobSummary } from '../jobs';
import type { ApplicationRecord, NoteRecord } from './applications.types';

export const toTimeline = (r: ApplicationRecord): TimelineEntry[] =>
  r.timeline.map((t) => ({ status: t.to, at: t.at.toISOString(), by: t.actor, reason: t.reason }));

export function toTeacherView(r: ApplicationRecord, job: JobSummary, schoolName: string): TeacherApplication {
  return {
    id: r.id,
    status: r.status,
    coverNote: r.coverNote,
    appliedAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    job: { slug: job.slug, title: job.title, schoolName, lga: job.lga, salary: job.salary },
    timeline: toTimeline(r),
    nextActions: nextStatuses(r.status, 'TEACHER'),
  };
}

export const toNoteView = (n: NoteRecord, viewerId: string): ApplicationNote => ({
  id: n.id, body: n.body, createdAt: n.createdAt.toISOString(), mine: n.authorUserId === viewerId,
});
