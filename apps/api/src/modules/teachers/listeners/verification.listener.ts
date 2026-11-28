import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { TeacherChecksChangedV1 } from '@r2t/contracts';
import { computeBadgeTier } from '@r2t/domain';
import { TeacherProfilesRepository } from '../infrastructure/teacher-profiles.repository';
import { strengthOf, toEditable } from '../teachers.mapper';

/**
 * Keeps the badge and profile strength in step with verification decisions.
 * Idempotent: it recomputes from the full list of verified checks in the event.
 * Ratings and reports join the badge rule in Phase 4.
 */
@Injectable()
export class VerificationListener {
  constructor(private readonly profiles: TeacherProfilesRepository) {}

  @OnEvent('verification.teacher_checks_changed', { promisify: true, suppressErrors: false })
  async onChecksChanged(event: TeacherChecksChangedV1): Promise<void> {
    const { teacherId, verifiedTypes } = event.payload;
    const profile = await this.profiles.findByUserId(teacherId);
    if (!profile) return;
    const badgeTier = computeBadgeTier({
      checks: verifiedTypes.map((type) => ({ type, status: 'VERIFIED' as const })),
      ratingCount: 0, ratingAverage: 0, upheldReports: 0,
    });
    const verifiedCheckCount = verifiedTypes.length;
    const strengthPercent = strengthOf(toEditable(profile), { ...profile, verifiedCheckCount }).percent;
    await this.profiles.setVerification(teacherId, { badgeTier, verifiedCheckCount, strengthPercent });
  }
}
