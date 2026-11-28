import { Injectable } from '@nestjs/common';
import type { ApplicationStatus } from '@r2t/contracts';
import { ApplicationsRepository } from './infrastructure/applications.repository';

/** What other modules (matching, analytics) may ask about applications. */
@Injectable()
export class ApplicationsFacade {
  constructor(private readonly applications: ApplicationsRepository) {}

  /** The parties and current status of an application (for messaging). */
  async parties(applicationId: string): Promise<{ id: string; jobId: string; schoolId: string; teacherId: string; status: ApplicationStatus } | null> {
    const a = await this.applications.findById(applicationId);
    return a ? { id: a.id, jobId: a.jobId, schoolId: a.schoolId, teacherId: a.teacherId, status: a.status } : null;
  }

  /** Current status of several applications, keyed by ID. */
  async statuses(applicationIds: readonly string[]): Promise<Map<string, ApplicationStatus>> {
    const rows = await Promise.all([...new Set(applicationIds)].map((id) => this.applications.findById(id)));
    return new Map(rows.filter((a) => a !== null).map((a) => [a!.id, a!.status]));
  }

  /** Jobs this teacher has applied to (any status). */
  async appliedJobIds(teacherId: string): Promise<Set<string>> {
    return new Set(await this.applications.jobIdsForTeacher(teacherId));
  }

  /** Teachers who have applied to this job (any status). */
  async applicantIds(jobId: string): Promise<Set<string>> {
    return new Set(await this.applications.teacherIdsForJob(jobId));
  }
}
