import { Injectable } from '@nestjs/common';
import type { ProposeInterview } from '@r2t/contracts';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import type { InterviewRecord, Side } from '../scheduling.types';

const include = { slots: { orderBy: { startsAt: 'asc' as const }, select: { id: true, startsAt: true } } };

@Injectable()
export class InterviewsRepository {
  constructor(private readonly uow: UnitOfWork) {}

  private get db() {
    return this.uow.db;
  }

  /** The application's current interview (newest). */
  latestFor(applicationId: string): Promise<InterviewRecord | null> {
    return this.db.interview.findFirst({ where: { applicationId }, orderBy: { createdAt: 'desc' }, include }) as Promise<InterviewRecord | null>;
  }

  findById(id: string): Promise<InterviewRecord | null> {
    return this.db.interview.findUnique({ where: { id }, include }) as Promise<InterviewRecord | null>;
  }

  async create(d: { applicationId: string; jobId: string; schoolId: string; teacherId: string; proposedByUserId: string }, p: ProposeInterview): Promise<InterviewRecord> {
    return this.db.interview.create({
      data: { ...d, mode: p.mode, durationMinutes: p.durationMinutes, location: p.location ?? null, notes: p.notes ?? null, slots: { create: p.slots.map((s) => ({ startsAt: new Date(s) })) } },
      include,
    }) as Promise<InterviewRecord>;
  }

  /** New times for a still-unbooked proposal: the old options are replaced. */
  async replaceProposal(id: string, proposedByUserId: string, p: ProposeInterview): Promise<InterviewRecord> {
    await this.db.interviewSlot.deleteMany({ where: { interviewId: id } });
    return this.db.interview.update({
      where: { id },
      data: { proposedByUserId, mode: p.mode, durationMinutes: p.durationMinutes, location: p.location ?? null, notes: p.notes ?? null, slots: { create: p.slots.map((s) => ({ startsAt: new Date(s) })) } },
      include,
    }) as Promise<InterviewRecord>;
  }

  /** Books a slot only if still PROPOSED (two clicks can't double-book). */
  async book(id: string, slotId: string, startsAt: Date): Promise<boolean> {
    const { count } = await this.db.interview.updateMany({ where: { id, status: 'PROPOSED' }, data: { status: 'BOOKED', bookedSlotId: slotId, bookedStartsAt: startsAt } });
    return count === 1;
  }

  async cancel(id: string, by: Side, reason: string | null, at: Date): Promise<boolean> {
    const { count } = await this.db.interview.updateMany({ where: { id, status: { in: ['PROPOSED', 'BOOKED'] } }, data: { status: 'CANCELLED', cancelledBy: by, cancelReason: reason, cancelledAt: at } });
    return count === 1;
  }

  /** Booked interviews starting within the next 24 hours (reminder candidates). */
  bookedStartingBetween(from: Date, to: Date): Promise<InterviewRecord[]> {
    return this.db.interview.findMany({ where: { status: 'BOOKED', bookedStartsAt: { gt: from, lte: to } }, include }) as Promise<InterviewRecord[]>;
  }

  async markReminded(id: string, kind: '24H' | '1H', at: Date): Promise<void> {
    await this.db.interview.update({ where: { id }, data: kind === '24H' ? { reminded24hAt: at } : { reminded1hAt: at } });
  }

  upcomingFor(teacherId: string, schoolIds: string[], now: Date): Promise<InterviewRecord[]> {
    return this.db.interview.findMany({
      where: { status: 'BOOKED', bookedStartsAt: { gt: now }, OR: [{ teacherId }, ...(schoolIds.length ? [{ schoolId: { in: schoolIds } }] : [])] },
      orderBy: { bookedStartsAt: 'asc' }, take: 20, include,
    }) as Promise<InterviewRecord[]>;
  }
}
