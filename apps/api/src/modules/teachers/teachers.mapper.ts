import { computeProfileStrength, strengthInputFromProfile, type ProfileStrengthResult } from '@r2t/domain';
import type { PublicTeacherProfile, SaveTeacherProfile, StateCode, TeacherProfile } from '@r2t/contracts';
import type { ProfileFileUrls, TeacherProfileRecord } from './teachers.types';

const undef = <T>(v: T | null): T | undefined => (v === null ? undefined : v);
const noFiles: ProfileFileUrls = { get: () => undefined };

/** Back to the editable shape (what the form shows). */
export function toEditable(r: TeacherProfileRecord): SaveTeacherProfile {
  return {
    fullName: r.fullName,
    headline: undef(r.headline),
    bio: undef(r.bio),
    educationLevel: undef(r.educationLevel),
    yearsExperience: undef(r.yearsExperience),
    location: r.stateCode && r.lga ? { stateCode: r.stateCode as StateCode, lga: r.lga } : undefined,
    maxCommuteKm: undef(r.maxCommuteKm),
    salary: r.salaryMinKobo !== null && r.salaryMaxKobo !== null ? { minKobo: r.salaryMinKobo, maxKobo: r.salaryMaxKobo } : undefined,
    subjects: r.subjects,
    curricula: r.curricula,
    availability: r.availability,
    videoEmbedUrl: undef(r.videoEmbedUrl),
    isPublic: r.isPublic,
  };
}

/** Strength from the editable fields plus the uploaded files the record points at. */
export function strengthOf(
  editable: SaveTeacherProfile,
  files: Pick<TeacherProfileRecord, 'photoAssetId' | 'videoAssetId' | 'portfolio'> & { verifiedCheckCount?: number },
): ProfileStrengthResult {
  return computeProfileStrength(
    strengthInputFromProfile(editable, {
      hasPhoto: Boolean(files.photoAssetId),
      hasVideoFile: Boolean(files.videoAssetId),
      portfolioCount: files.portfolio.length,
      verifiedCheckCount: files.verifiedCheckCount ?? 0,
    }),
  );
}

export function toOwnerView(r: TeacherProfileRecord, files: ProfileFileUrls = noFiles): TeacherProfile {
  const editable = toEditable(r);
  return {
    ...editable,
    slug: r.slug,
    photoUrl: (r.photoAssetId && files.get(r.photoAssetId)?.url) || null,
    videoUrl: (r.videoAssetId && files.get(r.videoAssetId)?.url) || null,
    portfolio: r.portfolio.flatMap((p) => {
      const f = files.get(p.assetId);
      return f ? [{ id: p.id, type: p.type, title: p.title, url: f.url, mime: f.mime }] : [];
    }),
    badgeTier: r.badgeTier,
    strength: strengthOf(editable, r),
    hiddenByModeration: Boolean(r.hiddenByModerationAt),
    updatedAt: r.updatedAt.toISOString(),
  };
}

/** Public view: deliberately excludes salary, commute, availability, exact location and portfolio. */
export function toPublicView(r: TeacherProfileRecord, files: ProfileFileUrls = noFiles): PublicTeacherProfile {
  return {
    slug: r.slug,
    fullName: r.fullName,
    headline: r.headline,
    bio: r.bio,
    educationLevel: r.educationLevel,
    yearsExperience: r.yearsExperience,
    area: r.stateCode && r.lga ? { stateCode: r.stateCode as StateCode, lga: r.lga } : null,
    subjects: r.subjects,
    curricula: r.curricula,
    photoUrl: (r.photoAssetId && files.get(r.photoAssetId)?.url) || null,
    videoUrl: (r.videoAssetId && files.get(r.videoAssetId)?.url) || null,
    videoEmbedUrl: r.videoEmbedUrl,
    badgeTier: r.badgeTier,
  };
}
