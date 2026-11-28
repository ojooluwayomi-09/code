import { Injectable } from '@nestjs/common';
import { MAX_PORTFOLIO_ITEMS, type AddPortfolioItem, type TeacherProfile } from '@r2t/contracts';
import { MediaFacade } from '../../media';
import { TeacherProfilesRepository } from '../infrastructure/teacher-profiles.repository';
import { portfolioFull, portfolioItemNotFound, profileNotFound } from '../teachers.errors';
import type { TeacherProfileRecord } from '../teachers.types';
import { ProfileViews, recomputedStrength } from './profile.use-cases';

/** Shared steps: load the profile (files need one first) and return the refreshed view. */
@Injectable()
abstract class ProfileFileUseCase {
  constructor(
    protected readonly profiles: TeacherProfilesRepository,
    protected readonly media: MediaFacade,
    protected readonly views: ProfileViews,
  ) {}

  protected async load(userId: string): Promise<TeacherProfileRecord> {
    const r = await this.profiles.findByUserId(userId);
    if (!r) throw profileNotFound();
    return r;
  }

  protected async refreshed(userId: string): Promise<TeacherProfile> {
    const r = await this.load(userId);
    const percent = recomputedStrength(r);
    if (percent !== r.strengthPercent) await this.profiles.setStrength(userId, percent);
    return this.views.owner({ ...r, strengthPercent: percent });
  }
}

/** Set or remove the profile photo / intro video file. The old file is deleted. */
@Injectable()
export class SetProfileMediaUseCase extends ProfileFileUseCase {
  async execute(userId: string, which: 'photo' | 'video', assetId: string | null): Promise<TeacherProfile> {
    const r = await this.load(userId);
    const field = which === 'photo' ? 'photoAssetId' : 'videoAssetId';
    if (assetId) await this.media.requireUsable(assetId, userId, which === 'photo' ? 'PROFILE_PHOTO' : 'INTRO_VIDEO');
    const previous = r[field];
    if (previous !== assetId) {
      await this.profiles.setAsset(userId, field, assetId);
      await this.media.release(previous);
    }
    return this.refreshed(userId);
  }
}

@Injectable()
export class AddPortfolioItemUseCase extends ProfileFileUseCase {
  async execute(userId: string, input: AddPortfolioItem): Promise<TeacherProfile> {
    const r = await this.load(userId);
    if (r.portfolio.length >= MAX_PORTFOLIO_ITEMS) throw portfolioFull();
    await this.media.requireUsable(input.assetId, userId, 'PORTFOLIO_FILE');
    await this.profiles.addPortfolioItem(userId, input);
    return this.refreshed(userId);
  }
}

@Injectable()
export class RemovePortfolioItemUseCase extends ProfileFileUseCase {
  async execute(userId: string, itemId: string): Promise<TeacherProfile> {
    await this.load(userId);
    const assetId = await this.profiles.removePortfolioItem(userId, itemId);
    if (!assetId) throw portfolioItemNotFound();
    await this.media.release(assetId);
    return this.refreshed(userId);
  }
}
