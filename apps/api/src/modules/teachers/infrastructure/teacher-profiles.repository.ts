import { Injectable } from '@nestjs/common';
import type { SchoolLevel } from '@r2t/contracts';
import { PrismaService } from '../../../core/database/prisma.service';
import type { PortfolioItemRecord, SaveProfileData, TeacherProfileRecord } from '../teachers.types';

const include = {
  subjects: { orderBy: { subjectCode: 'asc' as const } },
  availability: { orderBy: [{ weekday: 'asc' as const }, { startMin: 'asc' as const }] },
  portfolio: { orderBy: { createdAt: 'asc' as const }, select: { id: true, type: true, title: true, assetId: true } },
};

type Row = Omit<TeacherProfileRecord, 'subjects' | 'availability'> & {
  subjects: { subjectCode: string; levels: SchoolLevel[]; yearsExperience: number | null }[];
  availability: { weekday: number; startMin: number; endMin: number }[];
};

const toRecord = (row: Row): TeacherProfileRecord => ({
  ...row,
  subjects: row.subjects.map((s) => ({
    subjectCode: s.subjectCode,
    levels: s.levels,
    ...(s.yearsExperience === null ? {} : { yearsExperience: s.yearsExperience }),
  })),
  availability: row.availability.map(({ weekday, startMin, endMin }) => ({ weekday, startMin, endMin })),
});

@Injectable()
export class TeacherProfilesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<TeacherProfileRecord | null> {
    const row = await this.prisma.teacherProfile.findUnique({ where: { userId }, include });
    return row ? toRecord(row as Row) : null;
  }

  async findByUserIds(userIds: string[]): Promise<TeacherProfileRecord[]> {
    if (userIds.length === 0) return [];
    const rows = await this.prisma.teacherProfile.findMany({ where: { userId: { in: userIds } }, include });
    return rows.map((r) => toRecord(r as Row));
  }

  /** Public profiles that teach this subject (for matching). */
  async findPublicBySubject(subjectCode: string): Promise<TeacherProfileRecord[]> {
    const rows = await this.prisma.teacherProfile.findMany({ where: { isPublic: true, hiddenByModerationAt: null, subjects: { some: { subjectCode } } }, include });
    return rows.map((r) => toRecord(r as Row));
  }

  async findPublicBySlug(slug: string): Promise<TeacherProfileRecord | null> {
    const row = await this.prisma.teacherProfile.findFirst({ where: { slug, isPublic: true, hiddenByModerationAt: null }, include });
    return row ? toRecord(row as Row) : null;
  }

  /** Attach (or clear) the photo/video file. The caller releases the previous file. */
  async setAsset(userId: string, field: 'photoAssetId' | 'videoAssetId', assetId: string | null): Promise<void> {
    await this.prisma.teacherProfile.update({ where: { userId }, data: { [field]: assetId } });
  }

  async addPortfolioItem(userId: string, d: Omit<PortfolioItemRecord, 'id'>): Promise<void> {
    await this.prisma.portfolioItem.create({ data: { teacherId: userId, ...d } });
  }

  /** Returns the removed item's asset ID, or null if the teacher has no such item. */
  async removePortfolioItem(userId: string, itemId: string): Promise<string | null> {
    const item = await this.prisma.portfolioItem.findFirst({ where: { id: itemId, teacherId: userId }, select: { assetId: true } });
    if (!item) return null;
    await this.prisma.portfolioItem.delete({ where: { id: itemId } });
    return item.assetId;
  }

  /** Badge and verification count come from the verification module's decisions. */
  async setVerification(userId: string, d: { badgeTier: TeacherProfileRecord['badgeTier']; verifiedCheckCount: number; strengthPercent: number }): Promise<void> {
    await this.prisma.teacherProfile.update({ where: { userId }, data: d });
  }

  async setStrength(userId: string, strengthPercent: number): Promise<void> {
    await this.prisma.teacherProfile.update({ where: { userId }, data: { strengthPercent } });
  }

  async findIdBySlug(slug: string): Promise<string | null> {
    return (await this.prisma.teacherProfile.findUnique({ where: { slug }, select: { userId: true } }))?.userId ?? null;
  }

  async slugExists(slug: string): Promise<boolean> {
    return (await this.prisma.teacherProfile.count({ where: { slug } })) > 0;
  }

  /** Create or fully replace the profile, its subjects and availability, atomically. */
  async save(userId: string, slug: string, d: SaveProfileData): Promise<TeacherProfileRecord> {
    const fields = {
      fullName: d.fullName,
      headline: d.headline ?? null,
      bio: d.bio ?? null,
      educationLevel: d.educationLevel ?? null,
      yearsExperience: d.yearsExperience ?? null,
      stateCode: d.location?.stateCode ?? null,
      lga: d.location?.lga ?? null,
      maxCommuteKm: d.maxCommuteKm ?? null,
      salaryMinKobo: d.salary?.minKobo ?? null,
      salaryMaxKobo: d.salary?.maxKobo ?? null,
      curricula: d.curricula,
      videoEmbedUrl: d.videoEmbedUrl ?? null,
      isPublic: d.isPublic,
      strengthPercent: d.strengthPercent,
    };
    await this.prisma.$transaction([
      this.prisma.teacherProfile.upsert({ where: { userId }, create: { userId, slug, ...fields }, update: fields }),
      this.prisma.teacherSubject.deleteMany({ where: { teacherId: userId } }),
      this.prisma.teacherSubject.createMany({
        data: d.subjects.map((s) => ({ teacherId: userId, subjectCode: s.subjectCode, levels: s.levels, yearsExperience: s.yearsExperience ?? null })),
      }),
      this.prisma.availabilitySlot.deleteMany({ where: { teacherId: userId } }),
      this.prisma.availabilitySlot.createMany({ data: d.availability.map((a) => ({ teacherId: userId, ...a })) }),
    ]);
    const saved = await this.findByUserId(userId);
    if (!saved) throw new Error('Profile vanished after save');
    return saved;
  }

  /** Moderation: hide from public pages and matching (a date), or show again (null). False if no profile. */
  async setHiddenByModeration(userId: string, at: Date | null): Promise<boolean> {
    return (await this.prisma.teacherProfile.updateMany({ where: { userId }, data: { hiddenByModerationAt: at } })).count > 0;
  }

  async isHiddenByModeration(userId: string): Promise<boolean> {
    return (await this.prisma.teacherProfile.count({ where: { userId, hiddenByModerationAt: { not: null } } })) > 0;
  }
}
