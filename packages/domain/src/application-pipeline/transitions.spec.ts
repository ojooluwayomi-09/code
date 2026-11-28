import { describe, expect, it } from 'vitest';
import { ApplicationStatus } from '@r2t/contracts';
import { checkTransition, isTerminal, nextStatuses } from './transitions';

describe('application pipeline', () => {
  it('allows the happy path in order', () => {
    const path = ['APPLIED', 'SHORTLISTED', 'INTERVIEW', 'OFFER'] as const;
    for (let i = 0; i < path.length - 1; i++) {
      expect(checkTransition(path[i]!, path[i + 1]!, 'SCHOOL')).toEqual({ ok: true });
    }
    expect(checkTransition('OFFER', 'HIRED', 'TEACHER')).toEqual({ ok: true });
  });

  it('rejects skipping stages', () => {
    expect(checkTransition('APPLIED', 'OFFER', 'SCHOOL')).toEqual({ ok: false, reason: 'NOT_A_LEGAL_MOVE' });
  });

  it('only lets teachers withdraw and only schools shortlist', () => {
    expect(checkTransition('APPLIED', 'WITHDRAWN', 'SCHOOL')).toEqual({ ok: false, reason: 'ACTOR_NOT_ALLOWED' });
    expect(checkTransition('APPLIED', 'SHORTLISTED', 'TEACHER')).toEqual({ ok: false, reason: 'ACTOR_NOT_ALLOWED' });
  });

  it('treats HIRED, REJECTED and WITHDRAWN as terminal', () => {
    for (const s of Object.values(ApplicationStatus)) {
      expect(isTerminal(s)).toBe(s === 'HIRED' || s === 'REJECTED' || s === 'WITHDRAWN');
    }
  });

  it('lists next moves per actor', () => {
    expect(nextStatuses('INTERVIEW', 'TEACHER')).toEqual(['WITHDRAWN']);
    expect(nextStatuses('INTERVIEW', 'SCHOOL').sort()).toEqual(['OFFER', 'REJECTED']);
  });
});
