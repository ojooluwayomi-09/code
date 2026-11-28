import type { ApplicationStatus, SystemReason } from '@r2t/contracts';
import type { PipelineActor } from '@r2t/domain';

export interface TimelineRecord {
  from: ApplicationStatus | null;
  to: ApplicationStatus;
  actor: PipelineActor;
  reason: SystemReason | null;
  at: Date;
}

export interface ApplicationRecord {
  id: string;
  jobId: string;
  schoolId: string;
  teacherId: string;
  status: ApplicationStatus;
  coverNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  timeline: TimelineRecord[];
  noteCount: number;
}

export interface NoteRecord {
  id: string;
  authorUserId: string;
  body: string;
  createdAt: Date;
}
