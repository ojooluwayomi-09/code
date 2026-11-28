import type { InterviewMode, InterviewStatus } from '@r2t/contracts';

export type Side = 'TEACHER' | 'SCHOOL';

export interface InterviewRecord {
  id: string;
  applicationId: string;
  jobId: string;
  schoolId: string;
  teacherId: string;
  status: InterviewStatus;
  mode: InterviewMode;
  durationMinutes: number;
  location: string | null;
  notes: string | null;
  bookedSlotId: string | null;
  bookedStartsAt: Date | null;
  cancelledBy: Side | null;
  cancelReason: string | null;
  reminded24hAt: Date | null;
  reminded1hAt: Date | null;
  slots: { id: string; startsAt: Date }[];
}
