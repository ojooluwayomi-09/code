import type { Curriculum, EmploymentType, JobStatus, SchoolLevel, SubjectCode } from '@r2t/contracts';

/** Plain record used inside the module. Prisma types never leave the repository. Dates are YYYY-MM-DD. */
export interface JobRecord {
  id: string;
  schoolId: string;
  slug: string;
  title: string;
  subjectCode: SubjectCode;
  levels: SchoolLevel[];
  curricula: Curriculum[];
  employmentType: EmploymentType;
  salaryMinKobo: number;
  salaryMaxKobo: number;
  description: string;
  requirements: string | null;
  minYearsExperience: number | null;
  stateCode: string;
  lga: string;
  startDate: string | null;
  closesAt: string | null;
  status: JobStatus;
  postedAt: Date | null;
  /** Hidden by the review team (moderation): off the board, its page and matching. */
  hiddenByModerationAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
