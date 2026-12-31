import { describe, expect, it } from 'vitest';
import { type Fighter, fight, groundText } from '../src/battle';
import { copyFolk, decodeMeals, encodeMeals, type Folk, healthAt, hurt, killed } from '../src/folk';
import { BOW, noItems, setThings, SPEAR, SWORD, totalOf, without } from '../src/items';
import { AID, allyText, armsHome, arrives, ATTACK, battleText, decodeFates, decodeFighters, DEFEND, encodeFates, encodeFighters, figuresOf, GENERAL_POST, guestsAt, homeAt, lootOf, losses, MARCH_LEAST, MARCH_MOST, marchTime, mightOf, outOf, phaseOf, readBattle, stanceOf, tollOf } from '../src/war';

const T0 = 1_800_000_000_000;
const men = (n: number, arm: number, first = 0): Fighter[] => Array.from({ length: n }, (_, k) => ({ id: first + k, hp: 100, arm, x: 0.5 + k, y: 3.5, leads: k === 0 }));
const open = groundText(null);
const army = [...men(6, SWORD), ...men(2, BOW, 10)];
const foes = men(4, SPEAR, 20);
const course = fight(army, foes, open, 0, false, 'b');
const sent = { u: 'a', f: 'A', v: 'b', h: 'B', s: T0, m: 60_000, a: encodeFighters(army) };
const met = { ...sent, d: encodeFighters(foes), p: DEFEND, g: open, e: encodeFates(course) };

describe('an army', () => {
  it('is kept as text and read back the same', () => {
    expect(decodeFighters(encodeFighters(army))).toEqual(army);
    const back = decodeFates(encodeFates(course))!;
    expect(back.taken).toBe(course.taken);
    expect(back.fates.map((f) => f.hp)).toEqual(course.fates.map((f) => Math.round(f.hp)));
    expect(decodeFighters('1,2')).toBeNull();
    expect(readBattle('x', { ...sent, a: 'nonsense' })).toBeNull();
  });

  it('is no less than a minute and no more than ten on its way, the short way round the globe', () => {
    expect(marchTime({ col: 0, row: 0 }, { col: 35, row: 0 })).toBe(MARCH_LEAST);
    expect(marchTime({ col: 0, row: 0 }, { col: 50_000, row: 0 })).toBe(MARCH_MOST);
    expect(marchTime({ col: 5, row: 0 }, { col: 115_195, row: 0 })).toBe(MARCH_LEAST);
  });

  it('called back takes as long home as it was gone', () => {
    const b = readBattle('x', { ...sent, c: T0 + 20_000 })!;
    expect(arrives(b)).toBe(Infinity);
    expect(phaseOf(b, T0 + 30_000)).toBe('back');
    expect(homeAt(b)).toBe(T0 + 40_000);
    expect(armsHome(b)).toMatchObject({ [SWORD]: 6, [BOW]: 2 });
    expect(outOf([b], 'A', T0 + 30_000).size).toBe(8);
    expect(outOf([b], 'A', T0 + 41_000).size).toBe(0);
  });

  it('is away until it is home, but for its dead, and its enemy fights until the end', () => {
    const b = readBattle('x', met)!;
    expect(phaseOf(b, T0 + 1000)).toBe('out');
    expect(phaseOf(b, T0 + 61_000)).toBe('fight');
    expect(outOf([b], 'B', T0 + 30_000).size).toBe(0);
    expect(outOf([b], 'B', T0 + 61_000).size).toBe(4);
    const late = homeAt(b) + 1;
    expect(phaseOf(b, late)).toBe('over');
    const { dead } = losses(b);
    expect(outOf([b], 'A', late).size).toBe(dead[0]);
    expect(outOf([b], 'B', late).size).toBe(dead[1]);
    // Only the living carry their weapons home.
    expect(Object.values(armsHome(b)).reduce((n, v) => n + v, 0)).toBe(army.length - dead[0]);
  });

  it('is drawn on its way, in the fight and on its way back, and nobody after that but the dead', () => {
    const b = readBattle('x', met)!;
    const gap = { dx: -60, dy: 4 };
    expect(figuresOf(b, gap, T0 + 30_000)).toHaveLength(8);
    expect(figuresOf(b, gap, T0 + 61_000)).toHaveLength(12);
    expect(figuresOf(b, gap, homeAt(b) + 1).every((f) => f.dead)).toBe(true);
    // They come from where they live.
    const first = figuresOf(b, gap, T0)[0];
    expect(Math.hypot(first.x - (gap.dx + army[0].x), first.y - (gap.dy + army[0].y))).toBeLessThan(1);
  });

  it('is told of on both sides', () => {
    const b = readBattle('x', met)!;
    const clock = () => 'о 12:00';
    expect(battleText(b, false, T0 + 1, clock)!.join('Х')).toBe('Військо гравця Х йде на ваше місто: 8. Буде тут о 12:00');
    expect(battleText(b, true, homeAt(b) + 1, clock)![0]).toMatch(course.taken ? /^Перемога/ : /не змогло/);
  });

  it('is the stronger the more it has, and the better armed', () => {
    expect(mightOf(men(6, 0))).toBeGreaterThan(mightOf(men(5, 0)));
    expect(mightOf(men(5, SWORD))).toBeGreaterThan(mightOf(men(5, 0)));
    expect(mightOf([])).toBe(0);
  });
});

describe('a general', () => {
  it('is kept with what they are to do first', () => {
    expect(stanceOf(new Map([[GENERAL_POST, DEFEND]]))).toBe(DEFEND);
    expect(stanceOf(new Map([[GENERAL_POST, ATTACK]]))).toBe(ATTACK);
    expect(stanceOf(new Map([[5, 2]]))).toBeNull();
    expect(stanceOf(null)).toBeNull();
  });
});

describe('the toll of a battle', () => {
  it('puts the dead and wounded into the record of meals, for good', () => {
    const b = readBattle('x', met)!;
    const t = arrives(b) / 1000;
    const folk: Folk = { first: 20, born: [0, 1, 2, 3].map((k) => t - 40_000 + k), fed: [0, 1, 2, 3].map(() => t + 5000) };
    const toll = tollOf(b, false);
    expect(toll.length).toBeGreaterThan(0);
    const after = copyFolk(folk);
    for (const { id, hp, t: at } of toll) hurt(after, id, at, hp, true);
    const read = decodeMeals(encodeMeals(after))!;
    for (const { id, hp, t: at } of toll) {
      const fed = read.fed[id - read.first];
      const wound = read.wounds?.get(id);
      if (!hp) expect(killed(fed, wound)).toBe(true);
      else expect(Math.abs(healthAt(fed, wound, at) - hp)).toBeLessThan(2);
    }
  });
});

describe('soldiers sent to an ally', () => {
  const aid = readBattle('g', { ...sent, u: 'c', f: 'C', k: AID, a: encodeFighters(men(3, SWORD, 40)) })!;
  it('stay there till they are called home', () => {
    expect(phaseOf(aid, T0 + 30_000)).toBe('out');
    expect(phaseOf(aid, T0 + 3600_000)).toBe('stays');
    expect(homeAt(aid)).toBe(Infinity);
    expect(guestsAt([aid], 'B', T0 + 61_000)).toEqual([aid]);
    expect(phaseOf({ ...aid, left: T0 + 100_000 }, T0 + 161_000)).toBe('over');
  });

  it('fall for the ally, and what the dead held is left by the hall', () => {
    const guests = aid.army;
    const all = [...foes, ...guests];
    const c = fight(army, all, open, 0, false, 'b');
    const b = readBattle('x', { ...met, d: encodeFighters(all), e: encodeFates(c), o: 'g:3' })!;
    const dead = c.fates.map((f) => f.hp <= 0);
    const count = (arms: { [k: number]: number }) => Object.values(arms).reduce((n, v) => n + v, 0);
    expect(count(lootOf(b))).toBe(dead.slice(0, army.length).filter(Boolean).length + dead.slice(army.length + foes.length).filter(Boolean).length);
    expect(count(armsHome(aid, [aid, b]))).toBe(3 - dead.slice(army.length + foes.length).filter(Boolean).length);
    expect(tollOf(b, false).every(({ id }) => id < 40)).toBe(true);
    expect(allyText(b, 'Х', T0 + 1, () => 'о 12:00')!.join('Y')).toContain('йде військо гравця Х: 8');
  });
});

describe('weapons in the warehouses', () => {
  it('are taken out, all of them or none', () => {
    const items = noItems();
    setThings(items, 5, SWORD, 3);
    setThings(items, 9, SWORD, 2);
    expect(totalOf(without(items, { [SWORD]: 4 })!, SWORD)).toBe(1);
    expect(without(items, { [SWORD]: 6 })).toBeNull();
    expect(totalOf(items, SWORD)).toBe(5);
  });
});
