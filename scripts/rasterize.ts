import type { Geometry, Position } from 'geojson';

export interface RasterOptions {
  cols: number;
  rows: number;
  /** Samples per cell along each axis. */
  supersample: number;
  /** Share of a cell's samples that must be land for the cell to count as land. */
  threshold: number;
}

type Ring = Position[];

export function ringsOf(geometry: Geometry): Ring[] {
  switch (geometry.type) {
    case 'Polygon':
      return geometry.coordinates;
    case 'MultiPolygon':
      return geometry.coordinates.flat();
    case 'GeometryCollection':
      return geometry.geometries.flatMap(ringsOf);
    default:
      return [];
  }
}

/**
 * Makes a lon/lat ring drawable on a flat, wrapping map: longitudes are
 * unwrapped so the ring never jumps across the date line, and a ring that
 * circles a pole (Antarctica) is closed through that pole. Returns the
 * polygon without a repeated closing point.
 */
export function unwrapRing(ring: Ring): Position[] {
  if (ring.length < 3) return [];
  const points: Position[] = [[ring[0][0], ring[0][1]]];
  let lon = ring[0][0];
  for (let i = 1; i < ring.length; i++) {
    let d = ring[i][0] - ring[i - 1][0];
    if (d > 180) d -= 360;
    else if (d < -180) d += 360;
    lon += d;
    points.push([lon, ring[i][1]]);
  }
  if (Math.abs(lon - ring[0][0]) > 180) {
    const meanLat = ring.reduce((sum, p) => sum + p[1], 0) / ring.length;
    const pole = meanLat < 0 ? -90 : 90;
    points.push([lon, pole], [ring[0][0], pole]);
  } else {
    points.pop();
  }
  return points;
}

/**
 * Rasterizes land polygons (lon/lat degrees) onto the equirectangular cell
 * grid: 255 = land, 0 = water. Every cell is sampled `supersample`² times;
 * rings are combined even-odd, so lakes and other holes stay water.
 */
export function rasterizeLand(rings: Ring[], options: RasterOptions): Uint8Array {
  const { cols, rows, supersample: ss, threshold } = options;
  const sw = cols * ss;
  const sh = rows * ss;
  const samples = new Uint8Array(sw * sh);

  for (const ring of rings) {
    const points = unwrapRing(ring);
    const n = points.length;
    if (n < 3) continue;
    const xs = points.map((p) => ((p[0] + 180) / 360) * sw);
    const ys = points.map((p) => ((90 - p[1]) / 180) * sh);
    const r0 = Math.max(0, Math.ceil(Math.min(...ys) - 0.5));
    const r1 = Math.min(sh - 1, Math.ceil(Math.max(...ys) - 0.5) - 1);
    if (r1 < r0) continue;

    // Where the ring's edges cross the centre line of each sample row.
    const crossings: number[][] = Array.from({ length: r1 - r0 + 1 }, () => []);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const y1 = ys[i];
      const y2 = ys[j];
      if (y1 === y2) continue;
      const a = Math.max(r0, Math.ceil(Math.min(y1, y2) - 0.5));
      const b = Math.min(r1, Math.ceil(Math.max(y1, y2) - 0.5) - 1);
      const slope = (xs[j] - xs[i]) / (y2 - y1);
      for (let r = a; r <= b; r++) crossings[r - r0].push(xs[i] + (r + 0.5 - y1) * slope);
    }

    for (let k = 0; k < crossings.length; k++) {
      const row = crossings[k].sort((p, q) => p - q);
      const base = (r0 + k) * sw;
      for (let i = 0; i + 1 < row.length; i += 2) {
        const c0 = Math.ceil(row[i] - 0.5);
        const c1 = Math.ceil(row[i + 1] - 0.5) - 1;
        for (let c = c0; c <= c1; c++) samples[base + (((c % sw) + sw) % sw)] ^= 1;
      }
    }
  }

  const mask = new Uint8Array(cols * rows);
  const needed = threshold * ss * ss;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let count = 0;
      for (let dy = 0; dy < ss; dy++) {
        const base = (r * ss + dy) * sw + c * ss;
        for (let dx = 0; dx < ss; dx++) count += samples[base + dx];
      }
      mask[r * cols + c] = count >= needed ? 255 : 0;
    }
  }
  return mask;
}
