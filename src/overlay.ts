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

  draw(camera: Camera, markers: Marker[]): void {
    const { ctx } = this;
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
