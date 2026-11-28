import { isAcceptingApplications } from '@r2t/domain';
import type { Job, PublicJob, StateCode } from '@r2t/contracts';
import type { PublicSchoolSummary } from '../schools';
import type { JobRecord } from './jobs.types';

const undef = <T>(v: T | null): T | undefined => (v === null ? undefined : v);

export function toJobView(r: JobRecord): Job {
  return {
    id: r.id,
    schoolId: r.schoolId,
    slug: r.slug,
    title: r.title,
    subjectCode: r.subjectCode,
    levels: r.levels,
    curricula: r.curricula,
    employmentType: r.employmentType,
    salary: { minKobo: r.salaryMinKobo, maxKobo: r.salaryMaxKobo },
    description: r.description,
    requirements: undef(r.requirements),
    minYearsExperience: undef(r.minYearsExperience),
    location: { stateCode: r.stateCode as StateCode, lga: r.lga },
    startDate: undef(r.startDate),
    closesAt: undef(r.closesAt),
    status: r.status,
    postedAt: r.postedAt?.toISOString() ?? null,
    hiddenByModeration: Boolean(r.hiddenByModerationAt),
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** Public view: never the school's street address, phone or who posted it. */
export function toPublicJobView(r: JobRecord & { postedAt: Date }, school: PublicSchoolSummary, today: string): PublicJob {
  return {
    slug: r.slug,
    title: r.title,
    subjectCode: r.subjectCode,
    levels: r.levels,
    curricula: r.curricula,
    employmentType: r.employmentType,
    salary: { minKobo: r.salaryMinKobo, maxKobo: r.salaryMaxKobo },
    description: r.description,
    requirements: r.requirements,
    minYearsExperience: r.minYearsExperience,
    area: { stateCode: r.stateCode as StateCode, lga: r.lga },
    startDate: r.startDate,
    closesAt: r.closesAt,
    postedAt: r.postedAt.toISOString(),
    acceptingApplications: isAcceptingApplications(r.status, r.closesAt, today),
    school: { name: school.name, slug: school.slug, verified: school.verificationStatus === 'VERIFIED', verificationStatus: school.verificationStatus },
  };
}
