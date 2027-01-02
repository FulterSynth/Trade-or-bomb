import { CORE_SIDE } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { frontOf } from '../src/buildings';
import { layoutOf, RESIDENTIAL, ROAD, withHome, ZONE_CELLS, type ZoneGrid } from '../src/zones';

const at = (x: number, y: number) => y * CORE_SIDE + x;

describe('home doors', () => {
  it('open onto a road beside the home, whichever side it is on', () => {
    for (const [side, rx, ry] of [
      [0, 10, 9],
      [1, 11, 10],
      [2, 10, 11],
      [3, 9, 10],
    ] as const) {
      let zones: ZoneGrid = new Uint8Array(ZONE_CELLS).fill(RESIDENTIAL);
      zones[at(rx, ry)] = ROAD;
      zones = withHome(zones, at(10, 10), 1, 1);
      const home = layoutOf(zones).buildings.find((b) => b.kind === 'home')!;
      expect(home.entry).toBe(side);
    }
  });

  it('never open into a neighbour, and people step out of the door on that side', () => {
    let zones: ZoneGrid = new Uint8Array(ZONE_CELLS).fill(RESIDENTIAL);
    // Hemmed in on three sides by other homes: only the east side is open.
    zones = withHome(zones, at(10, 10), 1, 1);
    zones = withHome(zones, at(10, 9), 1, 1);
    zones = withHome(zones, at(10, 11), 1, 1);
    zones = withHome(zones, at(9, 10), 1, 1);
    const layout = layoutOf(zones);
    const home = layout.buildings[layout.at[at(10, 10)]];
    expect(home.entry).toBe(1);
    const [fx, fy] = frontOf(home);
    expect(fx).toBeGreaterThan(home.dc + 0.85);
    expect(fy).toBeGreaterThan(home.dr);
    expect(fy).toBeLessThan(home.dr + 1);
  });

  it('differ from home to home where every side is as good', () => {
    const sides = new Set<number>();
    for (let k = 0; k < 40; k++) {
      const zones = withHome(new Uint8Array(ZONE_CELLS).fill(RESIDENTIAL), at(8 + (k % 7) * 3, 7 + Math.floor(k / 7) * 3), 1, 1);
      sides.add(layoutOf(zones).buildings[0].entry!);
    }
    expect(sides.size).toBe(4);
  });
});
