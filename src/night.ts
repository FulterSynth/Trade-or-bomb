// Night as it lies over the map (see daytime.ts for when it is night where): a
// dark blue shade over the land and its people, that lamps in the towns light
// up round them. It is soft all over, so it is put together on a small canvas
// and laid over the map enlarged.

import { DAWN, DUSK } from './daytime';
import type { Gpu, Surface, Tex } from './gpu';

/** A light: where (device pixels), how far it reaches, and how bright it is (0 to 1). */
export interface Lamp {
  x: number;
  y: number;
  r: number;
  light: number;
}

/** How much smaller than the map the night is put together. */
const SHRINK = 4;
/** How much of what is under it the darkest night hides: the player still has to see to play. */
const DEEPEST = 0.56;
/** How much of the night a lamp takes away, and how strong its own glow is. */
const CLEARS = 0.8;
const GLOWS = 0.3;
/** Pixels across the picture of a lamp's light. */
const GLOW = 64;

let layer: CanvasRenderingContext2D | null = null;
let glow: HTMLCanvasElement | null = null;

/** The shade: violet at dusk, deep blue at night. */
const AT_DUSK = [74, 48, 110] as const;
const AT_NIGHT = [14, 24, 66] as const;

/** The colour of the shade where it is `dark` (0 to 1). */
export function nightColor(dark: number): string {
  const mix = (k: number) => Math.round(AT_DUSK[k] + (AT_NIGHT[k] - AT_DUSK[k]) * dark);
  return `rgba(${mix(0)}, ${mix(1)}, ${mix(2)}, ${(DEEPEST * dark).toFixed(3)})`;
}

function glowPicture(): HTMLCanvasElement {
  if (glow) return glow;
  glow = document.createElement('canvas');
  glow.width = glow.height = GLOW;
  const ctx = glow.getContext('2d')!;
  const g = ctx.createRadialGradient(GLOW / 2, GLOW / 2, 0, GLOW / 2, GLOW / 2, GLOW / 2);
  g.addColorStop(0, 'rgba(255, 188, 96, 1)');
  g.addColorStop(0.35, 'rgba(255, 170, 78, 0.62)');
  g.addColorStop(0.7, 'rgba(255, 156, 66, 0.18)');
  g.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GLOW, GLOW);
  return glow;
}

/** Lays the night over a part of the map (device pixels, from its left edge), its shades evenly spaced from left to right. */
export function drawNight(ctx: CanvasRenderingContext2D, area: { top: number; width: number; height: number }, shades: string[], lamps: Lamp[]): void {
  const { top, width, height } = area;
  if (height <= 0) return;
  layer ??= document.createElement('canvas').getContext('2d');
  if (!layer) return;
  const w = Math.max(1, Math.ceil(width / SHRINK));
  const h = Math.max(1, Math.ceil(height / SHRINK));
  if (layer.canvas.width !== w || layer.canvas.height !== h) {
    layer.canvas.width = w;
    layer.canvas.height = h;
  }
  layer.setTransform(1, 0, 0, 1, 0, 0);
  layer.globalCompositeOperation = 'source-over';
  layer.globalAlpha = 1;
  layer.clearRect(0, 0, w, h);
  const across = layer.createLinearGradient(0, 0, w, 0);
  shades.forEach((shade, k) => across.addColorStop(k / (shades.length - 1), shade));
  layer.fillStyle = across;
  layer.fillRect(0, 0, w, h);
  if (lamps.length) {
    const picture = glowPicture();
    layer.setTransform(w / width, 0, 0, h / height, 0, (-top * h) / height);
    const shine = (how: GlobalCompositeOperation, strength: number) => {
      layer!.globalCompositeOperation = how;
      for (const l of lamps) {
        layer!.globalAlpha = strength * l.light;
        layer!.drawImage(picture, l.x - l.r, l.y - l.r, 2 * l.r, 2 * l.r);
      }
    };
    shine('destination-out', CLEARS);
    shine('source-over', GLOWS);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(layer.canvas, 0, top, width, height);
  ctx.restore();
}

const part = ([r, g, b]: readonly [number, number, number]): [number, number, number] => [r / 255, g / 255, b / 255];
/** The picture of a lamp's light on each graphics chip that has drawn one. */
const lights = new WeakMap<Gpu, { picture: Tex; since: number }>();

/**
 * The same by the graphics chip, on `layer` (made anew when it does not fit;
 * the one to go on with is returned): it works out the dark of every column
 * itself, from the hour at the left edge and how many more there are on to
 * the right one (`hours`).
 */
export function gpuNight(gpu: Gpu, layer: Surface | null, area: { top: number; width: number; height: number }, hours: [number, number], lamps: Lamp[]): Surface | null {
  const { top, width, height } = area;
  if (height <= 0) return layer;
  const w = Math.max(1, Math.ceil(width / SHRINK));
  const h = Math.max(1, Math.ceil(height / SHRINK));
  if (!layer || layer.width !== w || layer.height !== h) {
    if (layer) gpu.freeSurface(layer);
    layer = gpu.surface(w, h, true);
  }
  gpu.drawOn(layer);
  gpu.clear(0, 0, 0, 0);
  gpu.setBlend('layer');
  gpu.night(0, 0, w, h, { hours, dusk: [DAWN[0], DAWN[1], DUSK[0], DUSK[1]], from: part(AT_DUSK), to: part(AT_NIGHT), deepest: DEEPEST });
  if (lamps.length) {
    let light = lights.get(gpu);
    if (!light || light.since !== gpu.born) lights.set(gpu, (light = { picture: gpu.texture(GLOW, GLOW, true, glowPicture()), since: gpu.born }));
    const { picture } = light;
    const kx = w / width;
    const ky = h / height;
    const shine = (strength: number) => {
      for (const l of lamps) gpu.image(picture, 0, 0, GLOW, GLOW, l.x * kx, (l.y - top) * ky, 2 * l.r * kx, 2 * l.r * ky, strength * l.light);
    };
    gpu.setBlend('erase');
    shine(CLEARS);
    gpu.setBlend('layer');
    shine(GLOWS);
  }
  gpu.setBlend('over');
  gpu.drawOn(null);
  gpu.image(layer, 0, 0, w, h, width / 2, top + height / 2, width, height);
  return layer;
}
