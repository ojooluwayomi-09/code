/** Class levels a teacher teaches / a job is for. */
export const SchoolLevel = {
  CRECHE_NURSERY: 'CRECHE_NURSERY',
  PRIMARY: 'PRIMARY',
  JSS: 'JSS',
  SSS: 'SSS',
} as const;
export type SchoolLevel = (typeof SchoolLevel)[keyof typeof SchoolLevel];

export const SCHOOL_LEVEL_LABELS: Record<SchoolLevel, string> = {
  CRECHE_NURSERY: 'Crèche / Nursery',
  PRIMARY: 'Primary',
  JSS: 'Junior Secondary (JSS)',
  SSS: 'Senior Secondary (SSS)',
};

/** Highest qualification held by a teacher. */
export const EducationLevel = {
  NCE: 'NCE',
  OND: 'OND',
  HND: 'HND',
  BACHELORS: 'BACHELORS',
  PGDE: 'PGDE',
  MASTERS: 'MASTERS',
  PHD: 'PHD',
} as const;
export type EducationLevel = (typeof EducationLevel)[keyof typeof EducationLevel];
