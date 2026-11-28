/**
 * Seed list of subjects. The database is the source of truth at runtime
 * (ops can add subjects); this list seeds it and powers offline UI defaults.
 */
export const SUBJECTS = [
  { code: 'MATHEMATICS', name: 'Mathematics' },
  { code: 'FURTHER_MATHEMATICS', name: 'Further Mathematics' },
  { code: 'ENGLISH', name: 'English Language' },
  { code: 'LITERATURE', name: 'Literature in English' },
  { code: 'PHYSICS', name: 'Physics' },
  { code: 'CHEMISTRY', name: 'Chemistry' },
  { code: 'BIOLOGY', name: 'Biology' },
  { code: 'BASIC_SCIENCE', name: 'Basic Science' },
  { code: 'BASIC_TECHNOLOGY', name: 'Basic Technology' },
  { code: 'COMPUTER_STUDIES', name: 'Computer Studies / ICT' },
  { code: 'CODING_ROBOTICS', name: 'Coding & Robotics' },
  { code: 'ECONOMICS', name: 'Economics' },
  { code: 'COMMERCE', name: 'Commerce' },
  { code: 'ACCOUNTING', name: 'Financial Accounting' },
  { code: 'GOVERNMENT', name: 'Government' },
  { code: 'GEOGRAPHY', name: 'Geography' },
  { code: 'HISTORY', name: 'History' },
  { code: 'CIVIC_EDUCATION', name: 'Civic Education' },
  { code: 'SOCIAL_STUDIES', name: 'Social Studies' },
  { code: 'AGRICULTURAL_SCIENCE', name: 'Agricultural Science' },
  { code: 'CRS', name: 'Christian Religious Studies' },
  { code: 'IRS', name: 'Islamic Religious Studies' },
  { code: 'YORUBA', name: 'Yoruba' },
  { code: 'IGBO', name: 'Igbo' },
  { code: 'HAUSA', name: 'Hausa' },
  { code: 'FRENCH', name: 'French' },
  { code: 'FINE_ARTS', name: 'Fine / Creative Arts' },
  { code: 'MUSIC', name: 'Music' },
  { code: 'PHYSICAL_EDUCATION', name: 'Physical & Health Education' },
  { code: 'HOME_ECONOMICS', name: 'Home Economics' },
  { code: 'EARLY_YEARS', name: 'Early Years (all subjects)' },
  { code: 'PRIMARY_GENERAL', name: 'Primary Class Teacher (all subjects)' },
] as const;
export type SubjectCode = (typeof SUBJECTS)[number]['code'];
