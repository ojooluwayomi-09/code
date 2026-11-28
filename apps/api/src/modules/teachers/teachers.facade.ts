import { Injectable } from '@nestjs/common';
import { lgaCentre, type BadgeTier, type CandidateSummary, type StateCode, type TeacherProfile } from '@r2t/contracts';
import type { ApplyReadinessInput, MatchTeacher } from '@r2t/domain';
import { MediaFacade } from '../media';
import { TeacherProfilesRepository } from './infrastructure/teacher-profiles.repository';
import { ProfileViews } from './use-cases/profile.use-cases';
import type { TeacherProfileRecord } from './teachers.types';

/** A teacher as the matcher sees them: scoring inputs plus the card schools are shown. */
export interface MatchableTeacher {
  userId: string;
  match: MatchTeacher;
  card: CandidateSummary['teacher'];
}

const toMatch = (r: TeacherProfileRecord): MatchTeacher => ({
  subjects: r.subjects,
  curricula: r.curricula,
  salary: r.salaryMinKobo !== null && r.salaryMaxKobo !== null ? { minKobo: r.salaryMinKobo, maxKobo: r.salaryMaxKobo } : null,
  maxCommuteKm: r.maxCommuteKm,
  yearsExperience: r.yearsExperience,
  location: r.stateCode && r.lga ? lgaCentre(r.stateCode, r.lga) : null,
  badgeTier: r.badgeTier,
  strengthPercent: r.strengthPercent,
});

/** What other modules (matching, applications, verification) may ask about teachers. */
export interface TeacherSummary {
  userId: string;
  slug: string;
  fullName: string;
  badgeTier: BadgeTier;
  strengthPercent: number;
}

@Injectable()
export class TeachersFacade {
  constructor(private readonly profiles: TeacherProfilesRepository, private readonly views: ProfileViews, private readonly media: MediaFacade) {}

  async getSummary(userId: string): Promise<TeacherSummary | null> {
    const p = await this.profiles.findByUserId(userId);
    return p ? { userId: p.userId, slug: p.slug, fullName: p.fullName, badgeTier: p.badgeTier, strengthPercent: p.strengthPercent } : null;
  }

  /**
   * The teacher behind a profile link, public or not (a school viewing an applicant's hidden profile
   * still counts as interest). Returns only an ID, never profile data.
   */
  async idBySlug(slug: string): Promise<string | null> {
    return this.profiles.findIdBySlug(slug);
  }

  /** Inputs for the "can this teacher apply yet?" rule (packages/domain). */
  async applyReadiness(userId: string): Promise<ApplyReadinessInput> {
    const p = await this.profiles.findByUserId(userId);
    return { hasProfile: Boolean(p), subjectCount: p?.subjects.length ?? 0, hasLocation: Boolean(p?.stateCode && p.lga) };
  }

  /** The signed-in teacher's own matching inputs (null before they have a profile). */
  async matchInputs(userId: string): Promise<MatchTeacher | null> {
    const p = await this.profiles.findByUserId(userId);
    return p ? toMatch(p) : null;
  }

  /**
   * Teachers who could be suggested to a school for a job in this subject. Only PUBLIC profiles:
   * hidden teachers are never shown to schools they didn't apply to.
   */
  async discoverable(subjectCode: string): Promise<MatchableTeacher[]> {
    const rows = await this.profiles.findPublicBySubject(subjectCode);
    const cards = await this.cardsFor(rows);
    return rows.map((r) => ({ userId: r.userId, match: toMatch(r), card: cards.get(r.userId)! }));
  }

  /** Light cards for a school's candidate list, keyed by user ID. Nothing private (no pay, files or contact). */
  async candidateCards(userIds: readonly string[]): Promise<Map<string, CandidateSummary['teacher']>> {
    return this.cardsFor(await this.profiles.findByUserIds([...new Set(userIds)]));
  }

  private async cardsFor(rows: TeacherProfileRecord[]): Promise<Map<string, CandidateSummary['teacher']>> {
    const photos = await this.media.resolve(rows.map((r) => r.photoAssetId));
    return new Map(rows.map((r) => [r.userId, {
      slug: r.slug,
      fullName: r.fullName,
      headline: r.headline,
      photoUrl: (r.photoAssetId && photos.get(r.photoAssetId)?.url) || null,
      badgeTier: r.badgeTier,
      strengthPercent: r.strengthPercent,
      yearsExperience: r.yearsExperience,
      area: r.stateCode && r.lga ? { stateCode: r.stateCode as StateCode, lga: r.lga } : null,
    }]));
  }

  /**
   * The full profile a teacher shares with a school they applied to: pay, commute, availability and
   * portfolio (short-lived links), even if their public page is hidden. Callers must check there IS an application.
   */
  async profileForApplication(userId: string): Promise<TeacherProfile | null> {
    const p = await this.profiles.findByUserId(userId);
    return p ? this.views.owner(p) : null;
  }

  // ---- Moderation (called by the moderation module) ----

  /** Hide the profile from public pages and matching, or show it again. Schools they applied to still see it. */
  setHiddenByModeration(userId: string, hidden: boolean, at: Date): Promise<boolean> {
    return this.profiles.setHiddenByModeration(userId, hidden ? at : null);
  }

  isHiddenByModeration(userId: string): Promise<boolean> {
    return this.profiles.isHiddenByModeration(userId);
  }
}
