// The pictures of the guide (see guide.ts): little pieces of the map, painted
// by the very functions the map itself is painted by, so that whatever looks
// one way there looks the same here, now and after it changes. Nothing is
// loaded for them: each is painted once, when its page is opened.

import {
  type CellSpot,
  CORNER_NE,
  CORNER_NW,
  CORNER_SE,
  CORNER_SW,
  css,
  drawArea,
  drawLandSquare,
  drawBadges,
  drawFarms,
  drawFelling,
  drawFertility,
  drawFields,
  drawGather,
  drawGroundSigns,
  drawHall,
  drawHealth,
  healthMarks,
  marksOn,
  drawHomes,
  drawHomeSites,
  drawItems,
  drawLinkArrows,
  TIE_COLOR,
  drawPeople,
  drawRoads,
  drawSawmills,
  drawSigns,
  drawStores,
  drawStoreyMarks,
  drawStoreyShadows,
  drawWorkshops,
  drawZone,
  EDGE_E,
  EDGE_N,
  EDGE_S,
  EDGE_W,
  type FieldSpot,
  type HomeSpot,
  linkArrows,
  type PersonSpot,
  type RegionSpot,
  roadJoins,
  type SignSpot,
  SOWN,
  thingShade,
  TILLED,
  TO_SOW,
  type WorkshopSpot,
} from './art';
import { BAR_OVER, drawAnimalMark, drawFeeder, drawPastures, paintAnimal, paintPack, type PastureSide } from './animal-art';
import { CELL_PARTS, TERRITORY_RADIUS } from './config';
import { itemSpot } from './items';
import type { TroubleSign } from './market';
import { drawNight, nightColor } from './night';
import type { Oven } from './ovens';
import { drawOvenFire, drawSmelting } from './oven-art';
import { PALETTE } from './palette';
import { PERSON_RADIUS } from './people';
import { ROCK_CORNERS } from './rocks';
import { TreePainter } from './tree-painter';
import type { TreeKind } from './trees';
import { UNEMPLOYED } from './work';
import { CORE_SIDE } from './cells';

/** A picture: how many cells of the map it is across (two thirds as many down), and what is there. */
export interface Scene {
  across: number;
  paint(p: Pen): void;
}
/** How many times as wide as high the pictures are. */
export const PICTURE_SHAPE = 3 / 2;

type Rgb = readonly [number, number, number];
type Cells = readonly (readonly [number, number])[];
/** The colours of the guide's own country, and of its neighbour. */
const BLUE: [number, number, number] = [0.18, 0.45, 0.84];
const GOLD: [number, number, number] = [0.96, 0.8, 0.25];
export const RED: [number, number, number] = [0.75, 0.16, 0.2];
export const PINK: [number, number, number] = [0.95, 0.65, 0.6];

/** The cells of a rectangle, `w` by `h` from (x, y). */
export const box = (x: number, y: number, w: number, h: number): [number, number][] =>
  Array.from({ length: w * h }, (_, k) => [x + (k % w), y + Math.floor(k / w)]);
/** The middle cell of a hall's square, whose places for things begin at (0, 0) (see itemSpot). */
const MIDDLE = TERRITORY_RADIUS * CORE_SIDE + TERRITORY_RADIUS;
/** A little different from place to place, the same every time. */
const vary = (x: number, y: number) => Math.abs(Math.sin(x * 12.9 + y * 78.2) * 43758.5) % 1;

/** Paints things of the map at places given in cells from the picture's north-west corner. */
export class Pen {
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    /** The picture's size and a cell's, in device pixels. */
    private readonly width: number,
    private readonly height: number,
    private readonly u: number,
    private readonly scale: number,
  ) {}

  private spots(cells: Cells): CellSpot[] {
    return cells.map(([x, y]) => ({ x: x * this.u, y: y * this.u, col: x, row: y }));
  }

  /** Cells with the sides where the area they make up ends. */
  private region(cells: Cells): RegionSpot[] {
    const all = new Set(cells.map(([x, y]) => `${x},${y}`));
    return this.spots(cells).map((c) => {
      const out = (dx: number, dy: number) => !all.has(`${c.col + dx},${c.row + dy}`);
      const [n, e, s, w] = [out(0, -1), out(1, 0), out(0, 1), out(-1, 0)];
      const edges =
        (n ? EDGE_N : 0) | (e ? EDGE_E : 0) | (s ? EDGE_S : 0) | (w ? EDGE_W : 0) |
        (!n && !e && out(1, -1) ? CORNER_NE : 0) | (!s && !e && out(1, 1) ? CORNER_SE : 0) | (!s && !w && out(-1, 1) ? CORNER_SW : 0) | (!n && !w && out(-1, -1) ? CORNER_NW : 0);
      return { ...c, edges };
    });
  }

  /** The land all over, with the map's faint lines between cells; `sea` from that row down is water. */
  land(kind: 'grass' | 'desert' | 'tundra' = 'grass', sea = Infinity): void {
    const { ctx, u, width, height } = this;
    ctx.fillStyle = css(PALETTE[kind]);
    ctx.fillRect(0, 0, width, height);
    if (sea < Infinity) this.patch('sea', 0, sea, width / u, height / u);
    const lines = (step: number, dark: number) => {
      ctx.beginPath();
      for (let x = step; x < width; x += step) ctx.moveTo(x, 0), ctx.lineTo(x, height);
      for (let y = step; y < height; y += step) ctx.moveTo(0, y), ctx.lineTo(width, y);
      ctx.lineWidth = this.scale;
      ctx.strokeStyle = `rgba(0, 0, 0, ${dark})`;
      ctx.stroke();
    };
    if (u < 8 * this.scale) return;
    lines(u, 0.1);
    if (u >= 40 * this.scale) lines(u / CELL_PARTS, 0.03);
  }

  /** A piece of other land. */
  patch(kind: 'grass' | 'desert' | 'tundra' | 'sea', x: number, y: number, w: number, h: number): void {
    this.ctx.fillStyle = css(PALETTE[kind]);
    this.ctx.fillRect(x * this.u, y * this.u, w * this.u, h * this.u);
  }

  /** Trees, each [x, y] or [x, y, thirds of its crown cut off (bits)]; `size`: how far grown. */
  trees(kind: TreeKind, list: readonly (readonly [number, number, number?])[], size = 1): void {
    const painter = new TreePainter();
    for (const [x, y, cut] of list) {
      const v = vary(x, y);
      const r = (0.27 + 0.05 * v) * size;
      painter.add({ x, y, r, kind, shade: Math.floor(v * 3) % 3, turn: v * 6 }, x * this.u, y * this.u, r * this.u, cut ?? 0);
    }
    painter.fill(this.ctx);
  }

  /** Trees all over the cells of a rectangle, three a cell. */
  wood(kind: TreeKind, x: number, y: number, w: number, h: number): void {
    this.trees(kind, box(x, y, w, h).flatMap(([c, r]) => ([[0.28, 0.3], [0.74, 0.42], [0.42, 0.78]] as const).map(([dx, dy]) => [c + dx + 0.08 * vary(c, r), r + dy] as const)));
  }

  /** Boulders, grey or of sandstone. */
  rocks(list: Cells, sand = false): void {
    const painter = new TreePainter();
    for (const [x, y] of list) {
      const v = vary(x, y);
      const r = 0.13 + 0.05 * v;
      const corners = Array.from({ length: ROCK_CORNERS }, (_, k) => 0.76 + 0.24 * vary(x + k, y));
      painter.rock({ x, y, r, turn: v * 6, corners, sand }, x * this.u, y * this.u, r * this.u, sand);
    }
    painter.fill(this.ctx);
  }

  /** Tufts of wild wheat. */
  wildWheat(list: Cells): void {
    const painter = new TreePainter();
    for (const [x, y] of list) painter.wheat(x * this.u, y * this.u, 0.15 * this.u, vary(x, y) * 6);
    painter.fill(this.ctx);
  }

  /** The border of a hall's territory, (x, y) its middle, `r` cells round it. */
  border(x: number, y: number, r: number, outer: Rgb = BLUE, inner: Rgb = GOLD): void {
    const { ctx, u, scale } = this;
    const mine = (dx: number, dy: number) => dx * dx + dy * dy <= r * r + r;
    const thick = 2 * scale;
    for (const [color, at] of [[inner, thick], [outer, 0]] as const) {
      ctx.fillStyle = css(color as [number, number, number]);
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (!mine(dx, dy)) continue;
          const [px, py] = [(x + dx - 0.5) * u, (y + dy - 0.5) * u];
          if (!mine(dx, dy - 1)) ctx.fillRect(px, py + at, u, thick);
          if (!mine(dx, dy + 1)) ctx.fillRect(px, py + u - at - thick, u, thick);
          if (!mine(dx - 1, dy)) ctx.fillRect(px + at, py, thick, u);
          if (!mine(dx + 1, dy)) ctx.fillRect(px + u - at - thick, py, thick, u);
        }
      }
    }
  }

  hall(x: number, y: number, open = false, outer = BLUE, inner = GOLD): void {
    drawHall(this.ctx, x * this.u, y * this.u, this.u, outer, inner, 1, 0, open);
  }

  zone(kind: 1 | 2, cells: Cells): void {
    drawZone(this.ctx, kind, this.region(cells), [], this.u, this.scale);
  }

  homes(list: readonly (Pick<HomeSpot, 'x' | 'y' | 'w' | 'h'> & Partial<HomeSpot>)[], open = false): void {
    const homes = list.map((h) => ({ biome: 1, wood: 1, seed: Math.floor(vary(h.x, h.y) * 997), ...h, x: h.x * this.u, y: h.y * this.u }));
    drawStoreyShadows(this.ctx, homes, this.u, this.scale, open);
    drawHomes(this.ctx, homes, this.u, this.scale, open);
    drawStoreyMarks(this.ctx, homes, this.u, this.scale, open);
  }

  homeSite(x: number, y: number, w: number, h: number, progress: number): void {
    drawHomeSites(this.ctx, [{ x: x * this.u, y: y * this.u, w, h, progress }], this.u, this.scale);
  }

  /** Road already laid, and road only planned. */
  road(built: Cells, planned: Cells = []): void {
    const all = new Set([...built, ...planned].map(([x, y]) => `${x},${y}`));
    const spot = ([x, y]: readonly [number, number]) => ({ x: x * this.u, y: y * this.u, ...roadJoins((dx, dy) => all.has(`${x + dx},${y + dy}`), () => false) });
    drawRoads(this.ctx, built.map(spot), planned.map((c) => ({ ...spot(c), progress: 0 })), this.u, this.scale);
  }

  /** A warehouse, and what is kept there: per cell, kinds of things and how many. */
  store(cells: Cells, kept: readonly (readonly [number, number][])[] = []): void {
    drawStores(this.ctx, this.region(cells), this.u, this.scale, this.u >= 40 * this.scale ? 0.05 : 0);
    kept.forEach((goods, n) => this.piles(cells[n][0], cells[n][1], goods));
  }

  /** Things in the piles of a warehouse's cell. */
  private piles(x: number, y: number, goods: readonly [number, number][]): void {
    const kinds = goods.flatMap(([kind, n]) => new Array<number>(n).fill(kind));
    drawItems(this.ctx, [], kinds.map((kind, k) => ({ x: (x + itemSpot(MIDDLE, k)[0]) * this.u, y: (y + itemSpot(MIDDLE, k)[1]) * this.u, kind, angle: 0, pile: k % 3 })), this.u, this.scale);
  }

  /** Things lying about, turned any way. */
  things(list: readonly (readonly [kind: number, x: number, y: number])[], size = 1): void {
    drawItems(this.ctx, [], list.map(([kind, x, y]) => ({ kind, x: x * this.u, y: y * this.u, angle: vary(x, y) * 6, size })), this.u, this.scale);
  }

  /** Things on light plates of a cell each, with arrows between: what is made of what. */
  chain(x: number, y: number, rows: readonly (readonly number[])[], step = 2): void {
    const { ctx, u, scale } = this;
    rows.forEach((row, r) => {
      row.forEach((kind, k) => {
        const [cx, cy] = [x + k * step, y + r * 1.25];
        this.plate(cx, cy, kind);
        if (k) {
          const [from, to] = [(cx - step + 0.62) * u, (cx - 0.62) * u];
          drawLinkArrows(ctx, linkArrows(from, cy * u, (from + to) / 2, cy * u, to, cy * u, 1.25 * scale), 1.25 * scale, '#8a5a3c');
        }
      });
    });
  }

  /** A thing by itself in the middle (x, y) of a light plate a cell across. */
  plate(x: number, y: number, kind: number, size = 1): void {
    const { ctx, u, scale } = this;
    ctx.beginPath();
    ctx.roundRect((x - size / 2) * u, (y - size / 2) * u, size * u, size * u, 0.16 * size * u);
    ctx.fillStyle = 'rgba(255, 252, 240, 0.9)';
    ctx.fill();
    ctx.lineWidth = 1.5 * scale;
    ctx.strokeStyle = 'rgba(24, 50, 74, 0.14)';
    ctx.stroke();
    this.alone(kind, x, y, 2.1 * size);
  }

  /** One thing upright with its middle at (x, y). */
  private alone(kind: number, x: number, y: number, size: number): void {
    drawItems(this.ctx, [], [{ kind, x: x * this.u, y: y * this.u, angle: -thingShade(kind).turn, size }], this.u, this.scale);
  }

  farm(x: number, y: number, w: number, h: number, more: { material?: number; door?: number } = {}): void {
    drawFarms(this.ctx, [{ x: x * this.u, y: y * this.u, w, h, progress: -1, door: 2, ...more }], this.u, this.scale, false);
  }

  sawmill(x: number, y: number, w: number, h: number, material = 0): void {
    drawSawmills(this.ctx, [{ x: x * this.u, y: y * this.u, w, h, door: 2, progress: -1, material }], this.u, this.scale, false);
  }

  /** A mill, a bakery, a pier, barracks, a mine or a smithy; `ovens`: with its roof off, what is built in it. */
  workshop(kind: WorkshopSpot['kind'], x: number, y: number, w: number, h: number, more: Partial<Omit<WorkshopSpot, 'ovens'>> = {}, ovens?: readonly Oven[]): void {
    const at = { x: x * this.u, y: y * this.u };
    const bakery = { dc: 0, dr: 0, w, h, door: 2, kind };
    const what = kind === 'mill' ? 'millstones' : kind === 'barracks' ? 'bunk' : kind === 'smithy' ? 'smelter' : 'oven';
    drawWorkshops(this.ctx, [{ ...at, kind, w, h, door: 2, progress: -1, open: !!ovens, ovens: ovens?.map((oven) => ({ ...at, bakery, oven, progress: 1, stones: [], what })), ...more }], this.u, this.scale, false);
    if (kind === 'bakery') for (const oven of ovens ?? []) drawOvenFire(this.ctx, { ...at, bakery }, oven, this.u, 0.9);
    if (kind === 'smithy') for (const oven of ovens ?? []) drawSmelting(this.ctx, { ...at, bakery }, oven, this.u, 4);
  }

  /** Beds of a farm. */
  beds(cells: Cells, stage: 'dug' | 'sown' | 'growing' | 'ripe', potato = false): void {
    const fields = this.spots(cells).map(
      ({ x, y }): FieldSpot => ({ x, y, stage: stage === 'dug' ? TILLED : stage === 'sown' ? TO_SOW : SOWN, progress: 0, growth: stage === 'ripe' ? 1 : 0.5, plants: 9, units: stage === 'ripe' ? 18 : 0, potato }),
    );
    drawFields(this.ctx, fields, this.u, this.scale);
  }

  /** How many sheaves beds would give, as shown while they are marked: `value` 1 on ordinary land. */
  yields(list: readonly (readonly [x: number, y: number, sheaves: number, value: number])[]): void {
    drawFertility(this.ctx, list.map(([x, y, sheaves, value]) => ({ x: x * this.u, y: y * this.u, sheaves, value })), this.u, 1.6 * this.scale);
  }

  /** Cells marked to gather from. */
  marked(cells: Cells): void {
    drawGather(this.ctx, this.region(cells), this.u, this.scale);
  }

  /** The bar over a tree or a boulder being worked at. */
  bar(x: number, y: number, share: number, stone = false): void {
    drawFelling(this.ctx, x * this.u, y * this.u, this.u, this.scale, share, stone);
  }

  /** The work zone of a building. */
  zoneOf(cells: Cells, x: number, y: number, w: number, h: number, color: string): void {
    drawArea(this.ctx, this.spots(cells), { x: x * this.u, y: y * this.u, w, h }, this.u, this.scale, color);
  }

  /** The land an office of the border gives a city (`on`), or would. */
  officeLand(adds: Cells, on: boolean): void {
    drawLandSquare(this.ctx, { cells: adds.map(([x, y]) => ({ col: x, row: y })), taken: [], on }, this.u, this.scale, (c) => c * this.u, (r) => r * this.u);
  }

  /** A farm's beds, outlined, with arrows from them to it. */
  tiedBeds(cells: Cells, x: number, y: number, w: number, h: number): void {
    drawArea(this.ctx, this.spots(cells), { x: x * this.u, y: y * this.u, w, h }, this.u, this.scale, TIE_COLOR, false, 0);
  }

  /** A pasture outside a farm: a rectangle fenced round, its gate in the south side; `feeder`: the cell one stands on. */
  pasture(x: number, y: number, w: number, h: number, feeder?: readonly [number, number]): void {
    const spots = box(x, y, w, h).map(([c, r]) => {
      const side = (out: boolean, gate = false): PastureSide => (out ? (gate ? 'gate' : 'fence') : '');
      const inside = (dx: number, dy: number) => (c + dx >= x && c + dx < x + w && r + dy >= y && r + dy < y + h ? 'pasture' : '') as 'pasture' | '';
      return {
        x: c * this.u,
        y: r * this.u,
        feeder: feeder?.[0] === c && feeder[1] === r,
        planned: false,
        progress: -1,
        sides: [side(r === y), side(c === x + w - 1), side(r === y + h - 1, c === x + w - 1), side(c === x)],
        corners: [inside(1, -1), inside(1, 1), inside(-1, 1), inside(-1, -1)],
        material: 0,
      };
    });
    drawPastures(this.ctx, spots, this.u, this.scale);
  }

  feeder(x: number, y: number, goods: readonly [number, number][]): void {
    drawFeeder(this.ctx, x * this.u, y * this.u, this.u, this.scale);
    this.piles(x, y, goods);
  }

  /** Animals, the way they look (`turn`, radians) and how big they are. */
  animals(list: readonly (readonly [species: number, x: number, y: number, turn: number, size?: number])[], kin = 0): void {
    for (const [species, x, y, turn, size] of list) {
      this.ctx.save();
      this.ctx.translate(x * this.u, y * this.u);
      this.ctx.rotate(turn);
      paintAnimal(this.ctx, species, kin, size ?? 1, this.u);
      this.ctx.restore();
    }
  }

  /** The bar of health over an animal. */
  hurtAnimal(x: number, y: number, health: number): void {
    healthMarks(marksOn(this.ctx), { x: x * this.u, y: y * this.u, size: BAR_OVER / PERSON_RADIUS, alpha: 1, health }, PERSON_RADIUS * this.u, this.scale, 1);
    this.ctx.globalAlpha = 1;
  }

  /** What an animal carries on its back. */
  pack(x: number, y: number, kind: number, n: number): void {
    this.ctx.save();
    this.ctx.translate(x * this.u, y * this.u);
    paintPack(this.ctx, kind, n, this.u);
    this.ctx.restore();
  }

  /** The mark round an animal that was tapped. */
  picked(x: number, y: number): void {
    drawAnimalMark(this.ctx, x * this.u, y * this.u, 0.42 * this.u, this.scale, true);
  }

  /** People; what is left out: grown up, young, fed and well, with nothing in their hands. */
  people(list: readonly (Pick<PersonSpot, 'x' | 'y'> & Partial<PersonSpot>)[], flags = true): void {
    const people = list.map((p): PersonSpot => ({ job: UNEMPLOYED, load: 0, work: false, alpha: 1, bob: 0, size: 1, pale: 0, ...(flags ? { flag: [BLUE, GOLD] } : {}), ...p, x: p.x * this.u, y: p.y * this.u }));
    const r = PERSON_RADIUS * this.u;
    drawPeople(this.ctx, people, r, 0);
    drawHealth(this.ctx, people, r, this.scale);
  }

  /** What lies under the ground, as a survey shows it (0: water). */
  under(list: readonly (readonly [x: number, y: number, kind: number])[]): void {
    drawGroundSigns(this.ctx, list.map(([x, y, kind]) => ({ x: (x + 0.5) * this.u, y: (y + 0.5) * this.u, kind, bad: false })), this.u, this.scale);
  }

  /** A sign over a building. */
  sign(x: number, y: number, text: string, more: Partial<TroubleSign> = {}): void {
    drawBadges(this.ctx, [{ x: x * this.u, y: y * this.u, col: 0, row: 0, crew: null, sign: { text, thing: 0, people: false, yellow: false, ...more } }], 1.15 * this.scale, true);
  }

  /** The board of a trade warehouse. */
  board(x: number, y: number, offers: SignSpot['offers']): void {
    drawSigns(this.ctx, [{ x: x * this.u, y: y * this.u, col: 0, row: 0, offers }], 0.36 * this.u);
  }

  /** Little arrows from one place to another, as «Логістика» shows them. */
  arrows(x1: number, y1: number, x2: number, y2: number, color = '#2f7bd6'): void {
    const u = this.u;
    drawLinkArrows(this.ctx, linkArrows(x1 * u, y1 * u, ((x1 + x2) / 2) * u, ((y1 + y2) / 2) * u, x2 * u, y2 * u, 1.2 * this.scale), 1.2 * this.scale, color);
  }

  /** Night over all of it, with lights: [x, y, how far they reach]. */
  night(lamps: readonly (readonly [number, number, number])[]): void {
    const shade = nightColor(1);
    drawNight(this.ctx, { top: 0, width: this.width, height: this.height }, [shade, shade], lamps.map(([x, y, r]) => ({ x: x * this.u, y: y * this.u, r: r * this.u, light: 1 })));
  }
}

/** Paints a scene on a canvas `width` device pixels wide; `scale` of them to a CSS pixel. */
export function paintScene(canvas: HTMLCanvasElement, scene: Scene, width: number, scale: number): void {
  canvas.width = width;
  canvas.height = Math.round(width / PICTURE_SHAPE);
  const ctx = canvas.getContext('2d');
  if (ctx) scene.paint(new Pen(ctx, canvas.width, canvas.height, width / scene.across, scale));
}
