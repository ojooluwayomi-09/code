import type { SaveTeacherProfile } from '@r2t/contracts';
import type { ProfileStrengthInput } from './strength';

/** Extras that live outside the editable profile (uploads, verification). */
export interface ProfileStrengthExtras {
  hasPhoto?: boolean;
  /** An uploaded intro video file (counts the same as a video link). */
  hasVideoFile?: boolean;
  portfolioCount?: number;
  verifiedCheckCount?: number;
}

/** A bio counts once it says something meaningful. */
export const MIN_BIO_LENGTH = 40;

/**
 * Turns a teacher profile into strength-meter inputs. Used by BOTH the API (stored score)
 * and the web editor (live meter), so the two can never disagree.
 */
export function strengthInputFromProfile(
  p: Pick<SaveTeacherProfile, 'bio' | 'subjects' | 'curricula' | 'salary' | 'maxCommuteKm' | 'availability' | 'videoEmbedUrl'>,
  extras: ProfileStrengthExtras = {},
): ProfileStrengthInput {
  return {
    hasPhoto: extras.hasPhoto ?? false,
    hasBio: (p.bio?.trim().length ?? 0) >= MIN_BIO_LENGTH,
    subjectCount: p.subjects.length,
    curriculumCount: p.curricula.length,
    hasSalaryAndCommute: Boolean(p.salary && p.maxCommuteKm),
    hasAvailability: p.availability.length > 0,
    hasVideoIntro: Boolean(p.videoEmbedUrl) || (extras.hasVideoFile ?? false),
    portfolioCount: extras.portfolioCount ?? 0,
    verifiedCheckCount: extras.verifiedCheckCount ?? 0,
  };
}
