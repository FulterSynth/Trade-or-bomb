import { CORE_SIDE } from '../src/cells';
import { describe, expect, it } from 'vitest';
import { housingOf } from '../src/folk';
import { WOOD } from '../src/items';
import { costOf, planSites } from '../src/sites';
import { encodeStoreys, readStoreys, storeysOf } from '../src/storeys';
import { layoutOf, RESIDENTIAL, withHome, ZONE_CELLS, type ZoneGrid } from '../src/zones';

const at = (x: number, y: number) => y * CORE_SIDE + x;

function town(): { zones: ZoneGrid; anchor: number } {
  let zones: ZoneGrid = new Uint8Array(ZONE_CELLS);
  zones[at(10, 10)] = RESIDENTIAL;
  zones[at(11, 10)] = RESIDENTIAL;
  zones[at(10, 11)] = RESIDENTIAL;
  zones[at(11, 11)] = RESIDENTIAL;
  zones = withHome(zones, at(10, 10), 2, 2);
  return { zones, anchor: at(10, 10) };
}

describe('storeys of homes', () => {
  it('are read and kept as two digits, built then wanted', () => {
    expect(readStoreys('23')).toBe('23');
    expect(readStoreys('4')).toBeNull();
    expect(readStoreys('40')).toBeNull();
    expect(storeysOf(null, 5)).toEqual({ built: 1, wanted: 1 });
    expect(storeysOf(new Map([[5, '23']]), 5)).toEqual({ built: 2, wanted: 3 });
    // Wanted is never fewer than built.
    expect(storeysOf(new Map([[5, '31']]), 5)).toEqual({ built: 3, wanted: 3 });
    expect(encodeStoreys({ built: 1, wanted: 1 })).toBeNull();
    expect(encodeStoreys({ built: 1, wanted: 2 })).toBe('12');
    expect(encodeStoreys({ built: 5, wanted: 9 })).toBe('33');
  });

  it('give room for as many people again on each storey', () => {
    const { zones, anchor } = town();
    const layout = layoutOf(zones);
    expect(housingOf(zones, layout, () => true).homes).toBe(4);
    expect(housingOf(zones, layout, () => true, new Map([[anchor, '33']])).homes).toBe(12);
  });

  it('wanted: the builders bring a log a cell and put it up', () => {
    const { zones, anchor } = town();
    const layout = layoutOf(zones);
    const none = planSites(zones, layout, 4, () => true, () => 0, 1);
    expect(none.some((s) => s.kind === 'storey')).toBe(false);
    const sites = planSites(zones, layout, 4, () => true, () => 0, 1, [], null, null, null, new Map([[anchor, '12']]));
    const storey = sites.find((s) => s.kind === 'storey');
    expect(storey).toBeDefined();
    expect(storey!.anchor).toBe(anchor);
    expect(storey!.need).toEqual([WOOD, WOOD, WOOD, WOOD]);
    expect(costOf('storey', 2, 2)).toEqual([[WOOD, 4]]);
    // Built as wanted: nothing more to do.
    expect(planSites(zones, layout, 4, () => true, () => 0, 1, [], null, null, null, new Map([[anchor, '22']])).some((s) => s.kind === 'storey')).toBe(false);
  });

  it('count for the homes people need: a home of two storeys houses eight, so none more is planned for them', () => {
    const { zones, anchor } = town();
    const layout = layoutOf(zones);
    const free = (i: number) => i !== anchor;
    expect(planSites(zones, layout, 8, free, () => 0, 1, [], null, null, null, new Map([[anchor, '22']])).some((s) => s.kind === 'home')).toBe(false);
  });
});
