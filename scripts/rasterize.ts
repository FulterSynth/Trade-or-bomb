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

/** Rings converted once to sample coordinates, ready to be rasterized band by band. */
export interface PreparedRing {
  xs: Float64Array;
  ys: Float64Array;
  top: number;
  bottom: number;
}

export function prepareRings(rings: Ring[], options: RasterOptions): PreparedRing[] {
  const sw = options.cols * options.supersample;
  const sh = options.rows * options.supersample;
  const out: PreparedRing[] = [];
  for (const ring of rings) {
    const points = unwrapRing(ring);
    if (points.length < 3) continue;
    const xs = Float64Array.from(points, (p) => ((p[0] + 180) / 360) * sw);
    const ys = Float64Array.from(points, (p) => ((90 - p[1]) / 180) * sh);
    let top = Infinity;
    let bottom = -Infinity;
    for (const y of ys) {
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    out.push({ xs, ys, top, bottom });
  }
  return out;
}

/**
 * Rasterizes land polygons (lon/lat degrees) onto the equirectangular cell
 * grid: 255 = land, 0 = water. Every cell is sampled `supersample`² times;
 * rings are combined even-odd, so lakes and other holes stay water.
 */
export function rasterizeLand(rings: Ring[], options: RasterOptions): Uint8Array {
  return rasterizeBand(prepareRings(rings, options), options, 0, options.rows);
}

/** Rasterizes only cell rows [row0, row1), so huge grids fit in memory. */
export function rasterizeBand(rings: PreparedRing[], options: RasterOptions, row0: number, row1: number): Uint8Array {
  const { cols, supersample: ss, threshold } = options;
  const sw = cols * ss;
  const s0 = row0 * ss; // first sample row of the band
  const s1 = row1 * ss - 1; // last sample row of the band
  const samples = new Uint8Array(sw * (s1 - s0 + 1));

  for (const { xs, ys, top, bottom } of rings) {
    const r0 = Math.max(s0, Math.ceil(top - 0.5));
    const r1 = Math.min(s1, Math.ceil(bottom - 0.5) - 1);
    if (r1 < r0) continue;
    const n = xs.length;

    // Where the ring's edges cross the centre line of each sample row.
    const crossings: number[][] = Array.from({ length: r1 - r0 + 1 }, () => []);
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const y1 = ys[i];
      const y2 = ys[j];
      if (y1 === y2) continue;
      const a = Math.max(r0, Math.ceil(Math.min(y1, y2) - 0.5));
      const b = Math.min(r1, Math.ceil(Math.max(y1, y2) - 0.5) - 1);
      if (b < a) continue;
      const slope = (xs[j] - xs[i]) / (y2 - y1);
      for (let r = a; r <= b; r++) crossings[r - r0].push(xs[i] + (r + 0.5 - y1) * slope);
    }

    for (let k = 0; k < crossings.length; k++) {
      const row = crossings[k].sort((p, q) => p - q);
      const base = (r0 + k - s0) * sw;
      for (let i = 0; i + 1 < row.length; i += 2) {
        const c0 = Math.ceil(row[i] - 0.5);
        const c1 = Math.ceil(row[i + 1] - 0.5) - 1;
        for (let c = c0; c <= c1; c++) samples[base + (((c % sw) + sw) % sw)] ^= 1;
      }
    }
  }

  const rows = row1 - row0;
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
