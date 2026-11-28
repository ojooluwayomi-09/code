import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { PublicTeacherProfile, SaveTeacherProfile, TeacherProfile } from '@r2t/contracts';
import { slugify } from '@r2t/domain';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { MediaFacade } from '../../media';
import { profileNotFound } from '../teachers.errors';
import { strengthOf, toEditable, toOwnerView, toPublicView } from '../teachers.mapper';
import type { TeacherProfileRecord } from '../teachers.types';
import { TeacherProfilesRepository } from '../infrastructure/teacher-profiles.repository';

/** Builds API views of a profile, resolving its uploaded files to URLs. */
@Injectable()
export class ProfileViews {
  constructor(private readonly media: MediaFacade) {}

  private files(r: TeacherProfileRecord) {
    return this.media.resolve([r.photoAssetId, r.videoAssetId, ...r.portfolio.map((p) => p.assetId)]);
  }

  async owner(r: TeacherProfileRecord): Promise<TeacherProfile> {
    return toOwnerView(r, await this.files(r));
  }

  async public(r: TeacherProfileRecord): Promise<PublicTeacherProfile> {
    // Only resolve the public files; portfolio links are private.
    return toPublicView(r, await this.media.resolve([r.photoAssetId, r.videoAssetId]));
  }
}

@Injectable()
export class GetMyProfileUseCase {
  constructor(private readonly profiles: TeacherProfilesRepository, private readonly views: ProfileViews) {}

  async execute(userId: string): Promise<TeacherProfile | null> {
    const record = await this.profiles.findByUserId(userId);
    return record ? this.views.owner(record) : null;
  }
}

/**
 * Create or update the signed-in teacher's profile. The slug (public link) is chosen once,
 * on creation, so shared links never break when a teacher edits their name.
 */
@Injectable()
export class SaveMyProfileUseCase {
  constructor(
    private readonly profiles: TeacherProfilesRepository,
    private readonly views: ProfileViews,
    private readonly events: EventBus,
  ) {}

  async execute(userId: string, input: SaveTeacherProfile): Promise<TeacherProfile> {
    const existing = await this.profiles.findByUserId(userId);
    const slug = existing?.slug ?? (await this.uniqueSlug(input.fullName));
    const strength = strengthOf(input, existing ?? { photoAssetId: null, videoAssetId: null, portfolio: [] });
    const saved = await this.profiles.save(userId, slug, { ...input, strengthPercent: strength.percent });
    await this.events.publish(
      createEvent('teachers.profile_saved', { userId, slug, strengthPercent: strength.percent, isPublic: input.isPublic }),
    );
    return this.views.owner(saved);
  }

  private async uniqueSlug(fullName: string): Promise<string> {
    const base = slugify(fullName);
    for (let i = 0; i < 5; i++) {
      const candidate = `${base}-${randomBytes(3).toString('hex').slice(0, 4)}`;
      if (!(await this.profiles.slugExists(candidate))) return candidate;
    }
    return `${base}-${randomBytes(6).toString('hex')}`;
  }
}

/** Public storefront by slug. Hidden profiles (isPublic = false) look exactly like missing ones. */
@Injectable()
export class GetPublicProfileUseCase {
  constructor(private readonly profiles: TeacherProfilesRepository, private readonly views: ProfileViews) {}

  async execute(slug: string): Promise<PublicTeacherProfile> {
    const record = await this.profiles.findPublicBySlug(slug);
    if (!record) throw profileNotFound();
    return this.views.public(record);
  }
}

/** Recompute the stored strength after files change (photo, video, portfolio count). */
export function recomputedStrength(r: TeacherProfileRecord): number {
  return strengthOf(toEditable(r), r).percent;
}
