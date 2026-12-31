import { describe, expect, it } from 'vitest';
import { type Fighter, fight, groundText, postsRound } from '../src/battle';
import { ANNEXED, ANNEXED_GRIEF, ASSIMILATION, captureGrief, FREED, GATHER, PROTEST, readCapture, RISE_AFTER, RISE_AGAIN, riseFrom, risers, SATELLITE, SATELLITE_GRIEF } from '../src/capture';
import { SPEAR, SWORD } from '../src/items';
import { moodOf } from '../src/mood';
import { armsHome, arrives, battleText, contested, DEFEND, doneAt, encodeFates, encodeFighters, encodeGuests, figuresOf, guestsAt, guestToll, homeAt, membersOf, MOVE, namesCity, outOf, ownDefenders, phaseOf, protestOf, readBattle, RISING, stays } from '../src/war';

const T0 = 1_800_000_000_000;
const HOUR = 3600_000;
const men = (n: number, arm: number, first = 0): Fighter[] => Array.from({ length: n }, (_, k) => ({ id: first + k, hp: 100, arm, x: 0.5 + k, y: 3.5, general: false }));
const open = groundText(null);
const army = men(8, SWORD);
const taken = (over = {}) => ({ by: 'a', w: 'a', k: SATELLITE, at: T0, b: 'x', ...over });
/** B is stormed by A's army, which wins. */
const course = fight(army, men(2, 0, 20), open, 0, false, 'x');
const assault = { u: 'a', f: 'A', v: 'b', h: 'B', s: T0, m: 60_000, a: encodeFighters(army), d: encodeFighters(men(2, 0, 20)), p: DEFEND, g: open, e: encodeFates(course) };
const won = readBattle('x', { ...assault, rc: true })!;

describe('a city taken', () => {
  it('is read as stored, and nonsense is not', () => {
    expect(readCapture('B', taken({ up: 'r' }))).toMatchObject({ hall: 'B', by: 'a', hold: SATELLITE, rising: 'r', annexed: null });
    expect(readCapture('B', taken({ k: 5 }))).toBeNull();
    expect(readCapture('B', null)).toBeNull();
  });

  it('costs its people happiness for three days, twice as much when annexed, and nothing once it is their own again', () => {
    const c = readCapture('B', taken())!;
    const a = readCapture('B', taken({ k: ANNEXED, t: T0 }))!;
    expect(captureGrief(c, T0)).toBe(SATELLITE_GRIEF);
    expect(captureGrief(a, T0)).toBe(ANNEXED_GRIEF);
    expect(captureGrief(a, T0 + ASSIMILATION / 2)).toBe(ANNEXED_GRIEF / 2);
    // Annexed after three days as a satellite: they are used to it.
    expect(captureGrief(a, T0 + ASSIMILATION)).toBe(0);
    expect(captureGrief(a, T0, true)).toBe(0);
    expect(captureGrief(readCapture('B', taken({ k: FREED }))!, T0)).toBe(0);
    const lot = { kinds: 4, starved: false };
    const soul = { home: true };
    expect(moodOf(soul, lot, 0).total - moodOf(soul, { ...lot, foreign: 40 }, 0).total).toBe(40);
  });

  it('can rise a day after it was taken, and a day after it last did', () => {
    expect(riseFrom(readCapture('B', taken())!)).toBe(T0 + RISE_AFTER);
    expect(riseFrom(readCapture('B', taken({ l: T0 + 30 * HOUR }))!)).toBe(T0 + 30 * HOUR + RISE_AGAIN);
  });

  it('rises with the more people the unhappier they are, those first', () => {
    const people = [90, 10, 50, 50].map((joy, id) => ({ id, joy }));
    expect(risers(people).map((p) => p.id)).toEqual([1, 2]);
    expect(risers(people.map((p) => ({ ...p, joy: 100 })))).toHaveLength(1);
    expect(risers(people.map((p) => ({ ...p, joy: 0 })))).toHaveLength(4);
    expect(risers([])).toEqual([]);
  });
});

describe('an army in a city it took', () => {
  it('stays there till it is called home', () => {
    expect(won.met!.taken).toBe(true);
    const later = doneAt(won) + 5 * HOUR;
    expect(phaseOf(won, later)).toBe('stays');
    expect(homeAt(won)).toBe(Infinity);
    expect(guestsAt([won], 'B', later)).toEqual([won]);
    expect(membersOf([won], won).length + outOf([won], 'A', later).size).toBeGreaterThanOrEqual(8);
    const left = readBattle('x', { ...assault, rc: true, z: later })!;
    expect(phaseOf(left, later + 1000)).toBe('back');
    expect(phaseOf(left, later + 61_000)).toBe('over');
    // One that won before cities could be taken went home.
    expect(phaseOf(readBattle('x', assault)!, later)).toBe('over');
  });

  it('is drawn standing by the hall, on free cells', () => {
    const posts = postsRound(open);
    const members = new Set(membersOf([won], won).map((f) => f.id));
    const figures = figuresOf(won, { dx: -60, dy: 0 }, doneAt(won) + HOUR, { posts, from: 0, gone: new Set(army.filter((f) => !members.has(f.id)).map((f) => f.id)) });
    expect(figures).toHaveLength(members.size);
    for (const f of figures) expect(Math.max(Math.abs(f.x - 0.5), Math.abs(f.y - 0.5))).toBeGreaterThan(1.5);
    expect(new Set(figures.map((f) => `${f.x},${f.y}`)).size).toBe(figures.length);
  });
});

describe('an uprising', () => {
  const at = T0 + 30 * HOUR;
  const mob = men(30, SPEAR, 100);
  const guards = membersOf([won], won);
  const run = fight(mob, guards, open, Math.PI / 2, false, 'r');
  const rose = { k: RISING, u: 'b', f: 'B', v: 'a', h: 'B', s: at, m: GATHER, a: encodeFighters(mob), d: encodeFighters(guards), o: encodeGuests([{ id: 'x', n: guards.length }]), p: DEFEND, g: open, e: encodeFates(run) };
  const rising = readBattle('r', rose)!;

  it('is fought by the soldiers staying there, who fall as guests of the city', () => {
    expect(rising.met!.taken).toBe(true);
    expect(ownDefenders(rising)).toBe(0);
    expect(guestToll(rising, 'x').length).toBeGreaterThan(0);
    expect(outOf([won, rising], 'B', arrives(rising) + 1000).size).toBe(30 + won.met!.fates.slice(8).filter((f) => !f.hp).length);
    // The dead are with the army no more, nor do their weapons come home.
    const dead = rising.met!.fates.slice(30).filter((f) => !f.hp).length;
    const lost = won.met!.fates.slice(0, 8).filter((f) => !f.hp).length;
    expect(dead).toBeGreaterThan(0);
    expect(membersOf([won, rising], won).length).toBeLessThanOrEqual(guards.length - dead);
    expect(Object.values(armsHome(won, [won, rising])).reduce((n, v) => n + v, 0)).toBe(8 - dead - lost);
  });

  it('frees the city when it holds the hall for ten minutes, unless an army comes for it', () => {
    const from = doneAt(rising);
    expect(protestOf(rising, from - 1000)).toBeNull();
    expect(protestOf(rising, from + 1000)).toEqual({ from, due: from + PROTEST });
    const army2 = { k: MOVE, u: 'a', f: 'A', v: 'a', h: 'B', s: from + 60_000, m: 60_000, a: encodeFighters(army) };
    const comes = readBattle('m', army2)!;
    expect(contested([rising, comes], rising, from + PROTEST, from + PROTEST)).toBe(true);
    expect(contested([rising], rising, from + PROTEST, from + PROTEST)).toBe(false);
    // Too late.
    expect(contested([rising, readBattle('m', { ...army2, s: from + PROTEST })!], rising, from + PROTEST, from + PROTEST + 1)).toBe(false);
    const over = readBattle('r', { ...rose, z: from + PROTEST })!;
    expect(phaseOf(over, from + PROTEST)).toBe('over');
    expect(battleText(over, true, from + PROTEST, String)![0]).toContain('Воля');
    expect(battleText(readBattle('r', { ...rose, z: from + 60_000 })!, true, from + PROTEST, String)![0]).toContain('придушив');
  });
});

describe('soldiers moved', () => {
  const moved = { k: MOVE, u: 'a', f: 'A', v: 'a', h: 'C', s: T0, m: 60_000, a: encodeFighters(army) };
  it('stay in the other city from when they come, and are of their own meanwhile', () => {
    const b = readBattle('m', moved)!;
    expect(phaseOf(b, T0 + 30_000)).toBe('out');
    expect(stays(b, T0 + 60_000)).toBe(true);
    expect(outOf([b], 'A', T0 + HOUR).size).toBe(8);
    expect(outOf([b], 'C', T0 + HOUR).size).toBe(0);
    expect(namesCity(b, true)).toBe(true);
    expect(battleText(b, true, T0 + HOUR, String)).toEqual(['Ваше військо прийшло в ', '']);
  });
});
