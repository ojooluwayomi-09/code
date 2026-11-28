import type { AvailabilitySlot } from '@r2t/contracts';

/** The editor offers simple day/part-of-day blocks; they are stored as exact time windows. */
export const DAYS = [
  { weekday: 1, label: 'Mon' }, { weekday: 2, label: 'Tue' }, { weekday: 3, label: 'Wed' },
  { weekday: 4, label: 'Thu' }, { weekday: 5, label: 'Fri' }, { weekday: 6, label: 'Sat' },
] as const;

export const BLOCKS = [
  { key: 'morning', label: 'Morning', hint: '7am–12pm', startMin: 420, endMin: 720 },
  { key: 'afternoon', label: 'Afternoon', hint: '12–4pm', startMin: 720, endMin: 960 },
  { key: 'evening', label: 'Evening', hint: '4–7pm', startMin: 960, endMin: 1140 },
] as const;

export type BlockKey = `${number}-${(typeof BLOCKS)[number]['key']}`;

export function slotsToBlocks(slots: readonly AvailabilitySlot[]): Set<BlockKey> {
  const out = new Set<BlockKey>();
  for (const s of slots) {
    for (const b of BLOCKS) {
      if (s.startMin <= b.startMin && s.endMin >= b.endMin) out.add(`${s.weekday}-${b.key}`);
    }
  }
  return out;
}

export function blocksToSlots(blocks: ReadonlySet<BlockKey>): AvailabilitySlot[] {
  return DAYS.flatMap((d) =>
    BLOCKS.filter((b) => blocks.has(`${d.weekday}-${b.key}`)).map((b) => ({ weekday: d.weekday, startMin: b.startMin, endMin: b.endMin })),
  );
}
