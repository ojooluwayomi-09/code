import { Injectable } from '@nestjs/common';
import type { SaveSchool, SchoolMemberRole, SchoolVerificationStatus } from '@r2t/contracts';
import { PrismaService } from '../../../core/database/prisma.service';
import type { MembershipRecord, SchoolRecord } from '../schools.types';

const schoolSelect = {
  id: true, slug: true, name: true, stateCode: true, lga: true, addressLine: true, curricula: true, levels: true,
  phone: true, email: true, website: true, description: true, verificationStatus: true, cacNumber: true, cacDocumentAssetId: true, verificationNote: true, verificationRequestedAt: true, createdAt: true,
} as const;

const fieldsFrom = (d: SaveSchool) => ({
  name: d.name,
  stateCode: d.location.stateCode,
  lga: d.location.lga,
  addressLine: d.addressLine,
  curricula: d.curricula,
  levels: d.levels,
  phone: d.phone ?? null,
  email: d.email ?? null,
  website: d.website ?? null,
  description: d.description ?? null,
});

@Injectable()
export class SchoolsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listForUser(userId: string): Promise<MembershipRecord[]> {
    const rows = await this.prisma.schoolMember.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      select: { role: true, school: { select: schoolSelect } },
    });
    return rows as MembershipRecord[];
  }

  async findMembership(userId: string, schoolId: string): Promise<MembershipRecord | null> {
    const row = await this.prisma.schoolMember.findUnique({
      where: { schoolId_userId: { schoolId, userId } },
      select: { role: true, school: { select: schoolSelect } },
    });
    return (row as MembershipRecord | null) ?? null;
  }

  /** Public facts only (name, slug, verification) for showing who is hiring. */
  findPublicByIds(ids: string[]): Promise<{ id: string; name: string; slug: string; verificationStatus: SchoolVerificationStatus }[]> {
    return ids.length
      ? this.prisma.school.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, slug: true, verificationStatus: true } })
      : Promise.resolve([]);
  }

  async memberIds(schoolId: string, role?: SchoolMemberRole): Promise<string[]> {
    return (await this.prisma.schoolMember.findMany({ where: { schoolId, ...(role ? { role } : {}) }, select: { userId: true } })).map((m) => m.userId);
  }

  async findById(id: string): Promise<SchoolRecord | null> {
    return this.prisma.school.findUnique({ where: { id }, select: schoolSelect }) as Promise<SchoolRecord | null>;
  }

  async listPendingVerification(): Promise<SchoolRecord[]> {
    return this.prisma.school.findMany({
      where: { verificationStatus: 'PENDING' }, orderBy: { verificationRequestedAt: 'asc' }, select: schoolSelect,
    }) as Promise<SchoolRecord[]>;
  }

  /** Records a review decision only if the school is still awaiting one. Returns false otherwise. */
  async decideVerification(id: string, status: 'VERIFIED' | 'REJECTED', note: string | null, adminId: string, at: Date): Promise<boolean> {
    const { count } = await this.prisma.school.updateMany({
      where: { id, verificationStatus: 'PENDING' },
      data: { verificationStatus: status, verificationNote: note, verificationDecidedBy: adminId, verificationDecidedAt: at },
    });
    return count === 1;
  }

  async slugExists(slug: string): Promise<boolean> {
    return (await this.prisma.school.count({ where: { slug } })) > 0;
  }

  /** Creates the school and makes the creator its OWNER, atomically. */
  async createWithOwner(ownerUserId: string, slug: string, d: SaveSchool): Promise<SchoolRecord> {
    return this.prisma.school.create({
      data: { slug, ...fieldsFrom(d), members: { create: { userId: ownerUserId, role: 'OWNER' } } },
      select: schoolSelect,
    }) as Promise<SchoolRecord>;
  }

  async update(schoolId: string, d: SaveSchool, verificationStatus?: SchoolVerificationStatus): Promise<SchoolRecord> {
    return this.prisma.school.update({
      where: { id: schoolId },
      data: { ...fieldsFrom(d), ...(verificationStatus ? { verificationStatus } : {}) },
      select: schoolSelect,
    }) as Promise<SchoolRecord>;
  }

  async markVerificationRequested(schoolId: string, cacNumber: string, cacDocumentAssetId: string | null, at: Date): Promise<SchoolRecord> {
    return this.prisma.school.update({
      where: { id: schoolId },
      data: { cacNumber, cacDocumentAssetId, verificationStatus: 'PENDING', verificationRequestedAt: at },
      select: schoolSelect,
    }) as Promise<SchoolRecord>;
  }
}
