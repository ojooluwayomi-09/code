import { Injectable } from '@nestjs/common';
import type { ApplicationStatus, SystemReason } from '@r2t/contracts';
import type { PipelineActor } from '@r2t/domain';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import type { ApplicationRecord, NoteRecord } from '../applications.types';

const include = {
  events: { orderBy: { at: 'asc' as const }, select: { fromStatus: true, toStatus: true, actor: true, reason: true, at: true } },
  _count: { select: { notes: true } },
};

type Row = Omit<ApplicationRecord, 'timeline' | 'noteCount'> & {
  events: { fromStatus: ApplicationStatus | null; toStatus: ApplicationStatus; actor: PipelineActor; reason: string | null; at: Date }[];
  _count: { notes: number };
};

const toRecord = ({ events, _count, ...a }: Row): ApplicationRecord => ({
  ...a,
  timeline: events.map((e) => ({ from: e.fromStatus, to: e.toStatus, actor: e.actor, reason: e.reason as SystemReason | null, at: e.at })),
  noteCount: _count.notes,
});

const OPEN_STATUSES: ApplicationStatus[] = ['APPLIED', 'VIEWED', 'SHORTLISTED', 'INTERVIEW', 'OFFER'];

/** All writes join the caller's transaction when inside `UnitOfWork.run`. */
@Injectable()
export class ApplicationsRepository {
  constructor(private readonly uow: UnitOfWork) {}

  private get db() {
    return this.uow.db;
  }

  async create(d: { jobId: string; schoolId: string; teacherId: string; coverNote: string | null }): Promise<ApplicationRecord> {
    const row = await this.db.application.create({
      data: { ...d, events: { create: { toStatus: 'APPLIED', actor: 'TEACHER', actorUserId: d.teacherId } } },
      include,
    });
    return toRecord(row as Row);
  }

  async findById(id: string): Promise<ApplicationRecord | null> {
    const row = await this.db.application.findUnique({ where: { id }, include });
    return row ? toRecord(row as Row) : null;
  }

  async exists(jobId: string, teacherId: string): Promise<boolean> {
    return (await this.db.application.count({ where: { jobId, teacherId } })) > 0;
  }

  async jobIdsForTeacher(teacherId: string): Promise<string[]> {
    return (await this.db.application.findMany({ where: { teacherId }, select: { jobId: true } })).map((r) => r.jobId);
  }

  async teacherIdsForJob(jobId: string): Promise<string[]> {
    return (await this.db.application.findMany({ where: { jobId }, select: { teacherId: true } })).map((r) => r.teacherId);
  }

  async listForTeacher(teacherId: string): Promise<ApplicationRecord[]> {
    const rows = await this.db.application.findMany({ where: { teacherId }, include, orderBy: { updatedAt: 'desc' } });
    return rows.map((r) => toRecord(r as Row));
  }

  async listForJob(jobId: string): Promise<ApplicationRecord[]> {
    const rows = await this.db.application.findMany({ where: { jobId }, include, orderBy: { createdAt: 'asc' } });
    return rows.map((r) => toRecord(r as Row));
  }

  /** IDs of applications still in progress for a job (used when the job closes). */
  async openIdsForJob(jobId: string): Promise<string[]> {
    const rows = await this.db.application.findMany({ where: { jobId, status: { in: OPEN_STATUSES } }, select: { id: true } });
    return rows.map((r) => r.id);
  }

  async countsForSchool(schoolId: string): Promise<Record<string, { total: number; unseen: number }>> {
    const rows = await this.db.application.groupBy({ by: ['jobId', 'status'], where: { schoolId }, _count: { _all: true } });
    const out: Record<string, { total: number; unseen: number }> = {};
    for (const r of rows) {
      const c = (out[r.jobId] ??= { total: 0, unseen: 0 });
      c.total += r._count._all;
      if (r.status === 'APPLIED') c.unseen += r._count._all;
    }
    return out;
  }

  /**
   * Moves the application only if it is still in `from` (guards against two people acting at once),
   * and records the move. Returns false if someone else changed it first.
   */
  async move(id: string, from: ApplicationStatus, to: ApplicationStatus, actor: PipelineActor, actorUserId: string | null, reason: SystemReason | null = null): Promise<boolean> {
    const { count } = await this.db.application.updateMany({ where: { id, status: from }, data: { status: to } });
    if (count === 0) return false;
    await this.db.applicationEvent.create({ data: { applicationId: id, fromStatus: from, toStatus: to, actor, actorUserId, reason } });
    return true;
  }

  async addNote(applicationId: string, authorUserId: string, body: string): Promise<void> {
    await this.db.applicationNote.create({ data: { applicationId, authorUserId, body } });
  }

  async listNotes(applicationId: string): Promise<NoteRecord[]> {
    return this.db.applicationNote.findMany({
      where: { applicationId },
      orderBy: { createdAt: 'asc' },
      select: { id: true, authorUserId: true, body: true, createdAt: true },
    });
  }
}
