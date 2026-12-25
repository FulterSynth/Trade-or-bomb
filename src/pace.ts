// How often the map is drawn while only people walk on it: about sixty times
// a second, however often the screen shows a new picture. It is always every
// refresh, every second one and so on, never now one and now two: uneven
// steps are what shows as stutter.

/** Screens quicker than this (milliseconds from one refresh to the next) are drawn on less often than they refresh. */
const QUICK = 8.7;
/** The longest from one drawing to the next on those, just over a sixtieth of a second. */
const LONGEST = 16.9;

export class Pace {
  /** The time between two refreshes as it seems so far: the shortest seen lately. */
  private refresh = 1000 / 60;
  private last = 0;
  private skipped = 0;

  /** At each refresh (`now`: its time): notes how quick the screen is. */
  tick(now: number): void {
    const gap = now - this.last;
    this.last = now;
    // Longer ones are frames missed; too short ones, a clock put right.
    if (gap < 3 || gap > 40) return;
    this.refresh = Math.min(gap, this.refresh * 1.005);
  }

  /** Whether this refresh is one to leave out while only people walk. */
  skips(): boolean {
    const every = this.refresh < QUICK ? Math.floor(LONGEST / this.refresh) : 1;
    if (this.skipped + 1 >= every) return false;
    this.skipped++;
    return true;
  }

  /** The map was drawn. */
  drawn(): void {
    this.skipped = 0;
  }
}
