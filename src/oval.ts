/** How far along its tangents the handles of the curve of a quarter of a circle lie. */
const HANDLE = 0.5523;

/**
 * An oval round (x, y), `long` from its middle to its ends, `wide` to its
 * sides, turned by `turn`, as Path2D.ellipse draws it. For shapes that go by
 * the hundred into one path: Chrome copies the whole path over for every
 * turned ellipse added to it, so that 12 000 of them took it half a second,
 * and these a few milliseconds.
 */
export function oval(path: Path2D, x: number, y: number, long: number, wide: number, turn: number): void {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const ax = c * long;
  const ay = s * long;
  const bx = -s * wide;
  const by = c * wide;
  const k = HANDLE;
  path.moveTo(x + ax, y + ay);
  path.bezierCurveTo(x + ax + k * bx, y + ay + k * by, x + bx + k * ax, y + by + k * ay, x + bx, y + by);
  path.bezierCurveTo(x + bx - k * ax, y + by - k * ay, x - ax + k * bx, y - ay + k * by, x - ax, y - ay);
  path.bezierCurveTo(x - ax - k * bx, y - ay - k * by, x - bx - k * ax, y - by - k * ay, x - bx, y - by);
  path.bezierCurveTo(x - bx + k * ax, y - by + k * ay, x + ax - k * bx, y + ay - k * by, x + ax, y + ay);
}
