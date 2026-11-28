/** Inputs the strength meter looks at. Plain data — no DB types. */
export interface ProfileStrengthInput {
  hasPhoto: boolean;
  hasBio: boolean;
  subjectCount: number;
  curriculumCount: number;
  hasSalaryAndCommute: boolean;
  hasAvailability: boolean;
  hasVideoIntro: boolean;
  portfolioCount: number;
  verifiedCheckCount: number;
}

interface ChecklistItem {
  key: string;
  points: number;
  done: (p: ProfileStrengthInput) => boolean;
  /** Shown to the teacher as the next best action. */
  prompt: string;
}

/** Weights sum to 100. Change weights here only; bump the version when you do. */
export const PROFILE_STRENGTH_CHECKLIST_V1: readonly ChecklistItem[] = [
  { key: 'video', points: 15, done: (p) => p.hasVideoIntro, prompt: 'Add a video intro to rank higher in school searches' },
  { key: 'subjects', points: 15, done: (p) => p.subjectCount > 0, prompt: 'Add the subjects you teach' },
  { key: 'photo', points: 10, done: (p) => p.hasPhoto, prompt: 'Add a profile photo' },
  { key: 'bio', points: 10, done: (p) => p.hasBio, prompt: 'Write a short bio' },
  { key: 'curricula', points: 10, done: (p) => p.curriculumCount > 0, prompt: 'Add the curricula you have taught' },
  { key: 'salary_commute', points: 10, done: (p) => p.hasSalaryAndCommute, prompt: 'Set your salary range and commute distance' },
  { key: 'availability', points: 10, done: (p) => p.hasAvailability, prompt: 'Set your weekly availability' },
  { key: 'portfolio', points: 10, done: (p) => p.portfolioCount > 0, prompt: 'Upload a lesson plan or past results' },
  { key: 'verification', points: 10, done: (p) => p.verifiedCheckCount > 0, prompt: 'Get verified: upload your TRCN certificate' },
];

export interface ProfileStrengthResult {
  percent: number;
  nextAction: { key: string; prompt: string; points: number } | null;
}

export function computeProfileStrength(
  input: ProfileStrengthInput,
  checklist: readonly ChecklistItem[] = PROFILE_STRENGTH_CHECKLIST_V1,
): ProfileStrengthResult {
  let percent = 0;
  let nextAction: ProfileStrengthResult['nextAction'] = null;
  for (const item of checklist) {
    if (item.done(input)) percent += item.points;
    else if (!nextAction || item.points > nextAction.points) {
      nextAction = { key: item.key, prompt: item.prompt, points: item.points };
    }
  }
  return { percent, nextAction };
}
