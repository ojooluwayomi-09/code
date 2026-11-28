import { Injectable } from '@nestjs/common';
import type { ReportTargetType } from '@r2t/contracts';
import { JobsFacade } from '../../jobs';
import { MessagingFacade } from '../../messaging';
import { SchoolsFacade } from '../../schools';
import { TeachersFacade } from '../../teachers';
import { MODERATION_CONFIG } from '../moderation.config';
import { cannotReportSelf, targetNotFound } from '../moderation.errors';
import type { ResolvedTarget } from '../moderation.types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const snippet = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max - 1)}…` : flat;
};

/** Finds the reported thing through its owning module, and refuses reports about yourself. */
@Injectable()
export class ReportTargets {
  constructor(
    private readonly teachers: TeachersFacade,
    private readonly jobs: JobsFacade,
    private readonly schools: SchoolsFacade,
    private readonly messaging: MessagingFacade,
  ) {}

  async resolve(reporterId: string, type: ReportTargetType, target: string): Promise<ResolvedTarget> {
    switch (type) {
      case 'TEACHER': {
        const userId = await this.teachers.idBySlug(target);
        const t = userId ? await this.teachers.getSummary(userId) : null;
        if (!t) throw targetNotFound();
        if (t.userId === reporterId) throw cannotReportSelf();
        return { targetId: t.userId, label: t.fullName, content: null, subjectUserId: t.userId, subjectSchoolId: null };
      }
      case 'JOB': {
        const j = await this.jobs.summaryBySlug(target);
        if (!j) throw targetNotFound();
        if (await this.schools.roleOf(reporterId, j.schoolId)) throw cannotReportSelf();
        const school = (await this.schools.publicSummaries([j.schoolId])).get(j.schoolId);
        return { targetId: j.id, label: school ? `${j.title} at ${school.name}` : j.title, content: null, subjectUserId: null, subjectSchoolId: j.schoolId };
      }
      case 'MESSAGE': {
        const m = UUID.test(target) ? await this.messaging.messageForReport(target, reporterId) : null;
        if (!m) throw targetNotFound();
        // Your own message, or one from your own school team.
        if (m.senderUserId === reporterId || m.viewerSide === m.side) throw cannotReportSelf();
        return {
          targetId: m.id, label: snippet(m.body, MODERATION_CONFIG.messageLabelChars), content: m.body,
          subjectUserId: m.senderUserId, subjectSchoolId: m.side === 'SCHOOL' ? m.schoolId : null,
        };
      }
    }
  }

  /** Public page for the reported thing, if it still has one. */
  async link(type: ReportTargetType, targetId: string): Promise<string | null> {
    if (type === 'TEACHER') {
      const t = await this.teachers.getSummary(targetId);
      return t ? `/t/${t.slug}` : null;
    }
    if (type === 'JOB') {
      const j = await this.jobs.summary(targetId);
      return j ? `/jobs/${j.slug}` : null;
    }
    return null;
  }

  /** Whether this admin is the subject (or on the subject school's team), so can't decide the case. */
  async isOwnCase(adminId: string, subject: { subjectUserId: string | null; subjectSchoolId: string | null }): Promise<boolean> {
    if (subject.subjectUserId === adminId) return true;
    return subject.subjectSchoolId ? Boolean(await this.schools.roleOf(adminId, subject.subjectSchoolId)) : false;
  }

  // ---- Effects of decisions (each owning module does its own writes) ----

  async isHidden(type: ReportTargetType, targetId: string): Promise<boolean> {
    if (type === 'TEACHER') return this.teachers.isHiddenByModeration(targetId);
    if (type === 'JOB') return Boolean((await this.jobs.summary(targetId))?.hiddenByModeration);
    return this.messaging.isRemoved(targetId);
  }

  async setHidden(type: ReportTargetType, targetId: string, hidden: boolean, at: Date): Promise<void> {
    if (type === 'TEACHER') await this.teachers.setHiddenByModeration(targetId, hidden, at);
    else if (type === 'JOB') await this.jobs.setHiddenByModeration(targetId, hidden, at);
    else await this.messaging.setRemoved(targetId, hidden, at);
  }

  /** Whose accounts a suspension covers: the teacher, the message's sender, or the owners of the job's school. */
  async accountsBehind(type: ReportTargetType, subject: { targetId: string; subjectUserId: string | null; subjectSchoolId: string | null }): Promise<string[]> {
    if (type === 'TEACHER') return [subject.targetId];
    if (type === 'MESSAGE') return subject.subjectUserId ? [subject.subjectUserId] : [];
    return subject.subjectSchoolId ? this.schools.ownerIds(subject.subjectSchoolId) : [];
  }
}
