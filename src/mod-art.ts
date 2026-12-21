// How the work modifications of mods.ts look, other than the first kind of
// each place (millstones, ovens, threshing floors, sawhorses, fishing
// places, and out of doors windmills, clay ovens, boats: those are drawn
// with their buildings in art.ts). Seen from above, each on its cell. One
// inside a building stands under its roof: with the roofs on only what
// rises through the roof shows (a big oven's chimney); with them off, the
// whole of it.

/** A modification on screen: the middle of its cell in device pixels, its building's kind and its character (see mods.ts). */
export interface ModSpot {
  x: number;
  y: number;
  kind: string;
  id: string;
  /** Round the building, out of doors (else inside it, under its roof). */
  outside: boolean;
  /** On open water. */
  water: boolean;
}

const roundRect = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/** The trodden ground under one out of doors. */
function ground(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, color = '#cdb683'): void {
  ctx.fillStyle = color;
  roundRect(ctx, x - 0.44 * u, y - 0.44 * u, 0.88 * u, 0.88 * u, 0.12 * u);
  ctx.fill();
}

/** A log seen from above, along x, its cut end to the west. */
function log(ctx: CanvasRenderingContext2D, x: number, y: number, len: number, r: number, line: number): void {
  ctx.fillStyle = '#9b6a3e';
  ctx.strokeStyle = '#5c3b22';
  ctx.lineWidth = line;
  roundRect(ctx, x - len / 2, y - r, len, 2 * r, r);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#e2c08a';
  ctx.beginPath();
  ctx.ellipse(x - len / 2 + r * 0.4, y, r * 0.45, r * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** A round millstone with its eye. */
function stone(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, line: number): void {
  ctx.fillStyle = '#b3aea6';
  ctx.strokeStyle = '#625d57';
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(98, 93, 87, 0.5)';
  ctx.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    ctx.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
    ctx.lineTo(x + Math.cos(a + 0.5) * r * 0.9, y + Math.sin(a + 0.5) * r * 0.9);
  }
  ctx.stroke();
  ctx.fillStyle = '#625d57';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
}

/** A wooden box of grain, open at the top. */
function grainBin(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 0.3 * u, y - 0.22 * u, 0.6 * u, 0.46 * u);
  ctx.fillStyle = '#e3bf4f';
  ctx.fillRect(x - 0.24 * u, y - 0.16 * u, 0.48 * u, 0.34 * u);
  ctx.strokeStyle = '#4f3420';
  ctx.lineWidth = line;
  ctx.strokeRect(x - 0.3 * u, y - 0.22 * u, 0.6 * u, 0.46 * u);
  ctx.fillStyle = '#c99a2e';
  for (let k = 0; k < 7; k++) ctx.fillRect(x - 0.2 * u + ((k * 37) % 40) / 100 * u, y - 0.12 * u + ((k * 23) % 26) / 100 * u, 0.04 * u, 0.03 * u);
  // A sack leaning on it.
  ctx.fillStyle = '#e6dcc3';
  ctx.beginPath();
  ctx.ellipse(x + 0.3 * u, y + 0.24 * u, 0.1 * u, 0.13 * u, 0.3, 0, Math.PI * 2);
  ctx.fill();
}

/** A water wheel on the water: paddles round a hub, a trough of water onto it. */
function waterWheel(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 0.08 * u, 0.42 * u, 0.2 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // The wheel stands on edge, along x: seen from above a long bar of paddles.
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 0.38 * u, y - 0.12 * u, 0.76 * u, 0.24 * u);
  ctx.strokeStyle = '#4f3420';
  ctx.lineWidth = line;
  ctx.strokeRect(x - 0.38 * u, y - 0.12 * u, 0.76 * u, 0.24 * u);
  ctx.beginPath();
  for (let k = -3; k <= 3; k++) ctx.moveTo(x + k * 0.1 * u, y - 0.12 * u), ctx.lineTo(x + k * 0.1 * u, y + 0.12 * u);
  ctx.stroke();
  // The axle to the bank.
  ctx.fillStyle = '#5c3b22';
  ctx.fillRect(x - 0.04 * u, y - 0.4 * u, 0.08 * u, 0.3 * u);
}

/** A big dome oven with two mouths. */
function bigOven(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#8b8780';
  roundRect(ctx, x - 0.4 * u, y - 0.3 * u, 0.8 * u, 0.56 * u, 0.2 * u);
  ctx.fill();
  ctx.strokeStyle = '#5d5953';
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = '#f08a2a';
  for (const dx of [-0.18, 0.18]) {
    roundRect(ctx, x + (dx - 0.1) * u, y + 0.08 * u, 0.2 * u, 0.12 * u, 0.05 * u);
    ctx.fill();
  }
}

/** A chimney seen from above: on a roof, over a big oven. */
function chimney(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#8f3d28';
  ctx.fillRect(x - 0.13 * u, y - 0.1 * u, 0.26 * u, 0.2 * u);
  ctx.strokeStyle = '#f4efe6';
  ctx.lineWidth = line;
  ctx.strokeRect(x - 0.13 * u, y - 0.1 * u, 0.26 * u, 0.2 * u);
  ctx.fillStyle = 'rgba(60, 40, 30, 0.8)';
  ctx.fillRect(x - 0.08 * u, y - 0.05 * u, 0.16 * u, 0.1 * u);
}

/** A kneading trough of wood, dough in it. */
function trough(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#8a5a34';
  roundRect(ctx, x - 0.34 * u, y - 0.16 * u, 0.68 * u, 0.32 * u, 0.14 * u);
  ctx.fill();
  ctx.strokeStyle = '#4f3420';
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = '#f3e6c4';
  ctx.beginPath();
  ctx.ellipse(x, y, 0.24 * u, 0.09 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  // A sack of flour by it.
  ctx.fillStyle = '#fbf7ec';
  ctx.beginPath();
  ctx.ellipse(x + 0.28 * u, y + 0.26 * u, 0.1 * u, 0.12 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbbf9f';
  ctx.stroke();
}

/** A woodshed: a lean-to roof over stacked logs. */
function woodshed(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4 - r; c++) {
    ctx.fillStyle = '#9b6a3e';
    ctx.beginPath();
    ctx.arc(x - 0.27 * u + c * 0.18 * u + r * 0.09 * u, y + 0.2 * u - r * 0.13 * u, 0.08 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2c08a';
    ctx.beginPath();
    ctx.arc(x - 0.27 * u + c * 0.18 * u + r * 0.09 * u, y + 0.2 * u - r * 0.13 * u, 0.045 * u, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(x - 0.42 * u, y - 0.4 * u, 0.84 * u, 0.2 * u);
  ctx.strokeStyle = '#4f3420';
  ctx.lineWidth = line;
  ctx.strokeRect(x - 0.42 * u, y - 0.4 * u, 0.84 * u, 0.2 * u);
}

/** A big threshing floor for two, sheaves round it and two flails. */
function bigFloor(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#b8955c';
  ctx.beginPath();
  ctx.ellipse(x, y, 0.44 * u, 0.4 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8f6d3d';
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = '#ecd27a';
  for (let g = 0; g < 16; g++) {
    const a = g * 2.4;
    const r = (0.06 + ((g * 37) % 28) / 100) * u;
    ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.85, Math.max(1, 0.035 * u), Math.max(1, 0.035 * u));
  }
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = Math.max(1, 0.035 * u);
  ctx.beginPath();
  ctx.moveTo(x - 0.3 * u, y - 0.2 * u), ctx.lineTo(x - 0.05 * u, y + 0.05 * u);
  ctx.moveTo(x + 0.3 * u, y - 0.2 * u), ctx.lineTo(x + 0.05 * u, y + 0.05 * u);
  ctx.stroke();
}

/** A rack of tools: hoes, rakes and sickles hung on a wall. */
function toolRack(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 0.36 * u, y - 0.3 * u, 0.72 * u, 0.08 * u);
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = Math.max(1, 0.035 * u);
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const tx = x - 0.27 * u + k * 0.18 * u;
    ctx.moveTo(tx, y - 0.24 * u);
    ctx.lineTo(tx, y + 0.3 * u);
  }
  ctx.stroke();
  ctx.strokeStyle = '#8a9aa6';
  ctx.lineWidth = Math.max(1, 0.05 * u);
  ctx.beginPath();
  ctx.moveTo(x - 0.33 * u, y + 0.3 * u), ctx.lineTo(x - 0.21 * u, y + 0.3 * u);
  ctx.moveTo(x + 0.03 * u, y + 0.24 * u), ctx.arc(x + 0.09 * u, y + 0.24 * u, 0.06 * u, Math.PI, 0);
  ctx.moveTo(x + 0.21 * u, y + 0.3 * u), ctx.lineTo(x + 0.33 * u, y + 0.3 * u);
  ctx.stroke();
  void line;
}

/** A well: a ring of stone round dark water, a little roof over it and a bucket. */
function well(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#a09c94';
  ctx.beginPath();
  ctx.arc(x, y, 0.3 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#6a665f';
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = '#2f5a73';
  ctx.beginPath();
  ctx.arc(x, y, 0.18 * u, 0, Math.PI * 2);
  ctx.fill();
  // The little gabled roof on two posts, along x.
  ctx.fillStyle = '#8a5a34';
  ctx.fillRect(x - 0.36 * u, y - 0.1 * u, 0.72 * u, 0.1 * u);
  ctx.fillStyle = '#6e4a2a';
  ctx.fillRect(x - 0.36 * u, y, 0.72 * u, 0.06 * u);
  ctx.fillStyle = '#8a9aa6';
  ctx.fillRect(x + 0.16 * u, y + 0.12 * u, 0.1 * u, 0.1 * u);
}

/** A saw pit: a dug pit, a log across it and a long two-man saw. */
function sawPit(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#6b5236';
  ctx.fillRect(x - 0.24 * u, y - 0.36 * u, 0.48 * u, 0.72 * u);
  ctx.fillStyle = 'rgba(226, 192, 128, 0.85)';
  ctx.fillRect(x - 0.2 * u, y - 0.32 * u, 0.4 * u, 0.64 * u);
  ctx.fillStyle = '#4a3622';
  ctx.fillRect(x - 0.18 * u, y - 0.3 * u, 0.36 * u, 0.6 * u);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 2);
  log(ctx, 0, 0, 0.86 * u, 0.09 * u, line);
  ctx.restore();
  ctx.strokeStyle = '#c9d2da';
  ctx.lineWidth = Math.max(1, 0.04 * u);
  ctx.beginPath();
  ctx.moveTo(x - 0.3 * u, y), ctx.lineTo(x + 0.3 * u, y);
  ctx.stroke();
}

/** A grindstone on its frame, a crank and a trough of water under it. */
function grindstone(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 0.3 * u, y - 0.08 * u, 0.6 * u, 0.16 * u);
  ctx.fillStyle = '#5e7f96';
  ctx.fillRect(x - 0.22 * u, y + 0.1 * u, 0.44 * u, 0.12 * u);
  ctx.fillStyle = '#a8a39a';
  ctx.strokeStyle = '#625d57';
  ctx.lineWidth = line;
  roundRect(ctx, x - 0.08 * u, y - 0.28 * u, 0.16 * u, 0.56 * u, 0.06 * u);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#4f3420';
  ctx.lineWidth = Math.max(1, 0.04 * u);
  ctx.beginPath();
  ctx.moveTo(x + 0.3 * u, y), ctx.lineTo(x + 0.38 * u, y - 0.12 * u);
  ctx.stroke();
}

/** A rack of poles with nets hung out to dry. */
function netRack(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = Math.max(1, 0.05 * u);
  ctx.beginPath();
  ctx.moveTo(x - 0.36 * u, y - 0.2 * u), ctx.lineTo(x + 0.36 * u, y - 0.2 * u);
  ctx.moveTo(x - 0.36 * u, y + 0.2 * u), ctx.lineTo(x + 0.36 * u, y + 0.2 * u);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(70, 90, 100, 0.8)';
  ctx.lineWidth = Math.max(1, 0.018 * u);
  ctx.beginPath();
  for (let k = -3; k <= 3; k++) {
    ctx.moveTo(x + k * 0.1 * u, y - 0.2 * u), ctx.lineTo(x + k * 0.1 * u + 0.05 * u, y + 0.2 * u);
    ctx.moveTo(x + k * 0.1 * u + 0.05 * u, y - 0.2 * u), ctx.lineTo(x + k * 0.1 * u, y + 0.2 * u);
  }
  ctx.stroke();
  void line;
}

/** A wicker fish trap in the water, its float bobbing over it. */
function fishTrap(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, 0.36 * u, 0.22 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b08a52';
  ctx.strokeStyle = '#6e4a2a';
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.moveTo(x - 0.3 * u, y - 0.12 * u);
  ctx.lineTo(x + 0.26 * u, y);
  ctx.lineTo(x - 0.3 * u, y + 0.12 * u);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  for (let k = 1; k < 4; k++) ctx.moveTo(x - 0.3 * u + k * 0.13 * u, y - 0.12 * u + k * 0.03 * u), ctx.lineTo(x - 0.3 * u + k * 0.13 * u, y + 0.12 * u - k * 0.03 * u);
  ctx.stroke();
  ctx.fillStyle = '#e0533d';
  ctx.beginPath();
  ctx.arc(x + 0.3 * u, y - 0.18 * u, 0.05 * u, 0, Math.PI * 2);
  ctx.fill();
}

/** Two big millstones side by side, flour dusted round. */
function bigStones(ctx: CanvasRenderingContext2D, x: number, y: number, u: number, line: number): void {
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.ellipse(x, y, 0.44 * u, 0.3 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  stone(ctx, x - 0.2 * u, y, 0.18 * u, line);
  stone(ctx, x + 0.2 * u, y, 0.18 * u, line);
}

/**
 * Draws modifications (see ModSpot). With the roofs on (`open` false) one
 * inside a building shows only by what rises through its roof.
 */
export function drawMods(ctx: CanvasRenderingContext2D, all: readonly ModSpot[], u: number, scale: number, open: boolean): void {
  if (!all.length) return;
  const far = u < 10 * scale;
  const line = Math.max(1, 0.025 * u);
  for (const m of all) {
    const { x, y } = m;
    if (!m.outside && !open) {
      // Under the roof: a big oven's chimney comes through it.
      if (m.kind === 'bakery' && m.id === 'a' && !far) chimney(ctx, x, y - 0.1 * u, u, line);
      continue;
    }
    if (m.outside && !m.water && m.kind !== 'port') ground(ctx, x, y, u);
    if (far) {
      ctx.fillStyle = 'rgba(110, 74, 42, 0.7)';
      ctx.fillRect(x - 0.25 * u, y - 0.25 * u, 0.5 * u, 0.5 * u);
      continue;
    }
    const key = `${m.kind}:${m.id}`;
    switch (key) {
      case 'mill:a':
        waterWheel(ctx, x, y, u, line);
        break;
      case 'mill:b':
        bigStones(ctx, x, y, u, line);
        break;
      case 'mill:c':
        grainBin(ctx, x, y, u, line);
        break;
      case 'bakery:a':
        bigOven(ctx, x, y, u, line);
        break;
      case 'bakery:b':
        trough(ctx, x, y, u, line);
        break;
      case 'bakery:c':
        woodshed(ctx, x, y, u, line);
        break;
      case 'farm:a':
        bigFloor(ctx, x, y, u, line);
        break;
      case 'farm:b':
        toolRack(ctx, x, y, u, line);
        break;
      case 'farm:c':
        well(ctx, x, y, u, line);
        break;
      case 'sawmill:a':
        sawPit(ctx, x, y, u, line);
        break;
      case 'sawmill:b':
        grindstone(ctx, x, y, u, line);
        break;
      case 'port:a':
        if (m.outside && !m.water) ground(ctx, x, y, u, '#c9b48a');
        netRack(ctx, x, y, u, line);
        break;
      case 'port:b':
        fishTrap(ctx, x, y, u, line);
        break;
    }
  }
}

/** A millstone in a mill, seen with the roof off (the first kind inside a mill). */
export function drawMillstone(ctx: CanvasRenderingContext2D, x: number, y: number, u: number): void {
  const line = Math.max(1, 0.025 * u);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.arc(x, y, 0.34 * u, 0, Math.PI * 2);
  ctx.fill();
  stone(ctx, x, y, 0.24 * u, line);
}

/** The first kinds of each place, as small pictures only (on the map they are drawn with their buildings, see art.ts). */
function baseIcon(ctx: CanvasRenderingContext2D, kind: string, outside: boolean, x: number, y: number, u: number, line: number): void {
  switch (`${kind}:${outside ? 'out' : 'in'}`) {
    case 'mill:in':
      drawMillstone(ctx, x, y, u);
      return;
    case 'mill:out': {
      ctx.fillStyle = '#8f8c83';
      ctx.beginPath();
      ctx.arc(x, y, 0.2 * u, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8dcc0';
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = line;
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(0.4 + (k * Math.PI) / 2);
        ctx.fillRect(0.04 * u, -0.06 * u, 0.36 * u, 0.12 * u);
        ctx.strokeRect(0.04 * u, -0.06 * u, 0.36 * u, 0.12 * u);
        ctx.restore();
      }
      ctx.fillStyle = '#4f3a2b';
      ctx.beginPath();
      ctx.arc(x, y, 0.06 * u, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    case 'bakery:in':
    case 'bakery:out':
      ctx.fillStyle = outside ? '#b9673d' : '#8b8780';
      roundRect(ctx, x - 0.3 * u, y - 0.24 * u, 0.6 * u, 0.46 * u, 0.2 * u);
      ctx.fill();
      ctx.fillStyle = '#f08a2a';
      roundRect(ctx, x - 0.12 * u, y + 0.04 * u, 0.24 * u, 0.13 * u, 0.06 * u);
      ctx.fill();
      if (outside) chimney(ctx, x + 0.16 * u, y - 0.24 * u, 0.7 * u, line);
      return;
    case 'farm:in':
    case 'farm:out':
      bigFloor(ctx, x, y, 0.8 * u, line);
      return;
    case 'sawmill:in':
    case 'sawmill:out':
      ctx.strokeStyle = '#6e4a2a';
      ctx.lineWidth = Math.max(1, 0.05 * u);
      ctx.beginPath();
      for (const hx of [x - 0.2 * u, x + 0.2 * u]) {
        ctx.moveTo(hx - 0.08 * u, y - 0.15 * u), ctx.lineTo(hx + 0.08 * u, y + 0.2 * u);
        ctx.moveTo(hx + 0.08 * u, y - 0.15 * u), ctx.lineTo(hx - 0.08 * u, y + 0.2 * u);
      }
      ctx.stroke();
      log(ctx, x, y, 0.8 * u, 0.08 * u, line);
      return;
    case 'port:in':
      ctx.fillStyle = '#7a5230';
      ctx.fillRect(x - 0.2 * u, y - 0.05 * u, 0.4 * u, 0.14 * u);
      ctx.strokeStyle = '#4f3420';
      ctx.lineWidth = Math.max(1, 0.03 * u);
      ctx.beginPath();
      ctx.moveTo(x, y), ctx.lineTo(x + 0.3 * u, y - 0.36 * u);
      ctx.stroke();
      ctx.fillStyle = '#8a9aa6';
      ctx.fillRect(x - 0.32 * u, y + 0.12 * u, 0.14 * u, 0.14 * u);
      return;
    case 'port:out':
      ctx.fillStyle = '#8a5a34';
      ctx.beginPath();
      ctx.ellipse(x, y, 0.38 * u, 0.17 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c99a62';
      ctx.beginPath();
      ctx.ellipse(x, y, 0.3 * u, 0.11 * u, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
  }
}

const pictures = new Map<string, string>();

/** A small picture of a modification (see mods.ts) for the windows, as a data URL; '' where pictures cannot be made. */
export function modPicture(kind: string, id: string, outside: boolean): string {
  const key = `${kind}:${id}:${outside ? 1 : 0}`;
  const cached = pictures.get(key);
  if (cached !== undefined) return cached;
  let url = '';
  if (typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const u = 64;
      const water = id === 'a' && kind === 'mill' ? true : id === 'b' && kind === 'port' ? true : kind === 'port' && outside && id === '0';
      if (water) {
        ctx.fillStyle = '#7fb6d6';
        roundRect(ctx, 2, 2, 60, 60, 12);
        ctx.fill();
      }
      if (id === '0') baseIcon(ctx, kind, outside, 32, 32, u, 1.5);
      else drawMods(ctx, [{ x: 32, y: 32, kind, id, outside: true, water }], u, 1, true);
      url = canvas.toDataURL();
    }
  }
  pictures.set(key, url);
  return url;
}
