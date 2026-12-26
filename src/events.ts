import { itemsText, WOOD } from './items';

// The country's log: what others did to it (or its own thieves met with),
// kept in events/<uid>/<id>. The runner of the robbed country writes it, so
// it says what happened while its player was away too.

/** What happened: somebody stole from the country; its army drove a thief off; another country's army drove its own people off. */
export const STOLEN = 0;
export const DRIVEN = 1;
export const CHASED = 2;
export type Happening = typeof STOLEN | typeof DRIVEN | typeof CHASED;

export interface LogEntry {
  id: string;
  what: Happening;
  /** The other player. */
  who: string;
  /** The kind of thing stolen, or meant to be. */
  kind: number;
  /** How many of them. */
  n: number;
  /** When it last grew (server milliseconds). */
  t: number;
}

/** Entries kept, and for how long they are shown and stored (milliseconds). */
export const LOG_KEPT = 30;
export const LOG_SHOWN_MS = 3 * 24 * 3600_000;

/** An entry's name: when the raid began first, so that entries lie in order; one for each kind of thing a raid took. */
export const entryId = (at: number, who: string, what: Happening, kind: number): string => `${Math.max(0, Math.floor(at)).toString(36).padStart(9, '0')}-${what}${kind.toString(36)}-${who}`;

/** An entry as stored, or null when it is not one. */
export function readEntry(id: string, raw: unknown): LogEntry | null {
  const v = raw as { d?: unknown; u?: unknown; k?: unknown; n?: unknown; t?: unknown } | null;
  if (!v || typeof v.u !== 'string' || typeof v.k !== 'number' || typeof v.t !== 'number') return null;
  if (v.d !== STOLEN && v.d !== DRIVEN && v.d !== CHASED) return null;
  return { id, what: v.d, who: v.u, kind: v.k, n: typeof v.n === 'number' ? v.n : 1, t: v.t };
}

/** What an entry says, `who` and `thing` (the kind of thing, as what was stolen) put in by whoever shows it. */
export function entryText(e: Pick<LogEntry, 'what' | 'n'>, who: string, thing: string): string {
  if (e.what === STOLEN) return `${who} вкрав ${thing} ${e.n}`;
  if (e.what === DRIVEN) return `${who} намагався вкрасти ${thing}, але його зупинило військо`;
  return `Ви намагалися вкрасти ${thing}, але вас зупинило військо ${who}`;
}

// The log also says what the country lacks to feed its people. That is not
// kept in the database: it is reckoned from the country as it is (see
// foodLacks in market.ts), stands on top while it is so, and goes once there
// is enough. This browser remembers only since when, so that the button counts
// each as new just once.

/** What may be missing: beds, ovens, or fuel for those. */
export type Lack = 'beds' | 'ovens' | 'fuel';
export const LACKS: readonly Lack[] = ['beds', 'ovens', 'fuel'];
/** Since when each is missing, and when that was last so (server milliseconds). */
export type LackTimes = Partial<Record<Lack, { since: number; last: number }>>;
/** One missing again this soon is the same as before, not a new one. */
export const LACK_AGAIN_MS = 4 * 3600_000;

/** The times once `lacks` are reckoned at `now`. */
export function lackTimes(was: LackTimes, lacks: Readonly<Partial<Record<Lack, number>>>, now: number): LackTimes {
  const out: LackTimes = {};
  for (const what of LACKS) {
    const old = was[what];
    const same = old && now - old.last < LACK_AGAIN_MS;
    if ((lacks[what] ?? 0) > 0) out[what] = { since: same ? old.since : now, last: now };
    else if (same) out[what] = old;
  }
  return out;
}

/** The times as this browser kept them. */
export function readLackTimes(text: string | null): LackTimes {
  const out: LackTimes = {};
  try {
    const raw = JSON.parse(text ?? '') as Record<string, { since?: unknown; last?: unknown } | null> | null;
    for (const what of LACKS) {
      const it = raw?.[what];
      if (typeof it?.since === 'number' && typeof it.last === 'number') out[what] = { since: it.since, last: it.last };
    }
  } catch {
    // Nothing kept.
  }
  return out;
}

/** What the log says of `n` missing. */
export const lackText = (what: Lack, n: number): string =>
  what === 'fuel' ? `Бракує палива для печей: ще ${itemsText(WOOD, n)} або вугілля` : `Бракує ${what === 'beds' ? 'грядок' : 'печей'}: ще ${n}`;
