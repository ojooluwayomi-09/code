import { describe, expect, it } from 'vitest';
import { EvidenceCleanupJob } from '../evidence-cleanup.job';

describe('evidence cleanup', () => {
  it('deletes due files and keeps the decision', async () => {
    const cleared: string[] = [];
    const released: string[] = [];
    const checks = {
      async dueForEvidenceDeletion() { return [{ id: 'c1', evidenceAssetId: 'a1' }, { id: 'c2', evidenceAssetId: 'a2' }]; },
      async clearEvidence(id: string) { cleared.push(id); },
    };
    const media = { async release(id: string) { released.push(id); } };
    const job = new EvidenceCleanupJob(checks as never, media as never, { now: () => new Date() } as never, { ROLE: 'http', OUTBOX_POLL_MS: 0 } as never);
    expect(await job.run()).toBe(2);
    expect(released).toEqual(['a1', 'a2']);
    expect(cleared).toEqual(['c1', 'c2']);
  });
});
