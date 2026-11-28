import { Injectable } from '@nestjs/common';
import type { Decision, ReviewQueue, SchoolMemberRole, SchoolReview, SchoolVerificationStatus } from '@r2t/contracts';
import { createEvent, EventBus } from '../../core/events/event-bus';
import { Clock } from '../../core/time/clock';
import { MediaFacade } from '../media';
import { SchoolsRepository } from './infrastructure/schools.repository';

/** Public facts about a school, safe to show anyone (no address, phone or CAC number). */
export interface PublicSchoolSummary {
  id: string;
  name: string;
  slug: string;
  verificationStatus: SchoolVerificationStatus;
}

/** What other modules (jobs, applications, billing) may ask about schools. */
export interface SchoolSummary {
  id: string;
  name: string;
  verificationStatus: SchoolVerificationStatus;
}

@Injectable()
export class SchoolsFacade {
  constructor(
    private readonly schools: SchoolsRepository,
    private readonly media: MediaFacade,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  // ---- Verification review (called by the verification module's admin screens) ----

  /** Schools waiting for a CAC review, oldest request first. */
  async pendingVerification(): Promise<ReviewQueue['schools']> {
    return (await this.schools.listPendingVerification()).map((s) => ({
      id: s.id, name: s.name, lga: s.lga, cacNumber: s.cacNumber, hasCacDocument: s.cacDocumentAssetId !== null,
      requestedAt: s.verificationRequestedAt?.toISOString() ?? null,
    }));
  }

  /** What a reviewer needs to check a school against the CAC register. Includes a 10-minute link to the certificate. */
  async reviewView(schoolId: string): Promise<SchoolReview | null> {
    const s = await this.schools.findById(schoolId);
    if (!s) return null;
    const doc = (await this.media.resolve([s.cacDocumentAssetId])).get(s.cacDocumentAssetId ?? '');
    return {
      id: s.id, name: s.name, addressLine: s.addressLine, lga: s.lga, cacNumber: s.cacNumber,
      cacDocumentUrl: doc?.url ?? null, verificationStatus: s.verificationStatus,
    };
  }

  /** Approve or reject a pending school. Returns false if it isn't awaiting review. */
  async decideVerification(schoolId: string, d: Decision, adminId: string): Promise<boolean> {
    const ok = await this.schools.decideVerification(
      schoolId, d.decision === 'APPROVE' ? 'VERIFIED' : 'REJECTED', d.decision === 'REJECT' ? d.reason : null, adminId, this.clock.now(),
    );
    if (ok) await this.events.publish(createEvent('schools.verification_decided', { schoolId, decision: d.decision, reason: d.decision === 'REJECT' ? d.reason : null }));
    return ok;
  }

  /** The user's role in a school, or null if they aren't a member. */
  async roleOf(userId: string, schoolId: string): Promise<SchoolMemberRole | null> {
    return (await this.schools.findMembership(userId, schoolId))?.role ?? null;
  }

  async summaryFor(userId: string, schoolId: string): Promise<SchoolSummary | null> {
    const m = await this.schools.findMembership(userId, schoolId);
    return m ? { id: m.school.id, name: m.school.name, verificationStatus: m.school.verificationStatus } : null;
  }

  /** Everyone on a school's team (for alerts about its jobs and verification). */
  async teamMemberIds(schoolId: string): Promise<string[]> {
    return this.schools.memberIds(schoolId);
  }

  /** The school's owners (moderation suspends these when a school is suspended). */
  async ownerIds(schoolId: string): Promise<string[]> {
    return this.schools.memberIds(schoolId, 'OWNER');
  }

  /** Schools this user is a team member of. */
  async schoolIdsOf(userId: string): Promise<string[]> {
    return (await this.schools.listForUser(userId)).map((m) => m.school.id);
  }

  /** Public summaries keyed by school ID (e.g. for job listings). Unknown IDs are absent. */
  async publicSummaries(ids: readonly string[]): Promise<Map<string, PublicSchoolSummary>> {
    const rows = await this.schools.findPublicByIds([...new Set(ids)]);
    return new Map(rows.map((r) => [r.id, r]));
  }
}
