import { Injectable } from '@nestjs/common';
import { isAcceptingApplications } from '@r2t/domain';
import { lgaCentre, type JobStatus, type PublicJob, type SchoolLevel, type SubjectCode } from '@r2t/contracts';
import type { MatchJob } from '@r2t/domain';
import { SchoolsFacade } from '../schools';
import { toPublicJobView } from './jobs.mapper';
import { Clock, watDate } from '../../core/time/clock';
import { JobsRepository } from './infrastructure/jobs.repository';
import type { JobRecord } from './jobs.types';

/** What other modules (applications, matching) may ask about jobs. */
export interface JobSummary {
  id: string;
  schoolId: string;
  slug: string;
  title: string;
  subjectCode: SubjectCode;
  levels: SchoolLevel[];
  lga: string;
  salary: { minKobo: number; maxKobo: number };
  status: JobStatus;
  acceptingApplications: boolean;
  /** Hidden by the review team. */
  hiddenByModeration: boolean;
}

/** An open job as the matcher sees it: scoring inputs plus its public view. */
export interface MatchableJob {
  id: string;
  schoolId: string;
  match: MatchJob;
  publicJob: PublicJob;
}

const toMatch = (j: JobRecord): MatchJob => ({
  subjectCode: j.subjectCode,
  levels: j.levels,
  curricula: j.curricula,
  salary: { minKobo: j.salaryMinKobo, maxKobo: j.salaryMaxKobo },
  minYearsExperience: j.minYearsExperience,
  location: lgaCentre(j.stateCode, j.lga),
});

@Injectable()
export class JobsFacade {
  constructor(private readonly jobs: JobsRepository, private readonly clock: Clock, private readonly schools: SchoolsFacade) {}

  /** Open jobs (optionally one subject), with public views, for matching. */
  async openForMatching(subjectCode?: string): Promise<MatchableJob[]> {
    const today = watDate(this.clock.now());
    const rows = await this.jobs.allOpen(today, subjectCode);
    const schools = await this.schools.publicSummaries(rows.map((r) => r.schoolId));
    return rows.flatMap((j) => {
      const school = schools.get(j.schoolId);
      return school && j.postedAt ? [{ id: j.id, schoolId: j.schoolId, match: toMatch(j), publicJob: toPublicJobView({ ...j, postedAt: j.postedAt }, school, today) }] : [];
    });
  }

  /** IDs of all of a school's jobs (any status). */
  async idsForSchool(schoolId: string): Promise<string[]> {
    return (await this.jobs.listForSchool(schoolId)).map((j) => j.id);
  }

  /** One job's matching inputs (any status), for suggesting teachers. */
  async matchInputs(jobId: string): Promise<(MatchJob & { schoolId: string; status: JobStatus }) | null> {
    const j = await this.jobs.findById(jobId);
    return j ? { ...toMatch(j), schoolId: j.schoolId, status: j.status } : null;
  }

  private toSummary(j: JobRecord, today: string): JobSummary {
    return {
      id: j.id, schoolId: j.schoolId, slug: j.slug, title: j.title, subjectCode: j.subjectCode, levels: j.levels, lga: j.lga,
      salary: { minKobo: j.salaryMinKobo, maxKobo: j.salaryMaxKobo }, status: j.status,
      acceptingApplications: !j.hiddenByModerationAt && isAcceptingApplications(j.status, j.closesAt, today),
      hiddenByModeration: Boolean(j.hiddenByModerationAt),
    };
  }

  async summary(jobId: string): Promise<JobSummary | null> {
    const j = await this.jobs.findById(jobId);
    return j ? this.toSummary(j, watDate(this.clock.now())) : null;
  }

  /** By public link. Drafts are not found. */
  async summaryBySlug(slug: string): Promise<JobSummary | null> {
    const j = await this.jobs.findPublishedBySlug(slug);
    return j ? this.toSummary(j, watDate(this.clock.now())) : null;
  }

  /** Several jobs at once, keyed by ID. Unknown IDs are absent. */
  async summaries(ids: readonly string[]): Promise<Map<string, JobSummary>> {
    const today = watDate(this.clock.now());
    const rows = await this.jobs.findByIds([...new Set(ids)]);
    return new Map(rows.map((j) => [j.id, this.toSummary(j, today)]));
  }

  // ---- Moderation (called by the moderation module) ----

  /** Take a job off the board, its page and matching (no new applications), or show it again. */
  setHiddenByModeration(jobId: string, hidden: boolean, at: Date): Promise<boolean> {
    return this.jobs.setHiddenByModeration(jobId, hidden ? at : null);
  }

  /** Hide all of a school's jobs (school suspended). `at` is needed again to undo it. */
  hideAllForSchool(schoolId: string, at: Date): Promise<number> {
    return this.jobs.hideAllForSchool(schoolId, at);
  }

  unhideForSchool(schoolId: string, hiddenAt: Date): Promise<number> {
    return this.jobs.unhideForSchool(schoolId, hiddenAt);
  }
}
