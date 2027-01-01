import { describe, expect, it } from 'vitest';
import { armed, armsOf, DEAD, type Fighter, fight, FLEE_AT, FLEEING, groundText, handOut, seenAt, STANDING } from '../src/battle';
import { BOW, SPEAR, SWORD } from '../src/items';

const men = (n: number, arm = 0, at?: [number, number]): Fighter[] => Array.from({ length: n }, (_, id) => ({ id, hp: 100, arm, x: at?.[0] ?? 0.5 + (id % 5), y: at?.[1] ?? 4.5 + Math.floor(id / 5), leads: false }));
const open = groundText(null);

describe('a battle for the town hall', () => {
  it('is won by many against few, and lost the other way round', () => {
    const won = fight(men(10), men(3), open, 0, false, 'a');
    expect(won.taken).toBe(true);
    expect(won.fates.slice(10).every((f) => f.hp <= FLEE_AT)).toBe(true);
    const lost = fight(men(3), men(10), open, 0, false, 'a');
    expect(lost.taken).toBe(false);
    expect(lost.fates.slice(0, 3).every((f) => f.hp <= FLEE_AT)).toBe(true);
    expect(lost.seconds).toBeLessThan(300);
  });
  it('walks into an empty hall', () => {
    const c = fight(men(1), [], open, 1, false, 'b');
    expect(c.taken).toBe(true);
    expect(c.fates[0].hp).toBe(100);
  });
  it('goes the same way each time', () => {
    const a = fight(men(8, SWORD), men(8, SPEAR), open, 2, true, 'c');
    const b = fight(men(8, SWORD), men(8, SPEAR), open, 2, true, 'c');
    expect(b.fates).toEqual(a.fates);
    expect(b.seconds).toBe(a.seconds);
  });
  it('sends the wounded home and leaves the dead where they fell', () => {
    const c = fight(men(12, SWORD), men(12, SWORD), open, 3, false, 'd');
    const states = new Set<number>();
    for (let t = 0; t < c.seconds; t += 1) for (let k = 0; k < 24; k++) states.add(seenAt(c, k, t).state);
    expect(states).toContain(STANDING);
    expect(states).toContain(FLEEING);
    expect(states).toContain(DEAD);
    for (const f of c.fates) if (f.hp > 0) expect(f.hp).toBeLessThanOrEqual(100);
  });
  it('swords beat bare hands', () => {
    expect(fight(men(5, SWORD), men(8), open, 0, false, 'e').taken).toBe(true);
  });
  it('archers alone do not take a city from twice as many swordsmen', () => {
    for (const seed of ['h', 'i', 'j']) expect(fight(men(10, BOW), men(20, SWORD), open, 0, false, seed).taken).toBe(false);
  });
  it('archers behind swords are of use, alone they are not', () => {
    const wins = (a: Fighter[], b: Fighter[]) => Array.from({ length: 6 }, (_, k) => [fight(a, b, open, k, false, `m${k}`).taken, !fight(b, a, open, k, false, `n${k}`).taken]).flat().filter(Boolean).length;
    const mixed = [...men(14, SWORD), ...men(20, BOW).slice(14)];
    const swords = men(20, SWORD);
    // Of 12 battles.
    expect(wins(mixed, swords)).toBeGreaterThan(2);
    expect(wins(men(20, BOW), swords)).toBeLessThan(3);
  });
  it('keeps archers behind those who fight hand to hand', () => {
    const who = [...men(6, SWORD), ...men(3, BOW).map((f) => ({ ...f, id: f.id + 6 }))];
    const c = fight(who, men(6), open, 0, false, 'f');
    // While both sides still stand, the archers are the farther ones from the hall on the average.
    let sum = 0;
    let n = 0;
    for (let t = 6; t < 14; t += 1) {
      const at = (k: number) => seenAt(c, k, t);
      const mean = (ks: number[]) => ks.reduce((s, k) => s + Math.hypot(at(k).x, at(k).y), 0) / ks.length;
      sum += mean([6, 7, 8]) - mean([0, 1, 2, 3, 4, 5]);
      n++;
    }
    expect(sum / n).toBeGreaterThan(0.5);
  });
  it('has spears strike from the second rank, over the swords', () => {
    const who = [...men(8, SPEAR), ...men(8, SWORD).map((f) => ({ ...f, id: f.id + 8 }))];
    const foes = men(12, SWORD);
    let over = 0;
    let gap = 0;
    let n = 0;
    for (const seed of ['i', 'j', 'k', 'l']) {
      const c = fight(who, foes, open, 0, false, seed);
      for (let t = 0; t < c.seconds; t += 0.5) {
        const all = [...who, ...foes].map((_, k) => seenAt(c, k, t));
        const left = all.slice(16).filter((f) => f.state === STANDING);
        if (!left.length) break;
        const far = (k: number) => Math.min(...left.map((f) => Math.hypot(f.x - all[k].x, f.y - all[k].y)));
        const up = (from: number) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => k + from).filter((k) => all[k].state === STANDING);
        const [spears, swords] = [up(0), up(8)];
        over += spears.filter((k) => all[k].struck <= 0.5 && far(k) > 1.3).length;
        if (!spears.length || !swords.length || Math.min(...swords.map(far)) > 3) continue;
        gap += Math.min(...spears.map(far)) - Math.min(...swords.map(far));
        n++;
      }
    }
    expect(over).toBeGreaterThan(20);
    expect(gap / n).toBeGreaterThan(0.2);
  });
  it('goes round what is built, not through it', () => {
    const solid = 'A'.repeat(182).split('');
    // Built on all along a row south of the hall, but for its ends.
    const dead: number[] = [];
    for (let c = 6; c <= 26; c++) dead.push(22 * 33 + c);
    const bits = new Uint8Array(1092);
    for (const i of dead) bits[i] = 1;
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    for (let k = 0; k < 182; k++) solid[k] = abc[[0, 1, 2, 3, 4, 5].reduce((v, b) => v | (bits[k * 6 + b] << b), 0)];
    const c = fight(men(4), men(2, 0, [0.5, -3]), solid.join(''), Math.PI / 2, false, 'g');
    expect(c.taken).toBe(true);
    for (let t = 0; t < c.seconds; t += 0.5)
      for (let k = 0; k < 4; k++) {
        const { x, y } = seenAt(c, k, t);
        const i = (Math.floor(y) + 16) * 33 + Math.floor(x) + 16;
        expect(dead.includes(i) && Math.abs(y - Math.floor(y) - 0.5) < 0.3).toBe(false);
      }
  });
  it('works out a big battle fast enough', () => {
    const from = performance.now();
    const c = fight(men(100, SPEAR), men(100, SPEAR, undefined), open, 0, false, 'h');
    console.log('100×100:', Math.round(performance.now() - from), 'ms,', c.seconds, 's');
    expect(performance.now() - from).toBeLessThan(4000);
  });
});

describe('weapons handed out', () => {
  it('gives bows to a third and the rest to those in front', () => {
    expect(handOut(9, { [SWORD]: 4, [SPEAR]: 9, [BOW]: 9 })).toEqual({ [SWORD]: 4, [SPEAR]: 2, [BOW]: 3 });
    // A big army has a second rank with spears, however many swords there are.
    expect(handOut(24, { [SWORD]: 99, [SPEAR]: 99, [BOW]: 99 })).toEqual({ [SWORD]: 8, [SPEAR]: 8, [BOW]: 8 });
    expect(handOut(12, { [SWORD]: 99, [SPEAR]: 99, [BOW]: 99 })).toEqual({ [SWORD]: 12, [SPEAR]: 0, [BOW]: 0 });
    expect(handOut(24, { [SWORD]: 99 })).toEqual({ [SWORD]: 24, [SPEAR]: 0, [BOW]: 0 });
    expect(handOut(3, { [BOW]: 5 })).toEqual({ [SWORD]: 0, [SPEAR]: 0, [BOW]: 3 });
    expect(handOut(3, {})).toEqual({ [SWORD]: 0, [SPEAR]: 0, [BOW]: 0 });
  });
  it('gives each at most one, the general the best', () => {
    const who = armed([{ hp: 50, leads: true }, { hp: 100, leads: false }, { hp: 80, leads: false }], { [SWORD]: 1, [BOW]: 1 });
    expect(who.map((f) => f.arm)).toEqual([SWORD, 0, BOW]);
    expect(armsOf(who)).toEqual({ [SWORD]: 1, [BOW]: 1 });
  });
});
