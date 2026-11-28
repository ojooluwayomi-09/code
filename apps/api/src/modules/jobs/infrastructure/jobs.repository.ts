import { Injectable } from '@nestjs/common';
import type { JobStatus, PublicJobsQuery, SaveJob, SchoolLevel, SubjectCode } from '@r2t/contracts';
import { UnitOfWork } from '../../../core/database/unit-of-work';
import type { JobRecord } from '../jobs.types';

const toDate = (d: string | undefined) => (d ? new Date(`${d}T00:00:00Z`) : null);
const fromDate = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

type Row = Omit<JobRecord, 'startDate' | 'closesAt' | 'subjectCode'> & { subjectCode: string; startDate: Date | null; closesAt: Date | null };
const toRecord = (r: Row): JobRecord => ({ ...r, subjectCode: r.subjectCode as SubjectCode, startDate: fromDate(r.startDate), closesAt: fromDate(r.closesAt) });

const fieldsFrom = (d: SaveJob) => ({
  title: d.title,
  subjectCode: d.subjectCode,
  levels: d.levels,
  curricula: d.curricula,
  employmentType: d.employmentType,
  salaryMinKobo: d.salary.minKobo,
  salaryMaxKobo: d.salary.maxKobo,
  description: d.description,
  requirements: d.requirements ?? null,
  minYearsExperience: d.minYearsExperience ?? null,
  stateCode: d.location.stateCode,
  lga: d.location.lga,
  startDate: toDate(d.startDate),
  closesAt: toDate(d.closesAt),
});

/** Keyset cursor for the public board: newest first, ties broken by id. */
const encodeCursor = (r: { postedAt: Date | null; id: string }) => Buffer.from(`${r.postedAt!.toISOString()}|${r.id}`).toString('base64url');
function decodeCursor(c: string): { postedAt: Date; id: string } | null {
  const [at, id] = Buffer.from(c, 'base64url').toString().split('|');
  const postedAt = new Date(at ?? '');
  return id && !Number.isNaN(postedAt.getTime()) ? { postedAt, id } : null;
}

@Injectable()
export class JobsRepository {
  constructor(private readonly uow: UnitOfWork) {}

  /** Joins the caller's transaction when inside `UnitOfWork.run`. */
  private get prisma() {
    return this.uow.db;
  }

  async create(schoolId: string, createdByUserId: string, slug: string, d: SaveJob): Promise<JobRecord> {
    return toRecord(await this.prisma.job.create({ data: { schoolId, createdByUserId, slug, ...fieldsFrom(d) } }) as Row);
  }

  async update(id: string, d: SaveJob): Promise<JobRecord> {
    return toRecord(await this.prisma.job.update({ where: { id }, data: fieldsFrom(d) }) as Row);
  }

  async setStatus(id: string, status: JobStatus, postedAt?: Date): Promise<JobRecord> {
    return toRecord(await this.prisma.job.update({ where: { id }, data: { status, ...(postedAt ? { postedAt } : {}) } }) as Row);
  }

  async findById(id: string): Promise<JobRecord | null> {
    const r = await this.prisma.job.findUnique({ where: { id } });
    return r ? toRecord(r as Row) : null;
  }

  /** Published jobs only (drafts are private). */
  async findPublishedBySlug(slug: string): Promise<JobRecord | null> {
    const r = await this.prisma.job.findFirst({ where: { slug, status: { not: 'DRAFT' }, postedAt: { not: null }, hiddenByModerationAt: null } });
    return r ? toRecord(r as Row) : null;
  }

  async findByIds(ids: string[]): Promise<JobRecord[]> {
    if (ids.length === 0) return [];
    return (await this.prisma.job.findMany({ where: { id: { in: ids } } })).map((r) => toRecord(r as Row));
  }

  async listForSchool(schoolId: string): Promise<JobRecord[]> {
    const rows = await this.prisma.job.findMany({ where: { schoolId }, orderBy: [{ updatedAt: 'desc' }] });
    return rows.map((r) => toRecord(r as Row));
  }

  async slugExists(slug: string): Promise<boolean> {
    return (await this.prisma.job.count({ where: { slug } })) > 0;
  }

  /** Every open job still before its closing date (for matching; fine at MVP volume). */
  async allOpen(today: string, subjectCode?: string): Promise<JobRecord[]> {
    const rows = await this.prisma.job.findMany({
      where: { status: 'OPEN', hiddenByModerationAt: null, OR: [{ closesAt: null }, { closesAt: { gte: new Date(`${today}T00:00:00Z`) } }], ...(subjectCode ? { subjectCode } : {}) },
      orderBy: [{ postedAt: 'desc' }],
    });
    return rows.map((r) => toRecord(r as Row));
  }

  /** Open jobs still before their closing date, newest first. */
  async listOpen(q: PublicJobsQuery, today: string): Promise<{ items: JobRecord[]; nextCursor: string | null }> {
    const after = q.cursor ? decodeCursor(q.cursor) : null;
    const rows = await this.prisma.job.findMany({
      where: {
        status: 'OPEN',
        hiddenByModerationAt: null,
        OR: [{ closesAt: null }, { closesAt: { gte: new Date(`${today}T00:00:00Z`) } }],
        ...(q.subjectCode ? { subjectCode: q.subjectCode } : {}),
        ...(q.level ? { levels: { has: q.level } } : {}),
        ...(q.lga ? { lga: q.lga } : {}),
        ...(after ? { AND: [{ OR: [{ postedAt: { lt: after.postedAt } }, { postedAt: after.postedAt, id: { lt: after.id } }] }] } : {}),
      },
      orderBy: [{ postedAt: 'desc' }, { id: 'desc' }],
      take: q.limit + 1,
    });
    const page = rows.slice(0, q.limit).map((r) => toRecord(r as Row));
    return { items: page, nextCursor: rows.length > q.limit ? encodeCursor(page[page.length - 1]!) : null };
  }

  /** Monthly salary midpoints of jobs published since `since`, for pay guidance. */
  async salaryMidpoints(subjectCode: string, level: SchoolLevel, stateCode: string, since: Date): Promise<number[]> {
    const rows = await this.prisma.job.findMany({
      where: { subjectCode, stateCode, levels: { has: level }, status: { not: 'DRAFT' }, postedAt: { gte: since } },
      select: { salaryMinKobo: true, salaryMaxKobo: true },
    });
    return rows.map((r) => Math.round((r.salaryMinKobo + r.salaryMaxKobo) / 2));
  }

  /** Moderation: hide one job (a date) or show it again (null). False if no such job. */
  async setHiddenByModeration(id: string, at: Date | null): Promise<boolean> {
    return (await this.prisma.job.updateMany({ where: { id }, data: { hiddenByModerationAt: at } })).count > 0;
  }

  /** Hide every visible job of a school at once (the school was suspended). Returns how many. */
  async hideAllForSchool(schoolId: string, at: Date): Promise<number> {
    return (await this.prisma.job.updateMany({ where: { schoolId, hiddenByModerationAt: null }, data: { hiddenByModerationAt: at } })).count;
  }

  /** Undo `hideAllForSchool`: shows the jobs hidden at exactly that moment, leaving others hidden. */
  async unhideForSchool(schoolId: string, hiddenAt: Date): Promise<number> {
    return (await this.prisma.job.updateMany({ where: { schoolId, hiddenByModerationAt: hiddenAt }, data: { hiddenByModerationAt: null } })).count;
  }
}
