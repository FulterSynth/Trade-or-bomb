import { GRID_COLS } from './config';

// Day and night. An hour of the game takes ten real minutes, so a day of it
// takes four real hours. The sun goes round the map from east to west, and
// night follows the day over the land: at any moment every column of the map
// has a time of its own. It is counted from the server's time alone, so it is
// the same in every browser and for the time nobody was watching (see
// offline.ts).
//
// People sleep at night, in their homes (whoever has none in the town hall,
// where they live): from BED_HOUR to RISE_HOUR by their country's own time,
// each a little earlier or later than the others. It is dark for as long as
// they sleep, with dusk before and dawn after. Whoever gets hungry in their
// sleep eats from the country's stock as they do by day, without getting up.
// The founders of a new country stay up for their first day, so that a player
// never starts with everyone asleep.

/** Real seconds an hour of the game takes, and a whole day of it. */
export const HOUR = 600;
export const DAY = 24 * HOUR;
/** The hours people go to bed and get up. */
export const BED_HOUR = 22;
export const RISE_HOUR = 6;
/** Hours before or after that at most, for each person their own. */
const SPREAD = 0.5;
/** The hours it begins to get dark and is dark, and those it begins to get light and is light. */
export const DUSK = [19.5, 22];
export const DAWN = [5, 7.5];

const mod = (v: number, m: number) => ((v % m) + m) % m;

/** The time of day (hours, 0 to 24) at a column of the map at `t` (server seconds): noon goes round the map from east to west. */
export const hourAt = (col: number, t: number): number => mod(t / HOUR + (24 * col) / GRID_COLS, 24);

/** How dark it is at an hour of the day: 0 by day, 1 at night. */
export function darkness(hour: number): number {
  const ease = (from: number, to: number) => {
    const s = Math.min(1, Math.max(0, (hour - from) / (to - from)));
    return s * s * (3 - 2 * s);
  };
  return hour < 12 ? 1 - ease(DAWN[0], DAWN[1]) : ease(DUSK[0], DUSK[1]);
}

/** How many hours later than most a person goes to bed and gets up (earlier: below 0). */
const lateness = (id: number) => SPREAD * (2 * mod(id * 0.618034, 1) - 1);

/** Real seconds until person `id` gets up, when they are asleep at an hour of the day; 0 while they are up. */
export function sleepLeft(id: number, hour: number): number {
  const slept = mod(hour - lateness(id) - BED_HOUR, 24);
  const night = mod(RISE_HOUR - BED_HOUR, 24);
  return slept < night ? (night - slept) * HOUR : 0;
}

/**
 * Sleepiness (сонливість), as hunger: 0 rested, 1 when it is time to sleep.
 * It grows while someone is up, a whole one over the hours of a day awake,
 * and goes away in bed, a little faster than the night is long, so that
 * whoever went to bed late still gets up rested. Everyone but the soldiers
 * goes by the night; those who take turns on watch (see army.ts) go by
 * their sleepiness itself. Nobody dies of it: whoever is as sleepy as
 * WORN_OUT falls asleep, whatever calls them.
 */
export const TIRED_OVER = mod(BED_HOUR - RISE_HOUR, 24) * HOUR;
export const RESTED_OVER = 7 * HOUR;
export const WORN_OUT = 1.5;
/** From this sleepiness on it shows on them. */
export const DROWSY = 0.75;

/** How sleepy someone who was `was` is `seconds` later, asleep all the while or up. */
export const sleepier = (was: number, seconds: number, asleep: boolean): number =>
  asleep ? Math.max(0, was - seconds / RESTED_OVER) : Math.min(WORN_OUT, was + seconds / TIRED_OVER);

/** How sleepy person `id` is at an hour of the day when they sleep every night. */
export function sleepinessAt(id: number, hour: number): number {
  const slept = mod(hour - lateness(id) - BED_HOUR, 24) * HOUR;
  const night = mod(RISE_HOUR - BED_HOUR, 24) * HOUR;
  return slept < night ? sleepier(1, slept, true) : sleepier(0, slept - night, false);
}

/** Until when (server seconds) nobody of a country founded at `founded` (server milliseconds; null: not known) sleeps: their first day. */
export const upUntil = (founded: number | null): number => (founded === null ? -Infinity : founded / 1000 + DAY);

/** An hour of the day as a clock shows it, to ten minutes: 07:40. */
export function clockText(hour: number): string {
  const tens = Math.floor(mod(hour, 24) * 6 + 1e-6) % 144;
  return `${String(Math.floor(tens / 6)).padStart(2, '0')}:${tens % 6}0`;
}

/** Real seconds people have left to work in at an hour of the day before they go to bed (at night, those of a whole day), or, where nobody sleeps, before midnight; never less than a real hour. */
export function workLeft(hour: number, nights: boolean): number {
  const all = nights ? BED_HOUR - RISE_HOUR : 24;
  const left = !nights ? 24 - hour : hour < RISE_HOUR || hour >= BED_HOUR ? all : BED_HOUR - hour;
  return Math.max(3600, left * HOUR);
}
