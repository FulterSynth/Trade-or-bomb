import {
  type FieldSpot,
  type ItemSpot,
  type Marks,
  type PersonSpot,
  type PlantSpot,
  type ThingSpot,
  PERSON_SHADE,
  PILE_SIZE,
  THING_SHADE,
  drawBodies,
  drawRank,
  drawItems,
  drawLoads,
  drawPlants,
  drawThings,
  flagMarks,
  healthMarks,
  sleepMarks,
  liftOf,
  personLook,
  personShade,
  plantLean,
  plantSpots,
  ringWidth,
  thingBlock,
  thingColor,
  thingShade,
} from './art';
import type { Point } from './buildings';
import { faint, type Gpu, packedCss } from './gpu';
import { isStone } from './items';
import { GENERAL, isLeader } from './work';
import { around, type Sprites } from './sprites';

// What a town is full of, as the graphics chip draws it: people, the dead,
// things lying about and plants on their beds, all of them in a command or
// two. The same look as art.ts gives them on the plain canvas (which paints
// the small pictures used here).

/** Marks (see art.ts) drawn by the chip. */
export const marksBy = (gpu: Gpu): Marks => ({
  rect: (x, y, w, h, color, alpha) => gpu.rect(x, y, w, h, faint(packedCss(color), alpha)),
  disc: (x, y, r, color, alpha) => gpu.disc(x, y, r, faint(packedCss(color), alpha)),
});

const AT_ZERO: PersonSpot = { x: 0, y: 0, job: 0, load: 0, work: false, alpha: 1, bob: 0, size: 1, pale: 0 };

/** One's own shade on the ground. */
function shade(gpu: Gpu, p: PersonSpot, r: number, time: number, color: number): void {
  const s = r * p.size;
  gpu.disc(p.x, p.y + 0.35 * s, personShade(s, liftOf(p, s, time)), color);
}

/** People, in the order the plain canvas draws them (see drawPeople in art.ts): `r` the radius of a grown-up, `fade` how much of them shows. */
export function gpuPeople(gpu: Gpu, sprites: Sprites, people: readonly PersonSpot[], r: number, time: number, scale: number, fade: number): void {
  if (!people.length) return;
  const marks = marksBy(gpu);
  const line = ringWidth(r);
  const shadow = packedCss(PERSON_SHADE);
  const ring = (p: PersonSpot, alpha: number) => {
    const s = r * p.size;
    const look = personLook(p, r);
    gpu.ring(p.x, p.y - liftOf(p, s, time), s, line, faint(packedCss(look.ring), alpha), look.dash, look.gap);
  };
  const body = (p: PersonSpot, alpha: number) => {
    const s = r * p.size;
    gpu.disc(p.x, p.y - liftOf(p, s, time), s, faint(packedCss(personLook(p, r).body), alpha));
    if (!isLeader(p.job)) return;
    const size = Math.round(p.size * 16) / 16;
    const pale = Math.round(p.pale * 8) / 8;
    sprites.draw(`${p.job === GENERAL ? 'general' : 'boss'}/${pale}/${size}`, p.x, p.y - liftOf(p, s, time), r, () => around(s + 2), (ctx) => drawRank(ctx, p.job, 0, 0, size * r, pale), alpha);
  };
  const load = (p: PersonSpot, alpha: number) => {
    if (!p.load) return;
    const s = r * p.size;
    const size = Math.round(p.size * 16) / 16;
    sprites.draw(`load/${p.load}/${size}`, p.x, p.y - liftOf(p, s, time), r, () => around(3 * s + 3), (ctx) => drawLoads(ctx, [{ ...AT_ZERO, load: p.load, size }], r, 0), alpha);
  };
  const solid = people.filter((p) => p.alpha >= 1);
  if (solid.length) {
    gpu.setBlend('shade');
    for (const p of solid) shade(gpu, p, r, time, faint(shadow, fade));
    gpu.shadeDone(shadow);
    for (const p of solid) flagMarks(marks, p, r, time, fade);
    for (const p of solid) ring(p, fade);
    for (const p of solid) body(p, fade);
    for (const p of solid) load(p, fade);
  }
  for (const p of people) {
    if (p.alpha >= 1) continue;
    const alpha = fade * p.alpha;
    shade(gpu, p, r, time, faint(shadow, alpha));
    flagMarks(marks, p, r, time, alpha);
    ring(p, alpha);
    body(p, alpha);
    load(p, alpha);
  }
  for (const p of people) {
    healthMarks(marks, p, r, scale, fade);
    sleepMarks(marks, p, r, scale, fade);
  }
}

/** The dead where they lie. */
export function gpuBodies(sprites: Sprites, bodies: readonly Point[], r: number, fade: number): void {
  for (const [x, y] of bodies) sprites.draw('body', x, y, r, () => around(2 * r + 2), (ctx) => drawBodies(ctx, [[0, 0]], r), fade);
}

/** Things on the ground (see drawItems in art.ts), `u` device pixels a cell. */
export function gpuThings(gpu: Gpu, sprites: Sprites, cells: readonly ItemSpot[], things: readonly ThingSpot[], u: number, scale: number): void {
  if (u < 2 * scale) return;
  for (const it of cells) gpu.rect(...thingBlock(it, u), packedCss(thingColor(it.kind)));
  if (!things.length) return;
  const loose = things.filter((t) => t.pile === undefined);
  if (loose.length) {
    const color = packedCss(THING_SHADE);
    gpu.setBlend('shade');
    for (const it of loose) {
      const sz = (it.size ?? 1) * u;
      const s = thingShade(it.kind);
      gpu.oval(it.x + s.dx * sz, it.y + s.dy * sz, s.rx * sz, s.ry * sz, it.angle + s.turn, color);
    }
    gpu.shadeDone(color);
    loose.sort((a, b) => a.kind - b.kind);
    for (const it of loose) {
      const size = it.size ?? 1;
      const reach = () => around(0.2 * size * u + 3);
      const one = (part: 'all' | 'unlit' | 'light') => (ctx: CanvasRenderingContext2D) => drawThings(ctx, [{ x: 0, y: 0, kind: it.kind, angle: 0, size }], u, false, part);
      if (!isStone(it.kind)) {
        sprites.draw(`thing/${it.kind}/${size}`, it.x, it.y, u, reach, one('all'), 1, it.angle);
        continue;
      }
      // The light on top of a block stays to the north-west however it is turned.
      sprites.draw(`thing/${it.kind}/${size}`, it.x, it.y, u, reach, one('unlit'), 1, it.angle);
      const [dx, dy] = [-0.012 * size * u, -0.016 * size * u];
      sprites.draw(`light/${it.kind}/${size}`, it.x + dx, it.y + dy, u, reach, (ctx) => {
        ctx.translate(-dx, -dy);
        one('light')(ctx);
      }, 1, it.angle);
    }
  }
  // A pile is a picture of its own, by what lies in it: its things come one after another.
  for (let i = 0; i < things.length; i++) {
    if (things[i].pile === undefined) continue;
    const pile: ThingSpot[] = [things[i]];
    while (i + 1 < things.length && things[i + 1].pile === pile.length) pile.push(things[++i]);
    const { x, y, angle } = pile[0];
    sprites.draw(`pile/${pile.map((t) => `${t.kind}:${t.pile}`).join()}/${angle.toFixed(2)}/${pile[0].size ?? PILE_SIZE}`, x, y, u, () => around(0.3 * u + 3), (ctx) => drawItems(ctx, [], pile.map((t) => ({ ...t, x: 0, y: 0 })), u, scale));
  }
}

/** The plants on the beds (see drawPlants in art.ts), `u` device pixels a cell. */
export function gpuPlants(sprites: Sprites, fields: readonly FieldSpot[], u: number, scale: number): void {
  // From further away a bed is all one colour, painted with the town.
  if (u < 6 * scale) return;
  const close = u >= 14 * scale;
  for (const f of fields) {
    plantSpots(f).forEach(([px, py, k], n) => {
      const potato = f.potato === true;
      const way = !close ? 0 : potato ? n : plantLean(n);
      const spot = (): PlantSpot => ({ x: 0, y: 0, k, n, potato });
      sprites.draw(`plant/${potato ? 'p' : 'w'}${k}/${way}/${close}`, f.x + px * u, f.y + py * u, u, () => around(0.32 * u + 3), (ctx) => drawPlants(ctx, [spot()], u, scale));
    });
  }
}
