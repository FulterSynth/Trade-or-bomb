import { LOW, OLD_KINDS, RUN } from './items';

// How fast a city may get richer and grow. The database has no server to
// work out what people make, so a page could store any number of things or
// people. The rules (scripts/purse-rules.ts) therefore keep a purse for each
// city (most/<uid>/<hall key>): `i` for things, `f` for people. It fills as
// time goes by, faster the more people there are, up to a brim; what is
// stored over what was there before is paid from it. The brim and the pace
// are well over what an honest city makes, so only a leap meets them.

/** A purse: what is left in it, and when that was (server milliseconds). */
export interface Purse {
  w: number;
  t: number;
}

/** Things: the brim, and how much comes in an hour for each of the people (and ten more). */
export const THINGS_BRIM = 400;
export const THINGS_HOUR = 20;
/** People: the same. */
export const FOLK_BRIM = 20;
export const FOLK_HOUR = 1;
/** People counted on top of those there are. */
export const MORE_PEOPLE = 10;
/** What a small pile of the first kinds (written as one small letter, one to LOW of them) weighs: the rules cannot tell how many they are. */
export const SMALL_PILE = 3;
/** The server's time may be this much behind what the page thinks (milliseconds). */
const SLACK = 5000;

/** How much lies about by the stored form of the things (see items.ts), just as the rules reckon it. */
export function weightOf(text: string | null | undefined): number {
  if (!text) return 0;
  let weight = 0;
  let small = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c > 48 && c <= 57) {
      // So many of one of the later kinds: the letter after it is no pile of its own.
      weight += c - 48;
      small--;
    } else if (c >= 65 && c < 65 + OLD_KINDS * (RUN - LOW)) weight += LOW + 1 + ((c - 65) % (RUN - LOW));
    else if (c >= 97) small++;
  }
  return weight + SMALL_PILE * small;
}

/** How many people the stored form of them lists (see folk.ts). */
export const headsIn = (text: string | null | undefined): number => (text ? text.split('.').length - 1 : 0);

/** What is left after `more` is paid at `now` (below 0: not enough yet). `purse`: as last stored; for none, a full one since `since`. */
export function paid(purse: Purse | undefined, since: number, now: number, people: number, more: number, brim: number, hour: number): number {
  const { w, t } = purse ?? { w: brim, t: since };
  const filled = w + (Math.max(0, now - SLACK - t) / 3_600_000) * hour * (people + MORE_PEOPLE);
  return Math.floor(Math.min(brim, filled - more));
}
