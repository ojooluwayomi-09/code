import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { RequestSchoolVerification, SaveSchool, School, SchoolMemberRole } from '@r2t/contracts';
import { slugify } from '@r2t/domain';
import { createEvent, EventBus } from '../../../core/events/event-bus';
import { Clock } from '../../../core/time/clock';
import { MediaFacade } from '../../media';
import { SchoolsRepository } from '../infrastructure/schools.repository';
import { SCHOOL_PERMISSIONS } from '../schools.config';
import { notAllowedForSchool, schoolNotFound, verificationAlreadyRequested } from '../schools.errors';
import { toSchoolView } from '../schools.mapper';
import type { MembershipRecord } from '../schools.types';

/** Resource check shared by every school action: is this user a member with one of these roles? */
async function requireRole(repo: SchoolsRepository, userId: string, schoolId: string, roles: readonly SchoolMemberRole[]): Promise<MembershipRecord> {
  const membership = await repo.findMembership(userId, schoolId);
  if (!membership) throw schoolNotFound(); // don't reveal that a school exists to non-members
  if (!roles.includes(membership.role)) throw notAllowedForSchool();
  return membership;
}

@Injectable()
export class ListMySchoolsUseCase {
  constructor(private readonly schools: SchoolsRepository) {}

  async execute(userId: string): Promise<School[]> {
    return (await this.schools.listForUser(userId)).map(toSchoolView);
  }
}

@Injectable()
export class CreateSchoolUseCase {
  constructor(private readonly schools: SchoolsRepository, private readonly events: EventBus) {}

  async execute(userId: string, input: SaveSchool): Promise<School> {
    const slug = await this.uniqueSlug(input.name);
    const school = await this.schools.createWithOwner(userId, slug, input);
    await this.events.publish(createEvent('schools.school_created', { schoolId: school.id, ownerUserId: userId }));
    return toSchoolView({ school, role: 'OWNER' });
  }

  private async uniqueSlug(name: string): Promise<string> {
    const base = slugify(name, 50);
    if (!(await this.schools.slugExists(base))) return base;
    for (let i = 0; i < 5; i++) {
      const candidate = `${base}-${randomBytes(2).toString('hex')}`;
      if (!(await this.schools.slugExists(candidate))) return candidate;
    }
    return `${base}-${randomBytes(6).toString('hex')}`;
  }
}

/** Renaming a verified school sends it back for review, so the badge always matches the CAC record. */
@Injectable()
export class UpdateSchoolUseCase {
  constructor(private readonly schools: SchoolsRepository) {}

  async execute(userId: string, schoolId: string, input: SaveSchool): Promise<School> {
    const { school: current, role } = await requireRole(this.schools, userId, schoolId, SCHOOL_PERMISSIONS.editProfile);
    const renamedWhileVerified = current.verificationStatus === 'VERIFIED' && current.name !== input.name;
    const school = await this.schools.update(schoolId, input, renamedWhileVerified ? 'PENDING' : undefined);
    return toSchoolView({ school, role });
  }
}

@Injectable()
export class RequestSchoolVerificationUseCase {
  constructor(
    private readonly schools: SchoolsRepository,
    private readonly media: MediaFacade,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  async execute(userId: string, schoolId: string, input: RequestSchoolVerification): Promise<School> {
    const { school: current, role } = await requireRole(this.schools, userId, schoolId, SCHOOL_PERMISSIONS.requestVerification);
    if (current.verificationStatus === 'PENDING' || current.verificationStatus === 'VERIFIED') throw verificationAlreadyRequested();
    const cacNumber = input.cacNumber.replace(/\s+/g, '');
    const documentId = input.cacDocumentAssetId ?? null;
    if (documentId) await this.media.requireUsable(documentId, userId, 'SCHOOL_DOCUMENT');
    const school = await this.schools.markVerificationRequested(schoolId, cacNumber, documentId, this.clock.now());
    // A re-request after rejection replaces the earlier certificate.
    if (current.cacDocumentAssetId && current.cacDocumentAssetId !== documentId) await this.media.release(current.cacDocumentAssetId);
    await this.events.publish(createEvent('schools.verification_requested', { schoolId, cacNumber }));
    return toSchoolView({ school, role });
  }
}
