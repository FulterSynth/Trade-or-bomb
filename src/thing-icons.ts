import { drawThingIcon } from './art';
import { ANY_STONE, KNOWN_ITEMS, LOG, SANDSTONE, STONE, WOOD } from './items';
import { ROCK_CORNERS } from './rocks';
import { TreePainter } from './tree-painter';
import { BROADLEAF, FIR, PALM, SNOWY_FIR, type TreeKind } from './trees';

// The pictures of things in the windows: each painted by what paints it on
// the map, so that it looks the same in both. All of them lie side by side in
// one picture, painted once; an icon is a piece of it (see .thing in
// style.css), as sharp at any size.

/** The side of one icon in the picture, in pixels: enough for the biggest icon on a sharp phone screen. */
const SIDE = 96;
/** How much of its side an icon fills, a little left empty so that no neighbour shows at its edge. */
const FILL = 88;
/** Each is first painted on a sheet this wide, in the middle, and then fitted into its place. */
const SHEET = 192;
/** The least a pixel must cover to count as a part of the picture (some browsers add a little noise to what they read back). */
const SEEN = 40;

type Paint = (ctx: CanvasRenderingContext2D, middle: number) => void;

/** What grows or lies on the land, as the map shows it from close by. */
const land =
  (put: (to: TreePainter, middle: number) => void): Paint =>
  (ctx, middle) => {
    const painter = new TreePainter();
    put(painter, middle);
    painter.fill(ctx);
  };
const tree = (kind: TreeKind): Paint => land((to, m) => to.add({ x: 0, y: 0, r: 0, kind, shade: 1, turn: 0.3 }, m, m, SIDE / 2));
/** How far out the corners of the boulder shown are. */
const CORNERS = [1, 0.86, 0.97, 0.84, 1, 0.9, 0.95].slice(0, ROCK_CORNERS);
const rock = (sand: boolean): Paint => land((to, m) => to.rock({ x: 0, y: 0, r: 0, turn: 0.4, corners: CORNERS, sand }, m, m, SIDE / 2, sand));

const LAND: Paint[] = [
  tree(BROADLEAF),
  tree(FIR),
  tree(PALM),
  tree(SNOWY_FIR),
  rock(false),
  rock(true),
  land((to, m) => to.wheat(m, m, SIDE / 2, -Math.PI / 2)),
  land((to, m) => to.potato(m, m, SIDE / 2, 0.3)),
];
const PAINTS: Paint[] = [...KNOWN_ITEMS.map((kind): Paint => (ctx, middle) => drawThingIcon(ctx, kind, middle, middle, SIDE)), ...LAND];

/** The icon that is `at` in the picture. */
const icon = (at: number) => `<i class="thing" style="background-position:${((100 * at) / (PAINTS.length - 1)).toFixed(3)}% 0"></i>`;

/** The icon of a kind of thing; a log or a stone of any kind is shown as an oak log or an ordinary stone. */
export const thingIcon = (kind: number): string => icon(KNOWN_ITEMS.indexOf(kind === WOOD ? LOG : kind === ANY_STONE ? STONE : kind));
/** The icon of a tree standing on the land. */
export const treeIcon = (kind: TreeKind): string => icon(KNOWN_ITEMS.length + kind);
/** The icon of a boulder: of the rock it gives. */
export const rockIcon = (kind: number): string => icon(KNOWN_ITEMS.length + (kind === SANDSTONE ? 5 : 4));
/** The icon of a tuft of wild wheat, and of a wild potato bush. */
export const WILD_WHEAT_ICON = icon(KNOWN_ITEMS.length + 6);
export const WILD_POTATO_ICON = icon(KNOWN_ITEMS.length + 7);

/** The square round what is painted on a sheet: its middle and its side; null if there is nothing. */
function boundsOf(ctx: CanvasRenderingContext2D): { x: number; y: number; side: number } | null {
  const { data } = ctx.getImageData(0, 0, SHEET, SHEET);
  let [left, top, right, bottom] = [SHEET, SHEET, -1, -1];
  for (let y = 0; y < SHEET; y++) {
    for (let x = 0; x < SHEET; x++) {
      if (data[4 * (y * SHEET + x) + 3] < SEEN) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return null;
  return { x: (left + right + 1) / 2, y: (top + bottom + 1) / 2, side: Math.max(right - left, bottom - top) + 1 };
}

/** Paints the picture the icons are pieces of; once, as the page starts. */
export function paintThingIcons(): void {
  const canvas = document.createElement('canvas');
  canvas.width = SIDE * PAINTS.length;
  canvas.height = SIDE;
  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = SHEET;
  const ctx = canvas.getContext('2d');
  const draft = sheet.getContext('2d', { willReadFrequently: true });
  if (!ctx || !draft) return;
  PAINTS.forEach((paint, k) => {
    draft.clearRect(0, 0, SHEET, SHEET);
    paint(draft, SHEET / 2);
    const at = boundsOf(draft);
    if (!at) return;
    const size = (SHEET * FILL) / at.side;
    ctx.drawImage(sheet, (k + 0.5) * SIDE - (at.x * FILL) / at.side, SIDE / 2 - (at.y * FILL) / at.side, size, size);
  });
  // As a rule of its own, not a variable: every icon shares the one picture.
  const rule = document.createElement('style');
  rule.textContent = `.thing { background-image: url(${canvas.toDataURL()}); background-size: ${100 * PAINTS.length}% 100%; }`;
  document.head.append(rule);
}
