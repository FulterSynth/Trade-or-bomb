import { BAKERY, BARRACKS, BOSS_NAMED, BOUND, BOUND_IN, COMMANDER, HOME, LOOSE, LOOSE_IN, MARKET, MILL, SAWMILL, SAW_ZONE, STORE } from './deeds';
import { isMeatAnimal, PAIR, type PenPlan } from './animals';
import { CORE_SIDE, onLand } from './cells';
import { HALL_SIZE } from './config';
import { PLANTS, POTATO_YIELD, wheatOf } from './crops';
import { THIRDS } from './grove';
import { type GatherGrid, reachAt, REACH_CELLS, SAPLINGS_MARK, UNBUILD } from './gather';
import { accepts, amountOf, ANY_STONE, COAL, FISH, FLOUR, GRAIN, IRON_ORE, isStone, isWood, LOG, MEAT, POTATO, SEED, SAPLING, STONE, STORE_STACK, WHEAT, WOOD, WOODS } from './items';
import { type Looks, MATERIAL_ITEMS, materialOfItem } from './looks';
import { BOSS_FROM, foodLacks, FULL_CREW } from './market';
import { bedsFor, type Estate, larderOf, millsShort, MEAT_LASTS, type Leaders, pilesUp } from './orders';
import { needsOven, ovensIn, placeForOven } from './ovens';
import { markedPasture } from './pasture';
import { cellAt, cellIndex } from './routes';
import { type CellChange, costOf, districtPrice, isDoomed } from './sites';
import { seatCells } from './territory';
import { doorCells } from './stock';
import { inputBindsOf, MAX_STORES, outBindsOf, ownsInputSlots, setInputBindsInMap, setOutBindsInMap } from './stores';
import { MAX_STOREYS, storeysOf } from './storeys';
import { BLOCK_CELLS, blockOf, isLot, isStreet, LOT, lotOf, LOTS, lotsIn } from './streets';
import { offersOf, restall } from './stall';
import type { Offer } from './trade';
import { type Surveys, surveyed, WATER } from './underground';
import { type Building, FIELD_SOWN, FIELD_TO_SOW, footprint, type FreeWork, gapTo, homeRoom, isField, isHome, isPasture, layoutOf, markedZone, PASTURE_PLAN, RESIDENTIAL, ROAD, ROAD_PLAN, WAREHOUSE, WORK_PART_N, WORK_PART_W, workAnchor, ZONE_CELLS, type ZoneGrid, isWorkplace } from './zones';

// The town hall's steward runs the whole city as its player would: besides
// giving out the work (market.ts) and ordering what goes into buildings
// (orders.ts), they have the city itself built. What comes first is that its
// people live, then that they are happy:
//
//   1. food: something to bake (a pier where there is water, or else a farm
//      and a mill) and a bakery, more of them when those there are too few;
//   2. something for the ovens to burn: woods planted in step with the
//      people, before the wild trees and their saplings run out;
//   3. a roof for everyone who has none (a few plots, then up to three
//      storeys on each before more land is taken), and a warehouse with room
//      in it;
//   4. what all that is built of: trees and boulders marked to gather, a
//      sawmill with its work zone;
//   5. other kinds of food (animals early on: every kind makes everyone
//      happier), and once everyone is fed and housed room for more children,
//      more workplaces for those without work, and roads.
//
// Land is what a grown city runs out of, so none of it is spent twice: no
// more warehouses go up while half the room in them is empty, and no more
// ovens or millstones while food for the day is there.
//
// Only a little is under way at a time, so that what comes first is not kept
// waiting for logs and hands by the rest. They only mark things, as the
// player would, on open land; the people build them out of what there is.
// What they put up off the plan, or did before there was one, they move, one
// thing at a time while all is well: it is pulled down, and goes up again in
// its place. Nothing of the player's is pulled down or given away, and once the player
// takes something off the map the steward leaves that very place alone for a
// while (see spare.ts), and goes on with the rest.
//
// They build to a plan (see streets.ts): straight streets round the town hall
// and blocks of four lots between them. A block is for one thing: homes, or
// working buildings with a warehouse and a yard to put things down in, or a
// farm, or its beds. Blocks of homes go up by one another and so do those of
// work, and woods are planted on the edge of town. So people live side by side near the town hall, what one
// makes lies next to whoever needs it, and all the streets stay open. Only
// where no lot is left does something go up off the plan.
//
// They run the one city whose town hall they sit in: all they are told of is
// its own ground. Worked out alike while it is watched (people.ts) and for
// the time nobody was there (offline.ts).

export type CityWork = 'farm' | 'mill' | 'bakery' | 'port' | 'sawmill' | 'mine' | 'smithy' | 'district' | 'survey' | 'barracks' | 'commander' | 'boss' | 'market' | 'home' | 'storey' | 'store' | 'zone' | 'gather' | 'road' | 'pasture' | 'bind' | 'move';

/** One thing the steward has marked in the city: cells of its zones that change (all of them, or none), with what else goes with it. */
export interface CityOrder {
  kind: 'city';
  what: CityWork;
  edits: CellChange[];
  /** Cells tied to a building, by its north-west cell: a sawmill's work zone, a farm's pasture. */
  ties?: [cell: number, anchor: number][];
  /** Cells of the hall's reach to gather on, and what there. */
  marks?: [cell: number, kind: number][];
  /** The material what is planned here is to be built of. */
  look?: [cell: number, material: number][];
  /** A working building to be tied to warehouses for what it makes (by their numbers; none: untied again). */
  bind?: [anchor: number, stores: number[]];
  /** A mill or a bakery to be tied to the warehouses it fetches from, likewise. */
  input?: [anchor: number, stores: number[]];
  /** The number of the warehouse the cells go to: a new one, or one made bigger. */
  store?: number;
  /** The cell in the middle of the ground to be surveyed (see underground.ts). */
  survey?: number;
  /** A warehouse (its number) kept for trade with other countries, and what is offered there from now on. */
  trade?: [store: number, offers: Offer[]];
  /** The barracks that get a commander (see army.ts). */
  commander?: number;
  /** The working building that gets a boss (see market.ts), as its player would put one there. */
  boss?: number;
  /** The home to get one more storey. */
  storey?: number;
  /** The animals a farm is to keep. */
  pen?: [anchor: number, plan: PenPlan];
}

/** What the steward goes by besides what feeds the city (see Estate). Cells up to REACH_CELLS are those of the hall's reach. */
export interface City {
  /** Days there is food for. */
  fed: number;
  /** How many are hungry now. */
  hungry: number;
  /** Everyone living there but the soldiers with a bunk, and how many homes have room for, plots waiting for one among them. */
  people: number;
  room: number;
  storeys: ReadonlyMap<number, string> | null | undefined;
  /** What building sites are short of. */
  sites: readonly (readonly [number, number])[];
  /** Logs the ovens are to burn soon. */
  fuel: number;
  /** The door of the town hall. */
  door: number;
  reach: (g: number) => boolean;
  water: (i: number) => boolean;
  trees: (g: number) => number;
  rocks: (g: number) => number;
  /** Saplings still to take from the wild trees on a cell, and how many trees its foresters planted stand or grow. */
  saplings: (g: number) => number;
  planted: number;
  /** The wild plants to gather on a cell now: SEED or POTATO, or 0. */
  wild: (g: number) => number;
  marks: GatherGrid | null;
  /** Which warehouse each cell is of, and how many things they hold in all. */
  stores: Uint8Array;
  stored: number;
  /** How many things lie on a cell. */
  held: (i: number) => number;
  binds: ReadonlyMap<number, number> | null | undefined;
  /** How many things of a kind a warehouse holds, and whether its player keeps room in it for some kinds. */
  inStore: (id: number, kind: number) => number;
  quotas: (id: number) => boolean;
  /** Whether something is the steward's own work (see DeedBook.owns). */
  owns: (what: number, i: number) => boolean;
  looks: Looks | null | undefined;
  /** Whether the server keeps piers, storeys, animals, mines, smithies, barracks with their commanders, and trade. */
  can: { port: boolean; storeys: boolean; herds: boolean; mines?: boolean; smithy?: boolean; district?: boolean; army?: boolean; trade?: boolean; bosses?: boolean };
  /** The warehouses kept for trade, by number, and what each offers. */
  trade: ReadonlyMap<number, readonly Offer[]> | null | undefined;
  /** The country's surveys, and what lies under a cell of its zones: they may ask only where a survey told of it. */
  surveys: Surveys | null | undefined;
  under: (i: number) => number;
  /** Whether a cell past the border is flat ground nobody has: what an office of the border could add (see districts.ts). */
  outer?: (i: number) => boolean;
  /** Wild animals within reach: their kind, and how many. */
  wilds: () => readonly (readonly [species: number, n: number])[];
  /** Whether the player took something off a cell of the hall's reach lately (see spare.ts): it is left alone. */
  spared: (g: number) => boolean;
  /** How many grown-ups there is no work for but, now and then, some chore. */
  jobless: number;
  /** How many are to grow up yet, and look for work then. */
  children: number;
}

/** How full a warehouse a workplace is tied to may be, and how full it is when the steward unties it. */
const TIE_BELOW = 0.65;
const UNTIE_FROM = 0.85;
/** The working buildings that are tied to warehouses, in the order they get them: what feeds the city first. */
const CHAIN = ['farm', 'mill', 'bakery', 'port', 'sawmill', 'mine', 'smithy'] as const;
/** How far (cells) from a workplace a warehouse of its chain may be: its workers carry there all they make. */
const CHAIN_REACH = 5;
/** The most warehouses a mill or a bakery is tied to for what it works on, and how much of that lies there when it is. */
const MOST_INPUTS = 2;
/** The most it is tied to for what it makes: past that a new one takes the place of the fullest, which is left to everybody. */
const MOST_OUTPUTS = 2;
const INPUT_FROM = 20;
/** Working buildings being put up at a time. */
const MOST_WORKS = 2;
/** Homes (of four) marked at a time. */
const MOST_HOMES = 2;
/** Cells across and down of what the steward builds. */
const SIZE = LOT;
/** Cells kept free round the town hall. */
const SQUARE = 2;
/** Working buildings, and warehouses, in a block at most: a lot of it stays open for what they make. */
const BLOCK_WORKS = 2;
const BLOCK_STORES = 2;
/** How many cells nearer a place counts for each thing in favour of it: a block already begun, a warehouse in it. */
const BEGUN = 4;
const BY_STORE = 3;
/** How much each cell to the nearest block of its own sort counts for a new one: a city has one quarter of homes and one of workplaces. */
const TO_KIN = 0.8;
/** How far round a farm the ground is kept for its beds while there is other land, and how many cells farther off that ground counts. */
const FARMLAND = 6;
const ON_FARMLAND = 10;
/** How much each cell to the nearest farm or pier counts: workplaces go up on that side of town, homes on the other. */
const TO_WORK = 0.35;
const FAR_SIDE = 16;
/** How much each cell between a workplace and a new warehouse for it counts. */
const TO_CHAIN = 2;
/** What a warehouse may be where there is no room for a whole one: cells across and down. */
const PATCHES = [[SIZE, SIZE], [SIZE, 1], [1, SIZE], [1, 1]] as const;
/** What a cell of road costs off the streets of the plan, to one on them. */
const OFF_STREET = 5;
/** How full warehouses are when they get more ground. */
const FULL_STORE = 0.75;
/** How full all warehouses together are to be for one more to go up for a chain, once there are so many cells of them. */
const HALF_EMPTY = 0.5;
const SHELVES_LEAST = 24;
/** How far round a sawmill its zone goes, and the fewest trees it is built for; and where there are nowhere so many, the fewest cells to plant trees on. */
const SAW_REACH = 4;
const SAW_TREES = 12;
const SAW_ROOM = 24;
/** So many trees are enough for the zone of one. */
const SAW_PLENTY = 60;
/** How far from the town hall woods are planted (cells). */
const EDGE = 10;
/** With fewer stones than this about, houses are built of logs alone and the stones kept for ovens and millstones. */
const FEW_STONES = 12;
/** How many trees are to be planted for each person (an oven burns a log for every seven meals, homes take one a person, and a tree takes three hours to grow), where no coal is dug; and the fewest, for a city just founded. */
const WOOD_EACH = 0.25;
const WOOD_LEAST = 24;
/** So many more, for those to come: a city grows faster than trees. Every twenty wild trees still standing make up for one. */
const WOOD_AHEAD = 40;
/** How many trees a grown city needs: until there are saplings for so many, planted or kept, no wild tree is felled that still has any (with none left nothing can ever be planted). */
const WOOD_GROWN = 150;
/** Trees standing for each person, planted ones or (a fifth as good, since they are felled once) wild, from which on the ovens will burn for more people too. */
const BURNS_FOR = 0.2;
/** Logs and stones the steward has gathered besides what is waited for, while nobody else brings any. */
const SPARE_LOGS = 6;
const SPARE_STONES = 4;
/** Cells marked to gather at a time (in a big city one for every MARKS_PER people), and the longest road (cells) laid at once. */
const MOST_MARKS = 12;
const MARKS_PER = 6;
const ROAD_MOST = 18;
/** Days of food from which on everyone counts as fed, and from which on there is plenty. */
const FED = 0.8;
const PLENTY = 1.5;
/** From how many people homes have room for on they go up before more land is taken. */
const LOW_TOWN = 24;
/** Homes with room for so few are put up as soon as there is plenty to eat. */
const FIRST_HOMES = 12;
/**
 * How many the beds and ovens of a city are to feed for each one its homes have
 * room for: the old make way for the young there (see roomForChild in folk.ts),
 * so there come to be nearly twice as many, and beds do not give all they
 * could every day.
 */
const TO_FEED = 2.2;
/** The same, from which on there may be more homes: not every bed is sown full at any time. */
const SOWN_FOR = 2;
/** How many more than live in a city now its beds and ovens are to feed. */
export const comingTo = (people: number, room: number): number => Math.max(0, Math.ceil(room * TO_FEED) - people);
/** How many people a city has before it digs a mine, and the most surveys the steward has done to find coal and iron ore. */
const MINE_FROM = 40;
/** From how many people on more workplaces go up for those without work, how many of all of them (as a share) that takes, from how many on (with those still to grow up) no more homes go up (one without a home is less happy, one without work is not), and the most buildings of a kind there are to be for that. */
const JOBS_FROM = 24;
const JOBLESS = 0.15;
const JOBLESS_MOST = 0.5;
const MOST_ALIKE = 4;
const MOST_SURVEYS = 4;
/** How many people a city has before it trades with others. */
const TRADE_FROM = 40;
/** How many people a city has before it gets barracks. */
const ARMY_FROM = 50;
/** How many people a city has before it takes more land, how many cells an office of the border is to add at least, and how many of them a city puts up. */
const GROW_FROM = 30;
const GROWN_BY = 40;
const MOST_OFFICES = 12;
/** The middles of the squares surveyed: one on each side of the town hall, cells from it. */
const SURVEY_AT = 7;
/** How many cells nearer a place for a mine counts for each of its cells with coal, or with iron ore, under it. */
const BY_COAL = 6;
const BY_IRON = 2;
/** Cells of a pasture across and down, and the animals kept on it. */
const PEN = [3, 2] as const;
const HERD_KEPT = 4;
/** From how many people on animals are kept. */
const HERD_FROM = 8;
/** Wild potatoes marked while there is less than a day's food. */
const WILD_MARKS = 8;

const HALF = (HALL_SIZE - 1) / 2;
const STEPS: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const inside = (i: number, land: Uint8Array | null | undefined): boolean => {
  return onLand(land, i);
};

/** What the steward has marked in the city now. */
export function cityOrders(e: Estate, l: Leaders, c: City): CityOrder[] {
  if (!e.people) return [];
  const out: CityOrder[] = [];
  const grid: ZoneGrid = e.zones.slice();
  const ground = new Ground(grid, e, l, c);
  const standing = e.layout.buildings.filter((b) => !isDoomed(b, e.doomed));
  const all = (kind: string) => standing.filter((b) => b.kind === kind);
  const built = (kind: string) => all(kind).filter((b) => !b.planned);
  const have = (want: number) => amountOf(e.have, want);
  let works = standing.filter((b) => b.planned).length;
  /** What building sites wait for, those marked just now among them. */
  let logs = 0;
  let stones = 0;
  for (const [kind, n] of c.sites) {
    if (kind === WOOD || isWood(kind)) logs += n;
    else if (kind === ANY_STONE || isStone(kind)) stones += n;
  }

  const wild = wildOf(c);
  const noStones = have(ANY_STONE) + wild.rocks < FEW_STONES;
  const noTrees = !have(WOOD) && !c.planted && !wild.trees;
  /** What a building is to be of where the land has no stones, or no trees: all of the other. */
  const material = (): number => (noStones && !noTrees ? materialOfItem(plenty(WOODS, e.have, LOG)) : noTrees && !noStones ? materialOfItem(plenty([4, 12], e.have, STONE)) : 0);

  const place = (order: CityOrder): void => {
    for (const { index, to } of order.edits) grid[index] = to;
    ground.read();
    out.push(order);
  };
  /** Plans a working building where it fits best: whether there was a place. */
  const build = (kind: FreeWork & CityWork, planted = false, seam = 0): boolean => {
    if (works >= MOST_WORKS) return false;
    const at = kind === 'port' ? ground.pier() : kind === 'district' ? ground.edge() : ground.spot(kind, planted, seam);
    if (!at) return false;
    const cells = footprint(at.anchor, SIZE, SIZE)!;
    const look = material();
    const ties = kind === 'sawmill' ? ground.sawZone(at.anchor, cells) : [];
    place({
      kind: 'city',
      what: kind,
      edits: cells.map((index, k) => ({ index, from: 0, to: !k ? workAnchor(kind, false, at.door) : k < SIZE ? WORK_PART_W : WORK_PART_N })),
      ...(ties.length ? { ties: ties.map((i) => [i, at.anchor]) } : {}),
      ...(look || c.looks?.[at.anchor] ? { look: [[at.anchor, look]] } : {}),
    });
    works++;
    const times = kind === 'district' ? districtPrice(all('district').length) : 1;
    for (const [item, one] of costOf(kind, SIZE, SIZE, look)) {
      const n = one * times;
      if (item === WOOD || isWood(item)) logs += n;
      else stones += n;
    }
    return true;
  };

  // Something to eat: whatever there is to bake, and somewhere to bake it.
  const farms = all('farm');
  const piers = all('port');
  const bakeries = all('bakery');
  const source = piers.length > 0 || farms.length > 0 || (c.can.port && build('port')) || build('farm');
  if (source && !bakeries.length) build('bakery');
  if (farms.length && !all('mill').length) build('mill');
  const kitchen = built('bakery').length > 0 && (built('port').length > 0 || (built('farm').length > 0 && built('mill').length > 0));
  // Something for the ovens to burn: one more wood planted in time, where those there will not keep them going.
  const saws = all('sawmill');
  const coal = have(COAL) >= e.people / 4;
  /** Trees the city is to have planted, and whether wild ones are so few that their saplings are taken before they are felled. */
  const forest = Math.max(WOOD_LEAST, Math.ceil(WOOD_AHEAD + (coal ? 0 : Math.max(e.people, c.room * SOWN_FOR) * WOOD_EACH) - wild.trees / 20));
  const toPlant = Math.max(0, forest - c.planted - have(SAPLING));
  const scarce = c.planted + have(SAPLING) + wild.saplings < WOOD_GROWN;
  const burns = coal || c.planted + wild.trees / 5 >= BURNS_FOR * Math.max(e.people, c.room * SOWN_FOR);
  const woods = saws.reduce((n, b) => n + markedZone(b, e.ties).length, 0);
  if (kitchen && saws.length && saws.every((b) => !b.planned && markedZone(b, e.ties).length > 0) && (have(SAPLING) || !noTrees) && woods < forest && !build('sawmill', true) && works < MOST_WORKS) {
    // No room for one in a city built up: those there plant on what land is still open.
    // (One the player put there is given more only where the ovens go cold.)
    const mill = saws.find((b) => l.led(b.anchor) && (!burns || c.owns(SAWMILL, b.anchor) || c.owns(SAW_ZONE, b.anchor)));
    const cells = mill ? ground.woodland(mill, forest - woods) : [];
    if (mill && cells.length) out.push({ kind: 'city', what: 'zone', edits: [], ties: cells.map((i) => [i, mill.anchor]) });
  }
  // More of it, where those there have no room for more ovens or beds.
  const lacks = foodLacks(larderOf(e));
  if (kitchen && !works) {
    const full = (b: Building) => needsOven(b.kind) && !placeForOven(b, ovensIn(b, e.ovens));
    if ((lacks.ovens > 0 || pilesUp(e, 'bakery')) && bakeries.every(full)) build('bakery');
    // (Mills for all the beds will give before homes and woods take the land, whatever is ground now.)
    if (all('mill').length && (pilesUp(e, 'mill') ? all('mill').every(full) : millsShort(e, all('mill'), c.room * SOWN_FOR))) build('mill');
    if (lacks.beds > 0 && farms.length && farms.every((b) => !bedsFor(e, l, b, [], 1).length)) build('farm');
  }

  // A roof for everyone.
  const homeless = c.people - c.room;
  const homes = (n: number): boolean => {
    /** One more storey on homes, where there is none being put up yet: how many, with those going up already. */
    const higher = (any = false): number => {
      if (!c.can.storeys) return 0;
      // (Those the steward is to move are left low, as long as there is land to move them to.)
      // (Nor those of a material there is none of: a storey takes the same.)
      const lacked = (b: Building) => {
        const item = MATERIAL_ITEMS[c.looks?.[b.anchor] ?? 0];
        return !!item && !have(item);
      };
      const up = all('home').map((b) => ({ b, s: storeysOf(c.storeys, b.anchor) })).filter(({ b }) => (any || isLot(b.cells) || !c.owns(HOME, b.anchor)) && !lacked(b));
      const going = up.filter(({ s }) => s.wanted > s.built).length;
      const low = up.filter(({ b, s }) => !b.planned && s.wanted === s.built && s.wanted < MAX_STOREYS).sort((x, y) => x.s.wanted - y.s.wanted || homeRoom(y.b) - homeRoom(x.b) || x.b.anchor - y.b.anchor).slice(0, Math.max(0, n - going));
      for (const { b } of low) out.push({ kind: 'city', what: 'storey', edits: [], storey: b.anchor });
      return going + low.length;
    };
    // Once there are a few homes, up before out: a lot with three storeys leaves land for two more, for beds and woods, and nobody has far to go.
    if (c.room >= LOW_TOWN && higher()) return true;
    let some = false;
    for (const loose of [false, true]) {
      for (let k = 0; k < n; k++) {
        const at = ground.lot('home', loose) ?? (loose ? ground.loose('home') : null);
        if (!at) break;
        const cells = footprint(at.anchor, SIZE, SIZE)!;
        const look = material();
        const looks = cells.filter((i) => look !== (c.looks?.[i] ?? 0));
        place({ kind: 'city', what: 'home', edits: cells.map((index) => ({ index, from: 0, to: RESIDENTIAL })), ...(looks.length ? { look: looks.map((i) => [i, look]) } : {}) });
        some = true;
      }
      // No lots left: up, and only then on what land there is.
      if (some || higher(true)) return true;
    }
    return false;
  };
  // Children come with homes, so no more of those than the beds and ovens there are will feed.
  const larder = larderOf(e);
  const later = foodLacks({ ...larder, meat: larder.meat * MEAT_LASTS, people: Math.max(e.people, c.room * SOWN_FOR), beds: sown(e), ready: 0, raw: 0 });
  // Nor more than find work.
  const feeds = c.fed >= FED && burns && c.jobless + c.children <= Math.max(FULL_CREW, c.people * JOBLESS_MOST) && ((!later.beds && !later.ovens) || (c.fed >= PLENTY && c.room < FIRST_HOMES));
  if (homeless > 0 && (feeds || (!c.room && c.fed >= FED))) homes(Math.min(MOST_HOMES, Math.ceil(homeless / (SIZE * SIZE))));
  // The founders get one as soon as there is somewhere to bake, before the first bread, and logs to spare: it has room for them alone, so nobody more is to be fed.
  else if (!c.room && kitchen && !all('home').length && have(WOOD) >= logs + SPARE_LOGS) homes(1);

  // Somewhere to keep things.
  // (What is kept for trade takes only what is on offer: no room there for anything else.)
  // (Nor in one tied to a working building: that takes only what is made there.)
  let shelves = 0;
  let kept = c.stored;
  const shelf = new Map<number, { held: number; cells: number[] }>();
  c.stores.forEach((id, i) => {
    if (!id || c.trade?.has(id)) return;
    const it = shelf.get(id) ?? { held: 0, cells: [] };
    it.held += c.held(i);
    it.cells.push(i);
    shelf.set(id, it);
  });
  const tied = new Set(standing.filter((b) => !b.planned).flatMap((b) => outs(b)));
  c.stores.forEach((id, i) => {
    if (id && (c.trade?.has(id) || tied.has(id))) kept -= c.held(i);
    else if (id) shelves++;
  });
  /** Marks cells as a warehouse: a new one, or more of `id`. */
  const shelve = (cells: readonly number[], id: number, offers?: Offer[]): boolean => {
    const used = new Set(c.stores);
    let next = id || 1;
    while (!id && used.has(next)) next++;
    if (next > MAX_STORES) return false;
    place({ kind: 'city', what: offers ? 'market' : 'store', store: next, ...(offers ? { trade: [next, offers] } : {}), edits: cells.map((index) => ({ index, from: 0, to: WAREHOUSE })) });
    return true;
  };
  const store = (onLot = false, offers?: Offer[]): void => {
    const at = onLot ? ground.lot('store') : ground.spot('store');
    if (at && shelve(footprint(at.anchor, SIZE, SIZE)!, 0, offers)) return;
    if (onLot || offers) return;
    // No land for a whole one: whatever cells there are, beside one there is if they can be.
    const patch = ground.patch(new Map([...shelf].filter(([id, { cells }]) => !tied.has(id) && c.owns(STORE, cells[0])).flatMap(([id, { cells }]) => cells.map((i) => [i, id] as const))));
    if (patch) shelve(patch.cells, patch.id);
  };
  if (!shelves || kept > shelves * STORE_STACK * FULL_STORE) store();

  // Logs: a sawmill, once there is something to eat; and one with no work zone gets it.
  // (Where no wood is near, its foresters plant one, or the ovens go cold and everyone starves once the last tree is felled.)
  if (kitchen && !saws.length && !build('sawmill') && (have(SAPLING) || !noTrees)) build('sawmill', true);
  for (const b of saws) {
    if (!l.led(b.anchor) || markedZone(b, e.ties).length) continue;
    const cells = ground.sawZone(b.anchor, b.cells);
    if (cells.length) out.push({ kind: 'city', what: 'zone', edits: [], ties: cells.map((i) => [i, b.anchor]) });
  }

  // Animals for meat early on: everyone is happier for each kind of food there is, and a herd takes its time to grow.
  const herded = kitchen && c.fed >= FED && !c.hungry && c.people >= HERD_FROM && pasture();
  // Everyone fed and housed: more kinds of food, more people, roads. One thing at a time.
  if (kitchen && !works && homeless <= 0 && c.fed >= FED) {
    const other = (!piers.length && c.can.port && build('port')) || (!farms.length && build('farm')) || herded;
    if (!other && (c.people < c.room || !feeds || !homes(1))) road();
  }

  // Work for those who have none: more places where there is something to do every day (logs for the ovens, fish, stone and coal), wherever there are fewest.
  if (kitchen && !works && !c.hungry && c.fed >= FED && c.people >= JOBS_FROM && c.jobless >= Math.max(FULL_CREW, c.people * JOBLESS)) {
    const more: [Building[], () => boolean][] = [[saws, () => build('sawmill')]];
    if (c.can.port && piers.length) more.push([piers, () => build('port')]);
    if (c.can.mines && all('mine').length) more.push([all('mine'), () => build('mine')]);
    // (One more only where those there are have work every day, and a full crew for it.)
    more.filter(([there]) => there.length < MOST_ALIKE && there.every((b) => e.fishers(b) >= FULL_CREW)).sort((a, b) => a[0].length - b[0].length).some(([, put]) => put());
  }

  // Stone and coal from under the ground, once there is plenty to eat and people to spare.
  if (c.can.mines && kitchen && !works && homeless <= 0 && !c.hungry && c.fed >= FED && c.people >= MINE_FROM && !all('mine').length) mine();
  // Stone alone, where something waits for it and there is none left above the ground: ovens and millstones are made of it, so that does not wait for a roof for everyone.
  if (c.can.mines && kitchen && !works && stones > 0 && !have(ANY_STONE) && !wild.rocks && c.people >= MINE_FROM && !all('mine').some((b) => b.cells.some((i) => isStone(c.under(i))))) mine(ANY_STONE);
  // A smithy melts ore with coal: a mine for each of them, where those there are dig only one or neither.
  else if (c.can.mines && kitchen && !works && homeless <= 0 && !c.hungry && c.fed >= FED && c.people >= MINE_FROM && built('smithy').length && all('mine').length) {
    const digs = (kind: number) => all('mine').some((b) => b.cells.some((i) => c.under(i) === kind));
    const lacks = [COAL, IRON_ORE].find((kind) => !digs(kind));
    if (lacks) mine(lacks);
  }

  // More land, once no lot is left for a home: an office of the border (see districts.ts), one at a time, while there is what the next one takes (each is dearer).
  const offices = all('district');
  if (c.can.district && kitchen && !works && !c.hungry && c.fed >= FED && c.people >= GROW_FROM && offices.length < MOST_OFFICES && !ground.lot('home') && !ground.lot('home', true)) {
    const price = districtPrice(offices.length);
    const cost = costOf('district', SIZE, SIZE, material());
    if (!offices.length || cost.every(([item, n]) => have(item) >= n * price)) build('district');
  }

  // Weapons, once a mine or barracks stand.
  if (c.can.smithy && kitchen && !works && homeless <= 0 && !c.hungry && c.fed >= FED && c.people >= MINE_FROM && !all('smithy').length && (built('mine').length || built('barracks').length)) build('smithy');

  // What there is too much of is for sale, in a warehouse of its own (once: one the player makes an ordinary one again stays so).
  if (c.can.trade && !c.hungry) {
    const goods = { have: e.have, people: e.people, fed: c.fed, forges: all('smithy').length > 0 };
    const stall = c.stores.findIndex((id, i) => id > 0 && c.owns(MARKET, i));
    const offers = stall < 0 ? undefined : c.trade?.get(c.stores[stall]);
    if (offers) {
      const next = restall(offers, goods);
      if (next) out.push({ kind: 'city', what: 'market', edits: [], trade: [c.stores[stall], next] });
    } else if (stall < 0 && kitchen && !works && homeless <= 0 && c.fed >= FED && c.people >= TRADE_FROM) {
      const first = offersOf(goods);
      if (first.length && !out.some((o) => o.store)) store(false, first);
    }
  }

  // Somebody to drive thieves off: barracks with a commander, who takes on soldiers only while anybody steals (see musterOf in army.ts).
  if (c.can.army) {
    if (kitchen && !works && homeless <= 0 && !c.hungry && c.fed >= FED && c.people >= ARMY_FROM && !all('barracks').length) build('barracks');
    // (Once: whom the player dismisses stays dismissed.)
    const b = built('barracks').find((x) => c.owns(BARRACKS, x.anchor) && !c.owns(COMMANDER, x.anchor) && !l.plan(x.anchor));
    if (b) out.push({ kind: 'city', what: 'commander', edits: [], commander: b.anchor });
  }

  // Where many work one of them is put in charge, and leads on there without a steward too. (Once: whom the player dismisses stays dismissed.)
  if (c.can.bosses) {
    for (const b of standing) {
      if (b.planned || !isWorkplace(b.kind) || l.plan(b.anchor)?.boss || c.owns(BOSS_NAMED, b.anchor) || e.fishers(b) < BOSS_FROM) continue;
      out.push({ kind: 'city', what: 'boss', edits: [], boss: b.anchor });
    }
  }

  let moved = false;
  // What the steward put up askew goes, one thing at a time, while everybody is fed and nothing else is under way.
  if (kitchen && !works && out.every((o) => o.what === 'road' || o.what === 'boss') && !c.hungry && c.fed >= 1 && !grid.includes(RESIDENTIAL) && standing.length === e.layout.buildings.length) moved = tidy();
  if (!moved) chain();

  /** Whether the player set something for a building themselves. */
  function touched(b: Building): boolean {
    const plan = l.plan(b.anchor);
    return !!plan && (plan.max.size > 0 || (!!plan.boss && !c.owns(BOSS_NAMED, b.anchor)) || !!plan.aside) || (outBindsOf(b.anchor, c.binds).length > 0 && !c.owns(BOUND, b.anchor)) || (inputBindsOf(b.anchor, c.binds, ownsInputSlots(b)).length > 0 && !c.owns(BOUND_IN, b.anchor));
  }

  function tidy(): boolean {
    const askew = (b: Building, what: number) => !b.planned && b.w === SIZE && b.h === SIZE && !isLot(b.cells) && c.owns(what, b.anchor) && !touched(b);
    // What else is to go in time is no neighbour to keep away from.
    const leaving = new Set(standing.filter((b) => askew(b, b.kind === 'home' ? HOME : b.kind === 'mill' ? MILL : b.kind === 'bakery' ? BAKERY : 0)).flatMap((b) => b.cells));
    /** The lot there is for it once it is gone. */
    const fits = (kind: FreeWork | 'home' | 'store', cells: readonly number[]): readonly number[] | null => {
      const after = grid.slice();
      for (const i of cells) after[i] = 0;
      const free = new Ground(after, e, l, c, leaving);
      const at = free.lot(kind) ?? free.lot(kind, true);
      return at && footprint(at.anchor, SIZE, SIZE);
    };
    const pull = (cells: readonly number[]) => out.push({ kind: 'city', what: 'move', edits: [], marks: cells.map((i) => [i, UNBUILD]) });

    // Warehouses, while the rest hold what there is.
    for (let i = 0; i < ZONE_CELLS; i++) {
      if (grid[i] !== WAREHOUSE || !c.owns(STORE, i)) continue;
      const cells = footprint(i, SIZE, SIZE);
      const id = c.stores[i];
      if (!cells || !id || c.trade?.has(id) || isLot(cells) || cells.some((k) => c.stores[k] !== id) || c.stores.filter((s) => s === id).length !== cells.length) continue;
      // (Nor one a chain uses, or is about to.)
      const chained = (b: Building) => outBindsOf(b.anchor, c.binds).includes(id) || inputBindsOf(b.anchor, c.binds, ownsInputSlots(b)).some((x) => x.kind === 'store' && x.id === id) || (!outs(b).length && !c.owns(LOOSE, b.anchor) && cells.some((k) => gapTo(b, k) <= CHAIN_REACH));
      if (CHAIN.some((kind) => all(kind).some(chained)) || !fits('store', cells)) continue;
      if (kept > (shelves - cells.length) * STORE_STACK * FULL_STORE) {
        store(true);
        return true;
      }
      place({ kind: 'city', what: 'move', edits: cells.map((index) => ({ index, from: WAREHOUSE, to: 0 })) });
      return true;
    }
    // Mills and bakeries, once another stands in its place and there are ovens enough.
    if (lacks.ovens <= 0) {
      for (const [kind, what] of [['mill', MILL], ['bakery', BAKERY]] as const) {
        // (With no lot for it, the next one would stand askew again.)
        const b = built(kind).find((x) => askew(x, what) && fits(kind, x.cells));
        if (!b) continue;
        if (built(kind).some((x) => isLot(x.cells))) {
          pull(b.cells);
          return true;
        }
        const at = fits(kind, []);
        if (at && at.every((i) => grid[i] === 0) && build(kind)) return true;
      }
    }
    // Homes: the plot for the new one is marked at once. Where that is to be on the old one's own ground, only as long as food lets it go up again.
    const less = foodLacks({ ...larder, meat: larder.meat * MEAT_LASTS, people: Math.max(e.people, (c.room - SIZE * SIZE) * SOWN_FOR), beds: sown(e), ready: 0, raw: 0 });
    for (const b of built('home')) {
      if (!askew(b, HOME) || storeysOf(c.storeys, b.anchor).wanted !== 1) continue;
      const cells = fits('home', b.cells);
      if (!cells) continue;
      const apart = cells.every((i) => grid[i] === 0);
      if (!apart && (less.beds > 0 || less.ovens > 0)) continue;
      const look = material();
      const looks = apart ? cells.filter((i) => look !== (c.looks?.[i] ?? 0)) : [];
      place({
        kind: 'city',
        what: 'move',
        edits: apart ? cells.map((index) => ({ index, from: 0, to: RESIDENTIAL })) : [],
        marks: b.cells.map((i) => [i, UNBUILD]),
        ...(looks.length ? { look: looks.map((i) => [i, look]) } : {}),
      });
      return true;
    }
    // No lot for any: another storey on a home that stands in its place, instead of one that does not.
    const up = all('home').map((b) => ({ b, s: storeysOf(c.storeys, b.anchor) }));
    const old = up.find(({ b, s }) => askew(b, HOME) && s.wanted === 1);
    const [low] = up.filter(({ b, s }) => isLot(b.cells) && s.wanted < MAX_STOREYS).sort((x, y) => x.s.wanted - y.s.wanted || x.b.anchor - y.b.anchor);
    if (!old || !low || !c.can.storeys || up.some(({ s }) => s.wanted > s.built)) return false;
    out.push({ kind: 'city', what: 'move', edits: [], storey: low.b.anchor, marks: old.b.cells.map((i) => [i, UNBUILD]) });
    return true;
  }

  /** What the working buildings are tied to now, of the warehouses that stand. */
  function outs(b: Building): number[] {
    return outBindsOf(b.anchor, c.binds).filter((id) => shelf.has(id));
  }

  /** Whether the ties of a building are the steward's to change: they set them, or nobody has any. Those the player took off stay off. */
  function ours(b: Building, what: number, off: number, has: boolean): boolean {
    return l.led(b.anchor) && (has ? c.owns(what, b.anchor) : !c.owns(off, b.anchor));
  }

  /**
   * Sets up the chains things are made in, one step at a time: each working
   * building is tied to a warehouse near it (several may share one), where
   * what it makes goes straight; where there is none a new one goes up beside
   * it, and one more once that fills up. Mills and bakeries are then tied to
   * the warehouses of those who make what they work on. Without any land for
   * a warehouse one they put up earlier is made bigger, and only where that
   * cannot be either is a building untied, so that work goes on.
   */
  function chain(): void {
    const makers = CHAIN.flatMap((kind) => built(kind)).filter((b) => ours(b, BOUND, LOOSE, outBindsOf(b.anchor, c.binds).length > 0));
    const gap = (b: Building, id: number) => Math.min(...shelf.get(id)!.cells.map((i) => gapTo(b, i)));
    const full = (ids: readonly number[]) => ids.reduce((n, id) => n + shelf.get(id)!.held, 0) / Math.max(1, ids.reduce((n, id) => n + shelf.get(id)!.cells.length * STORE_STACK, 0));
    const stewards = (id: number) => c.owns(STORE, shelf.get(id)!.cells[0]);
    /** Whether a warehouse may be given to a chain: it has room, and what belongs to none has some elsewhere. */
    const fits = (id: number) => {
      if (full([id]) >= TIE_BELOW || c.quotas(id)) return false;
      if (tied.has(id)) return stewards(id);
      const rest = [...shelf.keys()].filter((s) => s !== id && !tied.has(s));
      return rest.length > 0 && full(rest) < FULL_STORE;
    };
    const bind = (b: Building, ids: number[]): boolean => {
      if (!setOutBindsInMap(new Map(c.binds), b.anchor, ids)) return false;
      out.push({ kind: 'city', what: 'bind', edits: [], bind: [b.anchor, ids] });
      return true;
    };
    /** The warehouse nearest to any of some buildings that it may be tied to. */
    const nearest = (them: readonly Building[], ok: (id: number) => boolean) =>
      them
        .flatMap((b) => [...shelf.keys()].filter((id) => ok(id) && !outs(b).includes(id) && gap(b, id) <= CHAIN_REACH && fits(id)).map((id) => ({ b, id, gap: gap(b, id) })))
        .sort((x, y) => x.gap - y.gap || x.b.anchor - y.b.anchor || x.id - y.id)[0];
    const tieTo = (it: { b: Building; id: number } | undefined) => {
      if (!it) return false;
      const old = outs(it.b).sort((x, y) => full([x]) - full([y]) || x - y);
      return bind(it.b, [...old.slice(0, MOST_OUTPUTS - 1), it.id]);
    };
    /** Whether there is room to keep one more tie: a warehouse that could not be tied would be of no use. */
    const ties = (b: Building) => setOutBindsInMap(new Map(c.binds), b.anchor, [MAX_STORES - 1, MAX_STORES]);

    // (With one warehouse a tick, each gets a number of its own.)
    const marked = out.some((o) => o.store);
    // Those whose warehouses fill up come first: work stops there soon.
    const tight = makers.filter((b) => outs(b).length > 0 && outs(b).every((id) => full([id]) >= FULL_STORE));
    if (tieTo(nearest(tight, stewards))) return;
    for (const b of tight) {
      if (!marked && ties(b) && more(b, outs(b))) return;
      if (tieTo(nearest([b], () => true))) return;
      if (outs(b).every((id) => full([id]) >= UNTIE_FROM) && !marked) {
        bind(b, []);
        return;
      }
    }
    const loose = makers.filter((b) => !outs(b).length);
    if (tieTo(nearest(loose, stewards))) return;
    if (kitchen && !c.hungry && c.fed >= FED && !marked) {
      for (const b of loose) {
        // One that stands near already and may not be tied yet will do in time (nor more than one besides the player's).
        const free = [...shelf.keys()].filter((id) => !tied.has(id) && !c.quotas(id) && full([id]) < TIE_BELOW && gap(b, id) <= CHAIN_REACH);
        if (free.length > 1 || free.some(stewards) || !ties(b)) continue;
        if (more(b, [])) break;
        // No land for one: one of the player's, as long as they left it to anyone.
        if (tieTo(nearest([b], (id) => !tied.has(id)))) return;
      }
    }

    // Where mills and bakeries fetch what they work on.
    for (const b of [...built('mill'), ...built('bakery')]) {
      const now = inputBindsOf(b.anchor, c.binds, ownsInputSlots(b));
      if (!ours(b, BOUND_IN, LOOSE_IN, now.length > 0)) continue;
      const raw = b.kind === 'mill' ? [WHEAT, GRAIN] : [FLOUR, FISH, POTATO, MEAT];
      const holds = (ids: readonly number[]) => ids.reduce((n, id) => n + raw.reduce((k, kind) => k + c.inStore(id, kind), 0), 0);
      const feed = (ids: number[]): boolean => {
        const next = ids.map((id) => ({ kind: 'store', id }) as const);
        if (!setInputBindsInMap(new Map(c.binds), b.anchor, next, ownsInputSlots(b))) return false;
        out.push({ kind: 'city', what: 'bind', edits: [], input: [b.anchor, ids] });
        return true;
      };
      if (now.length) {
        // Nothing left there while there is some elsewhere: they may fetch it from anywhere again.
        const from = now.flatMap((x) => (x.kind === 'store' && shelf.has(x.id) ? [x.id] : []));
        if (!holds(from) && raw.some((kind) => have(kind) > 0) && feed([])) return;
        continue;
      }
      const makes = b.kind === 'mill' ? built('farm') : [...built('mill'), ...piers, ...built('farm')];
      const from = [...new Set(makes.flatMap(outs))].filter((id) => holds([id]) > 0).sort((x, y) => gap(b, x) - gap(b, y) || x - y).slice(0, MOST_INPUTS);
      if (holds(from) >= INPUT_FROM && feed(from)) return;
    }
  }

  /** One more warehouse for the chain of a building, close to it; not among homes while the city has other land. Where there is no land for a whole one, whatever cells there are, those of its warehouses made bigger first. */
  function more(b: Building, ids: readonly number[]): boolean {
    // With half of all the room there is empty no more land goes to warehouses: what is made there may lie in any other meanwhile.
    const cells = [...shelf.values()].reduce((n, it) => n + it.cells.length, 0);
    if (cells >= SHELVES_LEAST && c.stored < cells * STORE_STACK * HALF_EMPTY) return false;
    const at = ground.beyond(b);
    if (!at) return false;
    if (at !== 'none') return shelve(footprint(at.anchor, SIZE, SIZE)!, 0);
    const grow = new Map(ids.filter((id) => c.owns(STORE, shelf.get(id)!.cells[0])).flatMap((id) => shelf.get(id)!.cells.map((i) => [i, id] as const)));
    const patch = ground.patch(grow, b);
    return !!patch && shelve(patch.cells, patch.id);
  }

  /** Has the ground surveyed until coal is found, and then a mine dug: never where there is water under it, or where nobody knows. `only`: until this is found, and no mine without it. */
  function mine(only = 0): void {
    const surveys = [...(c.surveys ?? [])];
    if (surveys.some(([, done]) => !done)) return;
    const at = ground.spot('mine', false, only);
    const found = at && footprint(at.anchor, SIZE, SIZE)!.some((i) => accepts(only || COAL, c.under(i)));
    if (!found && surveys.length < MOST_SURVEYS) {
      const next = ground.toSurvey(surveys.map(([i]) => i));
      if (next >= 0) {
        out.push({ kind: 'city', what: 'survey', edits: [], survey: next });
        return;
      }
    }
    if (at) build('mine', false, only);
  }

  /** Fences ground by a farm for the wild animals there are most of, once there is plenty to eat. */
  function pasture(): boolean {
    if (!c.can.herds || c.fed < 1 || standing.some((b) => b.kind === 'farm' && (e.pens(b).length || markedPasture(grid, e.layout, b, e.ties, e.ovens).length))) return false;
    const [most] = c.wilds().filter(([species, n]) => isMeatAnimal(species) && n >= PAIR).sort((a, b) => b[1] - a[1]);
    if (!most) return false;
    for (const b of built('farm')) {
      const cells = ground.beside(b, PEN);
      if (!cells) continue;
      place({ kind: 'city', what: 'pasture', edits: cells.map((index) => ({ index, from: 0, to: PASTURE_PLAN })), ties: cells.map((i) => [i, b.anchor]), pen: [b.anchor, { species: most[0], keep: HERD_KEPT }] });
      return true;
    }
    return false;
  }

  /** Lays road from the door of a building that has none to the road there is, or the town hall. */
  function road(): void {
    if (grid.includes(ROAD_PLAN)) return;
    for (const b of [...built('farm'), ...built('mill'), ...built('bakery'), ...built('sawmill'), ...built('home')]) {
      const cells = ground.way(doorCells({ buildings: [b], at: e.layout.at }, c.door)[1]);
      if (!cells?.length || cells.length > ROAD_MOST) continue;
      place({ kind: 'city', what: 'road', edits: cells.map((index) => ({ index, from: 0, to: ROAD_PLAN })) });
      return;
    }
  }

  // What it all is built of, while there is less of it than is waited for.
  const marks: [number, number][] = [];
  const mark = (short: number, kind: number, there: (g: number) => number, most = Math.max(MOST_MARKS, Math.ceil(e.people / MARKS_PER))): void => {
    let left = short;
    const open: [g: number, far: number][] = [];
    for (let g = 0; g < REACH_CELLS; g++) {
      if (c.marks?.[g] === kind) left -= Math.max(0, there(g));
      if (c.marks?.[g] || !c.reach(g) || c.spared(g) || (g < ZONE_CELLS && (grid[g] !== 0 || e.ties?.has(g))) || there(g) <= 0) continue;
      const [dc, dr] = reachAt(g);
      if (Math.max(Math.abs(dc), Math.abs(dr)) > HALF) open.push([g, Math.hypot(dc, dr)]);
    }
    open.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    for (const [g] of open.slice(0, most)) {
      if (left <= 0) break;
      marks.push([g, kind]);
      left -= there(g);
    }
  };
  const saw = built('sawmill').some((b) => markedZone(b, e.ties).some((i) => c.trees(i) > 0));
  // The first oven, the first millstones and the first smelter take stones too.
  const hearths = ['bakery', 'mill', ...(built('smithy').length ? ['smithy'] : [])].filter((kind) => !all(kind).some((b) => ovensIn(b, e.ovens).length)).length;
  // (Few trees about: each gives its saplings first, and is felled bare; one that still has some goes only when there is no other.)
  const logsShort = logs + c.fuel + (saw ? 0 : SPARE_LOGS) - have(WOOD);
  if (scarce) {
    const bare = (g: number) => (c.saplings(g) > 0 ? 0 : c.trees(g));
    mark(Math.max(toPlant, THIRDS * (logsShort - wild.bare)), SAPLINGS_MARK, c.saplings);
    mark(logsShort, LOG, bare);
  } else mark(logsShort, LOG, c.trees);
  const stonesShort = stones + SPARE_STONES + 2 * hearths - have(ANY_STONE);
  mark(stonesShort, STONE, (g) => (c.trees(g) > 0 ? 0 : c.rocks(g)));
  // Boulders in a wood lie under trees: those are felled first.
  if (stonesShort > wild.open) mark(stonesShort, LOG, (g) => (c.trees(g) > 0 ? c.rocks(g) : 0));
  // Potatoes growing wild (marked as all that grows wild is, see gather.ts) are baked as they are; seed is fetched from afar where beds wait for it.
  if (c.fed < 1 && bakeries.length) mark(Math.ceil(e.people * larderOf(e).meals) - have(POTATO), SEED, (g) => (c.wild(g) === POTATO ? 1 : 0), WILD_MARKS);
  // Every plant gives one seed back, so beds sown with few stay so until somebody brings more.
  const plants = e.zones.reduce((n, z, i) => n + (z === FIELD_SOWN && !e.crops.potato[i] ? e.crops.plants[i] : 0), 0);
  const beds = e.zones.reduce((n, z, i) => n + ((z === FIELD_SOWN || z === FIELD_TO_SOW) && !e.crops.next[i] ? 1 : 0), 0);
  mark(beds * PLANTS - plants - have(SEED), SEED, (g) => (c.wild(g) === SEED ? 1 : 0));
  if (marks.length) out.push({ kind: 'city', what: 'gather', edits: [], marks });
  return out;
}

/** What the beds of a city give a harvest, sown as they are now. */
function sown(e: Estate): number[] {
  const out: number[] = [];
  for (let i = 0; i < ZONE_CELLS; i++) {
    if (e.zones[i] !== FIELD_SOWN) continue;
    out.push(e.crops.potato[i] ? e.crops.plants[i] * (POTATO_YIELD - 1) : wheatOf(e.crops.plants[i], e.fert?.[i] ?? 1));
  }
  return out;
}

/** What the hall's reach has of its own where people get to: trees (those with no saplings left apart), saplings and boulders (those not under trees apart). */
function wildOf(c: City): { trees: number; bare: number; saplings: number; rocks: number; open: number } {
  const out = { trees: 0, bare: 0, saplings: 0, rocks: 0, open: 0 };
  for (let g = 0; g < REACH_CELLS; g++) {
    if (!c.reach(g)) continue;
    const trees = Math.max(0, c.trees(g));
    const rocks = Math.max(0, c.rocks(g));
    const saplings = trees ? c.saplings(g) : 0;
    out.trees += trees;
    out.saplings += saplings;
    out.rocks += rocks;
    if (!saplings) out.bare += trees;
    if (!trees) out.open += rocks;
  }
  return out;
}

/** Of `kinds` the one there is most of (`other`: none of any). */
const plenty = (kinds: readonly number[], have: readonly number[], other: number): number => kinds.reduce((best, kind) => ((have[kind] ?? 0) > (have[best] ?? 0) ? kind : best), other);

/** The middle of a block, in cells from the town hall. */
function middleOf(block: number): readonly [number, number] {
  const cells = BLOCK_CELLS.get(block)!;
  const [ax, ay] = cellAt(cells[0]);
  const [bx, by] = cellAt(cells[cells.length - 1]);
  return [(ax + bx) / 2, (ay + by) / 2];
}

/** What a block of the plan is used for so far. */
interface Block {
  homes: number;
  works: number;
  stores: number;
  farms: number;
  beds: number;
}

/** The open land of a city, and where on it things go best. */
class Ground {
  /** Per cell: the trees to fell for something put up there; -1 where nothing may be. */
  private readonly clear: Int8Array;
  /** Per cell: 1 where something can be put up. */
  private readonly open = new Uint8Array(ZONE_CELLS);
  /** Per cell: 1 on buildings and right beside them. */
  private readonly near = new Uint8Array(ZONE_CELLS);
  /** The same, but for buildings that stand on lots of the plan: those may have a neighbour wall to wall. */
  private readonly odd = new Uint8Array(ZONE_CELLS);
  /** What each block is used for. */
  private readonly blocks = new Map<number, Block>();
  /** Per cell: the building on it, -1 for none (see layoutOf). */
  private at!: Int16Array;
  private farms: Building[] = [];
  /** Where food comes from: farms and piers. */
  private sources: Building[] = [];
  /** Cells in front of doors, those of buildings only planned among them. */
  private doors = new Set<number>();
  /** Cells a survey told what lies under. */
  private readonly known = new Set<number>();

  constructor(
    private readonly grid: ZoneGrid,
    private readonly e: Estate,
    l: Leaders,
    private readonly c: City,
    /** Cells of buildings about to go: their neighbours need no way round them. */
    private readonly leaving: ReadonlySet<number> = new Set(),
  ) {
    this.clear = Int8Array.from({ length: ZONE_CELLS }, (_, i) => (c.reach(i) && inside(i, this.e.land) && !c.spared(i) ? l.clear(i) : -1));
    for (const [middle, done] of c.surveys ?? []) {
      if (!done) continue;
      const [x, y] = cellAt(middle);
      for (let i = 0; i < ZONE_CELLS; i++) if (surveyed(cellAt(i)[0] - x, cellAt(i)[1] - y)) this.known.add(i);
    }
    this.read();
  }

  /** Reads the ground afresh after something was marked on it. */
  read(): void {
    const { grid, e, c } = this;
    const layout = layoutOf(grid);
    this.at = layout.at;
    this.near.fill(0);
    this.odd.fill(0);
    this.blocks.clear();
    this.farms = layout.buildings.filter((b) => b.kind === 'farm');
    this.sources = layout.buildings.filter((b) => b.kind === 'farm' || b.kind === 'port');
    // A home on a lot turns its door to the street once it has a neighbour (see homeDoor), so none is kept clear for it.
    const doors = layout.buildings.filter((b) => b.kind !== 'home' || !isLot(b.cells)).map((b) => ({ ...b, planned: false }));
    this.doors = new Set(doorCells({ buildings: doors, at: layout.at }, c.door));
    const round = (i: number, onLot: boolean) => {
      const [dc, dr] = cellAt(i);
      for (let y = -1; y <= 1; y++) {
        for (let x = -1; x <= 1; x++) {
          const at = cellIndex(dc + x, dr + y);
          if (at < 0) continue;
          this.near[at] = 1;
          if (!onLot) this.odd[at] = 1;
        }
      }
    };
    const use = (cells: Iterable<number>, what: keyof Block) => {
      for (const block of new Set([...cells].map(blockOf))) {
        if (block < 0) continue;
        const b = this.blocks.get(block) ?? { homes: 0, works: 0, stores: 0, farms: 0, beds: 0 };
        b[what]++;
        this.blocks.set(block, b);
      }
    };
    for (const b of layout.buildings) {
      const onLot = isLot(b.cells) || this.leaving.has(b.anchor);
      for (const i of b.cells) round(i, onLot);
      if (!this.leaving.has(b.anchor)) use(b.cells, b.kind === 'home' ? 'homes' : b.kind === 'farm' ? 'farms' : 'works');
    }
    const stores = new Map<number, number[]>();
    for (let i = 0; i < ZONE_CELLS; i++) {
      // Plots become homes.
      if (grid[i] === RESIDENTIAL) {
        const lot = LOTS[lotOf(i)];
        round(i, !!lot?.cells.every((k) => grid[k] === RESIDENTIAL || isHome(grid[k])));
        use([i], 'homes');
      } else if (isField(grid[i]) || isPasture(grid[i])) use([i], 'beds');
      else if (grid[i] === WAREHOUSE) stores.set(lotOf(i), [...(stores.get(lotOf(i)) ?? []), i]);
    }
    for (const cells of stores.values()) use(cells, 'stores');
    for (let i = 0; i < ZONE_CELLS; i++) {
      const [dc, dr] = cellAt(i);
      const off = grid[i] !== 0 || !inside(i, this.e.land) || Math.max(Math.abs(dc), Math.abs(dr)) <= HALF + SQUARE || e.ties?.has(i) || this.doors.has(i);
      this.open[i] = !off && this.clear[i] >= 0 ? 1 : 0;
    }
  }

  /** How far (cells) a block is from the nearest one used for the same (homes, or work and warehouses); 0 while there is none. */
  private apart(block: number, homes: boolean): number {
    let least = Infinity;
    const [x, y] = middleOf(block);
    for (const [other, b] of this.blocks) {
      if (homes ? !b.homes : !b.works && !b.stores) continue;
      const [ox, oy] = middleOf(other);
      least = Math.min(least, Math.hypot(x - ox, y - oy));
    }
    return least === Infinity ? 0 : least;
  }

  private far(anchor: number): number {
    const [dc, dr] = cellAt(anchor);
    return Math.hypot(dc + SIZE / 2 - 0.5, dr + SIZE / 2 - 0.5);
  }

  /** Whether a cell can be walked on, for a door to open onto it. */
  private step(i: number): boolean {
    return inside(i, this.e.land) && (this.open[i] === 1 || this.grid[i] === ROAD || this.grid[i] === ROAD_PLAN || (this.grid[i] === 0 && this.clear[i] >= 0)) && this.at[i] < 0;
  }

  /** The best place for a square of SIZE cells, with the side its door is on: a lot of the plan, or else wherever there is room. */
  spot(kind: FreeWork | 'store', planted = false, seam = 0): { anchor: number; door: number } | null {
    this.planted = planted;
    this.seam = seam;
    return this.lot(kind) ?? this.lot(kind, true) ?? this.loose(kind);
  }

  /** The best lot for one more warehouse close to a building: 'none' where there is none left, null while those left there are among homes or beds and the city has others. */
  beyond(b: Building): { anchor: number; door: number } | 'none' | null {
    this.by = b;
    const at = this.lot('store');
    const shared = at ?? this.lot('store', true);
    this.by = null;
    if (at) return at;
    if (this.lot('store')) return null;
    return shared ?? 'none';
  }

  /** The building something is to go up close to, if any. */
  private by: Building | null = null;

  /** How far cells are from that building, for a score; null where that is too far. */
  private off(cells: readonly number[]): number | null {
    if (!this.by) return 0;
    const gap = cells.reduce((n, i) => Math.min(n, gapTo(this.by!, i)), Infinity);
    return gap > CHAIN_REACH ? null : TO_CHAIN * gap;
  }

  /**
   * Cells for a warehouse where there is no room for a whole one: the most
   * that are open side by side, wall to wall with buildings if need be, off
   * the streets of the plan if they can be; beside one of the warehouses
   * `grow` (cell → number) rather than by themselves. `id` 0: a new one.
   */
  patch(grow: ReadonlyMap<number, number>, by: Building | null = null): { cells: number[]; id: number } | null {
    this.by = by;
    let best: { cells: number[]; id: number } | null = null;
    for (const streets of [false, true]) {
      for (const [w, h] of PATCHES) {
        let least = Infinity;
        for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
          const cells = this.open[anchor] ? footprint(anchor, w, h) : null;
          if (!cells || cells.some((i) => !this.open[i] || (!streets && isStreet(i)))) continue;
          const off = this.off(cells);
          if (off === null) continue;
          const beside = cells.flatMap((i) => STEPS.map(([x, y]) => grow.get(cellIndex(cellAt(i)[0] + x, cellAt(i)[1] + y)) ?? 0)).find((id) => id > 0) ?? 0;
          const score = off + this.far(anchor) + cells.reduce((n, i) => n + 1.5 * this.clear[i], 0) - (beside ? FAR_SIDE : 0);
          if (score >= least) continue;
          least = score;
          best = { cells, id: beside };
        }
        if (best) break;
      }
      if (best) break;
    }
    this.by = null;
    return best;
  }

  /** Whether a sawmill is to stand where trees can be planted, for want of a wood. */
  private planted = false;
  /** What a mine has to have under it (0: anything). */
  private seam = 0;

  /** What the zone of a sawmill on `cells` is worth, in cells it counts nearer; null where it is of no use. */
  private wood(anchor: number, cells: readonly number[]): number | null {
    const zone = this.sawZone(anchor, cells);
    const trees = zone.reduce((n, i) => n + this.c.trees(i), 0);
    if (this.planted ? zone.length < SAW_ROOM : trees < SAW_TREES) return null;
    return 0.25 * (this.planted ? zone.length : trees);
  }

  /** How far a cell is from the nearest farm, in cells beyond it; Infinity without one. */
  private toFarm(i: number): number {
    return this.farms.reduce((n, b) => Math.min(n, gapTo(b, i)), Infinity);
  }

  /**
   * The best lot for something: homes side by side near the town hall,
   * workplaces by a warehouse and a warehouse by workplaces, on the side
   * of town food comes from, a farm with land round it for its beds. With `shared`, also in
   * blocks used for something else.
   */
  lot(kind: FreeWork | 'home' | 'store', shared = false): { anchor: number; door: number } | null {
    let best: { anchor: number; door: number } | null = null;
    let least = Infinity;
    for (const { anchor, cells, block } of LOTS) {
      if (cells.some((i) => !this.open[i] || this.odd[i])) continue;
      const b = this.blocks.get(block) ?? { homes: 0, works: 0, stores: 0, farms: 0, beds: 0 };
      // A block is for one thing only.
      if (!shared && (b.farms || b.beds)) continue;
      const alone = !b.homes && !b.works && !b.stores;
      const off = this.off(cells);
      if (off === null) continue;
      const far = this.far(anchor);
      let score = off + far + 1.5 * cells.reduce((n, i) => n + this.clear[i], 0);
      if (kind === 'farm') {
        if (!alone && !shared) continue;
        const land = this.round(cells, FARMLAND).filter((i) => this.open[i] && !this.near[i] && !isStreet(i) && blockOf(i) !== block);
        score += Math.abs(far - 9) - far - 0.25 * land.length + 0.25 * land.reduce((n, i) => n + this.clear[i], 0);
      } else {
        if (!shared && (kind === 'home' ? b.works || b.stores : b.homes)) continue;
        // Ground to put things down on is left by workplaces.
        const taken = lotsIn(block).filter((l) => l.cells.some((i) => !this.open[i])).length;
        if ((kind !== 'home' || b.works || b.farms) && taken >= lotsIn(block).length - 1) continue;
        if (!shared && kind !== 'home' && (b.works + b.stores >= lotsIn(block).length - 1 || (kind === 'store' ? b.stores >= BLOCK_STORES : b.works >= BLOCK_WORKS))) continue;
        if (!alone) score -= BEGUN;
        // Quarters: homes by homes, workplaces by workplaces.
        else score += TO_KIN * this.apart(block, kind === 'home');
        if (kind === 'store') score += b.stores ? BY_STORE : b.works ? -BY_STORE : 0;
        else if (kind !== 'home' && b.stores) score -= BY_STORE;
        const farm = this.toFarm(anchor);
        const work = Math.min(FAR_SIDE, this.sources.reduce((n, s) => Math.min(n, gapTo(s, anchor)), FAR_SIDE));
        score += (kind === 'home' ? -1 : 1) * TO_WORK * work;
        if (farm <= FARMLAND) score += ON_FARMLAND;
        if (kind === 'sawmill') {
          const wood = this.wood(anchor, cells);
          if (wood === null) continue;
          score -= wood;
          // A wood still to be planted goes on the edge of town: it takes a lot of land, and trees do not mind being far off.
          if (this.planted) score += Math.abs(far - EDGE) - far;
        }
        if (kind === 'mine') {
          const ore = this.ore(cells);
          if (ore === null) continue;
          score -= ore;
        }
      }
      if (score >= least) continue;
      const door = this.doorFor(anchor, true);
      if (door < 0) continue;
      least = score;
      best = { anchor, door };
    }
    return best;
  }

  /** How much a place is worth to a mine, in cells it counts nearer; null where there is water under it, nobody knows what, or not what is looked for. */
  private ore(cells: readonly number[]): number | null {
    let worth = 0;
    for (const i of cells) {
      if (!this.known.has(i)) return null;
      const kind = this.c.under(i);
      if (kind === WATER) return null;
      worth += kind === COAL ? BY_COAL : kind === IRON_ORE ? BY_IRON : 0;
    }
    if (this.seam && !cells.some((i) => accepts(this.seam, this.c.under(i)))) return null;
    return worth;
  }

  /** Where to have the ground surveyed next: on the side of town with the most open lots nobody knows the ground under; -1 for nowhere. */
  toSurvey(done: readonly number[]): number {
    let best = -1;
    let most = 0;
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const middle = [sx * SURVEY_AT, sy * SURVEY_AT];
      const lots = LOTS.filter(({ cells }) => cells.every((i) => {
        const [dc, dr] = cellAt(i);
        return this.open[i] && !this.known.has(i) && surveyed(dc - middle[0], dr - middle[1]);
      })).length;
      if (lots <= most) continue;
      // The open cell nearest the middle that people get to.
      const near = Array.from({ length: ZONE_CELLS }, (_, i) => i)
        .filter((i) => this.open[i] && this.c.reach(i) && !this.c.water(i) && !done.includes(i))
        .map((i) => [i, Math.hypot(cellAt(i)[0] - middle[0], cellAt(i)[1] - middle[1])] as const)
        .sort((a, b) => a[1] - b[1] || a[0] - b[0])[0];
      if (!near || near[1] > 2.5) continue;
      most = lots;
      best = near[0];
    }
    return best;
  }

  /** The best place for an office of the border: where it adds the most land that is nobody's, on a lot of the plan if there is one left, or wherever it has a way in. */
  edge(): { anchor: number; door: number } | null {
    const { outer } = this.c;
    if (!outer) return null;
    const outside = Uint8Array.from({ length: ZONE_CELLS }, (_, i) => (!inside(i, this.e.land) && outer(i) ? 1 : 0));
    for (const street of [true, false]) {
      let best: { anchor: number; door: number } | null = null;
      let most = GROWN_BY - 1;
      for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
        if (!this.open[anchor]) continue;
        const cells = footprint(anchor, SIZE, SIZE);
        if (!cells || cells.some((i) => !this.open[i] || (street ? this.odd[i] : this.near[i])) || (street && !isLot(cells))) continue;
        const gain = seatCells(anchor).reduce((n, i) => n + outside[i], 0);
        if (gain <= most) continue;
        const door = this.doorFor(anchor, street);
        if (door < 0) continue;
        most = gain;
        best = { anchor, door };
      }
      if (best) return best;
    }
    return null;
  }

  /** The best place off the plan: near the town hall, off the trees, a way round it left open. */
  loose(kind: FreeWork | 'home' | 'store'): { anchor: number; door: number } | null {
    let best: { anchor: number; door: number } | null = null;
    let least = Infinity;
    for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
      if (!this.open[anchor]) continue;
      const cells = footprint(anchor, SIZE, SIZE);
      if (!cells || cells.some((i) => !this.open[i] || this.near[i])) continue;
      const far = this.far(anchor);
      let score = far + cells.reduce((n, i) => n + 1.5 * this.clear[i] + (isStreet(i) ? OFF_STREET : 0), 0);
      if (kind === 'farm') {
        // With land round it for its beds, and out of the way of homes.
        const land = this.round(cells, 3).filter((i) => this.open[i] && !this.near[i] && !this.clear[i]);
        score += Math.abs(far - 9) - far - 0.25 * Math.min(30, land.length);
      } else if (kind === 'sawmill') {
        const wood = this.wood(anchor, cells);
        if (wood === null) continue;
        score -= wood;
      } else if (kind === 'mine') {
        const ore = this.ore(cells);
        if (ore === null) continue;
        score -= ore;
      }
      if (score >= least) continue;
      const door = this.doorFor(anchor);
      if (door < 0) continue;
      least = score;
      best = { anchor, door };
    }
    return best;
  }

  /** The side of a square at `anchor` its door goes on: towards the town hall if there is open ground (with `street`: a street) in front of it; -1 for none. */
  private doorFor(anchor: number, street = false): number {
    const [dc, dr] = cellAt(anchor);
    const [x, y] = [dc + SIZE / 2 - 0.5, dr + SIZE / 2 - 0.5];
    const fronts = [
      [[dc, dr - 1], [dc + 1, dr - 1]],
      [[dc + SIZE, dr], [dc + SIZE, dr + 1]],
      [[dc, dr + SIZE], [dc + 1, dr + SIZE]],
      [[dc - 1, dr], [dc - 1, dr + 1]],
    ];
    const [best] = STEPS.map(([sx, sy], side) => ({ side, off: x * sx + y * sy })).filter(({ side }) => fronts[side].every(([a, b]) => this.step(cellIndex(a, b)) && (!street || isStreet(cellIndex(a, b))))).sort((a, b) => a.off - b.off);
    return best ? best.side : -1;
  }

  /** The best place for a pier: wholly on water, one end fast to land people get to. */
  pier(): { anchor: number; door: number } | null {
    let best: { anchor: number; door: number } | null = null;
    let least = Infinity;
    for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
      const cells = footprint(anchor, SIZE, SIZE);
      if (!cells || cells.some((i) => this.grid[i] !== 0 || !inside(i, this.e.land) || !this.c.water(i)) || this.far(anchor) >= least) continue;
      const [dc, dr] = cellAt(anchor);
      const shore = [
        [[dc, dr - 1], [dc + 1, dr - 1]],
        [[dc + SIZE, dr], [dc + SIZE, dr + 1]],
        [[dc, dr + SIZE], [dc + 1, dr + SIZE]],
        [[dc - 1, dr], [dc - 1, dr + 1]],
      ].findIndex((side) => side.every(([a, b]) => this.step(cellIndex(a, b))));
      if (shore < 0) continue;
      least = this.far(anchor);
      best = { anchor, door: shore };
    }
    return best;
  }

  /** The cells up to `gap` round a building on `cells`, but its own. */
  private round(cells: readonly number[], gap: number): number[] {
    const [dc, dr] = cellAt(cells[0]);
    const [ec, er] = cellAt(cells[cells.length - 1]);
    const out: number[] = [];
    for (let y = dr - gap; y <= er + gap; y++) {
      for (let x = dc - gap; x <= ec + gap; x++) {
        const i = cellIndex(x, y);
        if (inside(i, this.e.land) && !(x >= dc && x <= ec && y >= dr && y <= er)) out.push(i);
      }
    }
    return out;
  }

  /** The work zone of a sawmill on `cells`: the open land round it with trees on it, or room to plant some. */
  sawZone(anchor: number, cells: readonly number[]): number[] {
    const near = this.round(cells, SAW_REACH).filter((i) => i !== anchor && this.open[i] && !isStreet(i) && (this.c.trees(i) > 0 || !this.near[i]));
    const middle = cellAt(anchor);
    const off = (i: number) => Math.max(Math.abs(cellAt(i)[0] - middle[0] - 0.5), Math.abs(cellAt(i)[1] - middle[1] - 0.5));
    // In a thick wood a part of that will do, the nearest: the rest of the land is left for homes and beds.
    let trees = 0;
    return near.sort((a, b) => off(a) - off(b) || a - b).filter((i, k) => {
      const more = k < SAW_ROOM || trees < SAW_PLENTY;
      if (more) trees += this.c.trees(i);
      return more;
    });
  }

  /** Open land anywhere in the city to plant trees on, off the streets: up to `n` cells, the nearest to a sawmill first, those round buildings last. */
  woodland(b: Building, n: number): number[] {
    const cost = (i: number) => gapTo(b, i) + (this.near[i] ? CORE_SIDE : 0);
    return [...this.open.keys()].filter((i) => this.open[i] && !isStreet(i) && !this.clear[i]).sort((x, y) => cost(x) - cost(y) || x - y).slice(0, n);
  }

  /** Cells for a pasture of a size right beside a farm; null where there is no room. */
  beside(b: Building, [w, h]: readonly [number, number]): number[] | null {
    let best: number[] | null = null;
    let least = Infinity;
    const others = layoutOf(this.grid).buildings.filter((x) => x.anchor !== b.anchor);
    for (const [pw, ph] of [[w, h], [h, w]]) {
      for (let anchor = 0; anchor < ZONE_CELLS; anchor++) {
        const cells = footprint(anchor, pw, ph);
        if (!cells || cells.some((i) => !this.open[i] || others.some((x) => gapTo(x, i) <= 1))) continue;
        // Along its wall, so that the two are one, and not all round its door.
        const touching = cells.filter((i) => gapTo(b, i) === 1).length;
        if (!touching) continue;
        const score = cells.reduce((n, i) => n + this.clear[i], 0) * 2 - touching + 3 * cells.filter(isStreet).length + 0.1 * this.far(anchor);
        if (score < least) [least, best] = [score, cells];
      }
    }
    return best;
  }

  /** The cells to lay road on from `from` to the nearest road or the town hall's door, along the streets of the plan where it can (boulders in the way are broken up by those who lay it); null where there is none. */
  way(from: number | undefined): number[] | null {
    if (from === undefined || from < 0 || !inside(from, this.e.land)) return null;
    const { grid, c } = this;
    const cost = new Float64Array(ZONE_CELLS).fill(Infinity);
    const prev = new Int16Array(ZONE_CELLS).fill(-1);
    const todo = new Set([from]);
    cost[from] = 0;
    const rocky = (i: number) => this.clear[i] < 0 && isStreet(i) && c.reach(i) && c.rocks(i) > 0;
    const passes = (i: number) => inside(i, this.e.land) && (grid[i] === ROAD || i === c.door || i === from || (grid[i] === 0 && !c.spared(i) && (this.clear[i] >= 0 || rocky(i)) && !this.e.ties?.has(i)));
    if (!passes(from) || (grid[from] !== 0 && grid[from] !== ROAD)) return null;
    while (todo.size) {
      let at = -1;
      for (const i of todo) if (at < 0 || cost[i] < cost[at]) at = i;
      todo.delete(at);
      if (grid[at] === ROAD || at === c.door) {
        const out: number[] = [];
        for (let i = at; i >= 0; i = prev[i]) if (grid[i] === 0) out.push(i);
        return out.reverse();
      }
      const [dc, dr] = cellAt(at);
      for (const [x, y] of STEPS) {
        const i = cellIndex(dc + x, dr + y);
        if (i < 0 || !passes(i)) continue;
        const next = cost[at] + (isStreet(i) || grid[i] === ROAD ? 1 : OFF_STREET) + (rocky(i) ? 3 : 3 * Math.max(0, this.clear[i]));
        if (next < cost[i]) {
          cost[i] = next;
          prev[i] = at;
          todo.add(i);
        }
      }
    }
    return null;
  }
}
