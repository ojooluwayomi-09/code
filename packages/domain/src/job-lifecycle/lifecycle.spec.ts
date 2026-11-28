import { describe, expect, it } from 'vitest';
import { canMoveJob, isAcceptingApplications, nextJobStatuses } from './lifecycle';

describe('job lifecycle', () => {
  it('publishes a draft, pauses and reopens', () => {
    expect(canMoveJob('DRAFT', 'OPEN')).toBe(true);
    expect(canMoveJob('OPEN', 'PAUSED')).toBe(true);
    expect(canMoveJob('PAUSED', 'OPEN')).toBe(true);
    expect(canMoveJob('CLOSED', 'OPEN')).toBe(true);
  });
  it('FILLED is final and drafts cannot be marked filled', () => {
    expect(nextJobStatuses('FILLED')).toEqual([]);
    expect(canMoveJob('DRAFT', 'FILLED')).toBe(false);
    expect(canMoveJob('OPEN', 'DRAFT')).toBe(false);
  });
  it('accepts applications only while open and before the closing date', () => {
    expect(isAcceptingApplications('OPEN', null, '2027-01-10')).toBe(true);
    expect(isAcceptingApplications('OPEN', '2027-01-10', '2027-01-10')).toBe(true);
    expect(isAcceptingApplications('OPEN', '2027-01-09', '2027-01-10')).toBe(false);
    expect(isAcceptingApplications('PAUSED', null, '2027-01-10')).toBe(false);
  });
});
