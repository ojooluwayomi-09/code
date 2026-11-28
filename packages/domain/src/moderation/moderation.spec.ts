import { describe, expect, it } from 'vitest';
import { compareReportCases, reportPriority, shouldAutoHide } from './moderation';

describe('report priority', () => {
  it('money or safety reasons are urgent straight away', () => {
    expect(reportPriority(['SCAM'], 1)).toBe('HIGH');
    expect(reportPriority(['SPAM', 'HARASSMENT'], 1)).toBe('HIGH');
  });
  it('other reasons become urgent once 3 separate people report', () => {
    expect(reportPriority(['FAKE', 'MISLEADING'], 2)).toBe('NORMAL');
    expect(reportPriority(['SPAM'], 3)).toBe('HIGH');
  });
});

describe('review order', () => {
  const d = (day: number) => new Date(Date.UTC(2027, 0, day));
  it('urgent first, then oldest first', () => {
    const cases = [
      { id: 'new-normal', priority: 'NORMAL' as const, firstReportedAt: d(5) },
      { id: 'old-normal', priority: 'NORMAL' as const, firstReportedAt: d(1) },
      { id: 'new-high', priority: 'HIGH' as const, firstReportedAt: d(6) },
      { id: 'old-high', priority: 'HIGH' as const, firstReportedAt: d(2) },
    ];
    expect([...cases].sort(compareReportCases).map((c) => c.id)).toEqual(['old-high', 'new-high', 'old-normal', 'new-normal']);
    expect(compareReportCases(cases[0], cases[2])).toBe(1);
    expect(compareReportCases(cases[2], cases[0])).toBe(-1);
  });
});

describe('auto-hide', () => {
  it('hides once 3 separate people report it', () => {
    expect(shouldAutoHide(2, false)).toBe(false);
    expect(shouldAutoHide(3, false)).toBe(true);
  });
  it('not if it is already hidden', () => {
    expect(shouldAutoHide(5, true)).toBe(false);
  });
});
