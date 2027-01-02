import { type User, onAuthStateChanged } from 'firebase/auth';
import { SURVEY_DONE, SURVEY_PLANNED } from './underground';
import { decodeFloors, decodeOvens, encodeOvens, fitted, fittingIn, type Floor, type Oven, ovenProblem, readOvens } from './ovens';
import type { CityOrder } from './mayor';
import { bedChange, feederMarked, type Order } from './orders';
import { placeDoors } from './buildings';
import { encodeStoreys, MAX_STOREYS, readStoreys, storeysOf } from './storeys';
import { bedMade, noBeds, storeyAdded, storeyOff } from './beds';
import { increment, limitToLast, orderByKey, query, type Unsubscribe, onValue, push, ref, remove, runTransaction, serverTimestamp, set, update } from 'firebase/database';
import type { Course, Fighter } from './battle';
import { ATTACK, type Battle, DEFEND, encodeFates, encodeFighters, encodeGuests, GENERAL_POST, type Guests, type MOVE, type AID, readBattle, RISING } from './war';
import { CHASED, DRIVEN, entryId, type Happening, LOG_KEPT, LOG_SHOWN_MS, type LogEntry, readEntry, STOLEN } from './events';
import { ADMIN_NICK } from './config';
import { type Crops, decodeCrops, encodeCrops } from './crops';
import { auth, db } from './firebase';
import { decodeFelled, decodeGather, decodeMined, encodeFelled, encodeGather, encodeMined, type GatherGrid, REACH_CELLS } from './gather';
import { decodeDug, decodeGrove, encodeDug, encodeGrove, type Grove, MAX_CUT, OLD_MAX_CUT, planted, THIRDS } from './grove';
import { decodeHerds, decodeParts, decodePlans, encodeHerds, encodePart, encodePlan, farmOfPen, type Herds, partSlot, type PastureParts, type PenPlan } from './animals';
import { decodeFolk, decodeMeals, encodeFolk, encodeMeals, type Folk, foundersSince, type Meals } from './folk';
import { type Crew, type Deal, DEALS_MOST, decodeOffers, encodeOffers, GIFT, type Offer, packOffer, readDeal, type SellerStep } from './trade';
import { decodeFirst, encodeFirst, type First, FIRST_PLACE } from './priorities';
import { type DeedTexts, deedTexts } from './deeds';
import { decodeSpared, encodeSpared, type SparedCells, spareMore } from './spare';
import { CITY_PLACE, dayAt, decodePlansOf, decodeTally, encodePlanOf, encodeTally, LIMITED, type Plan, type Tally, withBoss } from './plans';
import { anyWay, CHUNK_CELLS, chunkId, chunkName, chunkOfName, decodeChunk, encodeChunk, inChunk, isWayRoad, WAY_PLAN, WAY_ROAD, wayCells, type WayChunks, type WayEdit } from './ways';
import { decodeItems, encodeItems, type Items, STACK } from './items';
import { decodeLive, LIVE_CHARS, LIVE_DELAY, LIVE_EVERY, LIVE_STALE, type LiveFrame } from './live';
import { decodeLooks, encodeLooks, type Looks } from './looks';
import { emailToNick } from './nick';
import { ALLIED, changesOf, fighting, liveAs, type Move, pairOf, readRelation, type Relation, WAR } from './relations';
import { abandonedFall, isDoomed } from './ruins';
import { refoundItems } from './salvage';
import type { CaughtUp } from './offline';
import {
  decodeStores,
  diffBindChanges,
  encodeStoreCells,
  type InputBind,
  movedInputBinds,
  kindKey,
  OLD_PARTS,
  oldKindKey,
  ownsInputSlots,
  pruneBindsInMap,
  setInputBindsInMap,
  setOutBindsInMap,
  type StoreData,
  storeKey,
  storeIds as storeIdsOn,
} from './stores';
import { ANNEXED, type Capture, FREED, readCapture, SATELLITE } from './capture';
import { FOLK_BRIM, FOLK_HOUR, headsIn, paid, type Purse, THINGS_BRIM, THINGS_HOUR, weightOf } from './purse';
import { CORE_CELLS } from './cells';
import { type Hall, claimChunk, inLand, layLands, older, ownerOf } from './territory';
import { asleepZones, awakeZones, decodeSeats, NO_SEATS, type Seats, standing, wholeZones } from './districts';
import type { CellChange, Jobs } from './people';
import { type Building, decodeZones, encodeZones, FEEDER_PLAN, isCellsText, isField, isPasture, isWorkplace, kindChar, layoutOf, looseTies, MAX_SLOTS, modernized, OLD_MAX_SLOTS, PASTURE, RESIDENTIAL, ROAD, ROAD_PLAN, WAREHOUSE, ZONE_CELLS, type ZoneGrid, zoneCell, zoneIndex } from './zones';

/** The player is told the connection is gone after this long without one (milliseconds). */
const LOST_AFTER = 4000;
/** How long a browser runs a hall's country after it last said it would (milliseconds), how often it says so again, and how long before the end it stops. */
const HOST_FOR = 15_000;
const HOST_RENEW = 5_000;
const HOST_MARGIN = 2_000;
/** A page being closed leaves its countries to others this long after (milliseconds): time enough to open again. */
const HOST_LEAVE = 3_000;
/** Pages are told apart by a part of a millisecond in the time they hold a country until: so many of them (a double keeps it exactly). */
const SEATS = 1024;
/** How long fields seen without a tie wait before they are tied to the farm near them. */
const LOOSE_WAIT = 5_000;

/** A working building's slots as stored: anchor cell 512 is the key `a512`. */
export const staffKey = (anchor: number) => `a${anchor}`;

/** Workers wanted at each working building of a hall, by anchor, from the database (bad entries are skipped). */
export function decodeStaff(value: unknown): Map<number, number> {
  const out = new Map<number, number>();
  if (!value || typeof value !== 'object') return out;
  for (const [key, count] of Object.entries(value as Record<string, unknown>)) {
    const anchor = /^a\d{1,4}$/.test(key) ? Number(key.slice(1)) : -1;
    if (anchor < 0 || anchor >= ZONE_CELLS || typeof count !== 'number' || !Number.isInteger(count) || count < 0) continue;
    out.set(anchor, Math.min(MAX_SLOTS, count));
  }
  return out;
}

/** A stored string a character a cell, to change the one of cell `index`: longer once it is past the square a city is founded with (see cells.ts). */
function cellChars(text: unknown, index: number): string[] {
  const chars = isCellsText(text) ? text.split('') : new Array<string>(CORE_CELLS).fill('0');
  if (index >= chars.length) while (chars.length < ZONE_CELLS) chars.push('0');
  return chars;
}

/** A country as stored in the database under countries/<uid>. */
export interface Country {
  uid: string;
  name: string;
  /** Colour of the outer side of the border, the roof and the flag. */
  color: string;
  /** Colour of the inner side of the border and of the faint fill; countries founded before it existed have none. */
  inner?: string;
  nick: string;
  /** Gold of countries founded before gold left the game; nothing reads it any more. */
  gold?: number;
  capital: string;
  /** How many people do each job; missing until the player first sets them. */
  jobs?: Jobs;
  /** When it was founded (server milliseconds). */
  created?: number;
}

/**
 * signed-out: nobody is signed in. loading: waiting for the map's countries.
 * ready: everything is in. offline: the database refused us (rules not published yet).
 */
export type GameStatus = 'signed-out' | 'loading' | 'ready' | 'offline';

/** The shared world as the database has it, kept up to date live. */
export class Game {
  user: User | null = null;
  nick = '';
  status: GameStatus = 'signed-out';
  /** The town halls of living countries. */
  readonly halls = new Map<string, Hall>();
  /** Town halls of countries that died out, fallen into ruins (see ruins.ts), and whether the server keeps them (the rules have features/ruins): until then a country left with nobody gets settlers instead. */
  readonly ruins = new Map<string, Hall>();
  ruinsReady = false;
  /** Countries whose player never came back that this browser has marked as fallen (or tried to), by hall key. */
  private marked = new Set<string>();
  /** Counts the changes to the halls, so what depends on them is worked out again only then. */
  hallsVersion = 0;
  readonly countries = new Map<string, Country>();
  /** Zones by `<owner uid>/<hall key>`. */
  readonly zones = new Map<string, ZoneGrid>();
  /** The stored text of each hall's zones, so an unchanged hall keeps its grid (and its people their plans). */
  private zoneTexts = new Map<string, string>();
  /**
   * The database lets players read and write zones. False until the rules
   * with zones are published; the rest of the game works without them.
   */
  zonesReady = false;
  /** What each hall's buildings and homes are (to be) built of (see looks.ts), by `<owner uid>/<hall key>`, and whether the rules let players keep it (until then everything is built of any logs and stone, as before). */
  readonly looks = new Map<string, Looks>();
  private looksTexts = new Map<string, string>();
  looksReady = false;
  /** Trees felled on each cell of a hall's square, by `<owner uid>/<hall key>`. */
  readonly forest = new Map<string, Uint8Array>();
  private forestTexts = new Map<string, string>();
  /** Boulders mined on each cell of a hall's reach (see gather.ts), by `<owner uid>/<hall key>`, and whether the rules let players keep them. */
  readonly stone = new Map<string, Uint8Array>();
  private stoneTexts = new Map<string, string>();
  stoneReady = false;
  /** What the foresters planted round each hall, and the saplings dug on each cell of its reach (see grove.ts), by `<owner uid>/<hall key>`, and whether the rules let players keep them. */
  readonly grove = new Map<string, Grove>();
  readonly dug = new Map<string, Uint8Array>();
  private groveTexts = new Map<string, string>();
  groveReady = false;
  private groveOut = new Map<string, string>();
  /** Who was born when in each country (see folk.ts), by `<owner uid>/<hall key>`, and whether the rules let players keep it. */
  readonly folk = new Map<string, Folk>();
  /** Founders as everyone sees them in other players' countries whose births are not kept yet, by owner/hall, with the moment they came (see folkOf). */
  private readonly comers = new Map<string, { since: number; folk: Folk }>();
  private folkTexts = new Map<string, string>();
  folkReady = false;
  /** Until when people are full in each country (see folk.ts), by `<owner uid>/<hall key>`, and whether the rules let players keep it (until then nobody needs food). */
  readonly meals = new Map<string, Meals>();
  private mealsTexts = new Map<string, string>();
  mealsReady = false;
  /** Each hall's animals (see animals.ts), by `<owner uid>/<hall key>`: the kind picked for each pen (by its key, see penKey), which pasture of its farm a cell is of, and what the pens hold; and whether the server keeps them (nobody can build pens until then). */
  private readonly herds = new Map<string, { plans: ReadonlyMap<number, PenPlan>; parts: PastureParts; state: Herds | null; text: string; planText: string }>();
  herdsReady = false;
  private herdsOut = new Map<string, string>();
  /** Each hall's production plans and what its working buildings made (see plans.ts), by `<owner uid>/<hall key>`; and whether the server keeps them (nobody can set any until then). */
  private readonly plans = new Map<string, { plans: ReadonlyMap<number, Plan>; first: First; spared?: SparedCells; deeds: DeedTexts; made: Tally | null; text: string; planText: string; deedText: string }>();
  plansReady = false;
  private madeOut = new Map<string, string>();
  /** Whether the server keeps logs of every wood and homes built of them (the rules have features/woods): until then every tree gives an oak log. */
  woodsReady = false;
  /** Whether the server keeps a warehouse's cells with things of several kinds together (the rules have features/mixed): until then each cell holds one kind. */
  mixedReady = false;
  /** Whether the server keeps mills and bakeries (the rules have features/food, and take zones 'A'-'D'): until then neither can be planned. */
  foodReady = false;
  /** Whether the server keeps ports (the rules have features/port, and take zones 'E'-'L'): until then none can be planned. */
  portReady = false;
  /** Whether the server keeps mills and bakeries of any size with their door on any side, and their store cells (the rules have features/works, take zones up to 'Z' and '_~+=', and stores/.../w): until then they are planned 2 × 2 as before. */
  worksReady = false;
  /** Whether the server keeps any number of workers in a working building (the rules have features/crowd): until then OLD_MAX_SLOTS at most. */
  crowdReady = false;
  /** Whether the server keeps where along its wall the door of a working building of any size is (the rules have features/doors and take stores/.../d): until then doors stay in the middle of their side. */
  doorsReady = false;
  /** Whether the server keeps which farm each field is tied to (the rules have features/fields and take stores/.../f): until then fields go to the nearest farm within FIELD_REACH. */
  fieldsReady = false;
  /** Whether the server keeps marks to pull down road and homes (the rules have features/unbuild and take '6' in gather): until then they go at once. */
  unbuildReady = false;
  /** Whether the server keeps marks to take up road past the border (the rules have features/unways and take '7' in ways): until then it goes at once. */
  unwaysReady = false;
  /** Whether the server keeps sawmills of any size (the rules have features/mods and take zones up to EXTRA_CHARS' last): until then only 2 × 2. */
  anySawmillReady = false;
  /** The rules keep windows set in buildings (stores/.../g; probe: features/windows). */
  windowsReady = false;
  /** The rules keep the storeys of homes (stores/.../e; probe: features/storeys). */
  storeysReady = false;
  /** Whether the server keeps the names of cities (halls/<key>/city). */
  citiesReady = false;
  /** Whether the server keeps working buildings tied to a warehouse (the rules have features/bind, and take stores/.../b): until then none can be tied. */
  bindReady = false;
  /** Whether the server keeps the town hall steward in countries/.../jobs (the rules have features/steward). */
  stewardReady = false;
  /** Whether the server keeps three saplings a tree, up to 12 a cell (the rules have features/saplings, and take '0'-'c' in grove/.../s and '3' in gather): until then no more than 4 a cell are taken and none can be marked to take. */
  saplingsReady = false;
  /** Workers wanted at each working building (by anchor), by `<owner uid>/<hall key>`. */
  readonly staff = new Map<string, Map<number, number>>();
  /** The rules let players keep felled trees and slots (false until published, like zonesReady). */
  forestReady = false;
  staffReady = false;
  /** Things lying on the ground of each hall's square, by `<owner uid>/<hall key>`, and when its owner's browser last stored its work. */
  readonly items = new Map<string, Items>();
  private itemTexts = new Map<string, string>();
  /** What each city's purses hold (see purse.ts), by player and hall key, and whether the server keeps them. */
  private readonly purses = new Map<string, { i?: Purse; f?: Purse }>();
  private pursesReady = false;
  /** How many times in a row the things could not be stored. */
  private refused = 0;
  readonly clocks = new Map<string, number>();
  /** The rules let players keep things and the time worked up to (false until published). */
  itemsReady = false;
  clockReady = false;
  /** What grows on each hall's fields, by `<owner uid>/<hall key>`. */
  readonly crops = new Map<string, Crops>();
  private cropTexts = new Map<string, string>();
  /** Each hall's warehouses (which cell is whose, cells kept for kinds of things), by `<owner uid>/<hall key>`. */
  readonly stores = new Map<string, StoreData>();
  private storeTexts = new Map<string, string>();
  /** The rules let players keep what grows and their warehouses (false until published). */
  cropsReady = false;
  storesReady = false;
  /** What each hall's player marked to gather (see gather.ts), by `<owner uid>/<hall key>`, and whether the rules let them keep it. */
  readonly gather = new Map<string, GatherGrid>();
  private gatherTexts = new Map<string, string>();
  gatherReady = false;
  /** Each hall's road past the border (see ways.ts), chunk by chunk, by `<owner uid>/<hall key>`, and whether the rules let players keep it. */
  readonly ways = new Map<string, WayChunks>();
  /** The text each chunk of road was read from, by `<owner uid>/<hall key>/<chunk name>`. */
  private wayTexts = new Map<string, string>();
  waysReady = false;
  /** Each part of the data has answered once (with data or a refusal): what the player's own people need before they work. */
  private heard = { ...NOT_HEARD };
  /** Bumped per hall when the things stored for it were replaced by catching up on time away. */
  private epochs = new Map<string, number>();
  /** Things moved about by the player's people, waiting to be stored, per hall key, and the timer that stores them. */
  private itemsOut = new Map<string, Items>();
  /** What grows on the player's fields, waiting to be stored with the things, per hall key. */
  private cropsOut = new Map<string, string>();
  private itemsTimer = 0;
  private looseTimer: ReturnType<typeof setTimeout> | null = null;
  private looseFailed = false;
  /** How far the server's clock is ahead of this device's, in milliseconds. */
  private serverOffset = 0;
  /** The same as the clock here goes by it: it drifts to what the server says, never leaping (see now). */
  private offset = 0;
  private offsetAt = 0;
  private readonly listeners = new Set<() => void>();
  private unsubscribers: Unsubscribe[] = [];
  /** What the owners' browsers of other countries in view showed lately (by uid/hall key), and who is listened to for it, with when they were last asked for. */
  private liveFrames = new Map<string, LiveFrame[]>();
  private liveSubs = new Map<string, { off: Unsubscribe; wanted: number }>();
  /** False once the database turned down reading or storing what owners' browsers show (rules without it yet). */
  private liveReads = true;
  private liveWrites = true;
  /** When the player's browser last stored what it shows of each hall it runs (page milliseconds). */
  private liveSaved = new Map<string, number>();
  /** Whose the halls are whose things wait to be stored (the player's own, or those they run while their owners are away). */
  private ownerOf = new Map<string, string>();
  /**
   * Who runs each hall's country now (host/<hall key>): its owner while they
   * play, else the player whose browser took it on as they looked at it (see
   * runs), until when unless they hold on to it (server milliseconds).
   */
  readonly hosts = new Map<string, { uid: string; until: number }>();
  /** Which page this is, among all the pages open of its player (see SEATS). */
  private readonly seat = (1 + Math.floor(Math.random() * (SEATS - 1))) / SEATS;
  /** Counts the times the player came to this page: it takes each city of theirs over once then, from any other page of theirs (or their conqueror's). */
  private claim = 1;
  private readonly claims = new Map<string, number>();
  /** Satellites this page takes over from their own player's for a moment (see take). */
  private readonly taking = new Set<string>();
  /** The same as this page first heard it (see watchedUntil). */
  private watched = 0;
  /** This page was left (closed, or put away on a phone): it runs no country. */
  private left = false;
  /** The last thing shown of each country as stored, once the database has answered (null: nothing). */
  private readonly liveLast = new Map<string, string | null>();
  /** False once the database turned down running halls (rules without it yet). */
  private hostOk = true;
  /** Raids going on, by robbed hall and thief (see raids.ts). */
  readonly raids = new Map<string, Map<string, Raid>>();
  /** Things stolen for each player, waiting to be laid by their town hall: by player, then id. */
  readonly loot = new Map<string, Map<string, Loot>>();
  /** Each hall's trade warehouses with what they offer (see trade.ts), by `<owner uid>/<hall key>`; the deals made, by the seller's hall, then id; and whether the server keeps them (nobody trades until then). */
  private readonly trade = new Map<string, { offers: ReadonlyMap<number, readonly Offer[]>; text: string }>();
  readonly deals = new Map<string, ReadonlyMap<string, Deal>>();
  tradeReady = false;
  /** False until the server keeps raids (rules without them yet). */
  raidsReady = false;
  /** What each two players are to one another as stored (see relations.ts), by `<uid>/<uid>`, the smaller first; and whether the server keeps it (rules without relations yet). */
  private readonly relations = new Map<string, Relation>();
  relationsReady = false;
  /** Armies sent against other cities, with the battles they fought (see war.ts), by number; whether the server keeps them (nobody can be sent until then), and whether it has answered. */
  readonly battles = new Map<string, Battle>();
  private battleTexts = new Map<string, string>();
  battlesReady = false;
  /** Cities taken in war (see capture.ts), by hall; whether the server keeps them (armies that won go home until then), and the halls as stored, which these change. */
  readonly captures = new Map<string, Capture>();
  capturesReady = false;
  private hallsStored: Record<string, Omit<Hall, 'key'>> = {};
  /** The city the player runs now, when they picked one (its hall). */
  private city = '';
  /** Whether the server keeps barracks and the country's log (the rules have features/barracks, take zones up to EXTRA_CHARS' last, and events): until then none can be planned. */
  barracksReady = false;
  /** Whether the server keeps mines and what they dig (the rules have features/mines, take zones up to EXTRA_CHARS' last, and coal and iron ore wherever things are kept): until then none can be planned. */
  minesReady = false;
  /** Whether the server keeps offices of the border and the land they give (the rules have features/districts): until then none can be built. */
  districtsReady = false;
  /** When each city's offices began to give their land, by "home uid/hall key" (see districts.ts). */
  private lands = new Map<string, Seats>();
  /** Whether the server keeps smithies and what they make (the rules have features/smithy, take zones up to EXTRA_CHARS' last, and iron and weapons wherever things are kept): until then none can be planned. */
  smithyReady = false;
  /** What happened to the player's country lately (see events.ts), the oldest first. */
  log: readonly LogEntry[] = [];
  /** When this browser last tried to take on or hold each hall (page milliseconds). */
  private hostTried = new Map<string, number>();
  private loaded = { halls: false, countries: false };

  /** The connection to the game's server was there and is gone. */
  lost = false;
  /** The connection, as the database and the browser tell it, and whether there has been one. */
  private connected = false;
  private met = false;
  private lostTimer = 0;
  /** How many cells of each of the player's cities this page last told the server are marked or built on (see keepCount); `keepOk` is false where the rules keep none. */
  private keptCounts = new Map<string, number>();
  private keepOk = true;

  /** Whether the browser has said yet who is signed in (it takes a moment after the page opens). */
  authKnown = false;

  constructor() {
    onAuthStateChanged(auth, (user) => {
      this.authKnown = true;
      this.setUser(user);
    });
    onValue(ref(db, '.info/serverTimeOffset'), (snapshot) => {
      this.serverOffset = Number(snapshot.val()) || 0;
      // Told anew each time the connection comes back, a little different: people would leap by that much.
      if (Math.abs(this.serverOffset - this.offset) > 3000) this.offset = this.serverOffset;
    });
    onValue(ref(db, '.info/connected'), (snapshot) => {
      this.connected = snapshot.val() === true;
      if (this.connected) this.met = true;
      this.checkLine();
    });
    for (const type of ['online', 'offline']) window.addEventListener(type, () => this.checkLine());
  }

  /** Tells the player once the connection has been gone for a while (a phone drops it for a moment as the page comes back), and at once when it is back. */
  private checkLine(): void {
    const gone = this.met && (!this.connected || navigator.onLine === false);
    if (!gone) {
      clearTimeout(this.lostTimer);
      this.lostTimer = 0;
      if (!this.lost) return;
      this.lost = false;
      this.emit();
    } else if (!this.lost && !this.lostTimer) {
      this.lostTimer = window.setTimeout(() => {
        this.lostTimer = 0;
        this.lost = true;
        this.emit();
      }, LOST_AFTER);
    }
  }

  /** The server's time now, in milliseconds: what founding times and the like are measured in. */
  now(): number {
    const page = Date.now();
    const most = Math.max(0, page - this.offsetAt) * 0.05;
    this.offsetAt = page;
    this.offset += Math.max(-most, Math.min(most, this.serverOffset - this.offset));
    return page + Math.round(this.offset);
  }

  /** Calls `fn` whenever anything changes. */
  subscribe(fn: () => void): void {
    this.listeners.add(fn);
  }

  /** The signed-in player's country, if they have founded one. */
  get me(): Country | null {
    return (this.user && this.countries.get(this.user.uid)) || null;
  }

  /** The town hall of the city the player runs now: the one they picked, or else their capital, or another city of theirs, while its people live. */
  get myHall(): Hall | null {
    const me = this.me;
    if (!me) return null;
    const picked = this.city ? this.halls.get(this.city) : undefined;
    if (picked && this.holds(picked)) return picked;
    const capital = this.halls.get(me.capital);
    if (capital?.uid === me.uid) return capital;
    for (const hall of this.halls.values()) if (hall.uid === me.uid) return hall;
    return null;
  }

  /** The player turns to another city of theirs. False when it is not one. */
  choose(key: string): boolean {
    const hall = this.halls.get(key);
    if (!hall || !this.holds(hall)) return false;
    if (this.myHall?.key !== key) {
      this.city = key;
      this.emit();
    }
    return true;
  }

  /** Whether the player runs a hall's city as they like: it is of their country, or a satellite of it. */
  holds(hall: Hall): boolean {
    const uid = this.user?.uid;
    return !!uid && (hall.uid === uid || hall.lord === uid);
  }

  /** Whose word counts for a city in war and peace: the country it is of, or the one it is a satellite of. */
  sideOf(hall: Hall): string {
    return hall.lord ?? hall.uid;
  }

  /** Every city the player runs: the capital first, then the others of their country, then its satellites. */
  get myCities(): Hall[] {
    const me = this.me;
    if (!me) return [];
    const rank = (h: Hall) => (h.uid === me.uid ? (h.key === me.capital ? 0 : 1) : 2);
    return [...this.halls.values()].filter((h) => this.holds(h)).sort((a, b) => rank(a) - rank(b) || (a.at ?? 0) - (b.at ?? 0));
  }

  /** A city taken in war, while the one there now is the one that was taken. */
  captureOf(hall: Hall): Capture | null {
    const c = this.captures.get(hall.key);
    return c && c.at >= (hall.at ?? 0) ? c : null;
  }

  /** The ruins the signed-in player's country left when it died out, until they found a new one. */
  get myRuin(): Hall | null {
    const me = this.me;
    const ruin = me && this.ruins.get(me.capital);
    return ruin && ruin.uid === me.uid ? ruin : null;
  }

  /** Whether the signed-in player may found a country: they have none, or theirs died out (and the server lets them found another). */
  get canFound(): boolean {
    if (this.status !== 'ready') return false;
    const me = this.me;
    return me === null || (this.ruinsReady && this.myHall === null);
  }

  /**
   * One of the player's countries died out: its last person died at `at`
   * (server seconds). Its town hall is marked as fallen, with the country's
   * name, so its border goes and everyone sees it fall into ruins.
   */
  markFallen(hall: Hall, at: number): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.ruinsReady || hall.fell !== undefined) return;
    this.flushItems();
    // Never later than the server's clock (the rules check it).
    const fell = Math.floor(Math.min(at * 1000, this.now() - 2000));
    const changes: Record<string, unknown> = { [`halls/${hall.key}/fell`]: fell };
    const country = this.me;
    if (country && country.capital === hall.key) changes[`halls/${hall.key}/name`] = country.name;
    update(ref(db), changes).catch((error) => console.error(error));
  }

  /**
   * Countries whose player never came back, so that nobody can be alive
   * there any more (see ruins.ts), are marked as fallen by whoever sees them
   * first, at the moment they certainly were; the database checks that.
   */
  markAbandoned(): void {
    const user = this.user;
    if (!user || !this.ruinsReady || !this.clockReady || !this.heard.clock || this.status !== 'ready') return;
    const now = this.now();
    for (const hall of this.halls.values()) {
      if (this.marked.has(hall.key) || typeof hall.at !== 'number') continue;
      const country = this.countries.get(hall.home);
      // A country of the player whose countries always die out at once: it fell when it was founded.
      const doomed = isDoomed(country) && country?.capital === hall.key;
      if (this.holds(hall) && !doomed) continue;
      const fell = doomed ? hall.at : abandonedFall(this.clocks.get(`${hall.home}/${hall.key}`), hall.at);
      // A little after, so the server's clock is surely past it too.
      if (fell > now - (doomed ? 3000 : 60_000)) continue;
      this.marked.add(hall.key);
      const changes: Record<string, unknown> = { [`halls/${hall.key}/fell`]: fell };
      if (country && country.capital === hall.key) changes[`halls/${hall.key}/name`] = country.name;
      if (hall.uid === user.uid) this.flushItems();
      update(ref(db), changes).catch((error) => console.warn('Could not mark an abandoned country as fallen:', error));
    }
  }

  get isAdmin(): boolean {
    return this.nick.toLowerCase() === ADMIN_NICK.toLowerCase();
  }

  countryOf(hall: Hall): Country | null {
    return this.countries.get(hall.uid) ?? null;
  }

  /** A hall's zones, if its owner has marked any. */
  zonesOf(hall: Hall): ZoneGrid | null {
    const zones = this.zonesStored(hall);
    // (A town in ruins shows all that is left of it.)
    return zones && hall.fell === undefined ? awakeZones(zones, hall.land) : zones;
  }

  /** The same with what sleeps on land its offices of the border lost (see districts.ts). */
  zonesStored(hall: Hall): ZoneGrid | null {
    return this.zones.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** Zones to store for a hall: with what sleeps on lost land as it is. */
  private zonesText(hall: Hall, grid: ZoneGrid): string | null {
    const whole = wholeZones(grid, this.zonesStored(hall), hall.land);
    return whole.some((v) => v !== 0) ? encodeZones(whole) : null;
  }

  /** The numbers of its warehouse ground to store, those that sleep kept. */
  private storeText(hall: Hall, ids: Uint8Array): string {
    const cells = this.storesOf(hall)?.cells;
    const stored = this.zonesStored(hall);
    const asleep = cells && stored && asleepZones(stored, hall.land);
    return encodeStoreCells(asleep ? ids.map((id, i) => id || (asleep[i] === WAREHOUSE ? (cells[i] ?? 0) : 0)) : ids);
  }

  /** What a hall's buildings and homes are (to be) built of: undefined where the server keeps none, null where nothing was picked. */
  looksOf(hall: Hall): Looks | null | undefined {
    if (!this.looksReady) return undefined;
    return this.looks.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /**
   * Stores what cells of one of the player's own halls are to be built of
   * (see looks.ts): `cells` at material `material`. Does nothing where the
   * server keeps no materials.
   */
  async saveLooks(hall: Hall, cells: number[], material: number): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall) || !this.looksReady || !cells.length) return;
    const looks = (this.looksOf(hall) ?? new Uint8Array(ZONE_CELLS)).slice();
    let changed = false;
    for (const i of cells) {
      if (i < 0 || i >= ZONE_CELLS || looks[i] === material) continue;
      looks[i] = material;
      changed = true;
    }
    if (!changed) return;
    const id = `${hall.home}/${hall.key}`;
    const text = encodeLooks(looks);
    // Shown at once, before the server answers.
    this.looks.set(id, looks);
    if (text) this.looksTexts.set(id, text);
    this.emit();
    await set(ref(db, `looks/${hall.home}/${hall.key}`), text);
  }

  /** How many trees were felled on each cell of a hall's square, if any were. */
  felledOf(hall: Hall): Uint8Array | null {
    return this.forest.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** How many boulders were mined on each cell of a hall's reach, if any were. */
  minedOf(hall: Hall): Uint8Array | null {
    return this.stone.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** What the foresters planted round a hall: undefined where the server keeps none (or has not answered yet), null for nothing. */
  groveOf(hall: Hall): Grove | null | undefined {
    if (!this.groveReady) return undefined;
    return this.grove.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** Saplings dug on each cell of a hall's reach: undefined where the server keeps none (or has not answered yet), null for none. */
  dugOf(hall: Hall): Uint8Array | null | undefined {
    if (!this.groveReady) return undefined;
    return this.dug.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /**
   * Who was born when in a hall's country: undefined where the server keeps
   * none (or has not answered yet), null when none is kept yet for the
   * player's own (their browser brings the founders). For another player's
   * country with none kept yet, the founders their browser will bring when
   * they next play (see foundersSince), so that everyone sees the same people
   * ageing meanwhile.
   */
  folkOf(hall: Hall): Folk | null | undefined {
    if (!this.folkReady) return undefined;
    const id = `${hall.home}/${hall.key}`;
    const kept = this.folk.get(id);
    if (kept) return kept;
    if (hall.home === this.user?.uid) return null;
    // When it was last worked on (or founded, if never since): nothing to go by until the clocks are heard.
    const clock = this.clockOf(hall);
    const since = typeof clock === 'number' ? clock : clock === null ? hall.at : undefined;
    if (typeof since !== 'number') return null;
    // The same object while nothing changes, so the towns know nothing changed.
    const known = this.comers.get(id);
    if (known && known.since === since) return known.folk;
    const folk = foundersSince(since);
    this.comers.set(id, { since, folk });
    return folk;
  }

  /** The animals of a hall's country: undefined where the server keeps none (or has not answered yet). The same object while nothing about them changes. */
  herdsOf(hall: Hall): { plans: ReadonlyMap<number, PenPlan>; parts: PastureParts; state: Herds | null } | undefined {
    return this.herdsReady ? (this.herds.get(`${hall.home}/${hall.key}`) ?? NO_HERDS) : undefined;
  }

  /** What the pens of a hall hold changed: stored with the things moved about. */
  saveHerds(hall: Hall, text: string): void {
    if (!this.user || !this.runs(hall) || !this.herdsReady) return;
    this.herdsOut.set(hall.key, text);
    this.ownerOf.set(hall.key, hall.home);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 4000);
  }

  /** Picks which animals one of the player's pens keeps, and how many grown ones are left alive (see animals.ts). */
  async setPen(hall: Hall, key: number, plan: PenPlan): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    if (!this.herdsReady) throw new Error('Animals are not available yet');
    await set(ref(db, `herds/${hall.home}/${hall.key}/s/a${key}`), encodePlan(plan));
  }

  /** Stores which of a farm's pastures cells marked now are of (see PastureEdit); the one kept under `fresh`, if any, is new: no kind is picked for it. */
  async saveParts(hall: Hall, parts: ReadonlyMap<number, number | null>, fresh: number | null): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    const base = `herds/${hall.home}/${hall.key}/s`;
    const changes: Record<string, string | null> = {};
    for (const [cell, n] of parts) changes[`${base}/a${partSlot(cell)}`] = encodePart(n);
    if (fresh !== null && this.herdsOf(hall)?.plans.has(fresh)) changes[`${base}/a${fresh}`] = null;
    if (Object.keys(changes).length) await update(ref(db), changes);
  }

  /** The production plans of a hall and what its working buildings made: undefined where the server keeps none (or has not answered yet). The same object while nothing about them changes. */
  plansOf(hall: Hall): { plans: ReadonlyMap<number, Plan>; first: First; spared?: SparedCells; deeds?: DeedTexts; made: Tally | null } | undefined {
    return this.plansReady ? (this.plans.get(`${hall.home}/${hall.key}`) ?? NO_PLANS) : undefined;
  }

  /** The working buildings of a hall made something: stored with the things moved about. */
  saveMade(hall: Hall, text: string): void {
    if (!this.user || !this.runs(hall) || !this.plansReady) return;
    this.madeOut.set(hall.key, text);
    this.ownerOf.set(hall.key, hall.home);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 4000);
  }

  /** What the leaders of a hall's country did was written down (see deeds.ts): stored at once. */
  saveDeeds(hall: Hall, changes: ReadonlyMap<number, string | null>): void {
    if (!this.user || !this.runs(hall) || !this.plansReady) return;
    const out: Record<string, string | null> = {};
    for (const [place, text] of changes) out[`plans/${hall.home}/${hall.key}/s/a${place}`] = text;
    update(ref(db), out).catch((error) => console.error(error));
  }

  /** Sets how much one of the player's working buildings is to make at most (see plans.ts). */
  async setPlan(hall: Hall, anchor: number, plan: Plan): Promise<void> {
    const user = this.user;
    if (!user || !this.runs(hall)) throw new Error('Not your town hall');
    if (!this.plansReady) throw new Error('Plans are not available yet');
    await set(ref(db, `plans/${hall.home}/${hall.key}/s/a${anchor}`), encodePlanOf(plan));
  }

  /** Sets what the people of each job do first (see priorities.ts). */
  async setFirst(hall: Hall, first: First): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    if (!this.plansReady) throw new Error('Plans are not available yet');
    await set(ref(db, `plans/${hall.home}/${hall.key}/s/a${FIRST_PLACE}`), encodeFirst(first));
  }

  /** Until when the people of a hall's country are full: undefined where the server keeps no meals (or has not answered yet; nobody needs food then), null when none are kept. */
  mealsOf(hall: Hall): Meals | null | undefined {
    if (!this.mealsReady) return undefined;
    return this.meals.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** People ate in one of the player's halls: until when everyone is full, stored at once. */
  saveMeals(hall: Hall, text: string): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.mealsReady) return;
    set(ref(db, `meals/${hall.home}/${hall.key}`), text).catch((error) => console.error(error));
  }

  /** Children were born in one of the player's halls (or its founders came): stored at once. */
  saveFolk(hall: Hall, text: string): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.folkReady) return;
    const changes: Record<string, unknown> = { [`folk/${hall.home}/${hall.key}`]: text };
    this.pay(changes);
    update(ref(db), changes).catch((error) => console.error(error));
  }

  /** Workers wanted at each working building of a hall, by anchor (empty when none were set). */
  staffOf(hall: Hall): Map<number, number> {
    return this.staff.get(`${hall.home}/${hall.key}`) ?? NO_STAFF;
  }

  /** What lies on each cell of a hall's square: undefined until the database has answered, null for nothing. */
  itemsOf(hall: Hall): Items | null | undefined {
    if (!this.heard.items) return undefined;
    return this.items.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /**
   * Whether this browser may store what is done in a hall's country: the
   * player's own always; someone else's while this page runs it (see leads).
   */
  runs(hall: Hall): boolean {
    return !!this.user && (this.holds(hall) || this.leads(hall));
  }

  /**
   * Whether this very page works out what a hall's people do: only one page
   * in the world does at a time, and all others show what it shows (see
   * live.ts). The player's own country: unless another page of theirs has
   * it, or someone looking at it while they were away. Someone else's: while
   * its owner is away and this page took it on (see host).
   */
  leads(hall: Hall): boolean {
    const user = this.user;
    if (!user) return false;
    const mine = hall.uid === user.uid;
    if (!this.hostOk) return mine;
    if (this.left) return false;
    const held = this.hosts.get(hall.key);
    if (this.ours(held)) return mine || held!.until - HOST_MARGIN > this.now();
    return mine && !(held && held.until > this.now());
  }

  /** Whether someone runs, or can take on, any country in view: those this page does not run are never made up here. */
  get hosting(): boolean {
    return this.hostOk && !!this.user;
  }

  /** Whether it is this page that holds a country, not just this player. */
  private ours(held: { uid: string; until: number } | undefined): boolean {
    return !!held && held.uid === this.user?.uid && held.until % 1 === this.seat;
  }

  /**
   * Keeps who runs a hall's country up to date, called as it is drawn: the
   * page the owner plays on holds their own hall; anyone else looking at a
   * country nobody runs (its owner away) takes it on, and holds it while
   * they look. Nobody looking: it is left, and its owner's browser catches
   * up on the time when they come back.
   */
  host(hall: Hall): void {
    const user = this.user;
    if (!user || !this.hostOk || this.left || hall.fell !== undefined || this.status !== 'ready' || !this.heard.host) return;
    const now = this.now();
    const page = Date.now();
    const held = this.hosts.get(hall.key);
    const ours = this.ours(held);
    // Held long enough yet.
    if (ours && held!.until - now > HOST_FOR - HOST_RENEW) return;
    // Another page runs it: only the player's own is taken over, where they are now. A page in the background leaves it be.
    const own = hall.uid === user.uid;
    const wanted = this.claim !== (this.claims.get(hall.key) ?? 0);
    const back = this.taking.has(hall.key) || (own && !document.hidden && (wanted || (held?.uid !== user.uid && held?.uid !== hall.lord)));
    if (!ours && !back && held && held.until > now) return;
    if (page - (this.hostTried.get(hall.key) ?? 0) < 2000) return;
    this.hostTried.set(hall.key, page);
    if (own) this.claims.set(hall.key, this.claim);
    runTransaction(ref(db, `host/${hall.key}`), (value: unknown) => {
      const was = value as { uid?: unknown; until?: unknown } | null;
      const taken = was && typeof was.uid === 'string' && typeof was.until === 'number' && was.until > this.now() && !this.ours({ uid: was.uid, until: was.until });
      if (taken && !back) return undefined;
      return { uid: user.uid, until: Math.floor(this.now()) + HOST_FOR + this.seat };
      // Not before the server says so: by then the last of what the page before did has got here.
    }, { applyLocally: false }).catch((error) => console.warn('Could not take on a country:', error));
  }

  /** The player is at this page (it came into view, or they touched it): it runs their country from now on, wherever else it is open. */
  here(): void {
    const away = this.left;
    this.left = false;
    const hall = this.myHall;
    if (!hall) return;
    const held = this.hosts.get(hall.key);
    if (!away && (!held || this.ours(held))) return;
    this.claim++;
    this.hostTried.delete(hall.key);
  }

  /** Has this page run a city the player holds, whoever runs it now: true once it does, false when it could not be had. */
  async take(hall: Hall): Promise<boolean> {
    if (!this.holds(hall)) return false;
    this.taking.add(hall.key);
    this.hostTried.delete(hall.key);
    try {
      for (let k = 0; k < 25; k++) {
        if (this.leads(hall)) return true;
        this.host(hall);
        await new Promise((done) => setTimeout(done, 200));
      }
      return this.leads(hall);
    } finally {
      this.taking.delete(hall.key);
    }
  }

  /** Whether another page runs a country now. */
  heldByOther(key: string): boolean {
    const held = this.hosts.get(key);
    return !!held && !this.ours(held) && held.until > this.now();
  }

  /** This page needs a country it took on no more. */
  letGo(key: string): void {
    const held = this.hosts.get(key);
    const until = Math.floor(this.now()) + HOST_LEAVE + this.seat;
    if (!this.user || !this.hostOk || !this.ours(held) || held!.until <= until) return;
    set(ref(db, `host/${key}`), { uid: this.user.uid, until }).catch((error) => console.warn('Could not leave a country:', error));
  }

  /** Whether this page was left (see leave). */
  get away(): boolean {
    return this.left;
  }

  /** Until when some other page ran any country, as far as this page knows (server milliseconds; now, while one does). */
  watchedUntil(): number {
    const now = this.now();
    let last = 0;
    for (const held of this.hosts.values()) if (!this.ours(held)) last = Math.max(last, Math.min(now, held.until));
    return Math.max(last, this.watched);
  }

  /** This page is closed or put away: the countries it runs are left to whoever looks at them. */
  leave(): void {
    if (this.left) return;
    this.left = true;
    const user = this.user;
    if (!user || !this.hostOk) return;
    const until = Math.floor(this.now()) + HOST_LEAVE + this.seat;
    for (const [key, held] of this.hosts) {
      if (!this.ours(held) || held.until <= until) continue;
      set(ref(db, `host/${key}`), { uid: user.uid, until }).catch((error) => console.warn('Could not leave a country:', error));
    }
  }

  /**
   * What the owner's browser of someone else's country showed lately (see
   * live.ts), oldest first; null while nothing came. Listened for while it
   * is asked for (the country is in view), and let go a while after.
   */
  liveOf(hall: Hall): LiveFrame[] | null {
    const id = `${hall.home}/${hall.key}`;
    const now = Date.now();
    let sub = this.liveSubs.get(id);
    if (!sub && this.user && this.liveReads) {
      const off = onValue(
        ref(db, `live/${id}`),
        (snapshot) => {
          const text: unknown = snapshot.val();
          this.liveLast.set(id, typeof text === 'string' ? text : null);
          // This page's own come back to it too: nothing to draw from.
          if (this.leads(hall)) {
            this.liveFrames.delete(id);
            return;
          }
          const frame = decodeLive(text);
          if (!frame) return;
          const list = this.liveFrames.get(id) ?? [];
          if (list.length && frame.t <= list[list.length - 1].t) return;
          // A few seconds' worth, enough to draw a moment behind.
          this.liveFrames.set(id, [...list.filter((f) => frame.t - f.t <= LIVE_DELAY + LIVE_STALE), frame]);
        },
        (error) => {
          console.warn('What other players see is not available:', error);
          this.liveReads = false;
          this.emit();
        },
      );
      sub = { off, wanted: now };
      this.liveSubs.set(id, sub);
    }
    if (sub) sub.wanted = now;
    for (const [other, s] of this.liveSubs) {
      if (now - s.wanted < 20_000) continue;
      s.off();
      this.liveSubs.delete(other);
      this.liveFrames.delete(other);
      this.liveLast.delete(other);
    }
    return this.liveFrames.get(id) ?? null;
  }

  /** Whether the database has answered what was shown last of a country asked for with liveOf (or never will). */
  liveHeard(hall: Hall): boolean {
    return !this.liveReads || this.liveLast.has(`${hall.home}/${hall.key}`);
  }

  /** What was shown last of a country, by whichever browser ran it then: its people go on from there. */
  lastLive(hall: Hall): LiveFrame | null {
    return decodeLive(this.liveLast.get(`${hall.home}/${hall.key}`));
  }

  /** The player's browser stores what it shows of their country (`text`, made only when it is due), about once a second, for everyone else to draw it from. */
  saveLive(hall: Hall, text: () => string, atOnce = false): void {
    const user = this.user;
    const now = Date.now();
    if (!user || !this.leads(hall) || !this.liveWrites || (!atOnce && now - (this.liveSaved.get(hall.key) ?? 0) < LIVE_EVERY)) return;
    this.liveSaved.set(hall.key, now);
    const value = text();
    if (value.length > LIVE_CHARS) return;
    set(ref(db, `live/${hall.home}/${hall.key}`), value).catch((error) => {
      console.warn('What the player sees is not stored:', error);
      this.liveWrites = false;
    });
  }

  /** When the owner's browser last stored a hall's work (server milliseconds): undefined until the database has answered, null for never. */
  clockOf(hall: Hall): number | null | undefined {
    if (!this.heard.clock) return undefined;
    return this.clocks.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** What grows on a hall's fields: undefined until the database has answered, null for nothing. */
  cropsOf(hall: Hall): Crops | null | undefined {
    if (!this.heard.crops) return undefined;
    return this.crops.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** A hall's warehouses as stored, if anything is (the same object until they change). */
  storesOf(hall: Hall): StoreData | null {
    return this.stores.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** What a hall's player marked to gather, if anything (the same array until it changes). */
  gatherOf(hall: Hall): GatherGrid | null {
    return this.gather.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** A hall's road past the border, chunk by chunk, if any (the same map until it changes). */
  waysOf(hall: Hall): WayChunks | null {
    return this.ways.get(`${hall.home}/${hall.key}`) ?? null;
  }

  /** Stores the chunks a drag changed of the road past the border of one of the player's halls. Rejects if the database says no. */
  async saveWays(hall: Hall, edit: WayEdit): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    const changes: Record<string, string | null> = {};
    for (const id of edit.changed) changes[chunkName(id)] = wayText(edit.chunks?.get(id));
    if (Object.keys(changes).length) await update(ref(db, `ways/${hall.home}/${hall.key}`), changes);
  }

  /** The player's people changed a chunk of road past the border of one of their halls (a tree felled on it, a cell trodden): stored at once. */
  saveWayChunk(hall: Hall, chunk: number, text: string | null): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.waysReady) return;
    set(ref(db, `ways/${hall.home}/${hall.key}/${chunkName(chunk)}`), text).catch((error) => console.error(error));
  }

  /** The player's people did cells marked to gather round one of their halls, so their marks went: stored at once (the next marking starts from it). */
  saveGatherDone(hall: Hall, grid: GatherGrid): void {
    if (!this.gatherReady) return;
    this.saveGather(hall, grid).catch((error) => console.error(error));
  }

  /** Stores what the player marked to gather round one of their halls. Rejects if the database says no. */
  async saveGather(hall: Hall, grid: GatherGrid): Promise<void> {
    const user = this.user;
    if (!user || !this.runs(hall)) throw new Error('Not your town hall');
    await set(ref(db, `gather/${hall.home}/${hall.key}`), grid.some((v) => v !== 0) ? encodeGather(grid) : null);
  }

  /** Changes when the things stored for a hall were replaced by catching up on time away. */
  itemsEpochOf(hall: Hall): number {
    return this.epochs.get(hall.key) ?? 0;
  }

  /** Everything stored about the player's countries has answered, so their people may work and time away be caught up on. */
  get settled(): boolean {
    return Object.values(this.heard).every(Boolean);
  }

  /**
   * The player's people moved things about around one of their halls: stored
   * a little later, together with the time worked up to (only the latest
   * reaches the database).
   */
  saveItems(hall: Hall, items: Items): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.itemsReady) return;
    this.itemsOut.set(hall.key, items);
    this.ownerOf.set(hall.key, hall.home);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 4000);
  }

  /**
   * The player's people picked something up in the ruins of one of their
   * countries that died out (see salvage.ts): what lies there now, stored
   * with the things moved about.
   */
  saveRuinItems(ruinKey: string, items: Items): void {
    const user = this.user;
    const ruin = this.ruins.get(ruinKey);
    if (!user || !ruin || ruin.uid !== user.uid || !this.itemsReady) return;
    this.itemsOut.set(ruinKey, items);
    this.ownerOf.set(ruinKey, ruin.uid);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 4000);
  }

  /** The wheat on the fields round one of the player's halls changed: stored with the things moved about. */
  saveCrops(hall: Hall, text: string): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.cropsReady) return;
    this.cropsOut.set(hall.key, text);
    this.ownerOf.set(hall.key, hall.home);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 4000);
  }

  /** A hall's trade warehouses, by their number, with what each offers; undefined where the server keeps none. The same object while nothing about them changes. */
  tradeOf(hall: Hall): ReadonlyMap<number, readonly Offer[]> | undefined {
    return this.tradeReady ? (this.trade.get(`${hall.home}/${hall.key}`)?.offers ?? NO_TRADE) : undefined;
  }

  /** Makes one of the player's warehouses a trade one with these offers, or (null) an ordinary one again. */
  async setTrade(hall: Hall, store: number, offers: readonly Offer[] | null): Promise<void> {
    if (!this.user || !this.runs(hall) || !this.tradeReady) throw new Error('Trade is not available');
    await set(ref(db, `trade/${hall.home}/${hall.key}/${storeKey(store)}`), offers ? encodeOffers(offers) : null);
  }

  /** The deals a hall's country made as the buyer, whoever from. */
  *boughtBy(hall: Hall): Iterable<Deal> {
    for (const list of this.deals.values()) for (const d of list.values()) if (d.hall === hall.key && (d.uid === hall.uid || d.uid === hall.home || d.uid === hall.lord)) yield d;
  }

  /** The player takes up an offer of another country's trade warehouse, `n` times over: its side answers for how many of them there are goods. `crew` is who goes there. */
  async buy(seller: Hall, store: number, offer: Offer, n: number, crew?: Crew): Promise<void> {
    const user = this.user;
    const mine = this.myHall;
    if (!user || !mine || !this.tradeReady) throw new Error('Trade is not available');
    const { id, gk, gn, wk, wn } = offer;
    await push(ref(db, `deals/${seller.key}`), { u: user.uid, h: mine.key, s: storeKey(store), o: packOffer(id, crew), gk, gn, wk, wn, n, at: serverTimestamp() });
  }

  /** The player gives another country `n` things of `kind`: their carriers are to bring those to its warehouse `store`. */
  async give(to: Hall, store: number, kind: number, n: number): Promise<void> {
    await this.buy(to, store, { id: GIFT, gk: kind, gn: 1, wk: kind, wn: 1, left: n }, n);
  }

  /** The buyer wants no more of a deal than what they have begun to pay for; one that came to nothing goes from their list. */
  async callOff(d: Deal): Promise<void> {
    const path = `deals/${d.seller}/${d.id}`;
    await (d.a === 0 || !this.halls.has(d.seller) ? remove(ref(db, path)) : set(ref(db, `${path}/n`), Math.min(d.n, Math.ceil(d.p / d.wn))));
  }

  /** A country's carriers paid for a deal or took goods of it: how much of either by now. The things of the country are stored first, without what was paid. `shown`: see withShown. */
  async saveDeal(hall: Hall, d: Deal, p: number, t: number, shown: string | null): Promise<void> {
    this.flushItems();
    const path = `deals/${d.seller}/${d.id}`;
    const changes: Record<string, unknown> = { ...(p > d.p ? { [`${path}/p`]: p } : {}), ...(t > d.t ? { [`${path}/t`]: t } : {}), [`${path}/l`]: serverTimestamp() };
    this.withShown(changes, hall, shown);
    await update(ref(db), changes);
  }

  /**
   * Puts what is shown of a country now (see live.ts) into a write that
   * settles something of a deal. Whoever runs the country next goes on from
   * what was shown last: a frame from just before would undo it, and the
   * thing would be lost, or handed over twice.
   */
  private withShown(changes: Record<string, unknown>, hall: Hall, shown: string | null): void {
    if (!shown || shown.length > LIVE_CHARS || !this.liveWrites || !this.leads(hall)) return;
    changes[`live/${hall.home}/${hall.key}`] = shown;
    this.liveSaved.set(hall.key, Date.now());
  }

  /**
   * The seller's side of a deal takes its next step: the things round its
   * hall, what the warehouse still offers and the deal, in one write, so that
   * nothing is both in the warehouse and in the deal, or in neither. `paid` is
   * how much of the payment found a place.
   */
  async settleDeal(hall: Hall, d: Deal, step: SellerStep, paid: number, items: Items | null, shown: string | null): Promise<void> {
    if (!this.runs(hall)) throw new Error('not running');
    const changes: Record<string, unknown> = {};
    if (items) {
      this.itemsOut.delete(hall.key);
      changes[`items/${hall.home}/${hall.key}`] = items.some((v) => v !== 0) ? encodeItems(items) : null;
    }
    const path = `deals/${hall.key}/${d.id}`;
    if (step.end) changes[path] = null;
    else {
      if (step.a !== d.a) Object.assign(changes, { [`${path}/a`]: step.a, [`${path}/l`]: serverTimestamp() });
      if (paid) changes[`${path}/r`] = d.r + paid;
    }
    const offers = this.tradeOf(hall)?.get(d.store);
    if (step.left && offers?.some((o) => o.id === d.offer)) {
      const next = offers.map((o) => (o.id === d.offer ? { ...o, left: Math.max(0, Math.min(DEALS_MOST, o.left + step.left)) } : o));
      changes[`trade/${hall.home}/${hall.key}/${storeKey(d.store)}`] = encodeOffers(next);
    }
    if (items) this.withShown(changes, hall, shown);
    this.pay(changes);
    await update(ref(db), changes);
  }

  /** What the player's country and another's are to one another, or null: peace, and nothing offered. */
  relationWith(uid: string): Relation | null {
    const me = this.me;
    const other = this.countries.get(uid);
    return me && other && uid !== me.uid ? this.relationOf(me, other) : null;
  }

  private relationOf(a: Country, b: Country): Relation | null {
    return liveAs(this.relations.get(pairOf(a.uid, b.uid).join('/')), a.created, b.created, this.takenBy(a, b), this.takenBy(b, a));
  }

  /** When country `b` last took the capital of `a`, or lost it to an uprising: what the two were to one another before is over. */
  private takenBy(a: Country, b: Country): number | undefined {
    const c = this.captures.get(a.capital);
    return c?.by === b.uid ? c.at : undefined;
  }

  /** The country another one is a satellite of, if any: that one decides on its wars and alliances. */
  lordOf(uid: string): Country | null {
    const country = this.countries.get(uid);
    const hall = country && this.halls.get(country.capital);
    return (hall?.uid === uid && hall.lord && this.countries.get(hall.lord)) || null;
  }

  /** The player's relations with every country that stands, by its player. */
  *myRelations(): Iterable<[Country, Relation]> {
    const me = this.me;
    if (!me) return;
    for (const country of this.countries.values()) {
      const r = country.uid !== me.uid && this.halls.has(country.capital) && this.relationOf(me, country);
      if (r) yield [country, r];
    }
  }

  /** Whether two players are allies. */
  allied(a: string, b: string): boolean {
    const [one, two] = [this.countries.get(a), this.countries.get(b)];
    return !!one && !!two && this.relationOf(one, two)?.state === ALLIED;
  }

  /** The player declares war on another country, offers it something, or answers it. */
  async relate(uid: string, move: Move): Promise<void> {
    const me = this.user?.uid;
    if (!me || !this.myHall || !this.relationsReady || this.lordOf(me)) throw new Error('Relations are not available');
    const pair = pairOf(me, uid).join('/');
    const changes = changesOf(move, this.relationWith(uid), this.relations.get(pair), me, serverTimestamp());
    if (!changes) throw new Error(`Cannot ${move} now`);
    await update(ref(db, `relations/${pair}`), changes);
  }

  // Armies (see war.ts)

  /** When the earliest of the wars the country a city answers to is in was declared (server milliseconds), those yet to take effect too; null in peace. */
  warSince(hall: Hall): number | null {
    const side = this.sideOf(hall);
    let since: number | null = null;
    for (const [pair, { state }] of this.relations) {
      if (state !== WAR) continue;
      const [a, b] = pair.split('/');
      if (a !== side && b !== side) continue;
      const [one, two] = [this.countries.get(a), this.countries.get(b)];
      // A country taken over or died out fights nobody any more.
      const stands = (c: Country | undefined): c is Country => {
        const capital = c && this.halls.get(c.capital);
        return !!capital && this.sideOf(capital) === c.uid;
      };
      const r = stands(one) && stands(two) ? this.relationOf(one, two) : null;
      if (r && (since === null || r.at < since)) since = r.at;
    }
    return since;
  }

  /** Whether two players are at war by now. */
  atWar(a: string, b: string, now = this.now()): boolean {
    const [one, two] = [this.countries.get(a), this.countries.get(b)];
    return !!one && !!two && a !== b && fighting(this.relationOf(one, two), now);
  }

  /** Whether the countries two cities answer to are at war by now. */
  hostile(a: Hall, b: Hall, now = this.now()): boolean {
    return this.atWar(this.sideOf(a), this.sideOf(b), now);
  }

  /** An army sets out from a hall this page runs against another, or (`kind`) to stay in another city of the same side or of an ally. `at`: in the past, for a general of a time nobody was there. `items`: what lies round the hall without the weapons they took, stored in the same write; null when they took none. `way`: how long they are on their way (milliseconds). */
  async sendArmy(hall: Hall, target: Hall, army: readonly Fighter[], items: Items | null, way: number, kind: typeof MOVE | typeof AID | null = null, at: number | null = null): Promise<void> {
    if (!this.runs(hall) || !this.battlesReady) throw new Error('not running');
    const id = push(ref(db, 'battles')).key;
    const changes: Record<string, unknown> = {
      [`battles/${id}`]: { u: this.sideOf(hall), f: hall.key, v: this.sideOf(target), h: target.key, s: at === null ? serverTimestamp() : Math.floor(at), m: way, a: encodeFighters(army), ...(kind ? { k: kind } : {}) },
      ...this.itemsWith(hall, items),
    };
    await update(ref(db), changes);
  }

  /** The things round a hall, to store in one write with something else (nothing for null). */
  private itemsWith(hall: Hall, items: Items | null): Record<string, unknown> {
    if (!items) return {};
    this.itemsOut.delete(hall.key);
    const changes: Record<string, unknown> = { [`items/${hall.home}/${hall.key}`]: items.some((v) => v !== 0) ? encodeItems(items) : null };
    this.pay(changes);
    return changes;
  }

  /** An army that is not there yet turns back. */
  async callBack(b: Battle): Promise<void> {
    await set(ref(db, `battles/${b.id}/c`), serverTimestamp());
  }

  /** An army came to the hall it was sent against: who defends it, and how the battle goes. Written once, by whichever page is first. */
  async meetArmy(b: Battle, defenders: readonly Fighter[], sally: boolean, ground: string, course: Pick<Course, 'seconds' | 'taken' | 'fates'>, guests: Guests = []): Promise<void> {
    await update(ref(db, `battles/${b.id}`), { ...(guests.length ? { o: encodeGuests(guests) } : {}), d: encodeFighters(defenders), p: sally ? ATTACK : DEFEND, g: ground, e: encodeFates(course) });
  }

  /** The dead and wounded of one side of a battle (`of`: the army of that number, which stayed in the city attacked) are in its country's record of meals (`meals`, null: nobody was hurt): both stored at once. */
  async tellToll(b: Battle, hall: Hall, of: 'ra' | 'rd' | `rg/${string}`, meals: string | null): Promise<void> {
    if (!this.runs(hall)) throw new Error('not running');
    await update(ref(db), { [`battles/${b.id}/${of}`]: true, ...(meals ? { [`meals/${hall.home}/${hall.key}`]: meals } : {}) });
  }

  /** An army is home, its weapons in the warehouses again (`items`: with them; null: it brought none). */
  async armyHome(b: Battle, hall: Hall, items: Items | null): Promise<void> {
    if (!this.runs(hall)) throw new Error('not running');
    await update(ref(db), { [`battles/${b.id}/rb`]: true, ...this.itemsWith(hall, items) });
  }

  /** The weapons of those killed in a battle lie by the town hall (`items`: with them). */
  async layLoot(b: Battle, hall: Hall, items: Items): Promise<void> {
    if (!this.runs(hall)) throw new Error('not running');
    await update(ref(db), { [`battles/${b.id}/rl`]: true, ...this.itemsWith(hall, items) });
  }

  /** An army that stayed in another city leaves it for home. */
  async leaveCity(b: Battle): Promise<void> {
    await set(ref(db, `battles/${b.id}/z`), serverTimestamp());
  }

  // Cities taken in war (see capture.ts)

  /** Whether a city can become a satellite of whoever takes it: its country has it for its capital, and nobody else's annexed it before. */
  canBeSatellite(hall: Hall): boolean {
    return hall.uid === hall.home && this.countries.get(hall.home)?.capital === hall.key;
  }

  /** An army broke into a town hall: the city is its country's, and the army stays there. */
  async capture(b: Battle, hall: Hall): Promise<void> {
    const satellite = this.canBeSatellite(hall);
    await update(ref(db), {
      [`captures/${hall.key}`]: { by: b.uid, w: b.uid, k: satellite ? SATELLITE : ANNEXED, at: serverTimestamp(), b: b.id, ...(satellite ? {} : { t: serverTimestamp(), ...this.jobsKept(hall) }) },
      ...(satellite ? { [`relations/${pairOf(hall.home, b.uid).join('/')}`]: null } : {}),
      [`battles/${b.id}/rc`]: true,
    });
  }

  private jobsKept(hall: Hall): { j?: Jobs } {
    const jobs = this.jobsOf(hall);
    return jobs ? { j: { transport: jobs.transport, build: jobs.build, work: jobs.work, ...(jobs.steward ? { steward: 1 } : {}) } } : {};
  }

  /** The player makes a satellite of theirs a city of their own country. */
  async annex(hall: Hall): Promise<void> {
    const c = this.captureOf(hall);
    if (!c || c.by !== this.user?.uid || c.hold !== SATELLITE || c.rising) throw new Error('Cannot be annexed now');
    await update(ref(db, `captures/${hall.key}`), { k: ANNEXED, t: serverTimestamp(), ...this.jobsKept(hall) });
  }

  /** The player's people rise against the country that holds their city. `items`: what lies round the hall without the weapons they took (null: none). */
  async rise(hall: Hall, army: readonly Fighter[], way: number, items: Items | null): Promise<void> {
    const c = this.captureOf(hall);
    if (!c || hall.home !== this.user?.uid || c.hold !== SATELLITE || c.rising || !this.runs(hall)) throw new Error('Cannot rise now');
    const id = push(ref(db, 'battles')).key;
    await update(ref(db), {
      [`battles/${id}`]: { k: RISING, u: hall.home, f: hall.key, v: c.by, h: hall.key, s: serverTimestamp(), m: way, a: encodeFighters(army) },
      [`captures/${hall.key}/up`]: id,
      [`captures/${hall.key}/l`]: serverTimestamp(),
      ...this.itemsWith(hall, items),
    });
  }

  /** An uprising was put down. */
  async crush(hall: Hall, b: Battle): Promise<void> {
    await update(ref(db), { [`captures/${hall.key}/up`]: null, ...(b.left === null ? { [`battles/${b.id}/z`]: serverTimestamp() } : {}) });
  }

  /** Those risen held the town hall long enough: their city is free. */
  async free(hall: Hall, b: Battle): Promise<void> {
    const c = this.captureOf(hall);
    if (!c) return;
    await update(ref(db), { [`captures/${hall.key}`]: { by: c.by, k: FREED, at: serverTimestamp(), b: b.id }, [`battles/${b.id}/z`]: serverTimestamp(), [`relations/${pairOf(hall.home, c.by).join('/')}`]: null });
  }

  /** A battle long over, with all of it seen to, is forgotten. */
  async forgetBattle(b: Battle): Promise<void> {
    await set(ref(db, `battles/${b.id}`), null);
  }

  /** The player's raid on a hall's country, if any. */
  raidOn(hall: Hall): Raid | null {
    const uid = this.user?.uid;
    return (uid && this.raids.get(hall.key)?.get(uid)) || null;
  }

  /** The player starts stealing from a cell of another country (its number in the square around its hall), or stops (cell -1). */
  setRaid(hall: Hall, cell: number): Promise<void> {
    const user = this.user;
    const mine = this.myHall;
    if (!user || !mine) return Promise.reject(new Error('no country'));
    const path = `raids/${hall.key}/${user.uid}`;
    if (cell < 0) {
      // What was set out for the thieves and not fetched yet is lost with the raid.
      const changes: Record<string, unknown> = { [path]: null };
      for (const [id, l] of this.loot.get(user.uid) ?? []) if (l.from === hall.key) changes[`loot/${user.uid}/${id}`] = null;
      return update(ref(db), changes);
    }
    return set(ref(db, path), { c: cell, h: mine.key, at: serverTimestamp() });
  }

  /**
   * The robbed country's runner gives a thing away: the things left round
   * its hall, the thing put out for the thief and the time it was taken, in
   * one write (so nothing is both taken and left).
   */
  giveLoot(hall: Hall, thief: string, kind: number, items: Items): Promise<void> {
    if (!this.runs(hall)) return Promise.reject(new Error('not running'));
    this.itemsOut.delete(hall.key);
    const id = push(ref(db, `loot/${thief}`)).key;
    return update(ref(db), {
      ...this.itemsWith(hall, items),
      [`loot/${thief}/${id}`]: { k: kind, f: hall.key },
      [`raids/${hall.key}/${thief}/t`]: serverTimestamp(),
      ...this.logged(hall, hall.uid, thief, thief, STOLEN, kind),
    });
  }

  /** The robbed country's runner ends a raid: the cell is bare. */
  endRaid(hall: Hall, thief: string): Promise<void> {
    return set(ref(db, `raids/${hall.key}/${thief}`), null);
  }

  /** The changes that put something in the log of player `uid`: what `who` had to do with a raid of `thief`'s on a hall. One more of the same grows its entry. */
  private logged(hall: Hall, uid: string, thief: string, who: string, what: Happening, kind: number): Record<string, unknown> {
    if (!this.barracksReady) return {};
    const path = `events/${uid}/${entryId(this.raids.get(hall.key)?.get(thief)?.at ?? this.now(), who, what, kind)}`;
    return { [`${path}/d`]: what, [`${path}/u`]: who, [`${path}/k`]: kind, [`${path}/n`]: increment(1), [`${path}/f`]: hall.key, [`${path}/t`]: serverTimestamp() };
  }

  /** The robbed country's army drove the thieves off before they took a thing of `kind`: the raid is over, and both players' logs say so. */
  driveOff(hall: Hall, thief: string, kind: number): Promise<void> {
    if (!this.runs(hall)) return Promise.reject(new Error('not running'));
    return update(ref(db), {
      [`raids/${hall.key}/${thief}`]: null,
      ...this.logged(hall, hall.uid, thief, thief, DRIVEN, kind),
      ...this.logged(hall, thief, thief, hall.uid, CHASED, kind),
    });
  }

  /** A thief of a hall's country picked up a thing stolen for them: it goes from what waits. */
  dropLoot(hall: Hall, thief: string, id: string): Promise<void> {
    if (!this.runs(hall)) return Promise.reject(new Error('not running'));
    return set(ref(db, `loot/${thief}/${id}`), null);
  }

  /**
   * Pays for the things and people these changes store, from the purse of
   * each city they are of (see purse.ts), in the same write. Gives the paths
   * there is not enough for yet: no honest city gets there, but if one does,
   * they wait.
   */
  private pay(changes: Record<string, unknown>): string[] {
    const short: string[] = [];
    if (!this.pursesReady) return short;
    const now = this.now();
    for (const [path, text] of Object.entries(changes)) {
      const [node, uid, key, more] = path.split('/');
      const things = node === 'items';
      if ((!things && node !== 'folk') || more !== undefined || typeof text !== 'string') continue;
      const id = `${uid}/${key}`;
      const people = headsIn(this.folkTexts.get(id));
      const grown = things ? weightOf(text) - weightOf(this.itemTexts.get(id)) : headsIn(text) - people;
      const since = this.clocks.get(id) ?? this.halls.get(key)?.at ?? this.ruins.get(key)?.at ?? now;
      const w = paid(this.purses.get(id)?.[things ? 'i' : 'f'], since, now, people, grown, things ? THINGS_BRIM : FOLK_BRIM, things ? THINGS_HOUR : FOLK_HOUR);
      if (w < 0) short.push(path);
      changes[`most/${id}/${things ? 'i' : 'f'}`] = { w: Math.max(0, w), t: serverTimestamp() };
    }
    return short;
  }

  /** Leaves the things of a city out of a write, to be stored once its purse is fuller. */
  private later(changes: Record<string, unknown>, path: string, items: Items): void {
    const [, uid, key] = path.split('/');
    delete changes[path];
    delete changes[`most/${uid}/${key}/i`];
    this.itemsOut.set(key, items);
    this.ownerOf.set(key, uid);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 30_000);
  }

  /** Stores the things (and what grows) waiting to be stored now. */
  flushItems(): void {
    clearTimeout(this.itemsTimer);
    this.itemsTimer = 0;
    const user = this.user;
    if (!user || (!this.itemsOut.size && !this.cropsOut.size && !this.groveOut.size && !this.herdsOut.size && !this.madeOut.size)) return;
    // Without a connection they wait: what is paid for is reckoned by the time it gets there.
    if (this.lost) {
      this.itemsTimer = window.setTimeout(() => this.flushItems(), 3000);
      return;
    }
    // A country this page runs no more is not its to store: the rules would refuse it, and the rest of the write with it. Whoever runs it next goes on from what was shown last.
    for (const out of [this.itemsOut, this.cropsOut, this.groveOut, this.herdsOut, this.madeOut]) {
      for (const key of out.keys()) {
        const hall = this.halls.get(key);
        const held = this.hosts.get(key);
        // To the very end of its turn it may (leads stops a little before).
        if (hall && !this.runs(hall) && !(this.ours(held) && held!.until > this.now())) out.delete(key);
      }
    }
    const changes: Record<string, unknown> = {};
    const uidOf = (key: string) => this.ownerOf.get(key) ?? user.uid;
    for (const [key, items] of this.itemsOut) {
      changes[`items/${uidOf(key)}/${key}`] = items.some((v) => v !== 0) ? encodeItems(items) : null;
      // What lies in ruins has no time worked up to.
      if (this.clockReady && !this.ruins.has(key)) changes[`clock/${uidOf(key)}/${key}`] = serverTimestamp();
    }
    for (const [key, text] of this.cropsOut) {
      changes[`crops/${uidOf(key)}/${key}`] = GROWING.test(text) ? text : null;
      if (this.clockReady) changes[`clock/${uidOf(key)}/${key}`] = serverTimestamp();
    }
    for (const [key, text] of this.groveOut) changes[`grove/${uidOf(key)}/${key}/t`] = /[^0]/.test(text) ? text : null;
    for (const [key, text] of this.madeOut) changes[`plans/${uidOf(key)}/${key}/t`] = text;
    for (const [key, text] of this.herdsOut) changes[`herds/${uidOf(key)}/${key}/t`] = text.length > 1 ? text : null;
    const sent = new Map(this.itemsOut);
    const short = this.pay(changes);
    this.itemsOut.clear();
    for (const path of short) this.later(changes, path, sent.get(path.split('/')[2])!);
    this.cropsOut.clear();
    this.groveOut.clear();
    this.herdsOut.clear();
    this.madeOut.clear();
    if (!Object.keys(changes).length) return;
    update(ref(db), changes).then(() => (this.refused = 0), (error) => {
      console.error(error);
      // Stored again a little later, unless something newer waits already: the purse may have been another page's meanwhile, or the connection away.
      if (this.user !== user || !this.pursesReady || ++this.refused > 5) return;
      for (const [key, items] of sent) if (!this.itemsOut.has(key)) this.itemsOut.set(key, items);
      if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 10_000);
    });
  }

  /** The player's people worked on one of their halls up to now. */
  saveClock(hall: Hall): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.clockReady) return;
    set(ref(db, `clock/${hall.home}/${hall.key}`), serverTimestamp()).catch((error) => console.error(error));
    this.keepCount(hall);
  }

  /**
   * How many cells of one of the player's cities are marked or built on:
   * whoever runs it while they are away leaves at least half of them (the
   * rules see to that, see scripts/guard-rules.ts).
   */
  private keepCount(hall: Hall): void {
    if (!this.keepOk || !this.zonesReady || !this.holds(hall)) return;
    const count = this.zonesOf(hall)?.reduce((n, v) => n + (v ? 1 : 0), 0) ?? 0;
    const id = `${hall.home}/${hall.key}`;
    if (this.keptCounts.get(id) === count) return;
    this.keptCounts.set(id, count);
    set(ref(db, `kept/${id}`), count).catch((error) => {
      console.warn('The size of the city is not kept:', error);
      this.keepOk = false;
    });
  }

  /**
   * Time away from one of the player's halls was caught up on: everything it
   * changed is stored in one write, with the time it is worked up to.
   */
  saveCatchUp(hall: Hall, after: CaughtUp): void {
    const user = this.user;
    if (!user || !this.runs(hall)) return;
    const changes: Record<string, unknown> = {};
    if (after.changed.felled && this.forestReady) changes[`forest/${hall.home}/${hall.key}`] = encodeFelled(after.felled);
    if (after.changed.mined && this.stoneReady) changes[`stone/${hall.home}/${hall.key}`] = encodeMined(after.mined);
    if (this.groveReady && after.changed.grove && after.grove) {
      this.groveOut.delete(hall.key);
      changes[`grove/${hall.home}/${hall.key}/t`] = planted(after.grove) ? encodeGrove(after.grove) : null;
    }
    if (this.groveReady && after.changed.dug && after.dug) changes[`grove/${hall.home}/${hall.key}/s`] = encodeDug(after.dug);
    if (this.herdsReady && after.changed.herds && after.herds) {
      this.herdsOut.delete(hall.key);
      const text = encodeHerds(after.herds, Date.now());
      changes[`herds/${hall.home}/${hall.key}/t`] = text.length > 1 ? text : null;
    }
    if (this.plansReady && after.changed.made && after.made) {
      this.madeOut.delete(hall.key);
      changes[`plans/${hall.home}/${hall.key}/t`] = encodeTally(after.made);
    }
    for (const { id, p, t } of after.deals ?? []) {
      // What its carriers brought to other countries and took there, unless that deal was cut short meanwhile (the rest of the time away is not to be lost with it).
      const d = [...this.boughtBy(hall)].find((o) => o.id === id);
      if (!d || p > (d.a ?? 0) * d.wn || t > Math.floor(p / d.wn) * d.gn) continue;
      if (p > d.p) changes[`deals/${d.seller}/${id}/p`] = p;
      if (t > d.t) changes[`deals/${d.seller}/${id}/t`] = t;
      changes[`deals/${d.seller}/${id}/l`] = serverTimestamp();
    }
    if (this.folkReady && after.changed.folk && after.folk) changes[`folk/${hall.home}/${hall.key}`] = encodeFolk(after.folk);
    if (this.mealsReady && after.changed.meals && after.folk?.fed) changes[`meals/${hall.home}/${hall.key}`] = encodeMeals(after.folk);
    if (this.itemsReady) {
      this.itemsOut.delete(hall.key);
      changes[`items/${hall.home}/${hall.key}`] = after.items.some((v) => v !== 0) ? encodeItems(after.items) : null;
      // What was fetched from the player's ruins meanwhile.
      if (after.changed.loot && after.loot) {
        for (const { key, items } of after.loot.ruins) {
          if (this.ruins.get(key)?.uid !== user.uid) continue;
          this.itemsOut.delete(key);
          changes[`items/${user.uid}/${key}`] = items.some((v) => v !== 0) ? encodeItems(items) : null;
        }
      }
    }
    if (this.cropsReady && after.changed.crops) {
      this.cropsOut.delete(hall.key);
      const text = encodeCrops(after.crops, after.zones);
      changes[`crops/${hall.home}/${hall.key}`] = GROWING.test(text) ? text : null;
    }
    if (this.waysReady && after.changed.ways && after.wayChunks) {
      for (const [id, text] of after.wayChunks) changes[`ways/${hall.home}/${hall.key}/${chunkName(id)}`] = text;
    }
    if (this.gatherReady && after.changed.gather) {
      changes[`gather/${hall.home}/${hall.key}`] = after.gather?.some((v) => v !== 0) ? encodeGather(after.gather) : null;
    }
    // Storeys builders put on homes while nobody watched.
    if (this.storeysReady && after.storeys) {
      const before = this.storesOf(hall)?.storeys;
      for (const [anchor, text] of after.storeys) if (before?.get(anchor) !== text) changes[`stores/${hall.home}/${hall.key}/e/a${anchor}`] = text;
      // Homes pulled down to one storey, or wholly.
      for (const anchor of before?.keys() ?? []) if (!after.storeys.has(anchor)) changes[`stores/${hall.home}/${hall.key}/e/a${anchor}`] = null;
    }
    // The beds they made in homes.
    if (this.ovensReady) for (const [anchor, text] of after.beds ?? []) changes[`stores/${hall.home}/${hall.key}/v/a${anchor}`] = text;
    const orders = after.orders ?? [];
    // Mines that were flooded or pumped dry, and the ground surveyed.
    if (this.minesReady) {
      for (const [anchor, state] of after.mines ?? []) changes[`stores/${hall.home}/${hall.key}/v/a${anchor}`] = state;
      for (const cell of after.surveyed ?? []) changes[`stores/${hall.home}/${hall.key}/x/a${cell}`] = SURVEY_DONE;
    }
    if (this.clockReady) changes[`clock/${hall.home}/${hall.key}`] = serverTimestamp();
    this.epochs.set(hall.key, this.itemsEpochOf(hall) + 1);
    for (const path of this.pay(changes)) if (path === `items/${hall.home}/${hall.key}`) this.later(changes, path, after.items);
    update(ref(db), changes).catch((error) => console.error(error));
    void (async () => {
      const zoned = after.changed.zones && this.zonesReady;
      // The buildings first: what the leaders had fitted out may stand in one marked while nobody watched, too.
      if (zoned) await this.saveZoneEdits(hall, after);
      await this.fitAfter(hall, after).catch((error) => console.error(error));
      if (zoned) {
        await this.tieBeds(hall, orders);
        await this.placeAfter(hall, orders);
      }
      if (this.seatsOf(hall).size) await this.settleRoads(hall);
    })().catch((error) => console.error(error));
  }

  /** The ovens built in bakeries (millstones in mills, and so on) while nobody watched, or taken apart, one by one: the player may have changed the rest meanwhile. */
  private async fitAfter(hall: Hall, after: CaughtUp): Promise<void> {
    // Those their leaders ordered first, or there would be none to build. (Feeders outside are among the zones.)
    const fitted = (after.orders ?? []).filter((o) => o.kind === 'oven' || (o.kind === 'feeder' && o.k >= 0));
    if (fitted.length) await this.placeOrders(hall, fitted);
    for (const { anchor, k, built, material } of after.ovens ?? []) await this.ovenBuilt(hall, anchor, k, built, material);
  }

  /** What goes with all the steward had marked in the city while nobody watched. */
  private async placeAfter(hall: Hall, orders: readonly Order[]): Promise<void> {
    const city = orders.filter((o) => o.kind === 'city');
    // (Not one by one, each waiting for the server; and one that cannot be stored is no reason to lose the rest.)
    await Promise.all(
      city.map((o) =>
        this.placeLooks(hall, o)
          .then(() => this.placeWith(hall, o, false))
          .catch((error) => console.error(error)),
      ),
    );
    await this.tieAfter(hall, city);
  }

  /** The ties to warehouses among these, one after another but in one write: there are hundreds after a day, and the page may soon be closed. */
  private async tieAfter(hall: Hall, orders: readonly CityOrder[]): Promise<void> {
    if (!this.bindReady) return;
    const buildings = new Map(layoutOf(this.zonesOf(hall)).buildings.map((b) => [b.anchor, b]));
    const prev = this.storesOf(hall)?.binds;
    let binds = new Map(prev ?? []);
    for (const { bind, input } of orders) {
      const next = new Map(binds);
      const b = buildings.get((bind ?? input)?.[0] ?? -1);
      if (!b || (bind && !setOutBindsInMap(next, ...bind))) continue;
      if (input && !setInputBindsInMap(next, input[0], input[1].map((id) => ({ kind: 'store', id })), ownsInputSlots(b))) continue;
      binds = next;
    }
    const changes = diffBindChanges(`stores/${hall.home}/${hall.key}/b`, prev, binds);
    if (Object.keys(changes).length) await update(ref(db), changes);
  }

  /**
   * The zones as the time away left them, stored cell by cell over what the
   * database holds now: a cell the player changed meanwhile (road drawn while
   * the time away was being worked out, or from another device) keeps what
   * they made of it.
   */
  private async saveZoneEdits(hall: Hall, after: CaughtUp): Promise<void> {
    const edits = after.zoneEdits;
    if (!edits) {
      await set(ref(db, `zones/${hall.home}/${hall.key}`), this.zonesText(hall, after.zones));
      return;
    }
    if (edits.length) await this.editZones(hall, edits);
  }

  /** Changes cells of a hall's zones, each only where it still is what it was (`whole`: all of them, or none); whether any did. */
  private async editZones(hall: Hall, edits: readonly { index: number; from: number; to: number }[], whole = false): Promise<boolean> {
    const done = await runTransaction(ref(db, `zones/${hall.home}/${hall.key}`), (text: unknown) => {
      const chars = cellChars(text, Math.max(...edits.map((e) => e.index)));
      let changed = false;
      // What sleeps on lost land but stands on a cell of the city's own gives way to what is built there.
      const stored = decodeZones(text);
      const asleep = stored && asleepZones(stored, hall.land);
      if (asleep) for (const b of layoutOf(asleep).buildings) if (edits.some(({ index, from }) => !from && b.cells.includes(index))) for (const i of b.cells) chars[i] = '0';
      if (whole && edits.some(({ index, from }) => chars[index] !== kindChar(from))) return undefined;
      for (const { index, from, to } of edits) {
        if (chars[index] !== kindChar(from)) continue;
        chars[index] = kindChar(to);
        changed = true;
      }
      if (!changed) return undefined;
      const out = chars.join('');
      return /[^0]/.test(out) ? out : null;
    });
    if (done.committed && edits.some((e) => e.to === 0)) await this.sweep(hall, done.snapshot.val());
    return done.committed;
  }

  /** The most workers a working building can want: as many as the player likes, once the server keeps that many. */
  get mostStaff(): number {
    return this.crowdReady ? MAX_SLOTS : OLD_MAX_SLOTS;
  }

  /** Sets how many workers one of the player's working buildings wants. */
  async setStaff(hall: Hall, anchor: number, count: number): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    await set(ref(db, `staff/${hall.home}/${hall.key}/${staffKey(anchor)}`), Math.max(0, Math.min(this.mostStaff, Math.floor(count))));
  }

  /**
   * A worker felled a tree on a cell of one of the player's halls (which grows
   * `grown` trees): counts it, unless they are all felled already
   * (`others`: how many other countries' people took there, see gone.ts).
   */
  async fellTree(hall: Hall, index: number, grown: number, others = 0): Promise<boolean> {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.forestReady || index < 0 || index >= REACH_CELLS) return false;
    try {
      const result = await runTransaction(ref(db, `forest/${hall.home}/${hall.key}`), (text: unknown) => {
        const chars = cellChars(text, index);
        const felled = Math.max(others, Number(chars[index]) || 0);
        if (felled >= grown || felled >= 4) return undefined;
        chars[index] = String(felled + 1);
        return chars.join('');
      });
      return result.committed;
    } catch (error) {
      if (storedOver(error)) return false;
      throw error;
    }
  }

  /**
   * A worker mined a boulder on a cell of one of the player's halls (where
   * `rocks` lay): counts it, unless they are all mined already.
   */
  async mineStone(hall: Hall, index: number, rocks: number, others = 0): Promise<boolean> {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.stoneReady || index < 0 || index >= REACH_CELLS) return false;
    try {
      const result = await runTransaction(ref(db, `stone/${hall.home}/${hall.key}`), (text: unknown) => {
        const chars = cellChars(text, index);
        const mined = Math.max(others, Number(chars[index]) || 0);
        if (mined >= rocks || mined >= 9) return undefined;
        chars[index] = String(mined + 1);
        return chars.join('');
      });
      return result.committed;
    } catch (error) {
      if (storedOver(error)) return false;
      throw error;
    }
  }

  /** What the foresters planted round one of the player's halls changed: stored with the things moved about. */
  saveGrove(hall: Hall, text: string): void {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.groveReady) return;
    this.groveOut.set(hall.key, text);
    this.ownerOf.set(hall.key, hall.home);
    if (!this.itemsTimer) this.itemsTimer = window.setTimeout(() => this.flushItems(), 4000);
  }

  /**
   * A sapling was taken from the wild trees on a cell of one of the player's
   * halls (where `trees` stand), a third of a crown: counts it, unless every
   * tree there has given its three already.
   */
  async digSapling(hall: Hall, index: number, trees: number, others = 0): Promise<boolean> {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.groveReady || index < 0 || index >= REACH_CELLS) return false;
    try {
      const result = await runTransaction(ref(db, `grove/${hall.home}/${hall.key}/s`), (text: unknown) => {
        const chars = cellChars(text, index);
        const dug = Math.max(others, parseInt(chars[index], 36) || 0);
        if (dug >= THIRDS * trees || dug >= (this.saplingsReady ? MAX_CUT : OLD_MAX_CUT)) return undefined;
        chars[index] = (dug + 1).toString(36);
        return chars.join('');
      });
      return result.committed;
    } catch (error) {
      if (storedOver(error)) return false;
      throw error;
    }
  }

  /**
   * What is still kept in the stores for buildings no longer on `grid`, to
   * be cleared (paths to null, or to what is left): their ties, work places
   * and all else built in and round them, doors, windows, storeys and the
   * fields tied to a farm.
   */
  private leftovers(hall: Hall, grid: ZoneGrid, storeIds: Uint8Array): Record<string, unknown> {
    const base = `stores/${hall.home}/${hall.key}`;
    const changes: Record<string, unknown> = {};
    // (What sleeps on lost land keeps what is its.)
    grid = wholeZones(grid, this.zonesStored(hall), hall.land);
    if (grid.some((v, i) => v === WAREHOUSE && !storeIds[i])) storeIds = storeIdsOn(grid, this.storesOf(hall)?.cells ?? null).map((id, i) => storeIds[i] || id);
    // Working buildings tied to a warehouse or building no longer there are pruned cleanly (preserving multi-links).
    if (this.bindReady) {
      const binds = this.storesOf(hall)?.binds;
      if (binds?.size) {
        const buildings = layoutOf(grid).buildings;
        const validStores = new Set<number>();
        for (let i = 0; i < storeIds.length; i++) if (storeIds[i]) validStores.add(storeIds[i]);
        const validBuildings = new Set<number>();
        const workshops: number[] = [];
        const anyWorkshops = new Set<number>();
        for (const b of buildings) {
          validBuildings.add(b.anchor);
          if (b.kind === 'mill' || b.kind === 'bakery') workshops.push(b.anchor);
          if ((b.kind === 'mill' || b.kind === 'bakery') && !ownsInputSlots(b)) anyWorkshops.add(b.anchor);
        }
        const next = new Map(binds);
        pruneBindsInMap(next, validStores, validBuildings, workshops, anyWorkshops);
        Object.assign(changes, diffBindChanges(`${base}/b`, binds, next));
      }
    }
    // What was once built in and round working buildings goes for good.
    if (this.storesOf(hall)?.old) {
      for (const part of OLD_PARTS) changes[`${base}/${part}`] = null;
      for (const key of this.storesOf(hall)?.oldMods ?? []) changes[`${base}/v/${key}`] = null;
    }
    // So do the ovens of a bakery, the beds of a home, or what a farm was fitted out with, no longer there.
    const ovens = this.storesOf(hall)?.ovens;
    if (ovens?.size) {
      const bakeries = new Set(layoutOf(grid).buildings.filter((b) => fittingIn(b.kind) || b.kind === 'mine' || b.kind === 'home').map((b) => b.anchor));
      for (const anchor of ovens.keys()) if (!bakeries.has(anchor)) changes[`${base}/v/a${anchor}`] = null;
    }
    // And what was picked for the pastures of a farm no longer there, and which of them cells were of.
    const { plans, parts } = this.herdsOf(hall) ?? NO_HERDS;
    if (plans.size) {
      const there = new Set(layoutOf(grid).buildings.filter((b) => b.kind === 'farm').map((b) => b.anchor));
      for (const key of plans.keys()) if (!there.has(farmOfPen(key))) changes[`herds/${hall.home}/${hall.key}/s/a${key}`] = null;
    }
    if (parts.size) {
      const layout = layoutOf(grid);
      for (const cell of parts.keys()) if (!isPasture(grid[cell]) && layout.buildings[layout.at[cell]]?.kind !== 'farm') changes[`herds/${hall.home}/${hall.key}/s/a${partSlot(cell)}`] = null;
    }
    // The production plan of a building no longer there, too.
    const quotas = this.plansOf(hall)?.plans;
    if (quotas?.size) {
      const there = new Set(layoutOf(grid).buildings.filter((b) => isWorkplace(b.kind)).map((b) => b.anchor));
      for (const anchor of quotas.keys()) if (!there.has(anchor)) changes[`plans/${hall.home}/${hall.key}/s/a${anchor}`] = null;
    }
    // What a trade warehouse no longer there offered.
    const trade = this.tradeOf(hall);
    if (trade?.size) {
      const there = new Set(storeIds);
      for (const id of trade.keys()) if (!there.has(id)) changes[`trade/${hall.home}/${hall.key}/${storeKey(id)}`] = null;
    }
    // Ties of cells to a building no longer there go too, and of cells no longer a field to a farm (or a field to anything else).
    const ties = this.storesOf(hall)?.fields;
    if (ties?.size) {
      const layout = layoutOf(grid);
      for (const [cell, anchor] of ties) {
        const k = layout.at[anchor];
        const b = k >= 0 ? layout.buildings[k] : null;
        if (!b || b.anchor !== anchor || !isWorkplace(b.kind) || (isField(grid[cell]) || isPasture(grid[cell])) !== (b.kind === 'farm')) changes[`${base}/f/a${cell}`] = null;
      }
    }
    // And the windows set in one no longer there.
    const windows = this.storesOf(hall)?.windows;
    if (windows?.size) {
      const standing = new Set(layoutOf(grid).buildings.map((b) => b.anchor));
      for (const anchor of windows.keys()) if (!standing.has(anchor)) changes[`${base}/g/a${anchor}`] = null;
    }
    // And the storeys of a home no longer there.
    const storeys = this.storesOf(hall)?.storeys;
    if (storeys?.size) {
      const homes = new Set(layoutOf(grid).buildings.filter((b) => b.kind === 'home').map((b) => b.anchor));
      for (const anchor of storeys.keys()) if (!homes.has(anchor)) changes[`${base}/e/a${anchor}`] = null;
    }
    // So does where the door of one no longer there was (one only planned keeps it).
    const doors = this.storesOf(hall)?.doors;
    if (doors?.size) {
      const standing = new Set(layoutOf(grid).buildings.filter((b) => b.door !== undefined).map((b) => b.anchor));
      for (const anchor of doors.keys()) if (!standing.has(anchor)) changes[`${base}/d/a${anchor}`] = null;
    }
    return changes;
  }

  /**
   * After builders pulled something down: clears what was kept for it
   * (see `leftovers`) and the workers wanted there, so that nothing built on
   * the same ground later takes it over.
   */
  private async sweep(hall: Hall, zones: unknown): Promise<void> {
    if (!this.storesReady) return;
    const grid = decodeZones(zones) ?? new Uint8Array(ZONE_CELLS);
    const changes = this.leftovers(hall, grid, storeIdsOn(grid, this.storesOf(hall)?.cells ?? null));
    if (this.staffReady) {
      const built = new Set(layoutOf(grid).buildings.map((b) => b.anchor));
      for (const anchor of this.staffOf(hall).keys()) if (!built.has(anchor) && anchor !== GENERAL_POST) changes[`staff/${hall.home}/${hall.key}/${staffKey(anchor)}`] = null;
    }
    if (Object.keys(changes).length) await update(ref(db), changes);
  }

  /**
   * Stores the zones of one of the player's own halls, and with them, when
   * given, which warehouse each cell of warehouse ground belongs to (and the
   * kept cells of warehouses no longer there, `gone`). Rejects if the
   * database says no.
   */
  async saveZones(hall: Hall, grid: ZoneGrid, storeIds?: Uint8Array, gone: number[] = []): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    const zones = this.zonesText(hall, grid);
    if (!storeIds || !this.storesReady) {
      await set(ref(db, `zones/${hall.home}/${hall.key}`), zones);
      return;
    }
    const base = `stores/${hall.home}/${hall.key}`;
    const changes: Record<string, unknown> = {
      [`zones/${hall.home}/${hall.key}`]: zones,
      [`${base}/cells`]: storeIds.some((v) => v !== 0) || this.zonesOf(hall) !== this.zonesStored(hall) ? this.storeText(hall, storeIds) : null,
    };
    for (const id of gone) changes[`${base}/q/${storeKey(id)}`] = null;
    Object.assign(changes, this.leftovers(hall, grid, storeIds));
    await update(ref(db), changes);
  }

  /** Has one more storey put on one of the player's homes, or (`more` false) no longer: its builders put it up (see storeys.ts). */
  async wantStorey(hall: Hall, anchor: number, more: boolean): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    if (!this.storeysReady) throw new Error('Storeys are not available yet');
    const { built, wanted } = storeysOf(this.storesOf(hall)?.storeys, anchor);
    const next = more ? Math.min(MAX_STOREYS, Math.max(wanted, built + 1)) : built;
    await set(ref(db, `stores/${hall.home}/${hall.key}/e/a${anchor}`), encodeStoreys({ built, wanted: next }));
  }

  /** Builders put one more storey on a home in one of the player's countries (`by` 1), or pulled its top one down (-1): stored at once, keeping how many more are wanted (none, of a home being pulled down). */
  async storeyBuilt(hall: Hall, anchor: number, by: 1 | -1): Promise<void> {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.storeysReady) return;
    try {
      // A new storey has no beds yet; those of one taken off are gone.
      const home = layoutOf(this.zonesOf(hall)).buildings.find((b) => b.anchor === anchor && b.kind === 'home');
      if (home && this.ovensReady) {
        const { built } = storeysOf(this.storesOf(hall)?.storeys, anchor);
        const cells = home.w * home.h;
        await this.changeFitted(hall, anchor, (text) => (by > 0 ? storeyAdded(text, cells, built) : storeyOff(text, cells, built - 1)));
      }
      await runTransaction(ref(db, `stores/${hall.home}/${hall.key}/e/a${anchor}`), (text: unknown) => {
        const read = readStoreys(text);
        const { built, wanted } = storeysOf(read ? new Map([[anchor, read]]) : null, anchor);
        if (by < 0) return built > 1 ? encodeStoreys({ built: built - 1, wanted: built - 1 }) : undefined;
        if (built >= MAX_STOREYS) return undefined;
        return encodeStoreys({ built: built + 1, wanted });
      });
    } catch (error) {
      if (!storedOver(error)) throw error;
    }
  }

  /** Whether the server keeps ovens (stores/.../v, with the rules that keep sawmills of any size). */
  get ovensReady(): boolean {
    return this.anySawmillReady;
  }

  /**
   * Changes the ovens of one of the player's bakeries, the millstones of a mill, or the threshers and
   * the inner pasture of a farm (see ovens.ts): `make` is given those there
   * now and gives those there are to be (what it leaves out stays), or null
   * for no change. What builders finish meanwhile is kept, since it works
   * on what the database holds.
   */
  async changeOvens(hall: Hall, b: { anchor: number; w: number; h: number }, make: (ovens: Oven[], floors: Floor[]) => { ovens?: Oven[]; floors?: Floor[] } | null): Promise<void> {
    const cells = b.w * b.h;
    await this.changeFitted(hall, b.anchor, (text) => {
      const [ovens, floors] = [decodeOvens(text, cells), decodeFloors(text, cells)];
      const next = make(ovens, floors);
      return next ? encodeOvens(next.ovens ?? ovens, cells, next.floors ?? floors) : undefined;
    });
  }

  /**
   * Marks the ovens, feeders and beds the leaders of one of the player's countries
   * ordered (see orders.ts), each only while its place is as they found it:
   * what the player or the builders did there meanwhile stands.
   */
  async placeOrders(hall: Hall, orders: readonly Order[]): Promise<void> {
    if (!this.runs(hall) || !this.ordersReady) return;
    const buildings = layoutOf(this.zonesOf(hall)).buildings;
    placeDoors(buildings, this.storesOf(hall)?.doors);
    for (const o of orders) {
      if (o.kind !== 'oven') continue;
      const b = buildings.find((x) => x.anchor === o.anchor);
      if (b) await this.changeOvens(hall, b, (ovens, floors) => (ovenProblem(b, ovens, o.k, o.side, floors) ? null : { ovens: [...ovens, { k: o.k, side: o.side, state: 'plan' }] }));
    }
    for (const o of orders) {
      const b = o.kind === 'feeder' && o.k >= 0 ? buildings.find((x) => x.anchor === o.farm) : undefined;
      if (o.kind === 'feeder' && b) await this.changeOvens(hall, b, (_, floors) => ({ floors: feederMarked(floors, o.k) }));
    }
    for (const o of orders) if (o.kind === 'city') await this.placeInCity(hall, o).catch((error) => console.error(error));
    const edits = orders.flatMap((o) =>
      o.kind === 'beds' ? o.cells.map((index) => ({ index, ...bedChange(o.sow) })) : o.kind === 'feeder' && o.k < 0 ? [{ index: o.i, from: PASTURE, to: FEEDER_PLAN }] : [],
    );
    if (!edits.length) return;
    await this.editZones(hall, edits);
    await this.tieBeds(hall, orders);
  }

  /**
   * Marks something the steward wants in the city (see mayor.ts): what is
   * planned takes all of its cells or none, so that nothing the player drew
   * there meanwhile is cut in half.
   */
  private async placeInCity(hall: Hall, o: CityOrder): Promise<void> {
    if (!this.cityWorks) return;
    if (o.look) await this.placeLooks(hall, o);
    if (o.edits.length && !(await this.editZones(hall, o.edits, true))) return;
    await this.placeWith(hall, o);
    if (o.marks?.length) {
      const marks = (this.gatherOf(hall) ?? new Uint8Array(REACH_CELLS)).slice();
      for (const [g, kind] of o.marks) if (!marks[g]) marks[g] = kind;
      await this.saveGather(hall, marks);
    }
    if (o.storey !== undefined && this.storeysReady) {
      const { built, wanted } = storeysOf(this.storesOf(hall)?.storeys, o.storey);
      if (wanted === built) await set(ref(db, `stores/${hall.home}/${hall.key}/e/a${o.storey}`), encodeStoreys({ built, wanted: built + 1 }));
    }
  }

  /** What goes with something the steward marked in the city, once its cells are: the cells tied to a building, the number of a warehouse, the animals of a pasture; and (`ties`) what is tied to warehouses. */
  private async placeWith(hall: Hall, o: CityOrder, ties = true): Promise<void> {
    const changes: Record<string, unknown> = {};
    const base = `stores/${hall.home}/${hall.key}`;
    const grid = this.zonesOf(hall);
    for (const [cell, anchor] of o.ties ?? []) if (layoutOf(grid).buildings.some((b) => b.anchor === anchor)) changes[`${base}/f/a${cell}`] = anchor + 1;
    // The steward's pasture is its farm's first.
    const parts = this.herdsOf(hall)?.parts;
    if (o.pen) for (const [cell] of o.ties ?? []) if (parts?.has(cell)) changes[`herds/${hall.home}/${hall.key}/s/a${partSlot(cell)}`] = null;
    if (o.store) {
      const ids = storeIdsOn(grid, this.storesOf(hall)?.cells ?? null);
      for (const { index } of o.edits) if (grid?.[index] === WAREHOUSE) ids[index] = o.store;
      changes[`${base}/cells`] = this.storeText(hall, ids);
    }
    if (o.pen && this.herdsReady) changes[`herds/${hall.home}/${hall.key}/s/a${o.pen[0]}`] = encodePlan(o.pen[1]);
    // (What was surveyed meanwhile stays known.)
    if (o.survey !== undefined && this.minesReady && !this.storesOf(hall)?.surveys?.has(o.survey)) changes[`${base}/x/a${o.survey}`] = SURVEY_PLANNED;
    if (Object.keys(changes).length) await update(ref(db), changes);
    if (o.trade && this.tradeReady && [...storeIdsOn(grid, this.storesOf(hall)?.cells ?? null)].includes(o.trade[0])) await this.setTrade(hall, ...o.trade);
    if (o.commander !== undefined && this.plansReady && !this.plansOf(hall)?.plans.has(o.commander) && layoutOf(grid).buildings.some((b) => b.anchor === o.commander && b.kind === 'barracks')) await this.setPlan(hall, o.commander, { week: false, max: new Map(), boss: LIMITED });
    if (o.boss !== undefined && this.plansReady && layoutOf(grid).buildings.some((b) => b.anchor === o.boss && !b.planned && isWorkplace(b.kind))) {
      const plan = this.plansOf(hall)?.plans.get(o.boss);
      if (!plan?.boss) await set(ref(db, `plans/${hall.home}/${hall.key}/s/a${o.boss}`), encodePlanOf(withBoss(plan)));
    }
    const tied = ties ? (o.bind ?? o.input) : undefined;
    if (tied && this.bindReady && layoutOf(grid).buildings.some((b) => b.anchor === tied[0])) {
      if (o.bind) await this.setOutBinds(hall, ...o.bind);
      if (o.input) await this.setInputBinds(hall, o.input[0], o.input[1].map((id) => ({ kind: 'store', id })));
    }
  }

  /** The material of what the steward planned. */
  private async placeLooks(hall: Hall, o: CityOrder): Promise<void> {
    if (!this.looksReady || !o.look?.length) return;
    const looks = (this.looksOf(hall) ?? new Uint8Array(ZONE_CELLS)).slice();
    for (const [i, material] of o.look) looks[i] = material;
    await set(ref(db, `looks/${hall.home}/${hall.key}`), encodeLooks(looks));
  }

  /** Whether the server keeps all it takes for a steward to run the city itself. */
  get cityWorks(): boolean {
    return this.ordersReady && this.storesReady && this.gatherReady;
  }

  /** The player took something off `cells` of a city its steward runs: they leave these alone until the day after its end (see spare.ts); null: they may use all of them again at once. */
  async spareCity(hall: Hall, cells: readonly number[] | null): Promise<void> {
    const user = this.user;
    const old = this.plansOf(hall)?.spared;
    if (!user || !this.holds(hall) || !this.plansReady || (cells ? !cells.length || !this.jobsOf(hall)?.steward : !old?.size)) return;
    const texts = encodeSpared(cells ? spareMore(old, cells, dayAt(hall.col, this.now() / 1000)) : new Map());
    await update(ref(db, `plans/${hall.home}/${hall.key}/s`), Object.fromEntries([[`a${CITY_PLACE}`, null], ...[...texts].map(([place, text]) => [`a${place}`, text])]));
  }

  /**
   * Ties the player's fields that have no tie of their own to the farm they
   * go to (see looseTies), a little after they were seen: whoever marked them
   * may be about to say which farm they are for.
   */
  private tieLoose(): void {
    if (this.looseTimer || !this.looseNow().ties.size) return;
    this.looseTimer = setTimeout(() => {
      this.looseTimer = null;
      const { hall, ties } = this.looseNow();
      if (!hall || !ties.size) return;
      const changes: Record<string, unknown> = {};
      for (const [cell, farm] of ties) changes[`stores/${hall.home}/${hall.key}/f/a${cell}`] = farm + 1;
      update(ref(db), changes).catch((error) => {
        console.warn('Fields were not tied:', error);
        this.looseFailed = true;
      });
    }, LOOSE_WAIT);
  }

  private looseNow(): { hall: Hall | null; ties: Map<number, number> } {
    const hall = this.fieldsReady && this.storesReady && this.zonesReady && this.heard.stores && !this.looseFailed ? this.myHall : null;
    const grid = hall && this.zonesOf(hall);
    return { hall, ties: grid ? looseTies(grid, this.storesOf(hall)?.fields) : new Map() };
  }

  /** Ties the beds just ordered to their farms, where they were laid. */
  private async tieBeds(hall: Hall, orders: readonly Order[]): Promise<void> {
    if (!this.fieldsReady) return;
    const zones = this.zonesOf(hall);
    const ties: Record<string, number> = {};
    for (const o of orders) if (o.kind === 'beds' && !o.sow) for (const i of o.cells) if (zones && isField(zones[i])) ties[`stores/${hall.home}/${hall.key}/f/a${i}`] = o.farm + 1;
    if (Object.keys(ties).length) await update(ref(db), ties);
  }

  /** Whether the server keeps all it takes for leaders to order ovens and beds. */
  get ordersReady(): boolean {
    return this.ovensReady && this.fieldsReady && this.zonesReady && this.plansReady;
  }

  private async changeFitted(hall: Hall, anchor: number, make: (text: string | null) => string | null | undefined): Promise<void> {
    if (!this.user || !this.runs(hall)) throw new Error('Not your town hall');
    if (!this.ovensReady) throw new Error('Ovens are not available yet');
    await runTransaction(ref(db, `stores/${hall.home}/${hall.key}/v/a${anchor}`), (text: unknown) => make(readOvens(text)));
  }

  /** Builders built what was marked on cell `k` of a bakery, a mill or a farm in one of the player's countries (`built`), or took it apart, or made a bed in a home, of `material`: stored at once. */
  async ovenBuilt(hall: Hall, anchor: number, k: number, built: boolean, material: number): Promise<void> {
    const b = layoutOf(this.zonesOf(hall)).buildings.find((x) => x.anchor === anchor && (fittingIn(x.kind) || x.kind === 'home'));
    if (!b || !this.runs(hall) || !this.ovensReady) return;
    const cells = b.w * b.h;
    try {
      await this.changeFitted(hall, anchor, (text) => {
        if (b.kind === 'home') return bedMade(text, cells, storeysOf(this.storesOf(hall)?.storeys, anchor).built, k, material);
        const there = [...decodeOvens(text, cells), ...decodeFloors(text, cells)].find((o) => o.k === k);
        return there?.state === (built ? 'plan' : 'down') ? fitted(text, cells, k, b.kind === 'barracks' ? material : 0) : undefined;
      });
    } catch (error) {
      if (!storedOver(error)) throw error;
    }
  }

  /** A mine of one of the player's countries was flooded, or pumped dry (see underground.ts): stored at once. */
  async setMine(hall: Hall, anchor: number, state: string): Promise<void> {
    if (!this.runs(hall) || !this.minesReady) return;
    await set(ref(db, `stores/${hall.home}/${hall.key}/v/a${anchor}`), state);
  }

  /** The ground round cell `cell` of one of the player's countries is to be surveyed (false), is known (true), or is not to be after all (null). */
  async setSurvey(hall: Hall, cell: number, done: boolean | null): Promise<void> {
    if (!this.runs(hall)) throw new Error('Not your town hall');
    if (!this.minesReady) throw new Error('Surveys are not available yet');
    await set(ref(db, `stores/${hall.home}/${hall.key}/x/a${cell}`), done === null ? null : done ? SURVEY_DONE : SURVEY_PLANNED);
  }

  /** Sets the windows in the walls of one of the player's buildings (see windows.ts); null: none, or a home's as its people choose. */
  async setWindows(hall: Hall, anchor: number, plan: string | null): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    if (!this.windowsReady) throw new Error('Windows are not available yet');
    await set(ref(db, `stores/${hall.home}/${hall.key}/g/a${anchor}`), plan && /^[0-3]{4}$/.test(plan) ? plan : null);
  }

  /**
   * Saves the zones after fields were marked or taken off, with the farm
   * each new field is tied to and the ties of fields gone (see
   * fieldTieChanges in zones.ts), together.
   */
  async saveFields(hall: Hall, grid: ZoneGrid, ties: Map<number, number | null>): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    if (!this.fieldsReady || !ties.size) {
      await this.saveZones(hall, grid);
      return;
    }
    const changes: Record<string, unknown> = { [`zones/${hall.home}/${hall.key}`]: this.zonesText(hall, grid) };
    for (const [cell, farm] of ties) changes[`stores/${hall.home}/${hall.key}/f/a${cell}`] = farm === null ? null : farm + 1;
    await update(ref(db), changes);
  }

  /** Stores changes to the work zone marked for one of the player's working buildings (see zoneTieChanges in zones.ts). */
  async saveWorkZone(hall: Hall, ties: ReadonlyMap<number, number | null>): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    if (!this.fieldsReady) throw new Error('Work zones are not available yet');
    const changes: Record<string, unknown> = {};
    for (const [cell, anchor] of ties) changes[`stores/${hall.home}/${hall.key}/f/a${cell}`] = anchor === null ? null : anchor + 1;
    if (ties.size) await update(ref(db), changes);
  }

  /**
   * Makes one of the player's old working buildings of a fixed size one of
   * any size on the same cells (see modernized in zones.ts), so that its
   * door can be moved. False if it is not one.
   */
  async modernize(hall: Hall, b: Building): Promise<boolean> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    const zones = this.zonesOf(hall);
    const grid = zones && modernized(zones, b);
    if (!grid) return false;
    const changes: Record<string, unknown> = { [`zones/${hall.home}/${hall.key}`]: this.zonesText(hall, grid) };
    // A mill's or a bakery's ties to where it fetches from were kept on its own cells next to its anchor: one of any size keeps them all in the corner slots.
    const prev = this.storesOf(hall)?.binds;
    const next = b.kind === 'mill' || b.kind === 'bakery' ? movedInputBinds(prev, b.anchor) : null;
    if (next) Object.assign(changes, diffBindChanges(`stores/${hall.home}/${hall.key}/b`, prev, next));
    // A farm given its worker the old way keeps wanting one.
    if (b.worked && this.staffReady && this.staffOf(hall).get(b.anchor) === undefined) changes[`staff/${hall.home}/${hall.key}/${staffKey(b.anchor)}`] = 1;
    await update(ref(db), changes);
    return true;
  }

  /**
   * Puts the door of one of the player's working buildings of any size (by
   * its north-west cell) on side `side`, `pos` half cells along it (see
   * StoreData.doors; undefined, in the middle). `grid`: the zones with its
   * anchor turned to that side, when the side changes.
   */
  async setDoor(hall: Hall, anchor: number, grid: ZoneGrid | null, pos: number | undefined): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    const changes: Record<string, unknown> = {};
    if (grid) changes[`zones/${hall.home}/${hall.key}`] = this.zonesText(hall, grid);
    if (this.doorsReady) changes[`stores/${hall.home}/${hall.key}/d/a${anchor}`] = pos ?? null;
    if (Object.keys(changes).length) await update(ref(db), changes);
  }

  /**
   * Keeps `places` places of one of the player's warehouses for one kind of
   * thing (0: none kept). `ids`: which warehouse each cell belongs to, to
   * store with it when that was never stored (so the numbers stay put).
   */
  async setQuota(hall: Hall, store: number, kind: number, places: number, ids?: Uint8Array): Promise<void> {
    const user = this.user;
    if (!user || !this.holds(hall)) throw new Error('Not your town hall');
    const n = Math.max(0, Math.min(ZONE_CELLS * STACK, Math.floor(places)));
    const base = `stores/${hall.home}/${hall.key}`;
    const changes: Record<string, unknown> = {
      [`${base}/q/${storeKey(store)}/${kindKey(kind)}`]: n > 0 ? n : null,
      // Room once kept in whole cells goes: it is in places now.
      [`${base}/q/${storeKey(store)}/${oldKindKey(kind)}`]: null,
    };
    if (ids && !this.storesOf(hall)?.cells) changes[`${base}/cells`] = this.storeText(hall, ids);
    await update(ref(db), changes);
  }

  /**
   * Ties one of the player's working buildings (by its north-west cell) to
   * one of their warehouses, or to none (0).
   */
  async setBind(hall: Hall, anchor: number, store: number, ids?: Uint8Array): Promise<void> {
    return this.setOutBinds(hall, anchor, store > 0 ? [store] : [], ids);
  }

  /**
   * Sets the full list of warehouses that a working building carries its output to.
   */
  async setOutBinds(hall: Hall, anchor: number, stores: readonly number[], ids?: Uint8Array): Promise<void> {
    const user = this.user;
    if (!user || !this.runs(hall)) throw new Error('Not your town hall');
    const base = `stores/${hall.home}/${hall.key}`;
    const prev = this.storesOf(hall)?.binds;
    const next = new Map(prev ?? []);
    if (!setOutBindsInMap(next, anchor, stores)) throw new Error('Too many logistics links');
    const changes: Record<string, unknown> = diffBindChanges(`${base}/b`, prev, next);
    if (stores.length && ids && !this.storesOf(hall)?.cells) changes[`${base}/cells`] = this.storeText(hall, ids);
    if (!Object.keys(changes).length) return;
    await update(ref(db), changes);
  }

  /**
   * Ties where a mill or a bakery fetches its raw material from (single bind wrapper).
   */
  async setInputBind(hall: Hall, anchor: number, bind: InputBind | null, ids?: Uint8Array): Promise<void> {
    return this.setInputBinds(hall, anchor, bind ? [bind] : [], ids);
  }

  /**
   * Sets the full list of input sources (warehouses and/or upstream buildings) for a mill or bakery.
   */
  async setInputBinds(hall: Hall, anchor: number, inputs: readonly InputBind[], ids?: Uint8Array): Promise<void> {
    const user = this.user;
    if (!user || !this.runs(hall)) throw new Error('Not your town hall');
    const base = `stores/${hall.home}/${hall.key}`;
    const prev = this.storesOf(hall)?.binds;
    const next = new Map(prev ?? []);
    const b = layoutOf(this.zonesOf(hall)).buildings.find((x) => x.anchor === anchor);
    if (!setInputBindsInMap(next, anchor, inputs, !b || ownsInputSlots(b))) throw new Error('Too many logistics links');
    const changes: Record<string, unknown> = diffBindChanges(`${base}/b`, prev, next);
    if (inputs.some((x) => x.kind === 'store') && ids && !this.storesOf(hall)?.cells) changes[`${base}/cells`] = this.storeText(hall, ids);
    if (!Object.keys(changes).length) return;
    await update(ref(db), changes);
  }

  /**
   * Builders finished a building site (or a worker sowed a field) around one
   * of the player's own halls: each changed cell turns from what it was to
   * what now stands there, all in one write, unless something else changed
   * one of them meanwhile.
   */
  async completeSite(hall: Hall, changes: CellChange[]): Promise<void> {
    const user = this.user;
    if (!user || !this.runs(hall) || !this.zonesReady || !changes.length) return;
    try {
      // A home goes up empty: its beds are made next (see beds.ts). Kept first, so that nobody moves in before.
      const [home] = changes;
      const cells = home && changes.every((c) => c.from === RESIDENTIAL && c.to) ? changes.length : 0;
      if (cells && this.ovensReady) void set(ref(db, `stores/${hall.home}/${hall.key}/v/a${home.index}`), noBeds(cells)).catch((error) => console.error(error));
      const done = await runTransaction(ref(db, `zones/${hall.home}/${hall.key}`), (text: unknown) => {
        if (typeof text !== 'string') return undefined;
        const chars = text.split('');
        for (const { index, from, to } of changes) {
          if (chars[index] !== kindChar(from)) return undefined;
          chars[index] = kindChar(to);
        }
        return chars.join('');
      });
      if (done.committed && changes.some((c) => c.to === 0)) await this.sweep(hall, done.snapshot.val());
    } catch (error) {
      if (!storedOver(error)) throw error;
    }
  }

  /** How many of a city's people its player wants at each job: its country keeps that, or its capture once it is another country's. */
  jobsOf(hall: Hall): Jobs | null {
    const c = this.captureOf(hall);
    return ((c?.hold === ANNEXED ? c.jobs : this.countries.get(hall.home)?.jobs) as Jobs | undefined) ?? null;
  }

  /** Stores how many people of one of the player's cities do each job. */
  async saveJobs(hall: Hall, jobs: Jobs): Promise<void> {
    if (!this.user || !this.holds(hall)) throw new Error('No country');
    const payload: Jobs = { transport: jobs.transport, build: jobs.build, work: jobs.work };
    if (jobs.steward) payload.steward = 1;
    await set(ref(db, this.captureOf(hall)?.hold === ANNEXED ? `captures/${hall.key}/j` : `countries/${hall.home}/jobs`), payload);
  }

  /** Names the city of one of the player's halls that has no name yet; it stays. */
  async nameCity(hall: Hall, city: string): Promise<void> {
    if (!this.user || !this.holds(hall) || !this.citiesReady || hall.city) throw new Error('This city cannot be named');
    await set(ref(db, `halls/${hall.key}/city`), city);
  }

  /**
   * Founds the player's country, called `name`, and its first city, called
   * `city`, with its town hall centred on a cell (a new
   * one in place of a country that died out too). Rejects if the database
   * says no.
   */
  async found(col: number, row: number, name: string, city: string, color: string, inner: string, flat?: (col: number, row: number) => boolean): Promise<void> {
    const user = this.user;
    if (!user) throw new Error('Not signed in');
    const { cx, cy, key } = claimChunk(col, row);
    const changes: Record<string, unknown> = {};
    // Founding again where their own country died out: what its people built there goes, so the new country starts afresh; what they left lying about stays where it lay, the new country's now (see salvage.ts).
    const ruin = this.ruins.get(key);
    let left: string | null | undefined;
    if (ruin?.uid === user.uid) {
      const parts = ['zones', 'forest', 'stone', 'grove', 'folk', 'staff', 'clock', 'crops', 'stores', 'gather', 'ways'];
      if (this.mealsReady) parts.push('meals');
      if (this.herdsReady) parts.push('herds');
      if (this.plansReady) parts.push('plans');
      if (this.tradeReady) parts.push('trade');
      if (this.looksReady) parts.push('looks');
      if (this.districtsReady) parts.push('lands');
      for (const part of parts) changes[`${part}/${user.uid}/${key}`] = null;
      // The things go where they lay on the new country's ground, stored once it stands (a hall in ruins keeps its things as they are).
      if (this.heard.items) {
        const items = refoundItems(ruin, this.items.get(`${user.uid}/${key}`), { col, row }, flat);
        left = items ? encodeItems(items) : null;
      }
      this.itemsOut.delete(key);
      this.cropsOut.delete(key);
      this.groveOut.delete(key);
      this.herdsOut.delete(key);
      this.madeOut.delete(key);
    }
    // Whoever took what stood here, that is over.
    if (this.captures.has(key)) changes[`captures/${key}`] = null;
    await update(ref(db), {
      ...changes,
      [`halls/${key}`]: { uid: user.uid, col, row, cx, cy, at: serverTimestamp(), ...(this.citiesReady ? { city } : {}) },
      [`countries/${user.uid}`]: {
        name,
        color,
        inner,
        nick: user.displayName || this.nick,
        capital: key,
        created: serverTimestamp(),
      },
    });
    if (left !== undefined && this.itemsReady) {
      const lying: Record<string, unknown> = { [`items/${user.uid}/${key}`]: left };
      this.pay(lying);
      await update(ref(db), lying).catch((error) => console.error(error));
    }
  }

  /** Removes every country and town hall, and their zones, felled trees, mined stone, slots, things and times. Only the admin is allowed to by the database rules. */
  async wipe(): Promise<void> {
    const all: Record<string, null> = { halls: null, countries: null };
    if (this.zonesReady) all.zones = null;
    if (this.looksReady) all.looks = null;
    if (this.forestReady) all.forest = null;
    if (this.stoneReady) all.stone = null;
    if (this.groveReady) all.grove = null;
    if (this.folkReady) all.folk = null;
    if (this.mealsReady) all.meals = null;
    if (this.herdsReady) all.herds = null;
    if (this.plansReady) all.plans = null;
    if (this.tradeReady) all.trade = all.deals = null;
    if (this.staffReady) all.staff = null;
    if (this.districtsReady) all.lands = null;
    if (this.itemsReady) all.items = null;
    if (this.clockReady) all.clock = null;
    if (this.cropsReady) all.crops = null;
    if (this.storesReady) all.stores = null;
    if (this.gatherReady) all.gather = null;
    if (this.waysReady) all.ways = null;
    if (this.hostOk) all.host = null;
    if (this.liveWrites) all.live = null;
    if (this.raidsReady) {
      all.raids = null;
      all.loot = null;
    }
    if (this.relationsReady) all.relations = null;
    if (this.battlesReady) all.battles = null;
    if (this.capturesReady) all.captures = null;
    if (this.barracksReady) all.events = null;
    this.itemsOut.clear();
    this.cropsOut.clear();
    this.groveOut.clear();
    this.herdsOut.clear();
    this.madeOut.clear();
    await update(ref(db), all);
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  /** Takes up the halls as stored, each with whose it is by now (see capture.ts). */
  private layHalls(): void {
    this.halls.clear();
    this.ruins.clear();
    this.hallsVersion++;
    // Those of countries that died out stand as ruins: no border, the land free.
    // Oldest first: where territories meet, the older country keeps the land (see territory.ts landMask).
    const entries = Object.entries(this.hallsStored).map(([key, hall]) => ({ ...hall, key, home: hall.uid }) as Hall);
    entries.sort((a, b) => (older(a, b) ? -1 : older(b, a) ? 1 : 0));
    for (const hall of entries) {
      const c = typeof hall.fell === 'number' ? null : this.captureOf(hall);
      if (c?.hold === ANNEXED) hall.uid = c.by;
      else if (c?.hold === SATELLITE) hall.lord = c.by;
      (typeof hall.fell === 'number' ? this.ruins : this.halls).set(hall.key, hall);
    }
    this.layLands();
  }

  /** Works out whose land is whose (see territory.ts), with what the offices of the border at work give. */
  private layLands(): void {
    const halls = [...this.halls.values()];
    const before = halls.map((hall) => hall.land);
    for (const hall of halls) {
      const seats = this.districtsReady ? this.lands.get(`${hall.home}/${hall.key}`) : undefined;
      hall.seats = seats ? standing(seats, this.zonesStored(hall)) : NO_SEATS;
    }
    layLands(halls);
    if (halls.some((hall, k) => hall.land !== before[k])) this.hallsVersion++;
  }

  /** When the offices of a hall began to give it their land (see districts.ts). */
  seatsOf(hall: Hall): Seats {
    return this.lands.get(`${hall.home}/${hall.key}`) ?? NO_SEATS;
  }

  /**
   * Which offices of a hall somebody runs by now, as its people have it:
   * stored, and its land laid at once, so that whoever goes on with the city
   * has it. `at` is when what changed did (server milliseconds).
   */
  saveSeats(hall: Hall, active: ReadonlySet<number>, at: number): void {
    if (!this.user || !this.runs(hall) || !this.districtsReady) return;
    const old = this.seatsOf(hall);
    const next = new Map([...old].filter(([anchor]) => active.has(anchor)));
    const changes: Record<string, unknown> = {};
    const base = `lands/${hall.home}/${hall.key}`;
    for (const anchor of old.keys()) if (!next.has(anchor)) changes[`${base}/a${anchor}`] = null;
    for (const anchor of active) {
      if (old.has(anchor)) continue;
      next.set(anchor, Math.floor(at));
      changes[`${base}/a${anchor}`] = serverTimestamp();
    }
    if (!Object.keys(changes).length) return;
    this.lands.set(`${hall.home}/${hall.key}`, next);
    this.layLands();
    this.emit();
    update(ref(db), changes)
      .then(() => this.settleRoads(hall))
      .catch((error) => console.error(error));
  }

  /**
   * Road past the border is kept apart from a city's zones (see ways.ts): once
   * its land grows over some it becomes the city's own, and once the land is
   * lost what road lay there (nobody else's land now) is road past the border
   * again, so nobody is left without a way home.
   */
  async settleRoads(hall: Hall): Promise<void> {
    if (!this.runs(hall) || !this.waysReady || !this.zonesReady) return;
    const stored = this.zonesStored(hall);
    const chunks = this.waysOf(hall);
    const edits: { index: number; from: number; to: number }[] = [];
    const ways = new Map<number, Uint8Array>();
    const write = (col: number, row: number, value: number) => {
      const id = chunkId(col, row);
      if (id < 0) return;
      let chunk = ways.get(id);
      if (!chunk) ways.set(id, (chunk = chunks?.get(id)?.slice() ?? new Uint8Array(CHUNK_CELLS)));
      chunk[inChunk(col, row)] = value;
    };
    for (const [col, row, value] of wayCells(chunks)) {
      if (!inLand(hall, col, row)) continue;
      const index = zoneIndex(hall, col, row);
      if (!stored?.[index]) edits.push({ index, from: 0, to: isWayRoad(value) ? ROAD : ROAD_PLAN });
      write(col, row, 0);
    }
    const layout = stored && layoutOf(stored);
    for (let i = CORE_CELLS; stored && i < stored.length; i++) {
      if ((stored[i] !== ROAD && stored[i] !== ROAD_PLAN) || layout!.at[i] >= 0) continue;
      const { col, row } = zoneCell(hall, i);
      if (ownerOf(this.halls.values(), col, row)) continue;
      edits.push({ index: i, from: stored[i], to: 0 });
      write(col, row, stored[i] === ROAD ? WAY_ROAD : WAY_PLAN);
    }
    if (!ways.size) return;
    if (edits.length) await this.editZones(hall, edits);
    const changes: Record<string, string | null> = {};
    for (const [id, chunk] of ways) changes[chunkName(id)] = wayText(chunk);
    await update(ref(db, `ways/${hall.home}/${hall.key}`), changes);
  }

  private setUser(user: User | null): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.hosts.clear();
    this.raids.clear();
    this.loot.clear();
    this.raidsReady = false;
    this.relations.clear();
    this.relationsReady = false;
    this.battles.clear();
    this.battleTexts.clear();
    this.battlesReady = false;
    this.captures.clear();
    this.capturesReady = false;
    this.city = '';
    this.barracksReady = false;
    this.minesReady = false;
    this.smithyReady = false;
    this.log = [];
    this.hostTried.clear();
    for (const sub of this.liveSubs.values()) sub.off();
    this.liveSubs.clear();
    this.liveFrames.clear();
    this.liveLast.clear();
    this.halls.clear();
    this.ruins.clear();
    this.ruinsReady = false;
    this.marked.clear();
    this.countries.clear();
    this.zones.clear();
    this.zoneTexts.clear();
    this.zonesReady = false;
    this.looks.clear();
    this.looksTexts.clear();
    this.looksReady = false;
    this.forest.clear();
    this.forestTexts.clear();
    this.stone.clear();
    this.stoneTexts.clear();
    this.stoneReady = false;
    this.woodsReady = false;
    this.mixedReady = false;
    this.foodReady = false;
    this.portReady = false;
    this.worksReady = false;
    this.crowdReady = false;
    this.doorsReady = false;
    this.fieldsReady = false;
    this.unbuildReady = false;
    this.unwaysReady = false;
    this.anySawmillReady = false;
    this.windowsReady = false;
    this.storeysReady = false;
    this.citiesReady = false;
    this.bindReady = false;
    this.stewardReady = false;
    this.saplingsReady = false;
    this.grove.clear();
    this.dug.clear();
    this.groveTexts.clear();
    this.groveReady = false;
    this.groveOut.clear();
    this.folk.clear();
    this.comers.clear();
    this.folkTexts.clear();
    this.folkReady = false;
    this.meals.clear();
    this.mealsTexts.clear();
    this.mealsReady = false;
    this.herds.clear();
    this.herdsReady = false;
    this.plans.clear();
    this.plansReady = false;
    this.trade.clear();
    this.deals.clear();
    this.tradeReady = false;
    this.herdsOut.clear();
    this.madeOut.clear();
    this.staff.clear();
    this.lands.clear();
    this.districtsReady = false;
    this.forestReady = false;
    this.staffReady = false;
    this.items.clear();
    this.itemTexts.clear();
    this.purses.clear();
    this.pursesReady = false;
    this.clocks.clear();
    this.itemsReady = false;
    this.clockReady = false;
    this.crops.clear();
    this.cropTexts.clear();
    this.stores.clear();
    this.storeTexts.clear();
    this.cropsReady = false;
    this.storesReady = false;
    this.gather.clear();
    this.gatherTexts.clear();
    this.gatherReady = false;
    this.ways.clear();
    this.wayTexts.clear();
    this.waysReady = false;
    this.heard = { ...NOT_HEARD };
    this.keptCounts.clear();
    this.keepOk = true;
    this.itemsOut.clear();
    this.cropsOut.clear();
    this.loaded = { halls: false, countries: false };
    this.user = user;
    this.nick = user ? user.displayName || emailToNick(user.email) : '';
    this.status = user ? 'loading' : 'signed-out';
    this.emit();
    if (!user) return;

    const failed = (error: Error) => {
      console.error(error);
      if (this.user === user) {
        this.status = 'offline';
        this.emit();
      }
    };
    const loaded = (part: 'halls' | 'countries') => {
      this.loaded[part] = true;
      if (this.loaded.halls && this.loaded.countries) this.status = 'ready';
      this.emit();
    };
    this.unsubscribers.push(
      onValue(
        ref(db, 'halls'),
        (snapshot) => {
          this.hallsStored = (snapshot.val() ?? {}) as Record<string, Omit<Hall, 'key'>>;
          this.layHalls();
          loaded('halls');
        },
        failed,
      ),
      onValue(
        ref(db, 'countries'),
        (snapshot) => {
          this.countries.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Omit<Country, 'uid'>>;
          for (const [uid, country] of Object.entries(value)) this.countries.set(uid, { ...country, uid });
          loaded('countries');
        },
        failed,
      ),
      onValue(
        ref(db, 'zones'),
        (snapshot) => {
          const before = new Map(this.zones);
          const texts = new Map<string, string>();
          this.zones.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              const grid = old && this.zoneTexts.get(id) === text ? old : decodeZones(text);
              if (!grid) continue;
              this.zones.set(id, grid);
              texts.set(id, text as string);
            }
          }
          this.zoneTexts = texts;
          this.zonesReady = true;
          this.heard.zones = true;
          if (this.lands.size) this.layLands();
          this.emit();
          this.tieLoose();
        },
        (error) => {
          // Rules without zones yet: the map simply shows none.
          console.warn('Zones are not available:', error);
          if (this.user === user) {
            this.zonesReady = false;
            this.heard.zones = true;
            this.emit();
          }
        },
      ),
      onValue(
        // Rules that let this be read keep what buildings are built of.
        ref(db, 'looks'),
        (snapshot) => {
          const before = new Map(this.looks);
          const texts = new Map<string, string>();
          this.looks.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              const looks = old && this.looksTexts.get(id) === text ? old : decodeLooks(text);
              if (!looks) continue;
              this.looks.set(id, looks);
              texts.set(id, text as string);
            }
          }
          this.looksTexts = texts;
          this.looksReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Building materials are not available:', error);
          if (this.user === user) {
            this.looksReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'forest'),
        (snapshot) => {
          const before = new Map(this.forest);
          const texts = new Map<string, string>();
          this.forest.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              // An unchanged hall keeps its array, so the trees drawn for it stay as painted.
              const felled = old && this.forestTexts.get(id) === text ? old : decodeFelled(text);
              if (!felled) continue;
              this.forest.set(id, felled);
              texts.set(id, text as string);
            }
          }
          this.forestTexts = texts;
          this.forestReady = true;
          this.heard.forest = true;
          this.emit();
        },
        (error) => {
          console.warn('Felled trees are not available:', error);
          if (this.user === user) {
            this.forestReady = false;
            this.heard.forest = true;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there: rules that let it be read keep logs of every wood (items of kinds past the first four, homes of a wood).
        ref(db, 'features/woods'),
        () => {
          this.woodsReady = true;
          this.heard.woods = true;
          this.emit();
        },
        (error) => {
          console.warn('Logs of other woods are not available:', error);
          if (this.user === user) {
            this.woodsReady = false;
            this.heard.woods = true;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep a warehouse's cells with things of several kinds (see items.ts).
        ref(db, 'features/mixed'),
        () => {
          this.mixedReady = true;
          this.heard.mixed = true;
          this.emit();
        },
        (error) => {
          console.warn('Cells of several kinds of things are not available:', error);
          if (this.user === user) {
            this.mixedReady = false;
            this.heard.mixed = true;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep working buildings tied to warehouses (see stores.ts).
        ref(db, 'features/bind'),
        () => {
          this.bindReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Tying workplaces to warehouses is not available:', error);
          if (this.user === user) {
            this.bindReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep ports in the zones (see zones.ts).
        ref(db, 'features/port'),
        () => {
          this.portReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Ports are not available:', error);
          if (this.user === user) {
            this.portReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep mills and bakeries of any size (see WORK_ANCHOR in zones.ts) and their store cells.
        ref(db, 'features/works'),
        () => {
          this.worksReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Mills and bakeries of any size are not available:', error);
          if (this.user === user) {
            this.worksReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep up to MAX_SLOTS workers in a working building.
        ref(db, 'features/crowd'),
        () => {
          this.crowdReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Any number of workers is not available:', error);
          if (this.user === user) {
            this.crowdReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep which farm each field is tied to (stores/.../f).
        ref(db, 'features/fields'),
        () => {
          this.fieldsReady = true;
          this.emit();
          this.tieLoose();
        },
        (error) => {
          console.warn('features/fields is not available:', error);
          if (this.user === user) {
            this.fieldsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep marks to pull down road and homes ('6' in gather).
        ref(db, 'features/unbuild'),
        () => {
          this.unbuildReady = true;
          this.emit();
        },
        (error) => {
          console.warn('features/unbuild is not available:', error);
          if (this.user === user) {
            this.unbuildReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep marks to take up road past the border ('7' in ways).
        ref(db, 'features/unways'),
        () => {
          this.unwaysReady = true;
          this.emit();
        },
        (error) => {
          console.warn('features/unways is not available:', error);
          if (this.user === user) {
            this.unwaysReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep sawmills of any size.
        ref(db, 'features/mods'),
        () => {
          this.anySawmillReady = true;
          this.emit();
        },
        (error) => {
          console.warn('features/mods is not available:', error);
          if (this.user === user) {
            this.anySawmillReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep the names of cities (halls/<key>/city).
        ref(db, 'features/cities'),
        () => {
          this.citiesReady = true;
          this.emit();
        },
        (error) => {
          console.warn('features/cities is not available:', error);
          if (this.user === user) {
            this.citiesReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep the storeys of homes (stores/.../e).
        ref(db, 'features/storeys'),
        () => {
          this.storeysReady = true;
          this.emit();
        },
        (error) => {
          console.warn('features/storeys is not available:', error);
          if (this.user === user) {
            this.storeysReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep the windows set in buildings (stores/.../g).
        ref(db, 'features/windows'),
        () => {
          this.windowsReady = true;
          this.emit();
        },
        (error) => {
          console.warn('features/windows is not available:', error);
          if (this.user === user) {
            this.windowsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep where doors stand along their walls (stores/.../d).
        ref(db, 'features/doors'),
        () => {
          this.doorsReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Doors off the middle are not available:', error);
          if (this.user === user) {
            this.doorsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep mills and bakeries in the zones (see zones.ts).
        ref(db, 'features/food'),
        () => {
          this.foodReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Mills and bakeries are not available:', error);
          if (this.user === user) {
            this.foodReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep countries that died out as ruins, and let their players found new ones (see ruins.ts).
        ref(db, 'features/ruins'),
        () => {
          this.ruinsReady = true;
          this.heard.ruins = true;
          this.emit();
        },
        (error) => {
          console.warn('Ruins are not available:', error);
          if (this.user === user) {
            this.ruinsReady = false;
            this.heard.ruins = true;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep the town hall steward in countries/.../jobs.
        ref(db, 'features/steward'),
        () => {
          this.stewardReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Steward is not available:', error);
          if (this.user === user) {
            this.stewardReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read take three saplings a tree.
        ref(db, 'features/saplings'),
        () => {
          this.saplingsReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Three saplings a tree are not available:', error);
          if (this.user === user) {
            this.saplingsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep mines, coal and iron ore.
        ref(db, 'features/mines'),
        () => {
          this.minesReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Mines are not available:', error);
          if (this.user === user) {
            this.minesReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep smithies, iron and weapons.
        ref(db, 'features/smithy'),
        () => {
          this.smithyReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Smithies are not available:', error);
          if (this.user === user) {
            this.smithyReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep barracks and the countries' logs.
        ref(db, 'features/barracks'),
        () => {
          this.barracksReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Barracks are not available:', error);
          if (this.user === user) {
            this.barracksReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        query(ref(db, `events/${user.uid}`), orderByKey(), limitToLast(LOG_KEPT + 10)),
        (snapshot) => {
          const list: LogEntry[] = [];
          const old: Record<string, null> = {};
          const all = Object.entries((snapshot.val() ?? {}) as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1));
          all.forEach(([id, raw], k) => {
            const entry = readEntry(id, raw);
            if (!entry || k < all.length - LOG_KEPT || this.now() - entry.t > LOG_SHOWN_MS) old[id] = null;
            else list.push(entry);
          });
          this.log = list;
          if (Object.keys(old).length) update(ref(db, `events/${user.uid}`), old).catch((error) => console.warn(error));
          this.emit();
        },
        (error) => console.warn('The log is not available:', error),
      ),
      onValue(
        ref(db, 'stone'),
        (snapshot) => {
          const before = new Map(this.stone);
          const texts = new Map<string, string>();
          this.stone.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              // An unchanged hall keeps its array, so the boulders drawn for it stay as painted.
              const mined = old && this.stoneTexts.get(id) === text ? old : decodeMined(text);
              if (!mined) continue;
              this.stone.set(id, mined);
              texts.set(id, text as string);
            }
          }
          this.stoneTexts = texts;
          this.stoneReady = true;
          this.heard.stone = true;
          this.emit();
        },
        (error) => {
          // Rules without stone yet: nobody mines (the marks of boulders are not kept either).
          console.warn('Mined stone is not available:', error);
          if (this.user === user) {
            this.stoneReady = false;
            this.heard.stone = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'grove'),
        (snapshot) => {
          const texts = new Map<string, string>();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          const before = new Map(this.grove);
          const dugBefore = new Map(this.dug);
          this.grove.clear();
          this.dug.clear();
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, node] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const t = (node as { t?: unknown } | null)?.t;
              const s = (node as { s?: unknown } | null)?.s;
              // An unchanged hall keeps its arrays, so the trees drawn for it stay as painted.
              const text = `${typeof t === 'string' ? t : ''}|${typeof s === 'string' ? s : ''}`;
              const same = this.groveTexts.get(id) === text;
              const grove = same ? before.get(id) : decodeGrove(t);
              const dug = same ? dugBefore.get(id) : decodeDug(s);
              if (grove) this.grove.set(id, grove);
              if (dug) this.dug.set(id, dug);
              texts.set(id, text);
            }
          }
          this.groveTexts = texts;
          this.groveReady = true;
          this.heard.grove = true;
          this.emit();
        },
        (error) => {
          // Rules without the grove yet: nobody plants or digs saplings.
          console.warn('Planted trees are not available:', error);
          if (this.user === user) {
            this.groveReady = false;
            this.heard.grove = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'folk'),
        (snapshot) => {
          const texts = new Map<string, string>();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          const before = new Map(this.folk);
          this.folk.clear();
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              // An unchanged record keeps its object, so the towns know nothing changed.
              const folk = this.folkTexts.get(id) === text ? before.get(id) : decodeFolk(text);
              if (!folk) continue;
              this.folk.set(id, folk);
              texts.set(id, text as string);
            }
          }
          this.folkTexts = texts;
          this.folkReady = true;
          this.heard.folk = true;
          this.emit();
        },
        (error) => {
          // Rules without the people's births yet: nobody is born or dies.
          console.warn('Births are not available:', error);
          if (this.user === user) {
            this.folkReady = false;
            this.heard.folk = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'meals'),
        (snapshot) => {
          const texts = new Map<string, string>();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          const before = new Map(this.meals);
          this.meals.clear();
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              // An unchanged record keeps its object, so the towns know nothing changed.
              const meals = this.mealsTexts.get(id) === text ? before.get(id) : decodeMeals(text);
              if (!meals) continue;
              this.meals.set(id, meals);
              texts.set(id, text as string);
            }
          }
          this.mealsTexts = texts;
          this.mealsReady = true;
          this.heard.meals = true;
          this.emit();
        },
        (error) => {
          // Rules without meals yet: nobody needs food.
          console.warn('Meals are not available:', error);
          if (this.user === user) {
            this.mealsReady = false;
            this.heard.meals = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'herds'),
        (snapshot) => {
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, { t?: unknown; s?: unknown }>>;
          const before = new Map(this.herds);
          this.herds.clear();
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, raw] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const text = typeof raw?.t === 'string' ? raw.t : '';
              const planText = JSON.stringify(raw?.s ?? null);
              const old = before.get(id);
              // What did not change keeps its object, so the towns know.
              const state = old && old.text === text ? old.state : decodeHerds(text);
              const { plans, parts } = old && old.planText === planText ? old : { plans: decodePlans(raw?.s), parts: decodeParts(raw?.s) };
              this.herds.set(id, old && old.state === state && old.plans === plans ? old : { plans, parts, state, text, planText });
            }
          }
          this.herdsReady = true;
          this.heard.herds = true;
          this.emit();
        },
        (error) => {
          // Rules without animals yet: nobody can build a pen.
          console.warn('Animals are not available:', error);
          if (this.user === user) {
            this.herdsReady = false;
            this.heard.herds = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'plans'),
        (snapshot) => {
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, { t?: unknown; s?: unknown }>>;
          const before = new Map(this.plans);
          this.plans.clear();
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, raw] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const text = typeof raw?.t === 'string' ? raw.t : '';
              // What its leaders did is kept there too, and changes far more often than the plans.
              const deeds = deedTexts(raw?.s);
              const planText = JSON.stringify(Object.entries(raw?.s ?? {}).filter(([place]) => !deeds.has(Number(place.slice(1)))));
              const deedText = JSON.stringify([...deeds]);
              const old = before.get(id);
              // What did not change keeps its object, so the towns know.
              const made = old && old.text === text ? old.made : decodeTally(text);
              const plans = old && old.planText === planText ? old.plans : decodePlansOf(raw?.s);
              const first = old && old.planText === planText ? old.first : decodeFirst((raw?.s as Record<string, unknown> | undefined)?.[`a${FIRST_PLACE}`]);
              const spared = old && old.planText === planText ? old.spared : decodeSpared(raw?.s);
              this.plans.set(id, old && old.made === made && old.plans === plans && old.deedText === deedText ? old : { plans, first, spared, deeds, made, text, planText, deedText });
            }
          }
          this.plansReady = true;
          this.heard.plans = true;
          this.emit();
        },
        (error) => {
          // Rules without plans yet: everything is made without a limit, as before.
          console.warn('Production plans are not available:', error);
          if (this.user === user) {
            this.plansReady = false;
            this.heard.plans = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'trade'),
        (snapshot) => {
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, Record<string, unknown>>>;
          const before = new Map(this.trade);
          this.trade.clear();
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, raw] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const text = JSON.stringify(raw);
              const old = before.get(id);
              if (old?.text === text) {
                this.trade.set(id, old);
                continue;
              }
              const offers = new Map<number, Offer[]>();
              for (const [store, list] of Object.entries(raw ?? {})) {
                const read = decodeOffers(list);
                if (read) offers.set(storeOfKey(store), read);
              }
              this.trade.set(id, { offers, text });
            }
          }
          this.tradeReady = true;
          this.heard.trade = true;
          this.emit();
        },
        (error) => {
          // Rules without trade yet: all warehouses are ordinary ones, as before.
          console.warn('Trade is not available:', error);
          if (this.user === user) {
            this.tradeReady = false;
            this.heard.trade = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'deals'),
        (snapshot) => {
          this.deals.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [hall, deals] of Object.entries(value)) {
            const list = new Map<string, Deal>();
            for (const [id, raw] of Object.entries(deals ?? {})) {
              const deal = readDeal(id, hall, raw, storeOfKey);
              if (deal) list.set(id, deal);
            }
            if (list.size) this.deals.set(hall, list);
          }
          this.heard.deals = true;
          this.emit();
        },
        (error) => {
          console.warn('Deals are not available:', error);
          if (this.user === user) {
            this.heard.deals = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'staff'),
        (snapshot) => {
          this.staff.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, slots] of Object.entries(halls ?? {})) this.staff.set(`${uid}/${key}`, decodeStaff(slots));
          }
          this.staffReady = true;
          this.heard.staff = true;
          this.emit();
        },
        (error) => {
          console.warn('Worker slots are not available:', error);
          if (this.user === user) {
            this.staffReady = false;
            this.heard.staff = true;
            this.emit();
          }
        },
      ),
      onValue(
        // Nothing is kept there either: rules that let it be read keep offices of the border and a city's land past the disc it was founded with.
        ref(db, 'features/districts'),
        () => {
          this.districtsReady = true;
          this.layLands();
          this.emit();
        },
        () => {
          if (this.user === user) {
            this.districtsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'lands'),
        (snapshot) => {
          this.lands.clear();
          for (const [uid, halls] of Object.entries((snapshot.val() ?? {}) as Record<string, Record<string, unknown>>)) {
            for (const [key, seats] of Object.entries(halls ?? {})) this.lands.set(`${uid}/${key}`, decodeSeats(seats));
          }
          // (Whoever can read it has the rules with the offices.)
          this.districtsReady = true;
          this.heard.lands = true;
          this.layLands();
          this.emit();
        },
        (error) => {
          console.warn('Offices of the border are not available:', error);
          if (this.user === user) {
            this.heard.lands = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'raids'),
        (snapshot) => {
          this.raids.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [hall, thieves] of Object.entries(value)) {
            const list = new Map<string, Raid>();
            for (const [uid, raw] of Object.entries(thieves ?? {})) {
              const raid = readRaid(raw);
              if (raid) list.set(uid, raid);
            }
            if (list.size) this.raids.set(hall, list);
          }
          this.raidsReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Raids are not available:', error);
          if (this.user === user) {
            this.raidsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'relations'),
        (snapshot) => {
          this.relations.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [a, others] of Object.entries(value)) {
            for (const [b, raw] of Object.entries(others ?? {})) {
              const r = readRelation(raw);
              if (r) this.relations.set(`${a}/${b}`, r);
            }
          }
          this.relationsReady = true;
          this.emit();
        },
        (error) => {
          console.warn('Relations are not available:', error);
          if (this.user === user) {
            this.relationsReady = false;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'battles'),
        (snapshot) => {
          const before = new Map(this.battles);
          const texts = this.battleTexts;
          this.battles.clear();
          this.battleTexts = new Map();
          for (const [id, raw] of Object.entries((snapshot.val() ?? {}) as Record<string, unknown>)) {
            // What did not change keeps its object.
            const text = JSON.stringify(raw);
            const b = texts.get(id) === text ? before.get(id) : readBattle(id, raw);
            if (!b) continue;
            this.battles.set(id, b);
            this.battleTexts.set(id, text);
          }
          this.battlesReady = true;
          this.heard.battles = true;
          this.emit();
        },
        (error) => {
          // Rules without battles yet: no army can be sent.
          console.warn('Battles are not available:', error);
          if (this.user === user) {
            this.battlesReady = false;
            this.heard.battles = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'captures'),
        (snapshot) => {
          this.captures.clear();
          for (const [key, raw] of Object.entries((snapshot.val() ?? {}) as Record<string, unknown>)) {
            const c = readCapture(key, raw);
            if (c) this.captures.set(key, c);
          }
          this.capturesReady = true;
          this.heard.captures = true;
          this.layHalls();
          this.emit();
        },
        (error) => {
          // Rules without captures yet: an army that won goes home.
          console.warn('Captures are not available:', error);
          if (this.user === user) {
            this.capturesReady = false;
            this.heard.captures = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'loot'),
        (snapshot) => {
          this.loot.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, { k?: unknown; f?: unknown }>>;
          for (const [uid, things] of Object.entries(value)) {
            const list = new Map<string, Loot>();
            for (const [id, raw] of Object.entries(things ?? {})) {
              if (raw && typeof raw.k === 'number' && typeof raw.f === 'string') list.set(id, { kind: raw.k, from: raw.f });
            }
            if (list.size) this.loot.set(uid, list);
          }
          this.emit();
        },
        (error) => console.warn('Stolen things are not available:', error),
      ),
      onValue(
        ref(db, 'host'),
        (snapshot) => {
          const first = !this.heard.host;
          this.hosts.clear();
          const value = (snapshot.val() ?? {}) as Record<string, { uid?: unknown; until?: unknown }>;
          for (const [key, held] of Object.entries(value)) {
            if (held && typeof held.uid === 'string' && typeof held.until === 'number') this.hosts.set(key, { uid: held.uid, until: held.until });
          }
          this.heard.host = true;
          if (first) this.watched = this.watchedUntil();
          this.emit();
        },
        (error) => {
          console.warn('Who runs which country is not available:', error);
          if (this.user === user) {
            this.hostOk = false;
            this.heard.host = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'most'),
        (snapshot) => {
          this.purses.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, { i?: Purse; f?: Purse }>>;
          for (const [uid, halls] of Object.entries(value)) for (const [key, kept] of Object.entries(halls ?? {})) this.purses.set(`${uid}/${key}`, kept ?? {});
          this.pursesReady = true;
        },
        // Rules without purses yet: nothing has to be paid for.
        () => (this.pursesReady = false),
      ),
      onValue(
        ref(db, 'items'),
        (snapshot) => {
          const before = new Map(this.items);
          const texts = new Map<string, string>();
          this.items.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              // An unchanged hall keeps its array, so other players' towns only take things up when they change.
              const items = old && this.itemTexts.get(id) === text ? old : decodeItems(text);
              if (!items) continue;
              this.items.set(id, items);
              texts.set(id, text as string);
            }
          }
          this.itemTexts = texts;
          this.itemsReady = true;
          this.heard.items = true;
          this.emit();
        },
        (error) => {
          console.warn('Things on the ground are not available:', error);
          if (this.user === user) {
            this.itemsReady = false;
            this.heard.items = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'clock'),
        (snapshot) => {
          this.clocks.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, at] of Object.entries(halls ?? {})) if (typeof at === 'number') this.clocks.set(`${uid}/${key}`, at);
          }
          this.clockReady = true;
          this.heard.clock = true;
          this.emit();
        },
        (error) => {
          console.warn('Work times are not available:', error);
          if (this.user === user) {
            this.clockReady = false;
            this.heard.clock = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'crops'),
        (snapshot) => {
          const before = new Map(this.crops);
          const texts = new Map<string, string>();
          this.crops.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              const crops = old && this.cropTexts.get(id) === text ? old : decodeCrops(text);
              if (!crops) continue;
              this.crops.set(id, crops);
              texts.set(id, text as string);
            }
          }
          this.cropTexts = texts;
          this.cropsReady = true;
          this.heard.crops = true;
          this.emit();
        },
        (error) => {
          console.warn('Crops are not available:', error);
          if (this.user === user) {
            this.cropsReady = false;
            this.heard.crops = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'stores'),
        (snapshot) => {
          const before = new Map(this.stores);
          const texts = new Map<string, string>();
          this.stores.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, stored] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const text = JSON.stringify(stored);
              const old = before.get(id);
              // Unchanged warehouses keep their object, so towns only lay them out again when they change.
              this.stores.set(id, old && this.storeTexts.get(id) === text ? old : decodeStores(stored));
              texts.set(id, text);
            }
          }
          this.storeTexts = texts;
          this.storesReady = true;
          this.heard.stores = true;
          this.emit();
          this.tieLoose();
        },
        (error) => {
          console.warn('Warehouses are not available:', error);
          if (this.user === user) {
            this.storesReady = false;
            this.heard.stores = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'gather'),
        (snapshot) => {
          const before = new Map(this.gather);
          const texts = new Map<string, string>();
          this.gather.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, text] of Object.entries(halls ?? {})) {
              const id = `${uid}/${key}`;
              const old = before.get(id);
              const grid = old && this.gatherTexts.get(id) === text ? old : decodeGather(text);
              if (!grid) continue;
              this.gather.set(id, grid);
              texts.set(id, text as string);
            }
          }
          this.gatherTexts = texts;
          this.gatherReady = true;
          this.heard.gather = true;
          this.emit();
        },
        (error) => {
          console.warn('Marks to gather are not available:', error);
          if (this.user === user) {
            this.gatherReady = false;
            this.heard.gather = true;
            this.emit();
          }
        },
      ),
      onValue(
        ref(db, 'ways'),
        (snapshot) => {
          const before = new Map(this.ways);
          const texts = new Map<string, string>();
          this.ways.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Record<string, unknown>>;
          for (const [uid, halls] of Object.entries(value)) {
            for (const [key, chunks] of Object.entries(halls ?? {})) {
              // Older roads were one string per hall: those are left unread.
              if (!chunks || typeof chunks !== 'object') continue;
              const id = `${uid}/${key}`;
              const old = before.get(id);
              const read = new Map<number, Uint8Array>();
              let same = !!old;
              for (const [name, text] of Object.entries(chunks as Record<string, unknown>)) {
                const chunk = chunkOfName(name);
                if (chunk < 0 || typeof text !== 'string') continue;
                const path = `${id}/${name}`;
                const kept = old?.get(chunk);
                const grid = kept && this.wayTexts.get(path) === text ? kept : decodeChunk(text);
                if (!grid || !anyWay(grid)) continue;
                if (grid !== kept) same = false;
                read.set(chunk, grid);
                texts.set(path, text);
              }
              // A hall whose chunks all read the same keeps the map it had, so its town need not look again.
              if (read.size) this.ways.set(id, same && old!.size === read.size ? old! : read);
            }
          }
          this.wayTexts = texts;
          this.waysReady = true;
          this.heard.ways = true;
          this.emit();
        },
        (error) => {
          console.warn('Road past the border is not available:', error);
          if (this.user === user) {
            this.waysReady = false;
            this.heard.ways = true;
            this.emit();
          }
        },
      ),
    );
  }
}

const NO_STAFF: Map<number, number> = new Map();
/** A chunk of road as stored: null when nothing is left on it. */
const wayText = (chunk: Uint8Array | undefined) => (chunk && anyWay(chunk) ? encodeChunk(chunk) : null);
/** A raid on a cell of another country: which cell (its number in the square around the robbed hall), the thief's capital, when it began and when a thing was last taken (server milliseconds). */
export interface Raid {
  cell: number;
  from: string;
  at: number;
  last: number;
}

/** A thing stolen for a player: its kind and the hall it was taken from. */
export interface Loot {
  kind: number;
  from: string;
}

function readRaid(raw: unknown): Raid | null {
  const r = raw as { c?: unknown; h?: unknown; at?: unknown; t?: unknown } | null;
  if (!r || typeof r.c !== 'number' || typeof r.h !== 'string' || typeof r.at !== 'number') return null;
  return { cell: r.c, from: r.h, at: r.at, last: typeof r.t === 'number' ? r.t : r.at };
}

/** A country without animals. */
const NO_HERDS: { plans: ReadonlyMap<number, PenPlan>; parts: PastureParts; state: Herds | null } = { plans: new Map(), parts: new Map(), state: null };

/** A country with nothing planned and nothing made. */
const NO_PLANS: { plans: ReadonlyMap<number, Plan>; first: First; spared?: SparedCells; made: Tally | null } = { plans: new Map(), first: {}, made: null };

/** A country without trade warehouses. */
const NO_TRADE: ReadonlyMap<number, readonly Offer[]> = new Map();
/** The number of a warehouse by its character in the database. */
const storeOfKey = (key: string) => parseInt(key, 36) || 0;

const NOT_HEARD = {
  lands: false,
  zones: false,
  forest: false,
  stone: false,
  woods: false,
  mixed: false,
  ruins: false,
  grove: false,
  folk: false,
  meals: false,
  herds: false,
  plans: false,
  trade: false,
  deals: false,
  staff: false,
  items: false,
  clock: false,
  crops: false,
  stores: false,
  gather: false,
  ways: false,
  host: false,
  battles: false,
  captures: false,
};
/** A crops string with anything growing on it (one with nothing is not stored). */
const GROWING = /[^0]/;

/**
 * A transaction the database dropped because the whole of its place was
 * stored over meanwhile: time away caught up on stores everything the town
 * did, this too, in one go.
 */
const storedOver = (error: unknown) => error instanceof Error && error.message === 'set';
