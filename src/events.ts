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

/** One raid as the log tells it: all that was taken in it, and whether an army ended it. */
export interface Story {
  /** The other player. */
  who: string;
  /** How it ended: STOLEN while no army stopped it. */
  what: Happening;
  /** What was stolen, by kind, in the order it was first taken. */
  taken: { kind: number; n: number }[];
  /** The kind of thing the army kept from the thieves, or what was taken first. */
  kind: number;
  /** When something last happened in it (server milliseconds). */
  t: number;
}

/** The entries put together by raid (their names begin with when it began), the newest first. */
export function storiesOf(entries: readonly LogEntry[]): Story[] {
  const out = new Map<string, Story>();
  for (const e of [...entries].sort((a, b) => a.t - b.t)) {
    const chased = e.what === CHASED;
    const key = `${e.id.split('-', 1)[0]}/${chased}/${e.who}`;
    let story = out.get(key);
    if (!story) out.set(key, (story = { who: e.who, what: e.what, taken: [], kind: e.kind, t: e.t }));
    story.t = e.t;
    if (e.what === STOLEN) story.taken.push({ kind: e.kind, n: e.n });
    else {
      story.what = e.what;
      story.kind = e.kind;
    }
  }
  return [...out.values()].sort((a, b) => b.t - a.t);
}

/** What a story says, before and after the other player's name; `thing` names a kind of thing, as what was stolen. */
export function storyText(s: Pick<Story, 'what' | 'taken' | 'kind'>, thing: (kind: number) => string): [string, string] {
  if (s.what === CHASED) return [`Ви намагалися вкрасти ${thing(s.kind)}, але вас зупинило військо `, ''];
  if (!s.taken.length) return ['', ` намагався вкрасти ${thing(s.kind)}, але його зупинило військо. Нічого не вкрав`];
  // The number stays on the line of its thing.
  const things = s.taken.map(({ kind, n }) => `${thing(kind)}\u00a0${n}`);
  const all = things.length > 1 ? `${things.slice(0, -1).join(', ')} і ${things.at(-1)}` : things[0];
  return ['', ` вкрав ${all}${s.what === DRIVEN ? ', а потім його зупинило військо' : ''}`];
}

/** What the log says of a gift of `n` things (`thing` names them, as what is given), `p` of them brought by now, before and after the other player's name; `given`: by the player, not to them. */
export function giftText(given: boolean, thing: string, n: number, p: number): [string, string] {
  const done = p >= n;
  const things = `${thing}\u00a0${n}`;
  const so = done ? '' : `, принесено ${p}`;
  return given ? [`Ви ${done ? 'подарували' : 'даруєте'} ${things} для `, so] : ['', ` ${done ? 'подарував' : 'дарує'} вам ${things}${so}`];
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
