import { LIFE, LIFE_SPREAD } from './folk';
import { MAX_AWAY } from './offline';

// A country whose people have all died falls into ruins. Its town hall is
// marked as fallen (halls/<key>/fell: the server milliseconds its last person
// died, and the country's name), its border goes and the land is free for
// anyone to found a country on, and its player may found a new one, as at
// the start. Its buildings stay where they stood and fall apart, the same
// for everyone, by how long ago the country fell:
//   at first  as the people left them;
//   1 hour    neglected: dust over everything;
//   6 hours   weathered: holes in the roofs, cracks, the first weeds;
//   14 hours  the roofs fall in;
//   1 day     the walls break up, rubble about;
//   3 days    ruins: low broken walls in the grass, for good.
//
// The owner's browser marks its country fallen when its last person dies,
// live or reckoned for the time away (see offline.ts). A country whose
// player never comes back is marked by anyone's browser once it is
// certainly dead: its people work on for at most MAX_AWAY after the owner's
// browser last stored their work, and nobody born by then lives longer than
// LIFE and a tenth, so ABANDONED_AFTER after that time nobody can be alive
// there. It is marked as fallen then, at that very moment, so every browser
// agrees (the database rules check the time).

/** Seconds after the fall when the buildings look worse: neglected, weathered, roofless, broken, ruins. */
export const DECAY_AT = [1, 6, 14, 24, 72].map((h) => h * 3600);
/** The last stage, ruins (they stay so). */
export const RUINS = DECAY_AT.length;

/** How far a town has fallen apart (0 as left, to RUINS) `since` seconds after it fell. */
export function decayOf(since: number): number {
  let stage = 0;
  while (stage < DECAY_AT.length && since >= DECAY_AT[stage]) stage++;
  return stage;
}

/** Seconds from `since` after the fall until the buildings next look worse (Infinity once they are ruins). */
export function nextDecay(since: number): number {
  const stage = decayOf(since);
  return stage < DECAY_AT.length ? DECAY_AT[stage] - since : Infinity;
}

/** How each stage is called, for the panel about a cell. */
export const DECAY_NAMES = ['щойно покинуте', 'занедбане', 'обвітріле', 'дахи провалюються', 'стіни руйнуються', 'руїни'] as const;

/** Seconds after the owner's browser last stored a country's work when nobody can be alive there any more (see above). */
export const ABANDONED_AFTER = MAX_AWAY + Math.round(LIFE * (1 + LIFE_SPREAD)) + 3600;

/**
 * When a country whose player never came back fell (server milliseconds):
 * ABANDONED_AFTER after its work was last stored (`clock`), or after it was
 * founded (`at`) when it never was.
 */
export const abandonedFall = (clock: number | null | undefined, at: number) => (typeof clock === 'number' ? clock : at) + ABANDONED_AFTER * 1000;

/**
 * The player whose every country dies out at once, the moment it is founded
 * (the game's owner asked for it): marked fallen at its founding time by
 * their own browser or anyone's who sees it (the database rules let them).
 * A nick holds no spaces and at most 16 letters, so whatever stands between
 * the two words (a space, '_', '-' or nothing) and the letters' case do not
 * matter, and a country of that name is theirs too.
 */
export const DOOMED_NAME = 'Зайка развратница';
/** DOOMED_NAME as it is compared: small letters, nothing between the words. */
export const DOOMED_KEY = 'зайкаразвратница';
/** A nick or a country's name as compared with DOOMED_KEY. */
const doomKey = (text: string) => text.toLowerCase().replace(/[\s_-]/g, '');
/** Whether a country is of that player (by its player's nick, or its name). */
export const isDoomed = (country: { nick?: string | null; name?: string | null } | null | undefined) =>
  !!country && [country.nick, country.name].some((text) => typeof text === 'string' && doomKey(text) === DOOMED_KEY);

/** "5 хвилин", "3 години", "2 дні": how long ago, roughly, in words. */
export function agoText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return 'щойно';
  if (minutes < 60) return `${minutes} ${plural(minutes, 'хвилину', 'хвилини', 'хвилин')} тому`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${plural(hours, 'годину', 'години', 'годин')} тому`;
  const days = Math.floor(hours / 24);
  return `${days} ${plural(days, 'день', 'дні', 'днів')} тому`;
}

function plural(n: number, one: string, few: string, many: string): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
