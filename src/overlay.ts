import type { Camera } from './camera';
import { HALL_SIZE, TERRITORY_RADIUS } from './config';
import { HALLS_MIN_ZOOM } from './renderer';

/** A country to mark on the map. */
export interface Marker {
  col: number;
  row: number;
  name: string;
  /** The name of its city, shown under the country's close up. */
  city?: string;
  /** Outer and inner border colours. */
  color: string;
  inner: string;
  mine: boolean;
}

/** Those who rose against whoever took their city (see capture.ts): each with their country's colours (cells), and the circle of protest over each town hall they hold, `share` of it full. */
export interface Riot {
  rebels: readonly { x: number; y: number; color: string; inner: string }[];
  circles: readonly { col: number; row: number; share: number; color: string; time: string }[];
}
/** From this many CSS pixels a cell on, the flag and the fist over each of them show. */
const FISTS_FROM = 8;
/** A raised fist in a square of 24. */
const FIST = 'M7 11V6.5a1.6 1.6 0 0 1 3.2 0V5.6a1.6 1.6 0 0 1 3.2 0v.9a1.6 1.6 0 0 1 3.2 0V12c0 2.4-1.2 3.6-2.2 4.4V21H8.6v-4.2C6.6 15.6 6 14 6 12.5c0-1 .5-1.5 1-1.5z';

// Below this many CSS pixels of territory radius a country shows as a dot;
// above it, as its name over the town hall.
const DOT_UNTIL = 14;
const LABEL_FROM = 9;
const CITY_FONT = '700 13px Nunito, system-ui, sans-serif';

/**
 * Text and markers over the map, drawn on the map's canvas after the map:
 * zoomed out, every country is a dot in its colour; closer in, its name
 * floats above its town hall.
 */
export class Overlay {
  private readonly ctx: CanvasRenderingContext2D;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;
  }

  private drawRiot(camera: Camera, riot: Riot): void {
    const { ctx } = this;
    const scale = this.canvas.width / camera.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const { zoom } = camera;
    const fist = new Path2D(FIST);
    if (zoom >= FISTS_FROM) {
      // Their own flag, and beside it the fist, raised over their head.
      const size = Math.max(7, Math.min(20, 0.5 * zoom));
      for (const p of riot.rebels) {
        const at = camera.worldToScreen(p.x, p.y, 0.5);
        if (at.x < -size || at.y < -size || at.x > camera.width + size || at.y > camera.height + 2 * size) continue;
        const [x, y] = [at.x, at.y - 0.45 * zoom];
        ctx.fillStyle = p.color;
        ctx.fillRect(x - size * 0.95, y - size * 0.95, size * 0.9, size * 0.32);
        ctx.fillStyle = p.inner;
        ctx.fillRect(x - size * 0.95, y - size * 0.63, size * 0.9, size * 0.32);
        ctx.fillStyle = '#5b4a3a';
        ctx.fillRect(x - size * 0.1, y - size, Math.max(1, size * 0.1), size);
        ctx.save();
        ctx.translate(x, y - size * 1.15);
        ctx.scale(size / 20, size / 20);
        ctx.lineJoin = 'round';
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#5b2a1c';
        ctx.stroke(fist);
        ctx.fillStyle = '#f0b48a';
        ctx.fill(fist);
        ctx.restore();
      }
    }
    for (const c of riot.circles) {
      const at = camera.worldToScreen(c.col + 0.5, c.row + 0.5, 1.2);
      const r = Math.max(13, Math.min(46, 1.25 * zoom));
      if (at.x < -r || at.y < -r || at.x > camera.width + r || at.y > camera.height + r) continue;
      ctx.beginPath();
      ctx.arc(at.x, at.y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      const w = 0.24 * r;
      ctx.lineWidth = w;
      ctx.strokeStyle = 'rgba(24, 50, 74, 0.18)';
      ctx.beginPath();
      ctx.arc(at.x, at.y, r - w / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#d62f32';
      ctx.beginPath();
      ctx.arc(at.x, at.y, r - w / 2, -Math.PI / 2, -Math.PI / 2 + c.share * Math.PI * 2);
      ctx.stroke();
      ctx.save();
      const k = (1.15 * r) / 24;
      ctx.translate(at.x - 12 * k, at.y - 12.7 * k);
      ctx.scale(k, k);
      ctx.fillStyle = '#d62f32';
      ctx.fill(fist);
      ctx.restore();
      if (zoom < 5) continue;
      ctx.font = '800 14px Nunito, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.strokeText(c.time, at.x, at.y + r + 4);
      ctx.fillStyle = '#a3201f';
      ctx.fillText(c.time, at.x, at.y + r + 4);
    }
  }

  draw(camera: Camera, markers: Marker[], riot?: Riot): void {
    const { ctx } = this;
    if (riot) {
      ctx.save();
      this.drawRiot(camera, riot);
      ctx.restore();
    }
    if (!markers.length) return;
    // CSS pixels, whatever resolution the map is drawn at.
    const scale = this.canvas.width / camera.width;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

    const radius = TERRITORY_RADIUS * camera.zoom;
    const dotAlpha = 1 - smooth(LABEL_FROM, DOT_UNTIL, radius);
    const labelAlpha = smooth(LABEL_FROM, DOT_UNTIL, radius);
    const pad = 40;
    const visible = (p: { x: number; y: number }) => p.x > -pad && p.y > -pad && p.x < camera.width + pad && p.y < camera.height + pad;

    if (dotAlpha > 0) {
      ctx.globalAlpha = dotAlpha;
      for (const m of markers) {
        const p = camera.worldToScreen(m.col + 0.5, m.row + 0.5);
        if (!visible(p)) continue;
        // The country's inner colour ringed by its outer one, on a thin white outline.
        const r = Math.max(5, radius);
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fillStyle = m.inner;
        ctx.fill();
        ctx.lineWidth = m.mine ? 4.5 : 3.5;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.lineWidth = m.mine ? 2.5 : 2;
        ctx.strokeStyle = m.color;
        ctx.stroke();
      }
    }

    if (labelAlpha > 0) {
      ctx.globalAlpha = labelAlpha;
      ctx.font = `800 ${camera.zoom > 6 ? 15 : 13}px Nunito, system-ui, sans-serif`;
      ctx.textBaseline = 'middle';
      // The player's own country first; a label that would cover one already
      // drawn is left out (its territory and town hall still show).
      const placed: [number, number, number, number][] = [];
      for (const m of [...markers].sort((a, b) => Number(b.mine) - Number(a.mine))) {
        const p = this.labelAnchor(camera, m);
        if (!visible(p)) continue;
        const text = m.name;
        const near = camera.zoom > 6;
        const city = near ? m.city : undefined;
        const font = ctx.font;
        let w = ctx.measureText(text).width;
        if (city) {
          ctx.font = CITY_FONT;
          w = Math.max(w, ctx.measureText(city).width);
          ctx.font = font;
        }
        // The country's line, and its city's under it.
        const line = near ? 28 : 24;
        const h = line + (city ? 15 : 0);
        const x = p.x - (w + line) / 2;
        const y = p.y - h - 6;
        if (placed.some(([x0, y0, x1, y1]) => x < x1 + 4 && x + w + line > x0 - 4 && y < y1 + 2 && y + h > y0 - 2)) continue;
        placed.push([x, y, x + w + line, y + h]);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
        roundRect(ctx, x, y, w + line, h, line / 2);
        ctx.fill();
        ctx.lineWidth = m.mine ? 2 : 1;
        ctx.strokeStyle = m.mine ? m.color : 'rgba(24, 50, 74, 0.15)';
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x + line / 2, y + h / 2, line * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = m.inner;
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = m.color;
        ctx.stroke();
        ctx.fillStyle = '#18324a';
        ctx.fillText(text, x + line * 0.85, y + line / 2 + 1);
        if (city) {
          ctx.font = CITY_FONT;
          ctx.fillStyle = '#5b7184';
          ctx.fillText(city, x + line * 0.85, y + line + 3);
          ctx.font = font;
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Where a country's label sits: over the north edge of its town hall. */
  private labelAnchor(camera: Camera, m: Marker): { x: number; y: number } {
    const cx = m.col + 0.5;
    const cy = m.row + 0.5;
    return camera.worldToScreen(cx, camera.zoom < HALLS_MIN_ZOOM ? cy : cy - HALL_SIZE / 2);
  }
}

function smooth(a: number, b: number, v: number): number {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
