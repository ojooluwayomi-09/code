import type { AvailabilitySlot, BadgeTier, Curriculum, EducationLevel, PortfolioItemType, SaveTeacherProfile, TeacherSubject } from '@r2t/contracts';

/** Plain record used inside the module. Prisma types never leave the repository. */
export interface TeacherProfileRecord {
  userId: string;
  slug: string;
  fullName: string;
  headline: string | null;
  bio: string | null;
  educationLevel: EducationLevel | null;
  yearsExperience: number | null;
  stateCode: string | null;
  lga: string | null;
  maxCommuteKm: number | null;
  salaryMinKobo: number | null;
  salaryMaxKobo: number | null;
  curricula: Curriculum[];
  videoEmbedUrl: string | null;
  photoAssetId: string | null;
  videoAssetId: string | null;
  isPublic: boolean;
  /** Hidden by the review team (moderation). */
  hiddenByModerationAt: Date | null;
  strengthPercent: number;
  verifiedCheckCount: number;
  badgeTier: BadgeTier;
  updatedAt: Date;
  subjects: TeacherSubject[];
  availability: AvailabilitySlot[];
  portfolio: PortfolioItemRecord[];
}

export interface PortfolioItemRecord {
  id: string;
  type: PortfolioItemType;
  title: string;
  assetId: string;
}

/** Download URLs for a profile's files, resolved by the media module. */
export interface ProfileFileUrls {
  get(assetId: string): { url: string; mime: string } | undefined;
}

export type SaveProfileData = SaveTeacherProfile & { strengthPercent: number };
