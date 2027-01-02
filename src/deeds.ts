import type { Crew } from './market';
import type { CityOrder } from './mayor';
import type { Order } from './orders';
import { isStone, isWood, SEED } from './items';
import { floorsIn, ovensIn } from './ovens';
import { inputBindsOf, outBindsOf, ownsInputSlots } from './stores';
import { storeysOf } from './storeys';
import { BUILDING, TRANSPORT, WORKERS } from './work';
import { type Building, type FieldTies, farmOf, FEEDER, FEEDER_PLAN, FIELD, isField, type Layout, PASTURE, PASTURE_PLAN, RESIDENTIAL, ROAD, ROAD_PLAN, WAREHOUSE, ZONE_CELLS, type ZoneGrid } from './zones';

// What the leaders of a city did, for the log's «Керівники»: whom the steward
// (or a boss) sent where, whom they put in charge of a building, what they
// ordered and which zones they marked, and what they had built, once it
// stands, with what was fitted out in which building.
//
// Written down by whoever runs the country, watched (people.ts) or not
// (offline.ts), so it says what was done while its player was away too. It is
// kept among the plans (plans/<uid>/<hall key>/s, see plans.ts) under cells no
// building can have, in the form the server takes there: '[dw](.<2 digits>-<4
// digits>)*'. Rings of entries apart, so that people sent to and fro, or cells
// marked to gather on, never push out what was built; what was ordered and is not built yet; and where
// everybody was when that was last written down.

const PEOPLE_AT = 9000;
const PEOPLE_KEPT = 60;
const BUILT_AT = 9060;
const BUILT_KEPT = 120;
const PENDING_AT = 9180;
const PENDING_KEPT = 20;
const POSTS_AT = 9200;
const POSTS_KEPT = 10;
const ORDERED_AT = 9210;
const ORDERED_KEPT = 120;
const GATHER_AT = 9330;
const GATHER_KEPT = 40;
/** What of all that stands (or is marked) there the steward put up, by what it is and its first cell: only that do they move again (see mayor.ts). */
const OWN_AT = 9370;
const OWN_KEPT = 40;
/** The cells all of this is kept under. */
export const isDeedPlace = (place: number): boolean => place >= PEOPLE_AT && place < OWN_AT + OWN_KEPT;

/** Pairs a kept text has room for (200 characters at most). */
const PAIRS = 24;

/** Where people are sent besides the working buildings (those by their north-west cell). */
export const TO_CARRY = 2001;
export const TO_BUILD = 2002;
export const TO_GATHER = 2003;

/** What a leader had built. */
export const FARM = 1;
export const MILL = 2;
export const BAKERY = 3;
export const PORT = 4;
export const SAWMILL = 5;
export const STORE = 6;
export const HOME = 7;
export const MINE = 8;
export const ROADS = 9;
export const PASTURES = 10;
export const OVEN = 11;
export const STONES = 12;
export const FEEDERS = 13;
export const BEDS = 14;
export const SAW_ZONE = 15;
/** Cells marked to gather on: trees, boulders, what grows wild. */
export const CUT = 16;
export const QUARRY = 17;
export const PICK = 18;
/** A building (or a warehouse) taken off to be put up again in its place in the plan. */
export const MOVED = 19;
/** A home's storey: this and which one it is. */
export const STOREY = 20;
/** A working building the steward tied to a warehouse, among what is theirs. */
export const BOUND = 31;
/** Food the steward gave another country, and a warehouse of theirs for trade (told of with the kind of thing for the building). */
export const GIVEN = 24;
export const MARKET = 25;
/** Bunks in barracks, barracks, and the commander the steward put in charge there. */
export const BUNKS = 26;
export const COMMANDER = 27;
export const BARRACKS = 28;
/** Ground the steward had surveyed. */
export const SURVEY = 29;
/** One untied again. */
export const UNBOUND = 30;
/** A boss the steward put in charge of a working building. */
export const BOSS_NAMED = 32;
/** A smithy, and a smelter in it. */
export const SMITHY = 33;
export const SMELTER = 34;
/** A mill or a bakery the steward tied to where it fetches from, and one untied again. */
export const BOUND_IN = 35;
export const UNBOUND_IN = 36;
/** A working building the player untied after the steward had tied it (for what it makes, and for what it works on): it stays so while this steward leads. */
export const LOOSE = 37;
export const LOOSE_IN = 38;
/** An office of the border (see districts.ts). */
export const DISTRICT = 39;
const WORKS: Record<string, number> = { farm: FARM, mill: MILL, bakery: BAKERY, port: PORT, sawmill: SAWMILL, mine: MINE, barracks: BARRACKS, smithy: SMITHY, district: DISTRICT };

/** Seconds between two entries on where people were sent. */
export const PEOPLE_EVERY = 600;
export const PEOPLE_EVERY_AWAY = 3600;
/** More of the same built within this (seconds) goes into one entry. */
const TOGETHER = 1800;
/** How long (seconds) something ordered may be nowhere to be seen before it counts as called off. */
const LOST_AFTER = 120;

/** Who did it: the steward, or the boss of a building (by its cell). */
export const STEWARD_DID = -1;

export interface Deed {
  /** Server seconds, to the minute. */
  t: number;
  /** STEWARD_DID, or the building of the boss. */
  who: number;
  /** How many more people there are at each place, or fewer. */
  sent?: [place: number, n: number][];
  /** Buildings the steward put one of the workers in charge of. */
  bosses?: number[];
  /** What was built, how many, and in (or by) which building it is, -1 for none. */
  built?: Work;
  /** What was ordered, or marked as a zone: the same way, before anything of it stands. */
  ordered?: Work;
}

export interface Work {
  what: number;
  n: number;
  at: number;
}

type Pair = [key: number, n: number];
const write = (pairs: readonly Pair[]): string => `d${pairs.map(([k, n]) => `.${k}-${n}`).join('')}`;
const read = (text: string): Pair[] =>
  text
    .split('.')
    .slice(1)
    .map((part) => part.split('-').map(Number) as Pair);

/** What the pairs after a [0, section] are. */
const MORE = 1;
const FEWER = 2;
const BOSSES = 3;

const minutes = (t: number) => Math.floor(t / 60);
const head = (kind: number, t: number, who: number): Pair[] => [[kind, Math.floor(minutes(t) / 10000)], [0, minutes(t) % 10000], [0, who + 1]];

export function encodeDeed(d: Deed): string {
  const work = d.built ?? d.ordered;
  if (work) return write([...head(d.built ? 2 : 3, d.t, d.who), [work.what, Math.min(9999, work.n)], [0, work.at + 1]]);
  const part = (section: number, pairs: Pair[]): Pair[] => (pairs.length ? [[0, section], ...pairs] : []);
  const people = (sign: number) => (d.sent ?? []).filter(([, n]) => n * sign > 0).map(([place, n]): Pair => [Math.min(99, Math.abs(n)), place]);
  return write([...head(1, d.t, d.who), ...part(BOSSES, (d.bosses ?? []).map((anchor) => [1, anchor])), ...part(MORE, people(1)), ...part(FEWER, people(-1))].slice(0, PAIRS));
}

function decodeDeed(text: string): Deed | null {
  const pairs = read(text);
  if (pairs.length < 4) return null;
  const [[kind, high], [, low], [, who], ...rest] = pairs;
  const deed: Deed = { t: (high * 10000 + low) * 60, who: who - 1 };
  if (kind === 2 || kind === 3) return rest.length === 2 ? { ...deed, [kind === 2 ? 'built' : 'ordered']: { what: rest[0][0], n: rest[0][1], at: rest[1][1] - 1 } } : null;
  if (kind !== 1) return null;
  const sent: [number, number][] = [];
  const bosses: number[] = [];
  let section = 0;
  for (const [n, place] of rest) {
    if (!n) section = place;
    else if (section === BOSSES) bosses.push(place);
    else sent.push([place, section === FEWER ? -n : n]);
  }
  return { ...deed, ...(sent.length ? { sent } : {}), ...(bosses.length ? { bosses } : {}) };
}

/** What is kept of all this, by the place it is kept under. */
export type DeedTexts = ReadonlyMap<number, string>;

/** The kept texts among a hall's stored plans. */
export function deedTexts(value: unknown): Map<number, string> {
  const out = new Map<number, string>();
  if (!value || typeof value !== 'object') return out;
  for (const [key, text] of Object.entries(value)) {
    const place = /^a\d{4}$/.test(key) ? Number(key.slice(1)) : 0;
    if (isDeedPlace(place) && typeof text === 'string') out.set(place, text);
  }
  return out;
}

/** The deeds kept, the newest first. */
export function deedsOf(texts: DeedTexts): Deed[] {
  const out: { place: number; deed: Deed }[] = [];
  for (const [place, text] of texts) {
    const deed = place < PENDING_AT || (place >= ORDERED_AT && place < OWN_AT) ? decodeDeed(text) : null;
    if (deed) out.push({ place, deed });
  }
  return out.sort((a, b) => b.deed.t - a.deed.t || a.place - b.place).map(({ deed }) => deed);
}

/** A city as it stands, for telling whether something ordered is built. */
export interface Standing {
  zones: ZoneGrid;
  layout: Layout;
  ties: FieldTies | null | undefined;
  ovens: ReadonlyMap<number, string> | null | undefined;
  storeys: ReadonlyMap<number, string> | null | undefined;
  /** Which warehouses working buildings are tied to (see outBindsOf). */
  binds?: ReadonlyMap<number, number> | null;
}

/** Whether something ordered on a cell stands by now, and by (or in) which building; 'gone' when there is nothing of it. */
function stateOf(what: number, i: number, s: Standing): { at: number } | 'waits' | 'gone' {
  const b: Building | undefined = s.layout.buildings[s.layout.at[i]];
  const z = s.zones[i];
  const farm = () => s.layout.buildings[farmOf(s.layout, i, s.ties)]?.anchor ?? -1;
  if (what <= SAWMILL || what === MINE || what === BARRACKS || what === SMITHY || what === DISTRICT) return !b || WORKS[b.kind] !== what || b.anchor !== i ? 'gone' : b.planned ? 'waits' : { at: i };
  if (what === HOME) return b?.kind === 'home' && !b.planned ? { at: -1 } : z === RESIDENTIAL || b?.kind === 'home' ? 'waits' : 'gone';
  if (what > STOREY && what !== BUNKS && what !== SMELTER && what !== DISTRICT) return b?.kind !== 'home' ? 'gone' : storeysOf(s.storeys, b.anchor).built >= what - STOREY ? { at: b.anchor } : storeysOf(s.storeys, b.anchor).wanted >= what - STOREY ? 'waits' : 'gone';
  if (what === ROADS) return z === ROAD ? { at: -1 } : z === ROAD_PLAN ? 'waits' : 'gone';
  if (what === PASTURES) return z === PASTURE || z === FEEDER || z === FEEDER_PLAN ? { at: farm() } : z === PASTURE_PLAN ? 'waits' : 'gone';
  if (what === BEDS) return !isField(z) ? 'gone' : z === FIELD ? 'waits' : { at: farm() };
  if (what === FEEDERS && !b) return z === FEEDER ? { at: farm() } : z === FEEDER_PLAN ? 'waits' : 'gone';
  if (!b) return 'gone';
  const k = b.cells.indexOf(i);
  const it = what === FEEDERS ? floorsIn(b, s.ovens).find((f) => f.k === k && f.feeder) : ovensIn(b, s.ovens).find((o) => o.k === k);
  return !it || it.state === 'down' ? 'gone' : it.state === 'built' ? { at: b.anchor } : 'waits';
}

/** The building something ordered is, or is for (its cell), -1 for none. */
function orderedFor(o: Order): number {
  if (o.kind === 'oven') return o.anchor;
  if (o.kind === 'feeder' || o.kind === 'beds') return o.farm;
  return o.what === 'storey' ? o.storey! : o.what === 'pasture' ? (o.ties?.[0]?.[1] ?? -1) : o.what === 'home' || o.what === 'road' ? -1 : (o.edits[0]?.index ?? -1);
}

/** What an order has built, cell by cell; and what of it is there at once. */
function ordered(o: Order, s: Standing): { waits: Pair[]; now: { what: number; at: number } | null } {
  const none = { waits: [], now: null };
  if (o.kind === 'oven') {
    const b = s.layout.buildings.find((x) => x.anchor === o.anchor);
    return b ? { waits: [[b.kind === 'mill' ? STONES : b.kind === 'barracks' ? BUNKS : b.kind === 'smithy' ? SMELTER : OVEN, b.cells[o.k]]], now: null } : none;
  }
  if (o.kind === 'feeder') {
    const cell = o.k < 0 ? o.i : s.layout.buildings.find((x) => x.anchor === o.farm)?.cells[o.k];
    return cell === undefined ? none : { waits: [[FEEDERS, cell]], now: null };
  }
  if (o.kind === 'beds') return o.sow ? none : { waits: o.cells.map((i) => [BEDS, i]), now: null };
  if (o.what === 'store') return { waits: [], now: { what: STORE, at: -1 } };
  if (o.what === 'zone') return { waits: [], now: { what: SAW_ZONE, at: o.ties?.[0]?.[1] ?? -1 } };
  if (o.what === 'gather' || o.what === 'bind' || o.what === 'move' || o.what === 'survey' || o.what === 'commander' || o.what === 'boss' || o.what === 'market') return none;
  if (o.what === 'storey') return { waits: [[STOREY + storeysOf(s.storeys, o.storey!).built + 1, o.storey!]], now: null };
  if (o.what === 'road' || o.what === 'pasture') return { waits: o.edits.map(({ index }) => [o.what === 'road' ? ROADS : PASTURES, index]), now: null };
  return { waits: [[o.what === 'home' ? HOME : WORKS[o.what], o.edits[0].index]], now: null };
}

/** Whom the leaders have where: the people the steward shares out (or only those the bosses took on), and the bosses the steward put in charge. */
export interface Posted {
  steward: boolean;
  people: ReadonlyMap<number, number>;
  bosses: readonly number[];
}

/** Whom the leaders have where, for what is written down of it (see deeds.ts); null where nobody leads. */
export function postedOf(crew: Crew | null, steward: boolean): Posted | null {
  if (!crew || !(steward || crew.bosses.size || crew.hired.size)) return null;
  const people = new Map([...(steward ? crew.wants : crew.hired)].filter(([, n]) => n > 0));
  if (steward) {
    const inside = [...crew.wants.values()].reduce((n, k) => n + k, 0);
    for (const [place, n] of [[TO_CARRY, crew.jobs[TRANSPORT]], [TO_BUILD, crew.jobs[BUILDING]], [TO_GATHER, crew.jobs[WORKERS] - inside]]) if (n > 0) people.set(place, n);
  }
  return { steward, people, bosses: [...crew.appointed] };
}

/** The book the deeds of a city's leaders are written down in, while its country is run. */
export class DeedBook {
  private readonly texts: Map<number, string>;
  private readonly changed = new Set<number>();
  private pending: Pair[] = [];
  private readonly lost = new Map<string, number>();
  private posted: Posted | null = null;
  /** What the steward put up, `what/cell`, and whether it was seen there since it was marked. */
  private readonly own = new Map<string, boolean>();

  constructor(texts: DeedTexts = new Map()) {
    this.texts = new Map(texts);
    for (let k = 0; k < PENDING_KEPT; k++) this.pending.push(...read(this.texts.get(PENDING_AT + k) ?? '').filter(([, i]) => i < ZONE_CELLS));
    for (let k = 0; k < OWN_KEPT; k++) for (const [what, i] of read(this.texts.get(OWN_AT + k) ?? '')) if (what) this.own.set(`${what}/${i}`, false);
    const kept = Array.from({ length: POSTS_KEPT }, (_, k) => read(this.texts.get(POSTS_AT + k) ?? '')).flat();
    if (kept[0]?.[0] === 99) {
      const people = new Map<number, number>();
      const bosses: number[] = [];
      for (const [n, place] of kept.slice(1)) {
        if (n) people.set(place, (people.get(place) ?? 0) + n);
        else bosses.push(place);
      }
      this.posted = { steward: kept[0][1] === 1, people, bosses };
    }
  }

  /** All that is kept, as it is now. */
  get kept(): DeedTexts {
    return this.texts;
  }

  /** Whether something on a cell is the steward's own work: a building by its first cell (HOME, STORE, MILL ...), or a tie (BOUND). */
  owns(what: number, i: number): boolean {
    return this.own.has(`${what}/${i}`);
  }

  private keepOwn(): void {
    // The first pair says that this is kept at all.
    this.spread(OWN_AT, OWN_KEPT, [[0, 0], ...[...this.own.keys()].map((key) => key.split('/').map(Number) as Pair)]);
  }

  /** Forgets what is no longer there, so that what the player puts up on the same ground later is the player's. */
  private lookOver(s: Standing, t: number): void {
    let changed = !this.texts.has(OWN_AT);
    // From before this was kept: the workplaces the log tells of.
    if (changed) for (const { who, built } of deedsOf(this.texts)) if (who === STEWARD_DID && built && built.what <= SAWMILL && built.at >= 0) this.own.set(`${built.what}/${built.at}`, true);
    for (const [key, seen] of this.own) {
      const [what, i] = key.split('/').map(Number);
      const b = s.layout.buildings[s.layout.at[i]];
      const stands = b?.anchor === i;
      const there = what === STORE || what === MARKET ? s.zones[i] === WAREHOUSE : what === BOUND ? outBindsOf(i, s.binds).length > 0 : what === BOUND_IN ? stands && inputBindsOf(i, s.binds, ownsInputSlots(b)).length > 0 : what === BOSS_NAMED || what === LOOSE || what === LOOSE_IN ? stands : stateOf(what === COMMANDER ? BARRACKS : what, i, s) !== 'gone';
      const lost = `own/${key}`;
      if (there) {
        if (!seen) this.own.set(key, true);
        this.lost.delete(lost);
        continue;
      }
      const since = this.lost.get(lost) ?? t;
      this.lost.set(lost, since);
      if (!seen && t - since < LOST_AFTER) continue;
      this.lost.delete(lost);
      this.own.delete(key);
      // A tie that was there and that the steward did not take off.
      if (seen && stands && (what === BOUND || what === BOUND_IN)) this.own.set(`${what === BOUND ? LOOSE : LOOSE_IN}/${i}`, true);
      changed = true;
    }
    if (changed) this.keepOwn();
  }

  /** What changed since this was last asked, to be stored (null: nothing is kept there any more). */
  takeChanges(): Map<number, string | null> | null {
    if (!this.changed.size) return null;
    const out = new Map([...this.changed].map((place) => [place, this.texts.get(place) ?? null] as const));
    this.changed.clear();
    return out;
  }

  private put(place: number, text: string | null): void {
    if ((this.texts.get(place) ?? null) === text) return;
    if (text === null) this.texts.delete(place);
    else this.texts.set(place, text);
    this.changed.add(place);
  }

  /** Keeps pairs in as many places as they take, the rest of those emptied; those there is no room for are left out. */
  private spread(from: number, places: number, pairs: readonly Pair[]): void {
    for (let k = 0; k < places; k++) {
      const part = pairs.slice(k * PAIRS, (k + 1) * PAIRS);
      this.put(from + k, part.length ? write(part) : null);
    }
  }

  /** Writes a deed down in its ring: in an empty place, or over the oldest. */
  private add(deed: Deed): void {
    const marks = deed.ordered && deed.ordered.what >= CUT && deed.ordered.what <= PICK;
    const [from, kept] = deed.built ? [BUILT_AT, BUILT_KEPT] : marks ? [GATHER_AT, GATHER_KEPT] : deed.ordered ? [ORDERED_AT, ORDERED_KEPT] : [PEOPLE_AT, PEOPLE_KEPT];
    let place = from;
    let oldest = Infinity;
    for (let k = from; k < from + kept; k++) {
      const text = this.texts.get(k);
      const old = text === undefined ? null : decodeDeed(text);
      const t = old ? old.t : -Infinity;
      if (t < oldest) [place, oldest] = [k, t];
      const same = deed.built && old?.built && old.who === deed.who && old.built.what === deed.built.what && old.built.at === deed.built.at && deed.t - old.t < TOGETHER;
      if (same) {
        this.put(k, encodeDeed({ ...deed, built: { ...deed.built!, n: deed.built!.n + old!.built!.n } }));
        return;
      }
      // More of the same ordered goes with the first of it, so that what is ordered all the time still makes an entry every half an hour.
      const [now, was] = [deed.ordered, old?.ordered];
      if (old && now && was && old.who === deed.who && was.what === now.what && was.at === now.at && deed.t - old.t < TOGETHER) {
        this.put(k, encodeDeed({ ...old, ordered: { ...was, n: was.n + now.n } }));
        return;
      }
    }
    this.put(place, encodeDeed(deed));
  }

  /** Leaders had something marked at `t` (server seconds), in a city that stood like `s` just before; what is for a building with a boss is the boss's. */
  order(orders: readonly Order[], s: Standing, boss: (anchor: number) => boolean, t: number): void {
    for (const o of orders) {
      const { waits, now } = ordered(o, s);
      if (o.kind === 'city') this.take(o, t);
      if (now) this.add({ t, who: STEWARD_DID, built: { ...now, n: 1 } });
      if (o.kind === 'city' && o.what === 'gather')
        for (const [what, of] of [[CUT, isWood], [QUARRY, isStone], [PICK, (kind: number) => kind === SEED]] as const) {
          const n = o.marks!.filter(([, kind]) => of(kind)).length;
          if (n) this.add({ t, who: STEWARD_DID, ordered: { what, n, at: -1 } });
        }
      // What was ordered already and still waits is not told again.
      const fresh = waits.filter(([what, i]) => !this.pending.some(([w, j]) => w === what && j === i));
      if (!fresh.length) continue;
      this.pending.push(...fresh);
      const at = orderedFor(o);
      this.add({ t, who: o.kind !== 'city' && boss(at) ? at : STEWARD_DID, ordered: { what: fresh[0][0], n: fresh.length, at } });
    }
    this.keepPending();
  }

  /** The steward gave another country `n` things of `kind`. */
  gave(kind: number, n: number, t: number): void {
    this.add({ t, who: STEWARD_DID, ordered: { what: GIVEN, n, at: kind } });
  }

  /** Keeps what the steward marks as theirs, and tells of what is moved. */
  private take(o: CityOrder, t: number): void {
    if (o.what === 'move') this.add({ t, who: STEWARD_DID, ordered: { what: MOVED, n: 1, at: -1 } });
    if (o.survey !== undefined) this.add({ t, who: STEWARD_DID, ordered: { what: SURVEY, n: 1, at: -1 } });
    if (o.trade) {
      for (const { gk, gn, left } of o.trade[1]) if (left) this.add({ t, who: STEWARD_DID, ordered: { what: MARKET, n: gn * left, at: gk } });
      if (o.edits.length) for (const what of [STORE, MARKET]) this.own.set(`${what}/${o.edits[0].index}`, false);
      this.keepOwn();
    }
    if (o.commander !== undefined) {
      this.add({ t, who: STEWARD_DID, ordered: { what: COMMANDER, n: 1, at: o.commander } });
      this.own.set(`${COMMANDER}/${o.commander}`, false);
      this.keepOwn();
    }
    if (o.boss !== undefined) {
      this.add({ t, who: STEWARD_DID, ordered: { what: BOSS_NAMED, n: 1, at: o.boss } });
      this.own.set(`${BOSS_NAMED}/${o.boss}`, false);
      this.keepOwn();
    }
    if (o.bind) this.add({ t, who: STEWARD_DID, ordered: { what: o.bind[1].length ? BOUND : UNBOUND, n: 1, at: o.bind[0] } });
    if (o.input) this.add({ t, who: STEWARD_DID, ordered: { what: o.input[1].length ? BOUND_IN : UNBOUND_IN, n: 1, at: o.input[0] } });
    const home = o.what === 'home' || (o.what === 'move' && o.edits[0]?.to === RESIDENTIAL);
    const what = home ? HOME : o.what === 'store' ? STORE : o.input ? BOUND_IN : o.bind ? BOUND : WORKS[o.what];
    const tie = o.bind ?? o.input;
    if (!what || (!tie && !o.edits.length)) return;
    const key = `${what}/${tie ? tie[0] : o.edits[0].index}`;
    if (tie && !tie[1].length) this.own.delete(key);
    else this.own.set(key, false);
    this.keepOwn();
  }

  private keepPending(): void {
    this.pending = this.pending.slice(-PENDING_KEPT * PAIRS);
    this.spread(PENDING_AT, PENDING_KEPT, this.pending);
  }

  /** Writes down what of all that was ordered stands by `t`; what is fitted out in a building with a boss is the boss's. */
  settle(s: Standing, boss: (anchor: number) => boolean, t: number): void {
    this.lookOver(s, t);
    if (!this.pending.length) return;
    const left = this.pending.filter(([what, i]) => {
      const state = stateOf(what, i, s);
      const key = `${what}/${i}`;
      if (state === 'gone') {
        const since = this.lost.get(key) ?? t;
        this.lost.set(key, since);
        if (t - since < LOST_AFTER) return true;
      }
      this.lost.delete(key);
      if (state === 'waits') return true;
      if (state !== 'gone') {
        const inside = what >= PASTURES && what <= BEDS && state.at >= 0;
        this.add({ t, who: inside && what !== PASTURES && boss(state.at) ? state.at : STEWARD_DID, built: { what, n: 1, at: state.at } });
      }
      return false;
    });
    if (left.length === this.pending.length) return;
    this.pending = left;
    this.keepPending();
  }

  /** Writes down who was sent where since the last time, once `every` seconds have gone by since; `now` null: nobody leads. */
  post(now: Posted | null, t: number, every = PEOPLE_EVERY): void {
    // The next steward starts afresh.
    if (!now?.steward && this.posted?.steward) {
      for (const key of [...this.own.keys()]) if (key.startsWith(`${LOOSE}/`) || key.startsWith(`${LOOSE_IN}/`)) this.own.delete(key);
      this.keepOwn();
    }
    if (!now) {
      if (!this.posted) return;
      this.posted = null;
      this.spread(POSTS_AT, POSTS_KEPT, []);
      return;
    }
    // Another leads now: all that is theirs is new.
    const old = this.posted?.steward === now.steward ? this.posted : null;
    const sent: [number, number][] = [];
    for (const place of new Set([...now.people.keys(), ...(old?.people.keys() ?? [])])) {
      const n = (now.people.get(place) ?? 0) - (old?.people.get(place) ?? 0);
      if (n) sent.push([place, n]);
    }
    const bosses = now.bosses.filter((anchor) => !old?.bosses.includes(anchor));
    if (old && !sent.length && !bosses.length && old.bosses.length === now.bosses.length) return;
    if (old && t - this.lastPosted() < every) return;
    // Most people first: what does not fit is left out.
    sent.sort((a, b) => Number(b[1] > 0) - Number(a[1] > 0) || Math.abs(b[1]) - Math.abs(a[1]) || a[0] - b[0]);
    if (now.steward) {
      if (sent.length || bosses.length) this.add({ t, who: STEWARD_DID, sent, bosses });
    } else for (const one of sent) this.add({ t, who: one[0], sent: [one] });
    this.posted = { steward: now.steward, people: new Map(now.people), bosses: [...now.bosses] };
    this.spread(POSTS_AT, POSTS_KEPT, [
      [99, now.steward ? 1 : 2],
      ...now.bosses.map((anchor): Pair => [0, anchor]),
      ...[...now.people].flatMap(([place, n]) => Array.from({ length: Math.ceil(n / 98) }, (_, k): Pair => [Math.min(98, n - k * 98), place])),
    ]);
  }

  private lastPosted(): number {
    let last = -Infinity;
    for (let k = PEOPLE_AT; k < PEOPLE_AT + PEOPLE_KEPT; k++) {
      const text = this.texts.get(k);
      if (text) last = Math.max(last, decodeDeed(text)?.t ?? -Infinity);
    }
    return last;
  }
}
