import { CURRICULUM_LABELS, EducationLevel, SCHOOL_LEVEL_LABELS, STATES, SUBJECTS, type Curriculum, type SchoolLevel } from '@r2t/contracts';

const naira = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 });

/** ₦150,000 */
export const formatNaira = (kobo: number): string => naira.format(kobo / 100);

export const subjectName = (code: string): string => SUBJECTS.find((s) => s.code === code)?.name ?? code;
export const stateName = (code: string): string => STATES.find((s) => s.code === code)?.name ?? code;
export const curriculumLabel = (c: Curriculum): string => CURRICULUM_LABELS[c];
export const levelLabel = (l: SchoolLevel): string => SCHOOL_LEVEL_LABELS[l];

export const EDUCATION_LABELS: Record<EducationLevel, string> = {
  NCE: 'NCE', OND: 'OND', HND: 'HND', BACHELORS: "Bachelor's degree", PGDE: 'PGDE', MASTERS: "Master's degree", PHD: 'PhD',
};

const dateFmt = new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });

/** "6 Jan 2027". Accepts an ISO timestamp or a YYYY-MM-DD calendar date (read as a Lagos date). */
export const formatDate = (iso: string): string => dateFmt.format(new Date(iso.length === 10 ? `${iso}T12:00:00+01:00` : iso));
