import { Injectable } from '@nestjs/common';
import { rankMatches, scoreMatch } from '@r2t/domain';
import { ApplicationsFacade } from '../applications';
import { JobsFacade } from '../jobs';
import { TeachersFacade } from '../teachers';
import { MATCHING_CONFIG } from './matching.config';

/** What other modules (notifications) may ask matching. */
@Injectable()
export class MatchingFacade {
  constructor(private readonly jobs: JobsFacade, private readonly teachers: TeachersFacade, private readonly applications: ApplicationsFacade) {}

  /** Teachers (public profiles) who fit a job and haven't applied, best first, capped. For "new job near you" alerts. */
  async teacherIdsForJob(jobId: string, limit = MATCHING_CONFIG.newJobAlertLimit): Promise<string[]> {
    const job = await this.jobs.matchInputs(jobId);
    if (!job) return [];
    const [pool, applied] = await Promise.all([this.teachers.discoverable(job.subjectCode), this.applications.applicantIds(jobId)]);
    return rankMatches(pool.filter((t) => !applied.has(t.userId)).map((t) => ({ item: t.userId, result: scoreMatch(job, t.match) })))
      .slice(0, limit)
      .map((r) => r.item);
  }
}
