import { ARMY, BOSS, BUILDING, COMMANDER, GENERAL, hashString, type Job, type JobCounts, TRANSPORT, WORKERS } from './work';
import { deathOf, type Folk, GROW_UP, lifeOf } from './folk';
import type { WorkKind } from './zones';

// Callings (схильності). Everyone is born to do something of their own: to
// carry, to build, to soldier, or to work in one kind of building. Nothing of
// it is stored: it comes from a person's number and their country's hall, so
// it is the same in every browser and never changes while they live. Whoever
// has the work they were born for is happier for it (see mood.ts).
//
// The player and the steward say how many are wanted where, not who: of those
// there are, each goes to the work of their calling whenever somebody is
// wanted there, trading places with one who has no heart for it. So as many
// as can be have work after their heart, and nowhere works anybody more or
// less for it. Live (people.ts) and while nobody watches (offline.ts) alike.

export type Calling = 'transport' | 'build' | 'army' | WorkKind;

/** How many in a hundred are born for each: about as many as a city has work for. (Nobody for an office of the border: it came later, and a share for it would change what others were born for.) */
export const BORN_FOR: Record<Calling, number> = { farm: 20, transport: 18, build: 12, sawmill: 11, bakery: 11, mill: 8, port: 7, mine: 5, army: 5, smithy: 3, district: 0 };
export const CALLINGS = (Object.keys(BORN_FOR) as Calling[]).filter((c) => BORN_FOR[c] > 0);

/** What people of each country were born to do, by their number, as far as anybody asked. */
const known = new Map<string, Map<number, Calling>>();

/** What person `id` of the country of hall `key` was born to do. */
export function callingOf(key: string, id: number): Calling {
  let theirs = known.get(key);
  if (!theirs) known.set(key, (theirs = new Map()));
  let calling = theirs.get(id);
  if (!calling) {
    let left = hashString(`calling:${id}:${key}`) % 100;
    calling = CALLINGS.find((c) => (left -= BORN_FOR[c]) < 0)!;
    theirs.set(id, calling);
  }
  return calling;
}

/** The job somebody with a calling does at it. */
export const jobOf = (calling: Calling): Job => (calling === 'transport' ? TRANSPORT : calling === 'build' ? BUILDING : calling === 'army' ? ARMY : WORKERS);

/** Whether someone with this job (as it is shown, leaders by their rank), posted to a working building of `kind` if to any, does what they were born for. */
export function atCalling(calling: Calling, job: number, kind: string | undefined): boolean {
  const plain = job === BOSS ? WORKERS : job === COMMANDER || job === GENERAL ? ARMY : job;
  return plain === jobOf(calling) && (plain !== WORKERS || kind === calling);
}

/**
 * Has people trade jobs (`jobs`, changed in place) so that as many as can be
 * have the one they were born for; how many do each job stays as it is.
 * `posts` are the workers wanted in the working buildings, in the order those
 * are filled: nobody becomes a worker for a building with no place for them.
 * Those `fixed` keep theirs, as does the steward.
 */
export function heedJobs(callings: readonly Calling[], jobs: Job[], posts: readonly { kind: WorkKind; want: number }[], fixed: (k: number) => boolean = () => false): void {
  const counts: JobCounts = [0, 0, 0, 0, 0, 0];
  for (const job of jobs) counts[job]++;
  const places = placesOf(counts, posts);
  // Those with the right job already; workers only as far as there are places for them.
  const settle = (k: number): boolean => {
    const calling = callings[k];
    if (jobs[k] !== jobOf(calling)) return false;
    if (jobs[k] !== WORKERS) return true;
    const left = places.get(calling) ?? 0;
    if (left > 0) places.set(calling, left - 1);
    return left > 0;
  };
  const content = jobs.map((_, k) => settle(k));
  const movable = jobs.map((job, k) => (job <= WORKERS || job === ARMY) && !fixed(k));
  for (const calling of CALLINGS) {
    const job = jobOf(calling);
    let giver = 0;
    for (let k = 0; k < jobs.length; k++) {
      if (job === WORKERS && !places.get(calling)) break;
      if (callings[k] !== calling || jobs[k] === job || !movable[k]) continue;
      while (giver < jobs.length && (jobs[giver] !== job || content[giver] || !movable[giver])) giver++;
      if (giver >= jobs.length) break;
      jobs[giver] = jobs[k];
      jobs[k] = job;
      content[k] = settle(k);
      content[giver] = settle(giver);
    }
  }
}

/** Has workers trade places (`posts`: the building each works in, by its north-west cell, -1 for none; changed in place) the same way: each building keeps as many as it has. */
export function heedPosts(callings: readonly Calling[], posts: number[], kindOf: (anchor: number) => string | undefined): void {
  const kinds = posts.map((anchor) => (anchor < 0 ? undefined : kindOf(anchor)));
  for (const calling of CALLINGS) {
    if (jobOf(calling) !== WORKERS) continue;
    let giver = 0;
    for (let k = 0; k < posts.length; k++) {
      if (callings[k] !== calling || kinds[k] === calling) continue;
      while (giver < posts.length && (kinds[giver] !== calling || callings[giver] === calling)) giver++;
      if (giver >= posts.length) break;
      [posts[giver], posts[k]] = [posts[k], posts[giver]];
      [kinds[giver], kinds[k]] = [kinds[k], kinds[giver]];
    }
  }
}

/** How many places there are for each calling, with so many people at each job and the workers wanted in the working buildings. */
function placesOf(counts: Readonly<JobCounts>, posts: readonly { kind: WorkKind; want: number }[]): Map<Calling, number> {
  const out = new Map<Calling, number>([['transport', counts[TRANSPORT]], ['build', counts[BUILDING]], ['army', counts[ARMY]]]);
  let hands = counts[WORKERS];
  for (const { kind, want } of posts) {
    const n = Math.min(want, hands);
    hands -= n;
    out.set(kind, (out.get(kind) ?? 0) + n);
  }
  return out;
}

/** The part of the grown-ups who have the work they were born for in a city its steward runs, where nobody here sees who works where (cities made up and reckoned for days had about half). */
export const STEWARD_FINDS = 0.5;

/**
 * Who of a record has the work they were born for at `t` (server seconds),
 * where nobody keeps who works where: as many as there are places, with so
 * many at each job as `jobs` gives of so many grown-ups, and `posts` wanted
 * in the working buildings; in a city its steward runs a `share` of them.
 */
export function calledAt(f: Folk, key: string, t: number, jobs: (adults: number) => JobCounts, posts: readonly { kind: WorkKind; want: number }[], share: number | null): (id: number) => boolean {
  const adults: number[] = [];
  f.born.forEach((born, k) => {
    const id = f.first + k;
    if (born + GROW_UP <= t && t < deathOf(born, lifeOf(key, id), f.fed?.[k], f.wounds?.get(id))) adults.push(id);
  });
  if (share !== null) {
    const some = new Set(adults.slice(0, Math.round(adults.length * share)));
    return (id) => some.has(id);
  }
  const places = placesOf(jobs(adults.length), posts);
  const some = new Set<number>();
  for (const id of adults) {
    const left = places.get(callingOf(key, id)) ?? 0;
    if (!left) continue;
    places.set(callingOf(key, id), left - 1);
    some.add(id);
  }
  return (id) => some.has(id);
}

/** How many of those listed were born for each thing. */
export function bornFor(callings: Iterable<Calling>): Map<Calling, number> {
  const out = new Map<Calling, number>();
  for (const c of callings) out.set(c, (out.get(c) ?? 0) + 1);
  return out;
}
