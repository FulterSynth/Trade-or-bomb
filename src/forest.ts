import { GpuAtlas } from './atlas';
import type { Camera } from './camera';
import { CODES, GRID_COLS, GRID_ROWS, TERRITORY_R2, TERRITORY_RADIUS } from './config';
import { EASEL } from './easel';
import type { Gpu } from './gpu';
import type { LandMask } from './land';
import { wrapDx } from './territory';
import { BROADLEAF, hash, SIZES, type Tree, standing, treeCount, treesOn, unit, wheatTufts, wildLeft, wildPotato, wildSeeds, wildWheat } from './trees';
import { cutMask, type Grove, sizeOf, thirdsCut, treeOfWood } from './grove';
import { askPicture, closePicture, type PaintedPicture } from './forest-artist';
import { reachIndex } from './gather';
import { type Rock, rockCount, rocksLeft, rocksOn } from './rocks';
import { type ForestSink, paintList, TreeList, TreePainter } from './tree-painter';
import { chunkId, WAY_R, isWayRoad, wayAtCell, type WayChunks, wayLoad } from './ways';
import { keepsTrees, openGround, treeMask, ZONE_SIDE } from './zones';

// The trees (and wild wheat and boulders), drawn close up. Painting thousands of little trees every frame
// would be far too slow, so they are painted once into square pictures of
// TILE × TILE device pixels at a few fixed scales (device pixels per cell,
// powers of two) and the pictures are drawn, scaled a little, every frame.
// Within a country the pictures are painted again when its zones, felled
// trees or mined boulders change there. For the graphics chip a worker paints
// them (see forest-artist.ts), so that the page never stops for it.

/** Device pixels along each side of a picture of trees. */
const TILE = 256;
/** Pictures kept at once (up to 256 KB each; empty ones hold no canvas). */
const MAX_TILES = 120;
/** Painting scales, device pixels per cell. */
const MIN_SCALE = 8;
const MAX_SCALE = 128;
/** Pictures are drawn at most this much larger than painted, before the next scale up takes over. */
const STRETCH = 1.4;
const R = TERRITORY_RADIUS;

export type { ForestSink } from './tree-painter';

/** A town hall as the trees need it: where it is, its zones and how many trees were felled (and boulders mined) on each cell of its reach. */
export interface ForestHall {
  key: string;
  col: number;
  row: number;
  zones: Uint8Array | null;
  /** When its country died out, for a town in ruins: nobody's land any more (see ruins.ts). */
  fell?: number;
  felled: Uint8Array | null;
  mined?: Uint8Array | null;
  /** Road past its border (see ways.ts), chunk by chunk: the trees on it felled. */
  ways?: WayChunks | null;
  /** The trees its foresters planted (see grove.ts). */
  grove?: Grove | null;
  /** Saplings taken from the wild trees of each cell of its reach (see grove.ts): thirds of their crowns cut off. */
  cut?: Uint8Array | null;
}

/** A picture of trees: a canvas, or a slot of the pages kept on the graphics chip (see atlas.ts). */
type Picture = HTMLCanvasElement | { at: number };
/** Pictures along each side of such a page. All of one page are drawn with one command; a command each was dear in Safari on iPhone, where each goes to another process. */
const ACROSS = 8;

interface TreeTile {
  /** Null when no tree stands in it. */
  canvas: Picture | null;
  /** What it was painted from: [key, col, row, zones, felled, mined] of each hall reaching into it. */
  deps: unknown[];
  /** Checksum of all that on just the cells it shows (see TreeLayer.sumOf). */
  sum: number;
  used: number;
}

const wrapCol = (col: number) => ((col % GRID_COLS) + GRID_COLS) % GRID_COLS;

/** A few trees drawn straight onto a canvas, as on the map (pictures in windows): each at its middle, with its crown's radius, in pixels; `cuts`, the thirds of each one's crown cut off (see cutMask). */
export function drawTrees(ctx: CanvasRenderingContext2D, trees: Tree[], cuts?: number[]): void {
  const painter = new TreePainter();
  trees.forEach((t, k) => painter.add(t, t.x, t.y, t.r, cuts?.[k] ?? 0));
  painter.fill(ctx);
}

export class TreeLayer {
  private readonly tiles = new Map<string, TreeTile>();
  private readonly spare: HTMLCanvasElement[] = [];
  /** The pages on the graphics chip. */
  private readonly pages: GpuAtlas | null;
  /** Where pictures for the graphics chip are painted, one after another. */
  private easel: HTMLCanvasElement | null = null;
  /** Pictures the worker is painting (see forest-artist.ts), and those it has painted since the last frame. */
  private readonly asked = new Set<string>();
  private painted: { key: string; tile: TreeTile; bitmap: PaintedPicture }[] = [];
  /** Counts the times all pictures were forgotten: those asked for before are not to come back. */
  private age = 0;
  private readonly trees: Tree[] = [];
  private readonly plantedTree: Tree = { x: 0, y: 0, r: 0, kind: BROADLEAF, shade: 0, turn: 0 };

  /** Whether a country near planted a tree on a cell of the map. */
  private plantedNear(near: ForestHall[], col: number, row: number): boolean {
    for (const hall of near) {
      if (!hall.grove) continue;
      const dc = wrapDx(col - hall.col);
      const dr = row - hall.row;
      if (Math.abs(dc) > R || Math.abs(dr) > R || dc * dc + dr * dr > TERRITORY_R2) continue;
      if (hall.grove.wood[(dr + R) * ZONE_SIDE + dc + R]) return true;
    }
    return false;
  }
  private readonly rocks: Rock[] = [];

  /** With `gpu` the pictures are kept on the graphics chip and drawn by it. */
  constructor(
    private readonly land: LandMask,
    private readonly gpu: Gpu | null = null,
  ) {
    this.pages = gpu && new GpuAtlas(gpu, TILE, ACROSS, true);
  }

  /** Draws part of a picture (from (sx, sy), `side` pixels square) on a square of the map. */
  private show(ctx: CanvasRenderingContext2D, picture: Picture, sx: number, sy: number, side: number, x: number, y: number, size: number, alpha: number): void {
    if ('at' in picture) {
      const pages = this.pages!;
      this.gpu!.tile(pages.page(picture.at), pages.x(picture.at) + sx, pages.y(picture.at) + sy, side, side, x + size / 2, y + size / 2, size, size, alpha);
    } else ctx.drawImage(picture, sx, sy, side, side, x, y, size, size);
  }

  /**
   * Draws the trees over the screen, `zoom` device pixels per cell, faded by
   * `alpha`; paints missing pictures for as long as there is until `until`
   * (performance.now()) when it starts, the time drawing those already
   * painted takes aside (on a big screen that alone could use it all up, and
   * the last pictures would never get painted). Returns true when some are
   * still to be painted.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    width: number,
    height: number,
    zoom: number,
    alpha: number,
    halls: ForestHall[],
    X: (c: number) => number,
    Y: (r: number) => number,
    frame: number,
    until: number,
  ): boolean {
    this.takePainted(frame, until);
    let scale = MIN_SCALE;
    while (scale < MAX_SCALE && scale * STRETCH < zoom) scale *= 2;
    const n = TILE / scale; // cells along each side of a picture
    const down = GRID_ROWS / n;
    const halfW = width / 2 / zoom;
    const halfH = height / 2 / zoom;
    const t0 = Math.floor((camera.x - halfW) / n);
    const t1 = Math.floor((camera.x + halfW) / n);
    const r0 = Math.max(0, Math.floor((camera.y - halfH) / n));
    const r1 = Math.min(down - 1, Math.floor((camera.y + halfH) / n));
    const todo: { tx: number; ty: number; d: number }[] = [];
    for (let tx = t0; tx <= t1; tx++) {
      for (let ty = r0; ty <= r1; ty++) {
        const dx = (tx + 0.5) * n - camera.x;
        const dy = (ty + 0.5) * n - camera.y;
        todo.push({ tx, ty, d: dx * dx + dy * dy });
      }
    }
    todo.sort((a, b) => a.d - b.d);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.imageSmoothingEnabled = true;
    const size = n * zoom;
    let waiting = false;
    let budget = until - performance.now();
    for (const { tx, ty } of todo) {
      const wtx = wrapCol(tx * n) / n;
      const key = `${scale}/${wtx}/${ty}`;
      const deps = this.depsOf(wtx * n, ty * n, n, halls);
      let tile = this.tiles.get(key);
      const x = X(tx * n);
      const y = Y(ty * n);
      if (tile && !sameDeps(tile.deps, deps) && tile.sum === this.sumOf(wtx * n, ty * n, n, deps, halls)) {
        // Something changed in a country near, but elsewhere: the picture is good as it is.
        tile.deps = deps;
      }
      if (!tile || (tile.deps !== deps && !sameDeps(tile.deps, deps))) {
        if (!this.ready(wtx * n, ty * n, n)) {
          // The land here is still loading: no trees yet (they would move once it arrives).
          if (tile?.canvas) {
            tile.used = frame;
            this.show(ctx, tile.canvas, 0, 0, TILE, x, y, size, alpha);
          }
          continue;
        }
        let fresh: TreeTile | null = null;
        if (budget > 0 && !this.asked.has(key)) {
          const started = performance.now();
          fresh = this.paint(key, scale, wtx, ty, deps, halls, tile);
          budget -= performance.now() - started;
        }
        if (fresh) this.tiles.set(key, (tile = fresh));
        else {
          // No time left for it in this frame, or the worker is still at it: what there is shows meanwhile.
          waiting = true;
          if (!tile) {
            this.standIn(ctx, scale, wtx, ty, x, y, size, frame, alpha);
            continue;
          }
        }
      }
      tile.used = frame;
      if (tile.canvas) this.show(ctx, tile.canvas, 0, 0, TILE, x, y, size, alpha);
    }
    ctx.restore();
    // Those just off the screen next, one a frame, so that they are there by the time the map moves on to them.
    if (!waiting && this.gpu) this.askAhead(scale, n, t0 - 1, t1 + 1, r0 - 1, r1 + 1, halls);
    this.evict(frame);
    return waiting;
  }

  /** Forgets every picture, for when the trees themselves change. */
  clear(): void {
    for (const tile of this.tiles.values()) if (tile.canvas) this.drop(tile.canvas);
    this.tiles.clear();
    this.asked.clear();
    for (const { bitmap } of this.painted) closePicture(bitmap);
    this.painted = [];
    this.age++;
  }

  /** True when the land under a picture (and the cell around it) is loaded in full detail. */
  private ready(col0: number, row0: number, n: number): boolean {
    const { land } = this;
    const top = Math.max(0, row0 - 1);
    const bottom = Math.min(GRID_ROWS - 1, row0 + n);
    return land.isDetailed(col0 - 1, top) && land.isDetailed(col0 + n, top) && land.isDetailed(col0 - 1, bottom) && land.isDetailed(col0 + n, bottom);
  }

  /**
   * What the trees of a picture (with the cell around it) depend on: the halls
   * whose square reaches into it, and the chunks of road past a border that do.
   */
  private depsOf(col0: number, row0: number, n: number, halls: ForestHall[]): unknown[] {
    const deps: unknown[] = [];
    const mid = n / 2;
    // Trees felled past a border, where its people walk, count too.
    const reach = mid + WAY_R + 2;
    // A picture with the cell around it is never wider than a chunk of road, so it lies on at most four of them.
    const top = Math.max(0, row0 - 1);
    const bottom = Math.min(GRID_ROWS - 1, row0 + n);
    const corners = [chunkId(col0 - 1, top), chunkId(col0 + n, top), chunkId(col0 - 1, bottom), chunkId(col0 + n, bottom)];
    const ids = corners.filter((id, k) => corners.indexOf(id) === k);
    for (const hall of halls) {
      let near = Math.abs(wrapDx(hall.col - (col0 + mid))) <= reach && Math.abs(hall.row - (row0 + mid)) <= reach;
      if (near) deps.push(hall.key, hall.col, hall.row, hall.zones, hall.felled, hall.mined ?? null, hall.grove ?? null, hall.cut ?? null);
      const ways = hall.ways;
      if (!ways) continue;
      for (const id of ids) {
        const chunk = ways.get(id);
        if (!chunk) continue;
        if (!near) deps.push(hall.key);
        near = true;
        deps.push(id, chunk);
      }
    }
    return deps;
  }

  /**
   * Checksum of what the countries near change on the cells of a picture (and
   * the cell around it): all that `visit` asks of them. A tree felled makes a
   * new list of the felled for its whole country; by this only the picture it
   * stood in is painted again, not every one round the town. In whichever
   * order the halls come (nearest to the camera first), it is the same.
   */
  private sumOf(col0: number, row0: number, n: number, deps: unknown[], halls: ForestHall[]): number {
    let sum = 0;
    const top = Math.max(0, row0 - 1);
    const bottom = Math.min(GRID_ROWS - 1, row0 + n);
    for (const hall of halls) {
      if (!deps.includes(hall.key)) continue;
      const { zones, felled, mined, cut, grove, ways } = hall;
      const mask = treeMask(zones);
      let h = 0x811c9dc5;
      const mix = (v: number) => {
        h = Math.imul(h ^ v, 0x01000193);
      };
      mix(hall.col);
      mix(hall.row);
      mix(hall.fell === undefined ? 0 : 1);
      const west = wrapDx(col0 - 1 - hall.col);
      for (let r = top; r <= bottom; r++) {
        const dr = r - hall.row;
        for (let k = 0; k < n + 2; k++) {
          const dc = west + k;
          const way = ways ? wayAtCell(ways, wrapCol(col0 - 1 + k), r) : 0;
          if (way) {
            mix(r * n + k);
            mix(way);
          }
          const g = reachIndex(dc, dr);
          if (g < 0) continue;
          const taken = (felled?.[g] ?? 0) + 256 * (mined?.[g] ?? 0) + 65536 * (cut?.[g] ?? 0);
          if (taken) {
            mix(g);
            mix(taken);
          }
          if (Math.abs(dc) > R || Math.abs(dr) > R) continue;
          const i = (dr + R) * ZONE_SIDE + dc + R;
          const kind = zones ? zones[i] : 0;
          if (kind) {
            mix(i);
            mix(1 + (keepsTrees(mask, i) ? 2 : 0) + (openGround(kind) ? 4 : 0));
          }
          if (grove?.wood[i]) {
            mix(i);
            mix(grove.wood[i] + 8 * Math.round(grove.growth[i] * 4096));
          }
        }
      }
      sum = (sum + h) | 0;
    }
    return sum;
  }

  /** Has the worker paint a picture missing on the edge of a stretch of them, if there is room to keep it. */
  private askAhead(scale: number, n: number, t0: number, t1: number, r0: number, r1: number, halls: ForestHall[]): void {
    if (this.asked.size || (t1 - t0 + 1) * (r1 - r0 + 1) > MAX_TILES) return;
    for (let ty = Math.max(0, r0); ty <= Math.min(GRID_ROWS / n - 1, r1); ty++) {
      const whole = ty === r0 || ty === r1;
      for (let tx = t0; tx <= t1; tx += whole ? 1 : t1 - t0) {
        const wtx = wrapCol(tx * n) / n;
        const key = `${scale}/${wtx}/${ty}`;
        if (this.tiles.has(key) || !this.ready(wtx * n, ty * n, n)) continue;
        const tile = this.paint(key, scale, wtx, ty, this.depsOf(wtx * n, ty * n, n, halls), halls);
        if (tile) this.tiles.set(key, tile);
        return;
      }
    }
  }

  /** Paints a picture; null where the worker does it, to be there in a frame or two (see takePainted). */
  private paint(key: string, scale: number, wtx: number, ty: number, deps: unknown[], halls: ForestHall[], old?: TreeTile): TreeTile | null {
    const n = TILE / scale;
    const list = new TreeList();
    this.visit(wtx * n, ty * n, n, deps, halls, list, scale, true);
    const tile: TreeTile = { canvas: old?.canvas ?? null, deps, sum: this.sumOf(wtx * n, ty * n, n, deps, halls), used: 0 };
    if (list.empty) {
      if (tile.canvas) this.drop(tile.canvas);
      tile.canvas = null;
      return tile;
    }
    if (this.gpu) {
      const { age } = this;
      const asked = askPicture(list.list, TILE, (bitmap) => {
        if (age !== this.age) {
          if (bitmap) closePicture(bitmap);
        } else if (bitmap) this.painted.push({ key, tile, bitmap });
        else this.asked.delete(key);
      });
      if (asked) {
        this.asked.add(key);
        return null;
      }
    }
    tile.canvas ??= this.blank();
    const on = 'at' in tile.canvas ? (this.easel ??= document.createElement('canvas')) : tile.canvas;
    if (on.width !== TILE || on.height !== TILE) {
      on.width = TILE;
      on.height = TILE;
    }
    const ctx = on.getContext('2d', 'at' in tile.canvas ? EASEL : {})!;
    ctx.clearRect(0, 0, TILE, TILE);
    const painter = new TreePainter();
    paintList(list.list, painter);
    painter.fill(ctx);
    if ('at' in tile.canvas) this.pages!.put(tile.canvas.at, on);
    return tile;
  }

  /** A picture to paint on: one no longer needed, or a new one. */
  private blank(): Picture {
    return this.pages ? { at: this.pages.take() } : (this.spare.pop() ?? document.createElement('canvas'));
  }

  /** Puts the pictures the worker has painted on the graphics chip, at least one, until `until`: the rest wait for the next frame. */
  private takePainted(frame: number, until: number): void {
    let done = 0;
    for (const { key, tile, bitmap } of this.painted) {
      if (done && performance.now() > until) break;
      done++;
      this.asked.delete(key);
      const picture = this.tiles.get(key)?.canvas ?? this.blank();
      if ('at' in picture) this.pages!.put(picture.at, bitmap);
      closePicture(bitmap);
      this.tiles.set(key, { ...tile, canvas: picture, used: frame });
    }
    this.painted.splice(0, done);
  }

  /**
   * Whether the land under n × n cells from (col0, row0) is loaded, and what
   * its trees depend on (see depsOf): for the 3D trees (see world3d.ts).
   */
  square(col0: number, row0: number, n: number, halls: ForestHall[]): unknown[] | null {
    return this.ready(col0, row0, n) ? this.depsOf(col0, row0, n, halls) : null;
  }

  /** Lists the trees, wild wheat and boulders on n × n cells from (col0, row0) to `sink`, in cells from (col0, row0). */
  list(col0: number, row0: number, n: number, deps: unknown[], halls: ForestHall[], sink: ForestSink): void {
    this.visit(col0, row0, n, deps, halls, sink, 1, false);
  }

  /**
   * Hands every tree, tuft of wild wheat and boulder on n × n cells from
   * (col0, row0) to `painter`, `scale` units a cell from that corner; with
   * `edge` those on the cells just round them too (a picture's trees reach
   * over its edge).
   */
  private visit(col0: number, row0: number, n: number, deps: unknown[], halls: ForestHall[], painter: ForestSink, scale: number, edge: boolean): void {
    const { land, trees, rocks: rockList } = this;
    const near = halls.filter((h) => deps.includes(h.key));
    const masks = near.map((h) => treeMask(h.zones));
    const e = edge ? 1 : 0;
    for (let r = Math.max(0, row0 - e); r <= Math.min(GRID_ROWS - 1, row0 + n - 1 + e); r++) {
      for (let c = col0 - e; c <= col0 + n - 1 + e; c++) {
        const col = wrapCol(c);
        const byte = land.byte(col, r);
        if (byte % CODES === 0) continue;
        const grown = treeCount(col, r, byte);
        const wild = wildWheat(col, r, byte, grown);
        const rocks = rockCount(col, r, byte, grown);
        if (!grown && !wild && !rocks && !this.plantedNear(near, col, r)) continue;
        let count = grown;
        /** Tufts of wild wheat left: each country's gatherers take them from its own count (see wildLeft). */
        let tufts = wild ? wildSeeds(col, r, grown) : 0;
        const seeds = tufts;
        /** Boulders left: likewise, from each country's count of those it mined. */
        let stones = rocks;
        let zoned = false;
        let inside = false;
        /** A tree the country's foresters planted there: its wood and how far it has grown. */
        let plantedWood = 0;
        let plantedGrowth = 0;
        /** Saplings taken from the trees there (see grove.ts): thirds of their crowns cut off, from the first tree on. */
        let cutN = 0;
        for (let k = 0; k < near.length; k++) {
          const hall = near[k];
          const dc = wrapDx(col - hall.col);
          const dr = r - hall.row;
          if (Math.abs(dc) > R || Math.abs(dr) > R || dc * dc + dr * dr > TERRITORY_R2) continue;
          const i = (dr + R) * ZONE_SIDE + dc + R;
          count = standing(grown, dc, dr, keepsTrees(masks[k], i), hall.felled ? hall.felled[i] : 0);
          tufts = wildLeft(seeds, grown, hall.felled ? hall.felled[i] : 0);
          // Wild wheat goes where a country marks anything, and under its town hall; boulders too, (but not where only road or homes are planned) and off the ground cleared round it.
          zoned = (Math.abs(dc) <= 1 && Math.abs(dr) <= 1) || (hall.zones !== null && hall.zones[i] !== 0);
          stones = rocksLeft(rocks, dc, dr, hall.zones !== null && !openGround(hall.zones[i]), hall.mined ? hall.mined[i] : 0);
          cutN = hall.cut ? hall.cut[i] : 0;
          if (hall.grove?.wood[i] && !(hall.zones !== null && !openGround(hall.zones[i]))) {
            plantedWood = hall.grove.wood[i];
            plantedGrowth = hall.grove.growth[i];
          }
          // The ground of a town in ruins is nobody's: other countries lay road over it and gather there.
          inside = hall.fell === undefined;
          break;
        }
        // Past every border: road there of any country, with the trees and boulders its builders have not cleared yet, and trees felled and boulders mined there by any country's gatherers.
        let way = 0;
        for (let k = 0; !inside && k < near.length; k++) {
          const hall = near[k];
          const v = wayAtCell(hall.ways, col, r);
          if (v) {
            way = Math.max(way, v);
            zoned = true;
            // A tree planted by foresters of a country that died out goes as the road is laid.
            if (isWayRoad(v)) plantedWood = 0;
            continue;
          }
          if (!hall.felled && !hall.mined && !hall.cut) continue;
          const g = reachIndex(wrapDx(col - hall.col), r - hall.row);
          if (g < 0) continue;
          if (hall.cut) cutN = Math.max(cutN, hall.cut[g] ?? 0);
          if (hall.felled) {
            count = Math.min(count, Math.max(0, grown - (hall.felled[g] ?? 0)));
            tufts = Math.min(tufts, wildLeft(seeds, grown, hall.felled[g] ?? 0));
          }
          if (hall.mined) stones = Math.min(stones, Math.max(0, rocks - (hall.mined[g] ?? 0)));
        }
        if (way) {
          const load = wayLoad(way, count, stones);
          count = Math.min(count, load.trees);
          stones = load.rocks;
        }
        if (wild && !zoned) {
          // Gathered tufts go from the last drawn, the same for everyone.
          const potato = wildPotato(col, r);
          for (const [u, v] of wheatTufts(col, r).slice(0, tufts)) {
            if (potato) painter.potato((c - col0 + u) * scale, (r - row0 + v) * scale, 0.17 * scale, (u + v) * 7);
            else painter.wheat((c - col0 + u) * scale, (r - row0 + v) * scale, 0.13 * scale, (u + v) * 7);
          }
        }
        if (stones > 0) {
          // Mined boulders go from the last drawn, the same for everyone.
          const k = rocksOn(col, r, byte, rocks, grown, stones, rockList);
          for (let j = 0; j < k; j++) {
            const rock = rockList[j];
            painter.rock(rock, (c - col0 + rock.x) * scale, (r - row0 + rock.y) * scale, rock.r * scale, rock.sand);
          }
        }
        if (plantedWood) {
          // A planted tree stands in the middle of its cell, as big as it has grown.
          const kind = treeOfWood(plantedWood, byte % CODES === 3);
          const h = hash(col, r, 401);
          const [, hi] = SIZES[kind];
          const t = this.plantedTree;
          t.x = 0.5 + ((h & 255) / 255 - 0.5) * 0.12;
          t.y = 0.5 + (((h >>> 8) & 255) / 255 - 0.5) * 0.12;
          t.r = hi * 1.1 * sizeOf(plantedGrowth);
          t.kind = kind;
          t.shade = (h >>> 16) % 3;
          t.turn = unit(hash(col, r, 409)) * Math.PI * 2;
          painter.add(t, (c - col0 + t.x) * scale, (r - row0 + t.y) * scale, t.r * scale);
        }
        if (!count) continue;
        const k = treesOn(col, r, byte, grown, count, trees);
        for (let j = 0; j < k; j++) {
          const t = trees[j];
          const cut = cutN ? cutMask(col, r, j, thirdsCut(cutN, j, k)) : 0;
          painter.add(t, (c - col0 + t.x) * scale, (r - row0 + t.y) * scale, t.r * scale, cut);
        }
      }
    }
  }

  /** While a picture is being painted, one at the next scale up or down stands in for it, if there is one. */
  private standIn(ctx: CanvasRenderingContext2D, scale: number, wtx: number, ty: number, x: number, y: number, size: number, frame: number, alpha: number): void {
    // Finer pictures: four of them cover this one.
    if (scale < MAX_SCALE) {
      const half = size / 2;
      for (let j = 0; j < 2; j++) {
        for (let i = 0; i < 2; i++) {
          const tile = this.tiles.get(`${scale * 2}/${wtx * 2 + i}/${ty * 2 + j}`);
          if (!tile) continue;
          tile.used = frame;
          if (tile.canvas) this.show(ctx, tile.canvas, 0, 0, TILE, x + i * half, y + j * half, half, alpha);
        }
      }
    }
    // A coarser one: this picture is a quarter of it.
    if (scale > MIN_SCALE) {
      const tile = this.tiles.get(`${scale / 2}/${Math.floor(wtx / 2)}/${Math.floor(ty / 2)}`);
      if (tile) {
        tile.used = frame;
        const q = TILE / 2;
        if (tile.canvas) this.show(ctx, tile.canvas, (wtx % 2) * q, (ty % 2) * q, q, x, y, size, alpha);
      }
    }
  }

  /**
   * Keeps a picture no longer needed for the next one, or else lets its
   * memory go at once: Safari on iPhone frees a dropped canvas's memory only
   * much later and, past its limit, freezes or stops drawing.
   */
  private drop(canvas: Picture): void {
    if ('at' in canvas) {
      this.pages!.give(canvas.at);
      return;
    }
    if (this.spare.length < 16) {
      this.spare.push(canvas);
      return;
    }
    canvas.width = 0;
    canvas.height = 0;
  }

  private evict(frame: number): void {
    if (this.tiles.size <= MAX_TILES) return;
    const old = [...this.tiles].filter(([, t]) => t.used < frame).sort((a, b) => a[1].used - b[1].used);
    for (const [key, tile] of old.slice(0, this.tiles.size - MAX_TILES)) {
      this.tiles.delete(key);
      if (tile.canvas) this.drop(tile.canvas);
    }
  }
}

function sameDeps(a: unknown[], b: unknown[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Colour of the shade woods cast on the land seen from afar, by biome code (RGB 0–255). */
export const WOOD_TINTS: [number, number, number][] = [0, 1, 2, 3, 4, 5, 6].map((code) => {
  const biome = code > 3 ? code - 3 : code;
  return biome === 3 ? [62, 104, 84] : biome === 2 ? [84, 132, 62] : [52, 110, 46];
});
/** How strongly a fully wooded cell is shaded. */
export const WOOD_SHADE = 0.38;
