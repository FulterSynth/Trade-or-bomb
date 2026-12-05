import { type User, onAuthStateChanged } from 'firebase/auth';
import { type Unsubscribe, onValue, ref, runTransaction, serverTimestamp, set, update } from 'firebase/database';
import { ADMIN_NICK, START_GOLD } from './config';
import { auth, db } from './firebase';
import { emailToNick } from './nick';
import { type Hall, claimChunk } from './territory';
import type { CellChange, Jobs } from './people';
import { decodeZones, encodeZones, kindChar, ROAD_COST, type ZoneGrid } from './zones';

/** A country as stored in the database under countries/<uid>. */
export interface Country {
  uid: string;
  name: string;
  /** Colour of the outer side of the border, the roof and the flag. */
  color: string;
  /** Colour of the inner side of the border and of the faint fill; countries founded before it existed have none. */
  inner?: string;
  nick: string;
  gold: number;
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
  readonly halls = new Map<string, Hall>();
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
  /** How far the server's clock is ahead of this device's, in milliseconds. */
  private serverOffset = 0;
  private readonly listeners = new Set<() => void>();
  private unsubscribers: Unsubscribe[] = [];
  private loaded = { halls: false, countries: false };

  constructor() {
    onAuthStateChanged(auth, (user) => this.setUser(user));
    onValue(ref(db, '.info/serverTimeOffset'), (snapshot) => {
      this.serverOffset = Number(snapshot.val()) || 0;
    });
  }

  /** The server's time now, in milliseconds: what founding times and the like are measured in. */
  now(): number {
    return Date.now() + this.serverOffset;
  }

  /** Calls `fn` whenever anything changes. */
  subscribe(fn: () => void): void {
    this.listeners.add(fn);
  }

  /** The signed-in player's country, if they have founded one. */
  get me(): Country | null {
    return (this.user && this.countries.get(this.user.uid)) || null;
  }

  get myHall(): Hall | null {
    const me = this.me;
    return (me && this.halls.get(me.capital)) || null;
  }

  get isAdmin(): boolean {
    return this.nick.toLowerCase() === ADMIN_NICK.toLowerCase();
  }

  countryOf(hall: Hall): Country | null {
    return this.countries.get(hall.uid) ?? null;
  }

  /** A hall's zones, if its owner has marked any. */
  zonesOf(hall: Hall): ZoneGrid | null {
    return this.zones.get(`${hall.uid}/${hall.key}`) ?? null;
  }

  /** Stores the zones of one of the player's own halls. Rejects if the database says no. */
  async saveZones(hall: Hall, grid: ZoneGrid): Promise<void> {
    const user = this.user;
    if (!user || hall.uid !== user.uid) throw new Error('Not your town hall');
    await set(ref(db, `zones/${user.uid}/${hall.key}`), grid.some((v) => v !== 0) ? encodeZones(grid) : null);
  }

  /**
   * Lays (or clears) road around one of the player's own halls: stores the
   * new grid and pays ROAD_COST gold for each of the `added` new road cells
   * in the same write. Rejects if the database says no.
   */
  async saveRoads(hall: Hall, grid: ZoneGrid, added: number): Promise<void> {
    const user = this.user;
    const me = this.me;
    if (!user || !me || hall.uid !== user.uid) throw new Error('Not your town hall');
    const changes: Record<string, unknown> = {
      [`zones/${user.uid}/${hall.key}`]: grid.some((v) => v !== 0) ? encodeZones(grid) : null,
    };
    if (added > 0) changes[`countries/${user.uid}/gold`] = me.gold - ROAD_COST * added;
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
    if (!user || hall.uid !== user.uid || !this.zonesReady || !changes.length) return;
    await runTransaction(ref(db, `zones/${user.uid}/${hall.key}`), (text: unknown) => {
      if (typeof text !== 'string') return undefined;
      const chars = text.split('');
      for (const { index, from, to } of changes) {
        if (chars[index] !== kindChar(from)) return undefined;
        chars[index] = kindChar(to);
      }
      return chars.join('');
    });
  }

  /** Puts a worker on one of the player's farms, or takes them off, by changing the farm's cell. */
  async setFarmWorker(hall: Hall, anchor: number, from: number, to: number): Promise<void> {
    await this.completeSite(hall, [{ index: anchor, from, to }]);
  }

  /** Stores how many of the player's people do each job. */
  async saveJobs(jobs: Jobs): Promise<void> {
    const user = this.user;
    if (!user || !this.me) throw new Error('No country');
    await set(ref(db, `countries/${user.uid}/jobs`), jobs);
  }

  /** Founds the player's country with its town hall centred on a cell. Rejects if the database says no. */
  async found(col: number, row: number, name: string, color: string, inner: string): Promise<void> {
    const user = this.user;
    if (!user) throw new Error('Not signed in');
    const { cx, cy, key } = claimChunk(col, row);
    await update(ref(db), {
      [`halls/${key}`]: { uid: user.uid, col, row, cx, cy, at: serverTimestamp() },
      [`countries/${user.uid}`]: {
        name,
        color,
        inner,
        nick: user.displayName || this.nick,
        gold: START_GOLD,
        capital: key,
        created: serverTimestamp(),
      },
    });
  }

  /** Removes every country and town hall, and their zones. Only the admin is allowed to by the database rules. */
  async wipe(): Promise<void> {
    await update(ref(db), this.zonesReady ? { halls: null, countries: null, zones: null } : { halls: null, countries: null });
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  private setUser(user: User | null): void {
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.halls.clear();
    this.countries.clear();
    this.zones.clear();
    this.zoneTexts.clear();
    this.zonesReady = false;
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
          this.halls.clear();
          const value = (snapshot.val() ?? {}) as Record<string, Omit<Hall, 'key'>>;
          for (const [key, hall] of Object.entries(value)) this.halls.set(key, { ...hall, key });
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
          this.emit();
        },
        (error) => {
          // Rules without zones yet: the map simply shows none.
          console.warn('Zones are not available:', error);
          if (this.user === user) {
            this.zonesReady = false;
            this.emit();
          }
        },
      ),
    );
  }
}
