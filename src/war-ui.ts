import { type Arms, armed, armsOf, fight, type Fighter, groundText, handOut, postsRound } from './battle';
import { ANNEXED, captureGrief, FREED, GATHER, riseFrom, risers, SATELLITE } from './capture';
import { hexToRgb } from './colors';
import { levy, mustered, musterOf, withArmy } from './army';
import type { Country, Game } from './game';
import { copyFolk, encodeMeals, fedFloorOf, feedFrom, GROW_UP, HEALTH, healthAt, hurt, killed, lifeOf, shownHealth } from './folk';
import { BOW, SPEAR, SWORD, totalOf, without } from './items';
import { type Lot, moodOf } from './mood';
import type { Town } from './people';
import { warFrom } from './relations';
import type { FighterDraw } from './renderer';
import { WEAPONS } from './smithy';
import { type City, Land } from './march';
import { type Hall, wrapDx } from './territory';
import {
  AID,
  allyText,
  armsHome,
  arrives,
  ASSAULT,
  ATTACK,
  type Battle,
  BATTLE_SHOWN,
  battleText,
  comesFrom,
  contested,
  decodeFighters,
  DEFEND,
  doneAt,
  encodeFighters,
  figuresOf,
  FIT,
  GENERAL_POST,
  GENERAL_RESTS,
  type Guests,
  guestsAt,
  guestToll,
  homeAt,
  lootOf,
  lostOf,
  marchTime,
  roadOf,
  membersOf,
  mightOf,
  MOST_FIGHTERS,
  MOVE,
  namesCity,
  outOf,
  phaseOf,
  protestOf,
  RISING,
  type Stance,
  stanceOf,
  stays,
  staysFrom,
  STRONGER,
  tollOf,
  visits,
} from './war';
import { GRID_COLS, GRID_ROWS } from './config';
import type { ZoneGrid } from './zones';
import { allJobCounts, ARMY, COMMANDER, type Jobs } from './work';

// Armies in the player's browser (see war.ts): it sends them, sees to those
// of every country it runs (whom they meet, their dead and wounded, their
// weapons, what the general does by themselves), and shows it all: the
// window of an attack, the general in the town hall window and the log.

/** What this needs of the rest of the interface. */
export interface WarHost {
  game: Game;
  town(key: string): Town | null;
  /** What the land of a cell of the map is: 0 water, 1–3 flat, 4–6 mountains. */
  code(col: number, row: number): number;
  adults(hall: Hall): number;
  jobs(hall: Hall): Partial<Jobs> | null;
  posts(hall: Hall): Map<number, number>;
  commanders(hall: Hall): number[];
  /** What the people of a city share that makes them happy or not. */
  lot(hall: Hall): Lot;
  cityName(hall: Hall): string;
  /** Whether some window is open. */
  occupied(): boolean;
  toast(text: string, error?: boolean, ms?: number): void;
  open(modal: HTMLElement): void;
  close(modal: HTMLElement): void;
  when(t: number): string;
  /** The picture of a kind of thing, and its colour. */
  look(kind: number): { icon: string; color: string };
  /** Something changed that other windows show. */
  changed(): void;
}

export interface WarNews {
  battle: Battle;
  country: Country | undefined;
  /** Whose name stands between the two halves of the text: the other player's, or the city's. */
  name: string;
  mine: boolean;
  t: number;
  text: [string, string];
  bad: boolean;
  /** Not over yet: it stands on top. */
  now: boolean;
  back: boolean;
  /** The city of an ally that soldiers can be sent to. */
  help?: Hall;
}

export const SWORDS_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4l12 12M20 4L8 16M13.5 18.5l5-5M16 16l4 4M10.5 18.5l-5-5M8 16l-4 4"/></svg>';
const SHIELD_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5l7 2.6v5.2c0 4.4-2.9 7.6-7 9.2-4.1-1.6-7-4.8-7-9.2V6.1z"/></svg>';
/** The general as on the map: purple with a red dot. */
export const GENERAL_ICON = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#7b4fc9" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="12" r="4" fill="#b02a30"/></svg>';
const MARCH_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h14M13 4l4 4-4 4M21 16H7M11 12l-4 4 4 4"/></svg>';
const FIST_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11V6.5a1.6 1.6 0 0 1 3.2 0V5.6a1.6 1.6 0 0 1 3.2 0v.9a1.6 1.6 0 0 1 3.2 0V12c0 2.4-1.2 3.6-2.2 4.4V21H8.6v-4.2C6.6 15.6 6 14 6 12.5c0-1 .5-1.5 1-1.5zM10.2 6.5V10M13.4 6.5V10M7 11h5.5"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
const HAND_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 11V9.5a2 2 0 0 1 4 0V8a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v5.5a5.5 5.5 0 0 1-5.5 5.5H11a5 5 0 0 1-5-5z"/><path d="M10 9.5V12M14 9v3"/></svg>';
const ARM_NAMES: Record<number, string> = { [SWORD]: 'Мечі', [SPEAR]: 'Списи', [BOW]: 'Луки' };

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const minutes = (ms: number) => ms < 60_000 ? `${Math.max(5, Math.round(ms / 5000) * 5)}\u00a0с` : `${Math.max(1, Math.round(ms / 60_000))}\u00a0хв`;
/** Tries given to a write that must come through before a country is lived on. */
const TRIES = 3;
const RETRY_AFTER = 3000;
/** How often it is looked whether anything was built on an army's way (milliseconds), and how far from the straight line a city's hall counts (cells). */
const LOOK_AGAIN = 3000;
const NEAR_WAY = 60;
/** How long an army must have had no business where it is before it turns back (milliseconds). */
const ODD_FOR = 3000;
/** How long before an army is there it is settled whom it meets (milliseconds). */
const MEET_BEFORE = 4000;
/** A country nobody runs is taken on this long before something of a battle is due there (milliseconds). */
const WARD_BEFORE = 9000;
/** Without this page seeing to the armies for longer than this, there was nobody here (milliseconds). */
const SLEPT = 90_000;
/** How often generals looked round in the time nobody was there, and how long this page takes at most to work that out (milliseconds). */
const PAST_STEP = 10 * 60_000;
const PAST_TAKES = 25_000;

export class WarRoom {
  private readonly modal = byId('attack-window');
  private readonly body = byId('attack-body');
  private busy = false;
  private readonly failed = new Map<string, number>();
  /** After a write that failed, the next one waits until then (page milliseconds): a country only just taken on may not be this page's yet for the server. */
  private rests = 0;
  private readonly said = new Set<string>();
  private readonly odd = new Map<string, number>();
  /** The army being made ready: from which hall, against which one (or, `move`, to stay there), how many go, and the weapons picked for them. */
  private plan: { from: string; key: string; move: boolean; aid: boolean; n: number; arms: Arms } | null = null;
  /** Free places round a hall for soldiers staying there, by hall, and the zones they were worked out from. */
  /** The ground each army goes over: when it was last looked at, and what stood there. */
  private readonly lands = new Map<string, { seen: number; stands: string; land: Land }>();
  /** How long the way between two cities takes. */
  private readonly roads = new Map<string, { land: Land; ms: number }>();
  /** Where those staying in a city were last seen, by army and number. */
  private readonly spots = new Map<string, readonly [number, number]>();
  private readonly walls = new WeakMap<ZoneGrid, string>();
  private readonly posts = new Map<string, { zones: unknown; posts: (readonly [number, number])[] }>();
  /** The city just taken, while the player is asked what it shall be. */
  private prize: string | null = null;
  /** Those over whom a fist is raised, as last drawn. */
  rebels: FighterDraw[] = [];
  /** When each country's general last looked round (page milliseconds). */
  private looked = 0;
  /** When this page last saw to the armies (server milliseconds). */
  private ranAt = 0;
  /** The time nobody had the game open, while what generals did in it is worked out: from when, and when this page began to; undefined before that is known. */
  private past: { from: number; began: number } | null | undefined = undefined;
  /** Countries nobody runs, taken on for what is due of their battles. */
  private readonly wards = new Set<string>();

  constructor(private readonly host: WarHost) {
    byId('attack-close').addEventListener('click', () => host.close(this.modal));
    this.body.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
      if (act && !act.disabled) this.act(act.dataset.act!, act.dataset.id ?? '');
    });
    this.body.addEventListener('input', (e) => {
      if (!this.plan || (e.target as HTMLElement).id !== 'attack-count') return;
      this.plan.n = Number((e.target as HTMLInputElement).value);
      this.show();
    });
    byId('hall-general').addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-general]');
      if (act && !act.disabled) this.order(Number(act.dataset.general));
    });
  }

  get window(): HTMLElement {
    return this.modal;
  }

  // Who fights

  /** The soldiers of a country fit to fight at `now`: as its town has them where this browser shows it, otherwise as the database has the country. */
  private soldiers(hall: Hall, now: number, last = false): Omit<Fighter, 'arm'>[] {
    const town = this.host.town(hall.key);
    if (town?.caughtUp && this.host.game.leads(hall)) return town.fighters(now, last).slice(0, MOST_FIGHTERS);
    return this.stored(hall, now, last);
  }

  private stored(hall: Hall, now: number, last = false): Omit<Fighter, 'arm'>[] {
    const { game } = this.host;
    const folk = game.folkOf(hall);
    if (!folk) return [];
    const t = now / 1000;
    const meals = game.mealsOf(hall);
    const out = outOf(game.battles.values(), hall.key, now);
    const posts = this.host.posts(hall);
    const own = allJobCounts(this.host.adults(hall), withArmy(this.host.jobs(hall), posts));
    let n = mustered(own, musterOf(own, posts, this.host.commanders(hall), Math.max(game.raids.get(hall.key)?.size ?? 0, levy(this.host.adults(hall), game.warSince(hall), now)), { needed: 0, since: null }, 0))[ARMY];
    const list: Omit<Fighter, 'arm'>[] = [];
    // Which of the grown-ups they are is not stored: the young ones. Those off with an army are soldiers too.
    n -= [...out.keys()].filter((id) => this.alive(hall, folk, meals, id, t)).length;
    for (let k = folk.born.length - 1; k >= 0 && list.length < Math.min(n, MOST_FIGHTERS); k--) {
      const id = folk.first + k;
      if (out.has(id) || t - folk.born[k] < GROW_UP || !this.alive(hall, folk, meals, id, t)) continue;
      const hp = shownHealth(healthAt(undefined, meals?.wounds?.get(id), t));
      if (hp < FIT) continue;
      const turn = list.length * 2.4;
      list.push({ id, hp: Math.min(HEALTH, hp), x: 0.5 + 3 * Math.cos(turn), y: 0.5 + 3 * Math.sin(turn), leads: false });
    }
    // One of them is the general, who stays in the town hall (see Town.fighters); the barracks' commanders lead the rest.
    if (stanceOf(game.staffOf(hall)) && (list.length > 1 || !last)) list.pop();
    for (let k = this.host.commanders(hall).length - 1; k >= 0; k--) if (list[k]) list[k].leads = true;
    return list;
  }

  /** Whether somebody listed has not died by `t` of old age or killed (nobody has reckoned yet what those of a country left alone ate). */
  private alive(hall: Hall, folk: { first: number; born: number[] }, meals: ReturnType<Game['mealsOf']>, id: number, t: number): boolean {
    const born = folk.born[id - folk.first];
    if (born === undefined || born > t || t >= born + lifeOf(hall.key, id)) return false;
    const fed = meals?.fed[id - meals.first];
    return !(killed(fed, meals?.wounds?.get(id)) && t >= fed!);
  }

  private stock(hall: Hall): Arms {
    const items = this.host.game.itemsOf(hall);
    return Object.fromEntries(WEAPONS.map((kind) => [kind, items ? totalOf(items, kind) : 0]));
  }

  /** Those who would defend a hall now: its own, each with the weapon they would take from its warehouses (`stored`: as the database has them), then those of the armies staying there. Of an uprising only the latter: the city's own soldiers keep out of it. */
  private defence(hall: Hall, now: number, stored = false, b?: Battle): { all: Fighter[]; guests: Guests } {
    const { game } = this.host;
    const rising = this.risingIn(hall, now);
    const own = b?.kind === RISING || (b?.kind === MOVE && rising) ? [] : stored ? this.stored(hall, now, true) : this.soldiers(hall, now, true);
    const all = armed(own, handOut(own.length, this.stock(hall)));
    const guests: { id: string; n: number }[] = [];
    const posts = this.postsOf(hall);
    for (const g of guestsAt(game.battles.values(), hall.key, now)) {
      // While rebels have the hall nobody else is there to defend it.
      if (g.id === b?.id || (rising ? g.id !== rising.id : g.kind === RISING || !this.friendly(g, hall))) continue;
      const some = this.membersNow(g, now).slice(0, MOST_FIGHTERS - all.length);
      if (!some.length) continue;
      guests.push({ id: g.id, n: some.length });
      for (const f of some) {
        const [x, y] = this.spots.get(`${g.id}/${f.id}`) ?? (posts.length ? posts[all.length % posts.length] : [0.5, 3.5]);
        all.push({ ...f, leads: false, x, y });
      }
    }
    return { all, guests };
  }

  /** Whether an army is of the side a city is of, or was sent there by an ally of it. */
  private friendly(b: Battle, hall: Hall): boolean {
    const side = this.host.game.sideOf(hall);
    return b.kind === AID ? b.foe === side && this.host.game.allied(b.uid, side) : b.uid === side;
  }

  /** Those still with an army staying in a city, as well as they are by now. */
  private membersNow(b: Battle, now: number): Fighter[] {
    const { game } = this.host;
    const from = game.halls.get(b.from);
    const folk = from && game.folkOf(from);
    const members = membersOf(game.battles.values(), b);
    if (!from || !folk) return members;
    const meals = game.mealsOf(from);
    const t = now / 1000;
    return members.flatMap((f) => {
      if (!this.alive(from, folk, meals, f.id, t)) return [];
      const hp = Math.min(HEALTH, shownHealth(healthAt(undefined, meals?.wounds?.get(f.id), t)));
      return hp < FIT ? [] : [{ ...f, hp }];
    });
  }

  /** The uprising that has a city's town hall now. */
  private risingIn(hall: Hall, now: number): Battle | null {
    const { game } = this.host;
    const up = game.captureOf(hall)?.rising;
    const b = up ? game.battles.get(up) : undefined;
    return b && protestOf(b, now) ? b : null;
  }

  private codeRound(hall: Hall): (dc: number, dr: number) => number {
    return (dc, dr) => this.host.code((((hall.col + dc) % GRID_COLS) + GRID_COLS) % GRID_COLS, Math.max(0, Math.min(GRID_ROWS - 1, hall.row + dr)));
  }

  /** The ground an army crosses between two halls, with every city near its way; the same one as long as nothing is built or pulled down there. */
  private landOf(id: string, from: Hall, hall: Hall): Land {
    const { game } = this.host;
    let it = this.lands.get(id);
    const now = Date.now();
    if (it && now - it.seen < LOOK_AGAIN) return it.land;
    const [dx, dy] = [wrapDx(from.col - hall.col), from.row - hall.row];
    const far2 = dx * dx + dy * dy || 1;
    const near: City[] = [];
    for (const other of game.halls.values()) {
      const [dc, dr] = [wrapDx(other.col - hall.col), other.row - hall.row];
      const t = Math.max(0, Math.min(1, (dc * dx + dr * dy) / far2));
      if (Math.hypot(dc - dx * t, dr - dy * t) < NEAR_WAY) near.push({ dc, dr, zones: game.zonesOf(other) });
    }
    const stands = near.map((c) => `${c.dc},${c.dr}${this.wallsOf(c.zones)}`).join(' ');
    if (it?.stands === stands) it.seen = now;
    else {
      if (this.lands.size > 40) this.lands.clear();
      this.lands.set(id, (it = { seen: now, stands, land: new Land(near, this.codeRound(hall)) }));
    }
    return it.land;
  }

  /** How long an army is on its way from one city to another, round all there is in between (milliseconds). */
  private timeOf(from: Hall, to: Hall): number {
    const id = `${from.key}>${to.key}`;
    const land = this.landOf(id, from, to);
    let it = this.roads.get(id);
    if (it?.land !== land) {
      if (this.roads.size > 40) this.roads.clear();
      this.roads.set(id, (it = { land, ms: marchTime(from, to, roadOf(land, { dx: wrapDx(from.col - to.col), dy: from.row - to.row }).long) }));
    }
    return it.ms;
  }

  private wallsOf(zones: ZoneGrid | null): string {
    if (!zones) return '';
    let text = this.walls.get(zones);
    if (text === undefined) this.walls.set(zones, (text = groundText(zones)));
    return text;
  }

  private postsOf(hall: Hall): (readonly [number, number])[] {
    const zones = this.host.game.zonesOf(hall);
    let it = this.posts.get(hall.key);
    if (!it || it.zones !== zones) this.posts.set(hall.key, (it = { zones, posts: postsRound(groundText(zones, this.codeRound(hall))) }));
    return it.posts;
  }

  // What the rest of the interface asks

  /** Who of a hall's country is away from it or fights by its hall; null for nobody. */
  out(hall: { key: string }): ReturnType<typeof outOf> | null {
    const { game } = this.host;
    if (!game.battles.size) return null;
    const out = outOf(game.battles.values(), hall.key, game.now());
    return out.size ? out : null;
  }

  /** Whether something of a battle is still to be put into a country's records before its people live on through the time away. */
  waits(hall: Hall): boolean {
    const { game } = this.host;
    if (!game.leads(hall)) return false;
    const now = game.now();
    if (this.past !== null && game.battlesReady && this.warring(hall)) return true;
    for (const b of game.battles.values()) {
      if ((this.failed.get(b.id) ?? 0) >= TRIES || now < arrives(b)) continue;
      if (b.met && b.met.guests.some((g) => !b.guestsTold.has(g.id) && game.battles.get(g.id)?.from === hall.key)) return true;
      if (visits(b) && !b.met) continue;
      if ((b.hall === hall.key && !b.foeTold) || (b.from === hall.key && !b.told)) return true;
    }
    return false;
  }

  /** Whether a city is at war where a general attacks by themselves: that comes before its time away. */
  private warring(hall: Hall): boolean {
    const { game } = this.host;
    const attacks = (it: Hall) => stanceOf(game.staffOf(it)) === ATTACK;
    for (const it of game.halls.values()) if (it.key !== hall.key && (attacks(hall) || attacks(it)) && game.hostile(hall, it)) return true;
    return false;
  }

  /** Everyone of the armies to draw. */
  figures(): FighterDraw[] {
    this.rebels = [];
    this.spots.clear();
    const { game } = this.host;
    const now = game.now();
    const out: FighterDraw[] = [];
    /** How many soldiers stay round each hall already. */
    const about = new Map<string, number>();
    for (const b of game.battles.values()) {
      const [from, hall] = [game.halls.get(b.from), game.halls.get(b.hall)];
      if (!from || !hall || now > homeAt(b) + 40 * 60_000) continue;
      const [own, foe] = [game.countryOf(from), game.countryOf(hall)];
      if (!own || !foe) continue;
      const rebels = b.kind === RISING && now < homeAt(b);
      let stay: Parameters<typeof figuresOf>[3] = null;
      if (staysFrom(b) !== null && now >= staysFrom(b)!) {
        const taken = about.get(hall.key) ?? 0;
        const members = new Set(membersOf(game.battles.values(), b).map((f) => f.id));
        about.set(hall.key, taken + members.size);
        // Those fighting by the hall now are drawn with the battle.
        const fights = [...game.battles.values()].some((m) => m.hall === b.hall && now >= arrives(m) && m.met && now < doneAt(m) && m.met.guests.some((g) => g.id === b.id));
        stay = { posts: this.postsOf(hall), from: taken, gone: new Set(b.army.filter((f) => fights || !members.has(f.id)).map((f) => f.id)) };
      }
      const guestOf: (Country | null)[] = (b.met?.guests ?? []).flatMap((g) => {
        const home = game.halls.get(game.battles.get(g.id)?.from ?? '');
        return new Array<Country | null>(g.n).fill(home ? game.countryOf(home) : null);
      });
      const ownFoes = (b.met?.defenders.length ?? 0) - guestOf.length;
      const guestFighters = new Map(b.met?.defenders.slice(ownFoes).map((f, k) => [f, guestOf[k]] as const));
      const crushes = b.kind === MOVE && !!b.met;
      for (const f of figuresOf(b, { dx: wrapDx(from.col - hall.col), dy: from.row - hall.row }, now, stay, this.landOf(b.id, from, hall))) {
        if (stay && !f.dead) this.spots.set(`${b.id}/${f.fighter.id}`, [f.x, f.y]);
        const c = f.attacker ? own : (guestFighters.get(f.fighter) ?? foe);
        out.push({ x: hall.col + f.x, y: hall.row + f.y, job: f.fighter.leads ? COMMANDER : ARMY, load: f.fighter.arm, work: f.strikes, walks: f.walks, alpha: f.alpha, health: f.hp, dead: f.dead, color: hexToRgb(c.color), inner: hexToRgb(c.inner ?? c.color), step: f.fighter.id, rebel: !f.dead && (f.attacker ? rebels : crushes) });
      }
    }
    this.rebels = out.filter((f) => f.rebel);
    return out;
  }

  /** The button of crossed swords beside a cell of a country at war with the player's; beside one of their own cities, that of moving soldiers. */
  actions(hall: Hall): { label: string; icon: string; run: () => void }[] {
    const { game } = this.host;
    if (!game.myHall) return [];
    if (game.holds(hall)) return this.canMove(hall) ? [{ label: 'Перекинути військо', icon: MARCH_ICON, run: () => this.openMove(hall) }] : [];
    if (!game.lordOf(game.user!.uid) && game.allied(game.user!.uid, game.sideOf(hall))) return [{ label: 'Послати на захист', icon: SHIELD_ICON, run: () => this.openAid(hall) }];
    if (this.host.game.lordOf(game.user!.uid) || warFrom(game.relationWith(game.sideOf(hall))) === null) return [];
    return [{ label: 'Напасти', icon: SWORDS_ICON, run: () => this.open(hall) }];
  }

  /** The cities soldiers of a hall's city can be moved between. */
  private circle(hall: Hall): Hall[] {
    const { game } = this.host;
    return game.myCities.filter((it) => game.sideOf(it) === game.sideOf(hall));
  }
  private canMove(hall: Hall): boolean {
    return hall.lord !== undefined && hall.lord !== this.host.game.user?.uid ? false : this.circle(hall).length > 1;
  }

  /** What the log tells of the player's battles. */
  news(now: number): WarNews[] {
    const { game } = this.host;
    const me = game.user?.uid;
    if (!me) return [];
    const out: WarNews[] = [];
    for (const b of game.battles.values()) {
      const [from, hall] = [game.halls.get(b.from), game.halls.get(b.hall)];
      const mine = b.uid === me || (b.kind !== RISING && from?.home === me && b.foe !== me);
      const phase = phaseOf(b, now);
      if (!mine && b.foe !== me && hall?.home !== me && game.allied(me, b.foe)) {
        // An ally is attacked: it is for the player to say whether to help.
        const text = allyText(b, game.countries.get(b.uid)?.nick ?? 'когось', now, this.host.when);
        const on = phase === 'out' || phase === 'waits' || phase === 'fight';
        const t = phase === 'out' ? b.at : on ? arrives(b) : doneAt(b);
        const country = game.countries.get(b.foe);
        if (text && (on || now - t <= BATTLE_SHOWN)) out.push({ battle: b, country, name: country?.nick ?? 'когось', mine: false, t, text, bad: on || !!b.met?.taken, now: on, back: false, ...(phase === 'out' && hall && !game.lordOf(me) ? { help: hall } : {}) });
        continue;
      }
      if (!mine && (b.kind === MOVE || (b.foe !== me && hall?.home !== me))) continue;
      const since = staysFrom(b);
      const t = b.back ?? (b.kind === RISING && b.left !== null ? b.left : since !== null && now >= since ? since : b.met && phase !== 'fight' ? doneAt(b) : phase === 'out' ? b.at : arrives(b));
      const text = battleText(b, mine, now, this.host.when);
      const on = phase === 'out' || phase === 'waits' || phase === 'fight' || (b.kind === RISING && phase === 'stays') || (b.kind === AID && phase === 'stays');
      if (!text || (!on && now - t > BATTLE_SHOWN)) continue;
      const country = game.countries.get(mine ? b.foe : b.uid);
      const freed = b.kind === RISING && !!b.met?.taken && !!hall && !hall.lord;
      const bad = b.kind === AID ? false : on ? !mine : b.kind === RISING ? freed !== mine : b.kind === MOVE ? !!b.met && !b.met.taken : !!b.met && b.met.taken !== mine;
      const name = namesCity(b, mine) ? (hall ? this.host.cityName(hall) : 'місто') : (country?.nick ?? 'когось');
      out.push({ battle: b, country, name, mine, t, text, bad, now: on, back: mine && b.uid === me && b.kind !== RISING && ((phase === 'out' && !b.met) || (b.kind === AID && phase === 'stays' && b.left === null)) });
    }
    return out;
  }

  recall(b: Battle): void {
    const { game } = this.host;
    const phase = phaseOf(b, game.now());
    if (b.kind === RISING || (phase === 'stays' ? b.left !== null : b.met || phase !== 'out')) return;
    this.write(b.id, phase === 'stays' ? game.leaveCity(b) : game.callBack(b), () => this.host.toast('Військо повертається додому.'));
  }

  // The window of an attack

  open(hall: Hall): void {
    const mine = this.host.game.myHall;
    if (mine) this.prepare(mine, hall, false);
  }

  /** The window of moving soldiers out of a city, or, where rebels hold it, into it. */
  openMove(hall: Hall): void {
    const others = this.circle(hall).filter((it) => it.key !== hall.key);
    if (!others.length) return;
    const now = this.host.game.now();
    const most = others.map((it) => ({ it, n: this.soldiers(it, now).length })).sort((x, y) => y.n - x.n)[0];
    // Out of it, unless its soldiers are what it lacks.
    if (this.risingIn(hall, now) || (most.n > 0 && !this.soldiers(hall, now).length)) this.prepare(most.it, hall, true);
    else this.prepare(hall, others[0], true);
  }

  /** The window of sending soldiers to defend a city of an ally. */
  openAid(hall: Hall): void {
    const mine = this.host.game.myHall;
    if (mine) this.prepare(mine, hall, false, true);
  }

  private prepare(from: Hall, to: Hall, move: boolean, aid = false): void {
    this.prize = null;
    this.plan = { from: from.key, key: to.key, move, aid, n: this.soldiers(from, this.host.game.now()).length, arms: {} };
    this.host.open(this.modal);
    this.show();
  }

  /** One of the two ends of the way is picked: the other one gives way when it is the same. */
  private pick(end: 'from' | 'key', key: string): void {
    const { plan } = this;
    if (!plan || plan[end] === key) return;
    const other = end === 'from' ? 'key' : 'from';
    if (plan[other] === key) plan[other] = plan[end];
    plan[end] = key;
    const from = this.host.game.halls.get(plan.from);
    plan.arms = {};
    plan.n = from ? this.soldiers(from, this.host.game.now()).length : 0;
  }

  private act(act: string, id: string): void {
    const { plan } = this;
    if (act === 'keep' || act === 'annex') {
      const hall = this.prize ? this.host.game.halls.get(this.prize) : undefined;
      this.prize = null;
      this.host.close(this.modal);
      if (hall && act === 'annex') this.annex(hall);
      return;
    }
    if (!plan) return;
    if (act === 'go') void this.send();
    else if (act === 'from' || act === 'key') this.pick(act, id);
    else if (act === 'recall') {
      const b = this.host.game.battles.get(id);
      if (b) this.recall(b);
    } else {
      // A weapon more or less.
      const kind = Number(id);
      plan.arms[kind] = Math.max(0, (plan.arms[kind] ?? 0) + (act === 'more' ? 1 : -1));
    }
    this.show();
  }

  /** The weapons those who go take: as the general hands them out, or as the player picked (no more than there are, one each). */
  private armsFor(n: number, stock: Arms, general: boolean): Arms {
    if (general) return handOut(n, stock);
    const out: Arms = {};
    let left = n;
    for (const kind of WEAPONS) {
      out[kind] = Math.min(left, stock[kind] ?? 0, this.plan?.arms[kind] ?? 0);
      left -= out[kind];
    }
    return out;
  }

  private chips(arms: Arms, n: number): string {
    const held = WEAPONS.reduce((sum, kind) => sum + (arms[kind] ?? 0), 0);
    const chip = (icon: string, color: string, count: number, name: string) => `<span class="army-chip" style="--job:${color}" title="${name}"><span class="job-icon" aria-hidden="true">${icon}</span><b aria-label="${name}: ${count}">${count}</b></span>`;
    return `<div class="army-chips">${WEAPONS.map((kind) => chip(this.host.look(kind).icon, this.host.look(kind).color, arms[kind] ?? 0, ARM_NAMES[kind])).join('')}${chip(HAND_ICON, '#6b7783', Math.max(0, n - held), 'Без зброї')}</div>`;
  }

  show(): void {
    if (this.modal.hidden) return;
    if (this.prize) return this.showPrize(this.prize);
    const { game } = this.host;
    const { plan } = this;
    const mine = plan && game.halls.get(plan.from);
    const hall = plan && game.halls.get(plan.key);
    const country = hall && game.countryOf(hall);
    const r = hall ? game.relationWith(game.sideOf(hall)) : null;
    const start = plan?.move ? 0 : plan?.aid ? (hall && game.user && game.allied(game.user.uid, game.sideOf(hall)) ? 0 : null) : warFrom(r);
    if (!plan || !mine || !hall || !country || start === null || !game.holds(mine) || (plan.move && !this.circle(mine).includes(hall))) {
      this.host.close(this.modal);
      return;
    }
    const now = game.now();
    const { move, aid } = plan;
    byId('attack-title').textContent = aid ? 'Допомога союзнику' : move ? 'Перекинути військо' : 'Напад на місто';
    byId('attack-to').textContent = move ? '' : `${country.name} (${country.nick})`;
    const foes = this.defence(hall, now).all;
    const all = this.soldiers(mine, now);
    const general = !!stanceOf(game.staffOf(mine));
    const led = all.some((f) => f.leads);
    plan.n = Math.min(plan.n, all.length);
    const stock = this.stock(mine);
    const arms = this.armsFor(plan.n, stock, general);
    const held = WEAPONS.reduce((n, kind) => n + arms[kind], 0);
    const rows: string[] = [];
    let going = [...game.battles.values()].find((b) => b.from === mine.key && b.hall === hall.key && now < homeAt(b) && !stays(b, now));
    const cities = this.circle(mine);
    const roads = this.onTheWay(now);
    const coming = (it: Hall) => {
      const n = roads.reduce((sum, w) => sum + (w.to === it.key ? w.n : 0), 0);
      return n ? ` <small>+${n} у дорозі</small>` : '';
    };
    const choice = (title: string, end: 'from' | 'key', picked: string) =>
      `<div class="city-pick"><span>${title}</span><div class="city-chips">${cities.map((it) => `<button type="button" class="city-chip" data-act="${end}" data-id="${it.key}" aria-pressed="${it.key === picked}">${escapeHtml(this.host.cityName(it))} <b>${this.soldiers(it, now).length + this.guestsIn(it, now)}</b>${coming(it)}</button>`).join('')}</div></div>`;
    if (cities.length > 1) rows.push(choice('Звідки', 'from', mine.key));
    if (move) rows.push(choice('Куди', 'key', hall.key));
    if (move) for (const w of roads) if (w.to === mine.key || w.to === hall.key || w.b.from === mine.key) rows.push(this.wayHtml(w, now));
    // More may follow those on their way to a city of one's own.
    if (move) going = undefined;
    if (going) {
      const phase = phaseOf(going, now);
      const says = phase === 'out' ? `Ваше військо в дорозі: ${going.army.length}. Буде там ${this.host.when(arrives(going))}.` : phase === 'back' ? 'Ваше військо повертається додому.' : 'Йде бій за ратушу.';
      rows.push(`<p class="relation-ask">${says}</p>`);
      if (phase === 'out') rows.push(`<div class="relation-buttons"><button type="button" class="button secondary relation-button" data-act="recall" data-id="${going.id}"><span>Відкликати</span></button></div>`);
    }
    const rising = move && this.risingIn(hall, now);
    if (!move || rising) rows.push(`<div class="army-side" style="--job:${aid ? '#3f9e48' : '#c8412c'}"><strong>${rising ? 'Повстанців' : aid ? 'Захисників зараз' : 'Захисників'}: ${foes.length}</strong>${this.chips(armsOf(foes), foes.length)}</div>`);
    if (!going) {
      rows.push(
        `<div class="army-side" style="--job:#2f6fd0"><strong>Ваших піде: <output>${plan.n}</output> з ${all.length}</strong>` +
          `<input type="range" id="attack-count" min="0" max="${all.length}" step="1" value="${plan.n}" aria-label="Скільки солдатів піде"${all.length ? '' : ' disabled'}>` +
          (general
            ? `${this.chips(arms, plan.n)}<small>${led ? 'Військо веде командир, зброю роздає генерал.' : 'Зброю роздає генерал.'}</small>`
            : `<div class="army-arms">${WEAPONS.map((kind) => {
                const look = this.host.look(kind);
                return (
                  `<div class="army-arm" style="--job:${look.color}"><span class="job-icon" aria-hidden="true">${look.icon}</span><span>${ARM_NAMES[kind]}</span>` +
                  `<button type="button" class="round-step" data-act="less" data-id="${kind}" aria-label="Менше"${arms[kind] ? '' : ' disabled'}>−</button><b>${arms[kind]}/${stock[kind]}</b>` +
                  `<button type="button" class="round-step" data-act="more" data-id="${kind}" aria-label="Більше"${arms[kind] < (stock[kind] ?? 0) && held < plan.n ? '' : ' disabled'}>+</button></div>`
                );
              }).join('')}</div>`) +
          '</div>',
      );
      const guests = move ? this.guestsIn(mine, now) : 0;
      if (guests) rows.push(`<p class="army-note">У місті ще ${guests} з інших ваших міст. Їх відправляє додому кнопка «Додому» в ратуші.</p>`);
      const begun = move || aid || game.hostile(mine, hall, now);
      const takes = `Дорога триває ${minutes(this.timeOf(mine, hall))}.`;
      const note = !begun
        ? `Війна почнеться ${this.host.when(start)}.`
        : !all.length
          ? 'У цьому місті немає солдатів, здатних битися. Набирають їх у казармі.'
          : rising
            ? `${takes} Військо спробує вибити повстанців з ратуші.`
            : move || aid
              ? `${takes} Солдати стоятимуть біля ратуші й захищатимуть місто, доки їх не відкличете.`
              : `${takes} Поранені тікають додому, вбиті гинуть назавжди. Якщо військо пробʼється в ратушу, місто стане вашим.`;
      rows.push(`<p class="army-note">${note}</p>`);
      rows.push(`<div class="relation-buttons"><button type="button" class="button ${move || aid ? 'primary' : 'danger'} relation-button" data-act="go"${begun && plan.n && !this.busy && game.battlesReady && (!(move || aid) || game.capturesReady) ? '' : ' disabled'}>${aid ? SHIELD_ICON : move ? MARCH_ICON : SWORDS_ICON}<span>${move || aid ? 'Відправити' : 'В атаку'}</span></button></div>`);
      if (!game.battlesReady || (move && !game.capturesReady)) rows.push('<p class="army-note">Поки не можна: сервер гри ще не оновлено.</p>');
    }
    this.fill(this.body, rows.join(''));
  }

  /** How many soldiers of other cities stay in one of the player's. */
  private guestsIn(hall: Hall, now: number): number {
    const { game } = this.host;
    return guestsAt(game.battles.values(), hall.key, now).reduce((n, g) => n + (g.kind === RISING || g.uid !== game.sideOf(hall) ? 0 : this.membersNow(g, now).length), 0);
  }

  /** The player's soldiers walking now, to which of their cities: moved there, or on their way home. */
  private onTheWay(now: number): { b: Battle; to: string; n: number; at: number }[] {
    const { game } = this.host;
    const me = game.user?.uid;
    return [...game.battles.values()].flatMap((b) => {
      if (b.uid !== me || b.kind === RISING || now < b.at) return [];
      const phase = phaseOf(b, now);
      if (phase === 'out' && b.kind === MOVE) return [{ b, to: b.hall, n: b.army.length, at: arrives(b) }];
      // Of those going home only the ones not yet there, and alive.
      if (phase !== 'back') return [];
      const out = outOf([b], b.from, now);
      const lost = lostOf(game.battles.values(), b);
      const n = b.army.filter((f) => out.has(f.id) && lost.get(f.id) !== Infinity).length;
      return n ? [{ b, to: b.from, n, at: homeAt(b) }] : [];
    });
  }

  /** How many living soldiers of a city are with armies outside it. */
  private awayFrom(hall: Hall, now: number): number {
    const { battles } = this.host.game;
    let n = 0;
    for (const b of battles.values()) {
      if (b.from !== hall.key || b.kind === RISING || now < b.at || now >= homeAt(b)) continue;
      const lost = lostOf(battles.values(), b);
      n += b.army.filter((f) => now < (lost.get(f.id) ?? Infinity) && lost.get(f.id) !== Infinity).length;
    }
    return n;
  }

  private wayHtml(w: { b: Battle; to: string; n: number; at: number }, now: number): string {
    const { game } = this.host;
    const name = (key: string) => {
      const it = game.halls.get(key);
      return it ? escapeHtml(this.host.cityName(it)) : 'місто';
    };
    const out = phaseOf(w.b, now) === 'out';
    return (
      `<div class="army-guest"><span>${out ? `У дорозі: ${name(w.b.from)} → ${name(w.b.hall)}` : `Повертаються: ${name(w.b.from)}`}, <b>${w.n}</b>. Прийдуть ${this.host.when(w.at)}</span>` +
      `${out ? `<button type="button" class="button secondary relation-button" data-act="recall" data-id="${w.b.id}"><span>Відкликати</span></button>` : ''}</div>`
    );
  }

  /** The city is theirs: a satellite, or of their own country. */
  private showPrize(key: string): void {
    const { game } = this.host;
    const hall = game.halls.get(key);
    const c = hall && game.captureOf(hall);
    if (!hall || c?.by !== game.user?.uid || c?.hold !== SATELLITE || c.rising) {
      this.prize = null;
      this.host.close(this.modal);
      return;
    }
    byId('attack-title').textContent = 'Місто захоплено!';
    byId('attack-to').textContent = this.host.cityName(hall);
    const nick = escapeHtml(game.countries.get(hall.home)?.nick ?? '');
    const now = game.now();
    this.fill(
      this.body,
      `<div class="army-side" style="--job:#3f9e48"><strong>Сателіт</strong><small>${nick} грає далі, а ви керуєте містом нарівні й вирішуєте про війну та союзи. Люди втрачають ${captureGrief({ ...c, hold: SATELLITE }, now)} щастя, за три дні це минеться. Анексувати можна будь-коли пізніше.</small><button type="button" class="button primary relation-button" data-act="keep"><span>Зробити сателітом</span></button></div>` +
        `<div class="army-side" style="--job:#c8412c"><strong>Анексія</strong><small>Люди й землі стають вашими, а ${nick} засновує нову країну. Люди втрачають ${captureGrief({ ...c, hold: ANNEXED }, now)} щастя, за три дні це минеться.</small><button type="button" class="button secondary relation-button" data-act="annex"><span>Анексувати</span></button></div>`,
    );
  }

  /** Fills in what changed, leaving the slider alone while it is dragged. */
  private fill(box: HTMLElement, html: string): void {
    if (box.dataset.html === html) return;
    const dragged = document.activeElement?.id === 'attack-count' ? (document.activeElement as HTMLInputElement) : null;
    box.dataset.html = html;
    if (!dragged || !box.contains(dragged)) {
      box.innerHTML = html;
      return;
    }
    const next = document.createElement('div');
    next.innerHTML = html;
    const slider = next.querySelector<HTMLInputElement>('#attack-count');
    if (!slider) {
      box.innerHTML = html;
      return;
    }
    // Everything round the slider is new, the slider the same.
    const old = dragged.closest('.army-side')!;
    const side = slider.closest('.army-side')!;
    old.querySelector('strong')!.replaceWith(side.querySelector('strong')!);
    while (dragged.nextSibling) dragged.nextSibling.remove();
    while (slider.nextSibling) old.append(slider.nextSibling);
    dragged.max = slider.max;
    while (old.nextSibling) old.nextSibling.remove();
    while (side.nextSibling) box.append(side.nextSibling);
  }

  private async send(): Promise<void> {
    const { game } = this.host;
    const { plan } = this;
    const mine = plan && game.halls.get(plan.from);
    const hall = plan && game.halls.get(plan.key);
    if (!plan || !mine || !hall || this.busy || !plan.n) return;
    if (!(await this.takeOver(mine))) {
      this.host.toast('Військо не вийшло. Спробуйте ще раз за мить.', true);
      return;
    }
    const now = game.now();
    const all = this.soldiers(mine, now);
    // The commanders first, then the healthiest.
    const who = all.sort((a, b) => Number(b.leads) - Number(a.leads) || b.hp - a.hp).slice(0, plan.n);
    const arms = this.armsFor(who.length, this.stock(mine), !!stanceOf(game.staffOf(mine)));
    if (await this.march(mine, hall, who, arms, plan.move ? MOVE : plan.aid ? AID : null)) {
      this.host.toast('Військо вирушило.\nЩо з ним, видно в журналі.', false, 5000);
      this.host.close(this.modal);
    } else this.host.toast('Військо не вийшло. Спробуйте ще раз за мить.', true);
  }

  /** This page runs a city of the player's from now on, whoever did: false when that did not come about. */
  private async takeOver(hall: Hall): Promise<boolean> {
    this.busy = true;
    try {
      if (!(await this.host.game.take(hall))) return false;
      for (let k = 0; k < 25 && !this.host.town(hall.key)?.caughtUp; k++) await new Promise((done) => setTimeout(done, 200));
      return !!this.host.town(hall.key)?.caughtUp;
    } finally {
      this.busy = false;
    }
  }

  private async march(from: Hall, to: Hall, who: Omit<Fighter, 'arm'>[], arms: Arms, kind: typeof MOVE | typeof AID | null = null): Promise<boolean> {
    const { game } = this.host;
    const town = this.host.town(from.key);
    if (!who.length || !town?.caughtUp || !game.leads(from) || !(kind === MOVE ? game.sideOf(from) === game.sideOf(to) : kind === AID ? game.allied(game.sideOf(from), game.sideOf(to)) : game.hostile(from, to))) return false;
    const some = WEAPONS.some((kind) => (arms[kind] ?? 0) > 0);
    if (some && !town.takeArms(arms)) return false;
    this.busy = true;
    try {
      await game.sendArmy(from, to, armed(who, arms), some ? town.itemsNow() : null, this.timeOf(from, to), kind);
      return true;
    } catch (error) {
      console.error(error);
      if (some) town.putArms(arms);
      return false;
    } finally {
      this.busy = false;
      this.host.changed();
    }
  }

  // A city taken in war, in the town hall window

  /** What a city taken is, what can be done with it, and which soldiers of other cities stay there. */
  cityHtml(hall: Hall): string {
    const { game } = this.host;
    const now = game.now();
    const me = game.user?.uid;
    const c = game.captureOf(hall);
    const rows: string[] = [];
    const button = (act: string, icon: string, label: string, look = 'secondary', off = false, id = '') => `<button type="button" class="button ${look} relation-button" data-war="${act}" data-id="${id}"${off || this.busy ? ' disabled' : ''}>${icon}<span>${label}</span></button>`;
    const buttons: string[] = [];
    if (c && c.hold !== FREED && game.holds(hall)) {
      const lord = c.by === me;
      const grief = captureGrief(c, now, hall.uid === hall.home && !hall.lord);
      const up = c.rising ? game.battles.get(c.rising) : undefined;
      const protest = protestOf(up, now);
      const sad = grief ? ` Люди сумують за своєю владою: −${grief} щастя, за три дні минеться.` : '';
      if (up && !protest) rows.push(`<p class="relation-ask">${lord ? 'Місто повстало проти вас.' : 'Ваш народ повстав.'} Повстанців: ${up.army.length}.</p>`);
      else if (protest) rows.push(`<p class="relation-ask">Ратуша в руках повстанців. Місто буде вільне ${this.host.when(protest.due)}${lord ? ', якщо не послати військо' : ', якщо їх не придушать'}.</p>`);
      else if (c.hold === SATELLITE) {
        const other = game.countries.get(lord ? hall.home : c.by)?.nick ?? '';
        rows.push(`<p class="army-note">${lord ? `Ваш сателіт. Ви керуєте всім нарівні з гравцем ${escapeHtml(other)}.` : `Місто захопив ${escapeHtml(other)}. Ви граєте далі, але про війну й союзи вирішує загарбник.`}${sad}</p>`);
      } else if (hall.uid !== hall.home) rows.push(`<p class="army-note">Місто приєднане до вашої країни.${sad}</p>`);
      if (lord && c.hold === SATELLITE && !c.rising) buttons.push(button('annex', '', 'Анексувати'));
      if (!lord && c.hold === SATELLITE && hall.home === me && !c.rising) {
        const from = riseFrom(c);
        buttons.push(button('rise', FIST_ICON, 'Повстання', 'danger', now < from));
        rows.push(`<p class="army-note">${now < from ? `Повстати можна ${this.host.when(from)}.` : `Повстане ${this.rebelsOf(hall).length} невдоволених: що менше щастя, то більше людей. Ратушу треба втримати 10 хв.`}</p>`);
      }
    }
    if (game.holds(hall) && this.canMove(hall)) buttons.push(button('move', MARCH_ICON, this.risingIn(hall, now) ? 'Послати військо' : 'Перекинути військо'));
    if (buttons.length) rows.push(`<div class="relation-buttons">${buttons.join('')}</div>`);
    for (const g of guestsAt(game.battles.values(), hall.key, now)) {
      if (g.kind === RISING || !this.friendly(g, hall)) continue;
      const from = game.halls.get(g.from);
      const members = membersOf(game.battles.values(), g);
      rows.push(`<div class="army-guest"><span>Стоять солдати, ${from ? escapeHtml(this.host.cityName(from)) : 'інше місто'}: <b>${members.length}</b></span>${g.uid === me ? button('home', '', 'Додому', 'secondary', false, g.id) : ''}</div>`);
    }
    return rows.join('');
  }

  /** A button of that part was pressed. */
  cityAct(hall: Hall, act: string, id: string): void {
    const { game } = this.host;
    if (act === 'move') this.openMove(hall);
    else if (act === 'home') {
      const b = game.battles.get(id);
      if (b) this.recall(b);
    } else if (act === 'annex') this.annex(hall);
    else if (act === 'rise') void this.rise(hall);
  }

  annex(hall: Hall): void {
    this.write(`annex ${hall.key}`, this.host.game.annex(hall), undefined, () => this.host.toast('Сервер цього не зберіг. Спробуйте ще раз.', true));
  }

  private rebelsOf(hall: Hall): Omit<Fighter, 'arm'>[] {
    const now = this.host.game.now();
    const town = this.host.town(hall.key);
    if (!town?.caughtUp) return [];
    const lot = this.host.lot(hall);
    return risers(town.rebels(now).map((p) => ({ ...p, joy: moodOf(p.soul, lot, now / 1000).total })))
      .slice(0, MOST_FIGHTERS)
      .map(({ id, hp, x, y, leads }) => ({ id, hp, x, y, leads }));
  }

  private async rise(hall: Hall): Promise<void> {
    const { game } = this.host;
    if (this.busy) return;
    const refused = () => this.host.toast('Повстання не почалося. Спробуйте ще раз за мить.', true);
    if (!(await this.takeOver(hall))) return refused();
    const town = this.host.town(hall.key);
    const who = this.rebelsOf(hall);
    if (!town || !who.length) return refused();
    const arms = handOut(who.length, this.stock(hall));
    const some = WEAPONS.some((kind) => (arms[kind] ?? 0) > 0);
    if (some && !town.takeArms(arms)) return refused();
    this.write(
      `rise ${hall.key}`,
      game.rise(hall, armed(who, arms), GATHER, some ? town.itemsNow() : null),
      () => this.host.toast('Повстання!\nЛюди збираються біля ратуші.', false, 6000),
      () => {
        if (some) town.putArms(arms);
        refused();
      },
    );
  }

  /** The circle of protest over each town hall rebels hold, from 0 to 1. */
  protests(): { hall: Hall; share: number; due: number }[] {
    const { game } = this.host;
    const now = game.now();
    const out: { hall: Hall; share: number; due: number }[] = [];
    for (const c of game.captures.values()) {
      const hall = c.rising ? game.halls.get(c.hall) : undefined;
      const it = hall && protestOf(game.battles.get(c.rising!), now);
      if (hall && it) out.push({ hall, share: Math.min(1, (now - it.from) / (it.due - it.from)), due: it.due });
    }
    return out;
  }

  // The general in the town hall window

  private order(stance: number): void {
    const { game } = this.host;
    const hall = game.myHall;
    if (!hall) return;
    const was = stanceOf(game.staffOf(hall));
    if (stance === was) return;
    if (!was && this.host.adults(hall) < 1) {
      this.host.toast('Для генерала потрібен дорослий.', true);
      return;
    }
    game.setStaff(hall, GENERAL_POST, stance).then(
      () => {
        if (!was && stance) this.host.toast('Генерал тепер керує військом.\nВиберіть, що для нього головне: захист чи агресія. Війну оголошуєте лише ви.', false, 6000);
      },
      (error) => {
        console.error(error);
        this.host.toast('Сервер цього не зберіг. Спробуйте ще раз.', true);
      },
    );
  }

  showGeneral(hall: Hall): void {
    const { game } = this.host;
    const box = byId('hall-general');
    const mine = game.holds(hall);
    const stance = stanceOf(game.staffOf(hall));
    box.hidden = (!mine && !stance) || (mine && !game.staffReady);
    if (box.hidden) return;
    const pick = (to: Stance, icon: string, name: string) => `<button type="button" class="stance" data-general="${to}" aria-pressed="${stance === to}"${mine ? '' : ' disabled'}>${icon}<span>${name}</span></button>`;
    const n = this.soldiers(hall, game.now()).length;
    const away = this.awayFrom(hall, game.now());
    const says = stance === ATTACK ? 'Виходить назустріч ворогу. Під час війни сам посилає військо на міста, де воно сильніше.' : 'Тримає військо біля ратуші й б\'є тих, хто прийшов.';
    const html =
      `<div class="slots-boss"><strong>Генерал</strong><div class="slots"><button type="button" class="slot ${stance ? 'filled general' : 'empty'}" style="--job:#7b4fc9" data-general="${stance ? 0 : DEFEND}" aria-pressed="${!!stance}" aria-label="${stance ? 'Генерал є, натисніть, щоб зняти' : 'Генерала немає, натисніть, щоб найняти'}"${mine ? '' : ' disabled'}>${stance ? GENERAL_ICON : PLUS}</button></div></div>` +
      (stance ? `<div class="stances" role="group" aria-label="Що головне для генерала">${pick(DEFEND, SHIELD_ICON, 'Захист')}${pick(ATTACK, SWORDS_ICON, 'Агресія')}</div>` : '') +
      (stance && mine ? `<small>${says}</small><small class="army-stock">Солдатів у місті: ${n}${away ? `, поза містом: ${away}` : ''}. Зброя на складах:</small>${this.chipsOf(this.stock(hall))}` : '');
    this.fill(box, html);
  }

  private chipsOf(stock: Arms): string {
    return `<div class="army-chips">${WEAPONS.map((kind) => `<span class="army-chip" style="--job:${this.host.look(kind).color}" title="${ARM_NAMES[kind]}"><span class="job-icon" aria-hidden="true">${this.host.look(kind).icon}</span><b aria-label="${ARM_NAMES[kind]}: ${stock[kind] ?? 0}">${stock[kind] ?? 0}</b></span>`).join('')}</div>`;
  }

  // What this browser sees to

  /** One thing at a time, of the countries this page runs. Called often. */
  run(): void {
    const { game } = this.host;
    if (this.busy || Date.now() < this.rests || !game.battlesReady || !game.settled || game.status !== 'ready') return;
    if (game.away) return;
    const now = game.now();
    this.warn(now);
    if (now - this.ranAt > SLEPT) {
      // Nobody runs any country here since: if no other page did either, that time is still to be worked out.
      const from = Math.max(this.ranAt, game.watchedUntil(), now - BATTLE_SHOWN + 60_000);
      this.past = now - from > SLEPT ? { from, began: Date.now() } : null;
    }
    this.ranAt = now;
    this.mind(now);
    for (const b of game.battles.values()) {
      if ((this.failed.get(b.id) ?? 0) >= TRIES) continue;
      const from = game.halls.get(b.from);
      const hall = game.halls.get(b.hall);
      const [runsFrom, runsHall] = [!!from && game.leads(from), !!hall && game.leads(hall)];
      if (!runsFrom && !runsHall) continue;
      const phase = phaseOf(b, now);
      const side = hall && game.sideOf(hall);
      const c = hall && game.captureOf(hall);
      // Peace was made, the other country is no more, or either city has changed hands: they turn back.
      if (phase === 'out' && !b.met && this.lasts(b.id, b.kind === RISING ? runsHall && c?.rising !== b.id : runsFrom && (!hall || game.sideOf(from!) !== b.uid || (b.kind === MOVE ? side !== b.uid : b.kind === AID ? !this.friendly(b, hall) : side !== b.foe || !game.atWar(b.uid, b.foe, now))))) return this.write(b.id, game.callBack(b));
      const rebels = c?.rising && c.rising !== b.id ? game.battles.get(c.rising) : undefined;
      // Soldiers moved fight only where rebels have the hall as they come.
      const meets = !visits(b) || (b.kind === MOVE && !!rebels && b.left === null && side === b.uid && stays(rebels, arrives(b)));
      // A moment before they are there, so that the battle begins as they come.
      if (!b.met && b.back === null && meets && now > arrives(b) - MEET_BEFORE) {
        // Those who run the country attacked know best who is there: they go first.
        const held = game.hosts.get(b.hall);
        if (!runsHall && held && held.until > now && now - arrives(b) < 20_000) continue;
        const town = hall && this.host.town(hall.key);
        // Its people just being brought up to now: as stored.
        const { all, guests } = !hall ? { all: [], guests: [] } : runsHall && town?.caughtUp && now - arrives(b) < 60_000 ? this.defence(hall, now, false, b) : this.defence(hall, arrives(b), true, b);
        // Exactly as they will be read back: everybody works out the same battle from what is stored.
        const defenders = decodeFighters(encodeFighters(all)) ?? [];
        const sally = !!hall && stanceOf(game.staffOf(hall)) === ATTACK;
        const ground = hall ? groundText(game.zonesOf(hall), this.codeRound(hall)) : groundText(null);
        const angle = hall && from ? comesFrom(b, { dx: wrapDx(from.col - hall.col), dy: from.row - hall.row }) : 0;
        return this.write(b.id, game.meetArmy(b, defenders, sally, ground, fight(b.army, defenders, ground, angle, sally, b.id), guests));
      }
      if (hall && b.back === null && now >= doneAt(b)) {
        // The town hall is theirs, and the city with it (their own page writes it first).
        if (b.kind === ASSAULT && (runsFrom || now - doneAt(b) > 6000) && b.met!.taken && !b.holds && !b.home && side === b.foe && side !== b.uid && game.capturesReady) return this.write(b.id, game.capture(b, hall));
        if (b.kind === MOVE && b.met?.taken && rebels && (b.met.guests.some((g) => g.id === rebels.id) || rebels.at < b.at)) {
          if (runsHall || game.holds(hall)) return this.write(b.id, game.crush(hall, rebels));
          continue;
        }
        if (b.kind === RISING && c?.rising === b.id) {
          const it = protestOf(b, now);
          if (!it) {
            // (That they left may be heard before that the city is free.)
            if ((runsHall || game.holds(hall)) && (b.left === null || this.lasts(`crush ${b.id}`, true))) return this.write(b.id, game.crush(hall, b));
            continue;
          }
          if (runsHall && now >= it.due && !contested(game.battles.values(), b, it.due, now)) return this.write(b.id, game.free(hall, b));
        }
      }
      // Nothing keeps them there any more: none are left, or the city is not theirs.
      if (phase === 'stays' && b.left === null && this.lasts(b.id, !hall || (b.kind === RISING ? c?.rising !== b.id : (b.kind === AID ? !this.friendly(b, hall) : side !== b.uid) || (!!rebels && !b.met?.guests.some((g) => g.id === rebels.id) && !!protestOf(rebels, now)) || (!membersOf(game.battles.values(), b).length && ![...game.battles.values()].some((m) => m.hall === b.hall && m.met && now < doneAt(m)))))) return this.write(b.id, game.leaveCity(b));
      if (b.met && runsFrom && !b.told && this.tell(b, from!, 'ra')) return;
      if (b.met && runsHall && !b.foeTold && this.tell(b, hall!, 'rd')) return;
      for (const g of b.met?.guests ?? []) {
        const home = b.guestsTold.has(g.id) ? undefined : game.halls.get(game.battles.get(g.id)?.from ?? '');
        if (home && game.leads(home) && this.tell(b, home, `rg/${g.id}`)) return;
      }
      // The weapons of those killed fall where the city's people find them.
      if (b.met && runsHall && !b.looted && now >= doneAt(b)) {
        const loot = lootOf(b);
        const town = this.host.town(b.hall);
        if (Object.keys(loot).length && town?.caughtUp) {
          town.dropArms(loot);
          return this.write(b.id, game.layLoot(b, hall!, town.itemsNow()));
        }
      }
      if (phase === 'over' && runsFrom && !b.home) {
        const town = this.host.town(b.from);
        if (!town?.caughtUp) continue;
        const arms = armsHome(b, game.battles.values());
        const some = Object.keys(arms).length > 0;
        if (some) town.putArms(arms);
        return this.write(b.id, game.armyHome(b, from!, some ? town.itemsNow() : null), undefined, () => some && town.takeArms(arms));
      }
      if (phase === 'over' && now - homeAt(b) > BATTLE_SHOWN && (b.back !== null || ((b.told || !from) && (b.foeTold || !hall))) && (b.home || !from) && !this.needed(b, now)) return this.write(b.id, game.forgetBattle(b));
    }
    if (this.past) return this.workOut(now);
    if (Date.now() - this.looked < 10_000) return;
    this.looked = Date.now();
    for (const hall of game.halls.values()) {
      if (stanceOf(game.staffOf(hall)) !== ATTACK || game.heldByOther(hall.key)) continue;
      if (this.host.town(hall.key) ? game.leads(hall) && this.lead(hall, now) : this.sendAway(hall, now, null)) return;
    }
  }

  /** Whether something odd about an army has been so for a while: what is written of it and of its city at once is not heard at once. */
  private lasts(id: string, odd: boolean): boolean {
    if (!odd) this.odd.delete(id);
    else if (!this.odd.has(id)) this.odd.set(id, Date.now());
    return odd && Date.now() - this.odd.get(id)! > ODD_FOR;
  }

  /** Whether another battle still needs what is known of this one: which of an army fell as its guests, or whose the guests were. */
  private needed(b: Battle, now: number): boolean {
    const { battles, halls } = this.host.game;
    if (b.met?.guests.some((g) => battles.has(g.id) && now < homeAt(battles.get(g.id)!))) return true;
    for (const m of battles.values()) if (halls.has(b.from) && m.met?.guests.some((g) => g.id === b.id) && !m.guestsTold.has(b.id)) return true;
    return false;
  }

  /** Puts the dead and wounded of one side into its country's record of meals. False when that has to wait. */
  private tell(b: Battle, hall: Hall, of: 'ra' | 'rd' | `rg/${string}`): boolean {
    const { game } = this.host;
    const town = this.host.town(hall.key);
    const toll = of === 'ra' || of === 'rd' ? tollOf(b, of === 'ra') : guestToll(b, of.slice(3));
    let meals: string | null = null;
    if (town?.caughtUp) meals = town.suffer(toll);
    else {
      const folk = game.folkOf(hall);
      if (folk && game.mealsReady) {
        const created = game.countryOf(hall)?.created;
        const f = feedFrom(copyFolk(folk), game.mealsOf(hall) ?? null, fedFloorOf(typeof created === 'number' ? created / 1000 : null));
        for (const { id, hp, t } of toll) hurt(f, id, t, hp, true);
        meals = encodeMeals(f);
      }
    }
    this.write(b.id, game.tellToll(b, hall, of, meals));
    return true;
  }

  /**
   * Countries nobody runs whose battles are due: this page takes each on for
   * as long as it takes, whether it is looked at or not, so that wars go on
   * while anybody at all is there.
   */
  private mind(now: number): void {
    const { game } = this.host;
    const due = new Set<string>();
    for (const b of game.battles.values()) {
      if ((this.failed.get(b.id) ?? 0) >= TRIES || b.back !== null || now < arrives(b) - WARD_BEFORE) continue;
      if (!b.met) {
        if (!visits(b)) due.add(b.hall).add(b.from);
        continue;
      }
      if (!b.told) due.add(b.from);
      if (!b.foeTold) due.add(b.hall);
      for (const g of b.met.guests) if (!b.guestsTold.has(g.id)) due.add(game.battles.get(g.id)?.from ?? '');
      if (this.unclaimed(b)) due.add(b.from);
    }
    for (const key of due) {
      const hall = game.halls.get(key);
      if (!hall || game.heldByOther(key) || this.host.town(key)) continue;
      this.wards.add(key);
      game.host(hall);
    }
    for (const key of this.wards) {
      if (due.has(key)) continue;
      this.wards.delete(key);
      if (!this.host.town(key)) game.letGo(key);
    }
  }

  /** Whether a battle was won and the city still waits to be written down as taken. */
  private unclaimed(b: Battle): boolean {
    const { game } = this.host;
    const hall = game.halls.get(b.hall);
    return b.kind === ASSAULT && !!b.met?.taken && !b.holds && !b.home && !!hall && game.halls.has(b.from) && game.sideOf(hall) === b.foe && b.foe !== b.uid && game.capturesReady;
  }

  /** What generals told to attack did while nobody had the game open: one attack after another, the earliest first, each fought out before the next (see run). */
  private workOut(now: number): void {
    const { game } = this.host;
    const past = this.past!;
    if (Date.now() - past.began > PAST_TAKES) {
      this.past = null;
      return;
    }
    // What went before comes first.
    for (const b of game.battles.values()) {
      if ((this.failed.get(b.id) ?? 0) >= TRIES || b.back !== null || now < arrives(b)) continue;
      if (b.met ? (!b.told && game.halls.has(b.from)) || (!b.foeTold && game.halls.has(b.hall)) || (this.unclaimed(b) && now >= doneAt(b)) : !visits(b)) return;
    }
    const halls = [...game.halls.values()].filter((hall) => stanceOf(game.staffOf(hall)) === ATTACK && !game.heldByOther(hall.key) && this.warring(hall) && (this.failed.get(`past ${hall.key}`) ?? 0) < TRIES);
    for (let t = past.from; halls.length && t < now; t += PAST_STEP) for (const hall of halls) if (this.sendAway(hall, now, t)) return;
    this.past = null;
  }

  /** The general of a country nobody lives in now sends its army out, `past`: as it was then. True when they go, or as soon as this page runs the country. */
  private sendAway(hall: Hall, now: number, past: number | null): boolean {
    const { game } = this.host;
    if ((this.failed.get(`past ${hall.key}`) ?? 0) >= TRIES) return false;
    const goal = this.goalOf(hall, past ?? now, true);
    if (!goal) return false;
    if (!game.leads(hall)) {
      this.wards.add(hall.key);
      game.host(hall);
      // Looked at again as soon as it is.
      this.looked = 0;
      return true;
    }
    const items = game.itemsOf(hall);
    const some = WEAPONS.some((kind) => (goal.arms[kind] ?? 0) > 0);
    const left = some && items ? without(items, goal.arms) : null;
    if (some && !left) return false;
    this.write(`past ${hall.key}`, game.sendArmy(hall, goal.to, armed(goal.who, goal.arms), left, this.timeOf(hall, goal.to), null, past));
    return true;
  }

  /** A general told to attack sends the army against a city of the enemy, when it is the stronger one. True when it went. */
  private lead(hall: Hall, now: number): boolean {
    const { game } = this.host;
    if (!this.host.town(hall.key)?.caughtUp) return false;
    const goal = this.goalOf(hall, now, false);
    if (!goal) return false;
    void this.march(hall, goal.to, goal.who, goal.arms).then((went) => {
      if (went && game.holds(hall)) this.host.toast('Генерал послав військо в атаку.\nПодробиці в журналі.', false, 5000);
    });
    return true;
  }

  /** Against which city the general of a country goes at `now`, with whom and with which weapons; `stored`: as the database has the countries. */
  private goalOf(hall: Hall, now: number, stored: boolean): { to: Hall; who: Omit<Fighter, 'arm'>[]; arms: Arms } | null {
    const { game } = this.host;
    if (stored && now < (game.clockOf(hall) ?? 0)) return null;
    for (const b of game.battles.values()) if (b.from === hall.key && b.kind !== RISING && !stays(b, now) && now < homeAt(b) + GENERAL_RESTS) return null;
    // Not while somebody comes for their own city.
    for (const b of game.battles.values()) if (b.hall === hall.key && ['out', 'waits', 'fight'].includes(phaseOf(b, now))) return null;
    const who = (stored ? this.stored(hall, now) : this.soldiers(hall, now)).filter((f) => f.hp >= 2 * FIT);
    if (!who.length) return null;
    const arms = handOut(who.length, this.stock(hall));
    const might = mightOf(armed(who, arms));
    const goals = [...game.halls.values()]
      .filter((it) => game.countryOf(it) && game.hostile(hall, it, now) && (!stored || now >= (game.clockOf(it) ?? 0)))
      .map((it) => ({ it, foe: mightOf(this.defence(it, now, stored).all), way: marchTime(hall, it) }))
      .filter(({ foe }) => might >= STRONGER * foe)
      .sort((a, b) => a.way - b.way || a.foe - b.foe);
    if (!goals.length) return null;
    return { to: goals[0].it, who, arms };
  }

  /** The player is told of an army coming for them as it sets out. */
  private warn(now: number): void {
    const { game } = this.host;
    const me = game.user?.uid;
    for (const c of game.captures.values()) {
      const hall = game.halls.get(c.hall);
      const id = `${c.hall}/${c.hold}/${c.at}`;
      if (!hall || this.said.has(id)) continue;
      const mine = c.by === me;
      // Whoever took it is asked once nothing else is open.
      if (mine && c.hold === SATELLITE && now - (c.annexed ?? c.at) < 120_000 && this.host.occupied()) continue;
      this.said.add(id);
      if ((!mine && hall.home !== me) || now - (c.annexed ?? c.at) > 120_000) continue;
      const city = this.host.cityName(hall);
      const by = game.countries.get(c.by)?.nick ?? '';
      if (mine && c.hold === SATELLITE) {
        this.prize = hall.key;
        this.host.open(this.modal);
        this.show();
      } else if (mine) this.host.toast(c.hold === FREED ? `${city}: повстання перемогло, місто вільне.` : `${city} тепер у вашій країні.`, c.hold === FREED, 7000);
      else this.host.toast(c.hold === FREED ? 'Воля! Ваше місто знову вільне.' : c.hold === SATELLITE ? `Ваше місто захопив ${by}. Ви граєте далі, а за добу народ зможе повстати.` : `Ваше місто анексував ${by}.`, c.hold !== FREED, 9000);
    }
    for (const b of game.battles.values()) {
      if (this.said.has(b.id) || b.uid === me) continue;
      const hall = game.halls.get(b.hall);
      if (b.foe !== me && hall?.home !== me) continue;
      this.said.add(b.id);
      if (phaseOf(b, now) !== 'out') continue;
      const city = hall ? this.host.cityName(hall) : 'місто';
      if (b.kind === RISING) this.host.toast(`Повстання, ${city}!\nЛюдей збирається біля ратуші: ${b.army.length}.`, true, 8000);
      else if (b.kind === MOVE) {
        if (hall && game.captureOf(hall)?.rising) this.host.toast(`Проти повстанців іде військо: ${b.army.length}!\nБуде тут ${this.host.when(arrives(b))}.`, true, 8000);
      } else this.host.toast(`На ваше місто йде військо: ${b.army.length}!\nБуде тут ${this.host.when(arrives(b))}.`, true, 8000);
    }
  }

  private write(id: string, sent: Promise<void>, done?: () => void, undo?: () => void): void {
    this.busy = true;
    sent
      .then(
        () => {
          this.failed.delete(id);
          done?.();
        },
        (error) => {
          console.error(error);
          this.failed.set(id, (this.failed.get(id) ?? 0) + 1);
          this.rests = Date.now() + RETRY_AFTER;
          undo?.();
        },
      )
      .finally(() => {
        this.busy = false;
        this.host.changed();
      });
  }
}
