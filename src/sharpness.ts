// How sharp the map is drawn. When frames come slowly while the map moves, it
// is drawn with fewer pixels (weak phones keep up instead of stuttering);
// after a long smooth stretch it goes back up a step. All is painted anew at
// each step, so it is not to go up and down all the time.
//
// Some screens never get more than some thirty frames a second, whatever is
// drawn: an iPhone saving its battery, or too warm. Fewer pixels bring
// nothing there, so where they did not help the map goes back to full
// sharpness and stays at it.

/** Pixels drawn, as a share of the screen's along each side, step by step. */
const STEPS = [1, 0.8, 0.65, 0.5];
/** Milliseconds a frame: longer ones are slow, shorter ones smooth. */
const SLOW = 26;
const SMOOTH = 19;
/** Slow frames it takes to go down a step, and smooth ones to go up again (more each time that turned out too much). */
const SLOW_FRAMES = 24;
const SMOOTH_FRAMES = 300;
/** Going down a step helped when frames take no more than this much of the time they did. */
const HELPED = 0.9;

export class Sharpness {
  private step = 0;
  private slow = 0;
  private smooth = 0;
  private needed = SMOOTH_FRAMES;
  private raised = false;
  /** Lengths of the latest frames. */
  private lengths: number[] = [];
  /** How long a frame took at full sharpness, before going down. */
  private before = 0;
  /** Fewer pixels brought nothing: frames this long are as quick as they get here. */
  private limit = 0;

  /** Share of the screen's pixels to draw along each side. */
  get share(): number {
    return STEPS[this.step];
  }

  /**
   * Notes a frame of a movement that took `ms`; true when the sharpness changed.
   * `worth`: whether a step down would draw any fewer pixels.
   */
  frame(ms: number, worth: (share: number) => boolean): boolean {
    this.lengths.push(ms);
    if (this.lengths.length > SLOW_FRAMES) this.lengths.shift();
    // As quick as the screen gets, where that is known.
    const slow = ms > Math.max(SLOW, this.limit * 1.25);
    this.slow = slow ? this.slow + 1 : Math.max(0, this.slow - 2);
    this.smooth = ms < SMOOTH ? this.smooth + 1 : 0;
    // The screen is quick again (the phone is charging, say).
    if (this.limit && this.smooth >= SLOW_FRAMES) this.limit = 0;
    if (this.slow >= SLOW_FRAMES) {
      const now = median(this.lengths);
      if (this.step === 0) this.before = now;
      else if (this.step >= 2 && now > this.before * HELPED) {
        // Two steps down, and no quicker.
        this.limit = now;
        return this.to(0);
      }
      const next = this.step + 1;
      if (next < STEPS.length && worth(STEPS[next])) {
        if (this.raised) this.needed = Math.min(30_000, this.needed * 4);
        this.raised = false;
        return this.to(next);
      }
    } else if (this.smooth >= this.needed && this.step > 0) {
      this.raised = true;
      return this.to(this.step - 1);
    }
    return false;
  }

  private to(step: number): true {
    this.step = step;
    this.slow = this.smooth = 0;
    this.lengths = [];
    return true;
  }
}

const median = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[list.length >> 1];
