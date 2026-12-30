/**
 * The land one can walk to from a place without crossing water, on a coarse
 * map (`water` says which of its cells are sea): a bit for every cell, the
 * map going round at its sides. From a place by the shore, that of the
 * nearest land.
 */
export function landmassOf(cols: number, rows: number, water: (i: number) => boolean, col: number, row: number): (col: number, row: number) => boolean {
  const seen = new Uint32Array(Math.ceil((cols * rows) / 32));
  const has = (i: number) => (seen[i >> 5] >>> (i & 31)) & 1;
  let edge: number[] = [];
  const reach = (c: number, r: number) => {
    if (r < 0 || r >= rows) return;
    const i = r * cols + ((c + cols) % cols);
    if (has(i) || water(i)) return;
    seen[i >> 5] |= 1 << (i & 31);
    edge.push(i);
  };
  /** The cells round one, itself first, no further off than SHORE. */
  const near = (c: number, r: number, visit: (c: number, r: number) => void) => {
    for (let d = 0; d <= SHORE; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) if (Math.max(Math.abs(dc), Math.abs(dr)) === d) visit(c + dc, r + dr);
  };
  near(col, row, (c, r) => {
    if (!edge.length) reach(c, r);
  });
  while (edge.length) {
    const from = edge;
    edge = [];
    for (const i of from) {
      const c = i % cols;
      const r = (i - c) / cols;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dc || dr) reach(c + dc, r + dr);
    }
  }
  return (c, r) => {
    let land = false;
    let found = false;
    near(c, r, (x, y) => {
      if (found || y < 0 || y >= rows) return;
      const i = y * cols + ((x + cols) % cols);
      if (water(i)) return;
      found = true;
      land = !!has(i);
    });
    return land;
  };
}

/** A place on the coast may lie in what the coarse map has as sea: land is looked for this many of its cells round it. */
const SHORE = 2;
