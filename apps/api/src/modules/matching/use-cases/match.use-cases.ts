import { Injectable } from '@nestjs/common';
import type { JobsForMe, SuggestedTeacher } from '@r2t/contracts';
import { applyBlockers, rankMatches, scoreMatch } from '@r2t/domain';
import { ApplicationsFacade } from '../../applications';
import { JobsFacade } from '../../jobs';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { MATCHING_CONFIG } from '../matching.config';
import { jobNotFound, notAllowed } from '../matching.errors';

/** "Jobs for you": open jobs the teacher fits and hasn't applied to yet, best first. */
@Injectable()
export class JobsForTeacherUseCase {
  constructor(private readonly teachers: TeachersFacade, private readonly jobs: JobsFacade, private readonly applications: ApplicationsFacade) {}

  async execute(teacherId: string): Promise<JobsForMe> {
    const missing = applyBlockers(await this.teachers.applyReadiness(teacherId));
    const me = await this.teachers.matchInputs(teacherId);
    if (missing.length || !me) return { items: [], missing };
    const subjects = [...new Set(me.subjects.map((s) => s.subjectCode))];
    const [open, applied] = await Promise.all([
      Promise.all(subjects.map((s) => this.jobs.openForMatching(s))).then((lists) => lists.flat()),
      this.applications.appliedJobIds(teacherId),
    ]);
    const ranked = rankMatches(open.filter((j) => !applied.has(j.id)).map((j) => ({ item: j, result: scoreMatch(j.match, me) })));
    return {
      items: ranked.slice(0, MATCHING_CONFIG.maxResults).map((r) => ({ job: r.item.publicJob, score: r.score, reasons: r.reasons })),
      missing: [],
    };
  }
}

/**
 * Suggested teachers for a school's job: public profiles that fit, excluding anyone who already applied
 * (they're in the candidate list). Schools see a rounded distance only, never an address.
 */
@Injectable()
export class SuggestTeachersUseCase {
  constructor(
    private readonly jobs: JobsFacade,
    private readonly schools: SchoolsFacade,
    private readonly teachers: TeachersFacade,
    private readonly applications: ApplicationsFacade,
  ) {}

  async execute(userId: string, jobId: string): Promise<SuggestedTeacher[]> {
    const job = await this.jobs.matchInputs(jobId);
    if (!job) throw jobNotFound();
    const role = await this.schools.roleOf(userId, job.schoolId);
    if (!role) throw jobNotFound();
    if (!MATCHING_CONFIG.schoolRoles.includes(role)) throw notAllowed();
    if (job.status === 'FILLED' || job.status === 'CLOSED') return [];

    const [pool, applied] = await Promise.all([this.teachers.discoverable(job.subjectCode), this.applications.applicantIds(jobId)]);
    return rankMatches(pool.filter((t) => !applied.has(t.userId)).map((t) => ({ item: t, result: scoreMatch(job, t.match) })))
      .slice(0, MATCHING_CONFIG.maxResults)
      .map((r) => ({ teacher: r.item.card, score: r.score, reasons: r.reasons }));
  }
}
