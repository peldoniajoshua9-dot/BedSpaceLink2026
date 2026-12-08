import type { BedStatus } from '../types/bedspace';

/** Bed code for the n-th position: A1, A2, B1, B2, ... (matches the database function). */
export function bedCodeAt(i: number): string {
  return `${String.fromCharCode(65 + Math.floor(i / 2))}${(i % 2) + 1}`;
}

/**
 * The bed codes a room will have after its bedspace count is set to `count`.
 * Mirrors `set_room_bed_count` in 1_schema.sql: new beds fill the first unused codes, and
 * the highest-coded Available beds are the ones removed.
 */
export function plannedBedCodes(existing: { code: string; status: BedStatus }[], count: number): string[] {
  const codes = existing.map((b) => b.code);
  if (count > codes.length) {
    for (let i = 0; i < 40 && codes.length < count; i++) {
      const code = bedCodeAt(i);
      if (!codes.includes(code)) codes.push(code);
    }
  } else if (count < codes.length) {
    const removable = existing
      .filter((b) => b.status === 'Available')
      .map((b) => b.code)
      .sort()
      .reverse()
      .slice(0, codes.length - count);
    return codes.filter((c) => !removable.includes(c)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }
  return codes.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}
