import { describe, expect, it } from 'vitest';
import { applyBlockers } from './readiness';
import { canSeeContact, checkTransition } from './transitions';

describe('apply readiness', () => {
  it('needs a profile first', () => {
    expect(applyBlockers({ hasProfile: false, subjectCount: 0, hasLocation: false })).toEqual(['PROFILE']);
  });
  it('needs at least one subject and an LGA', () => {
    expect(applyBlockers({ hasProfile: true, subjectCount: 0, hasLocation: false })).toEqual(['SUBJECTS', 'LOCATION']);
    expect(applyBlockers({ hasProfile: true, subjectCount: 2, hasLocation: true })).toEqual([]);
  });
});

describe('automatic and contact rules', () => {
  it('lets the system decline open applications when a job closes, but not hired ones', () => {
    expect(checkTransition('SHORTLISTED', 'REJECTED', 'SYSTEM')).toEqual({ ok: true });
    expect(checkTransition('HIRED', 'REJECTED', 'SYSTEM')).toEqual({ ok: false, reason: 'NOT_A_LEGAL_MOVE' });
  });
  it('shows contact details from interview onward', () => {
    expect(canSeeContact('SHORTLISTED')).toBe(false);
    expect(canSeeContact('INTERVIEW')).toBe(true);
  });
});
