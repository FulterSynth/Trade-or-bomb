/** Map gestures, in CSS pixels relative to the map element. */
export interface MapInputHandlers {
  /** Drag by (dx, dy). */
  pan(dx: number, dy: number): void;
  pinch(x: number, y: number, factor: number): void;
  /** Turn the map by `angle` radians round (x, y): two fingers twisting, or a drag with the middle button or Shift held across. */
  turn(x: number, y: number, angle: number): void;
  /** Lean the camera by `dy` pixels' worth: a drag with the middle button or Shift held up or down. */
  lean(dy: number): void;
  wheel(x: number, y: number, deltaPixels: number, isPinch: boolean): void;
  hover(x: number, y: number): void;
  leave(): void;
  /** A tap, by a finger or by the exact tip of a mouse or a pen. */
  tap(x: number, y: number, finger: boolean): void;
  interact(): void;
  /** True while a one-finger (or left-button) drag picks an area instead of moving the map. */
  selecting(): boolean;
  /** Picking an area: it starts, the pointer moves, it ends (a tap is a start and an end), or it is called off. */
  select(phase: 'start' | 'move' | 'end' | 'cancel', x: number, y: number): void;
}

// How far a pointer may move and still count as a tap rather than a drag.
const TAP_SLOP: Record<string, number> = { mouse: 4, pen: 6, touch: 10 };

export function attachMapInput(el: HTMLElement, h: MapInputHandlers): void {
  const pointers = new Map<number, { x: number; y: number }>();
  let downX = 0;
  let downY = 0;
  let moved = false;
  /** The current one-pointer gesture picks an area. */
  let picking = false;
  /** The current gesture only moves the map (a right or middle mouse button). */
  let panOnly = false;
  let pinchDistance = 1;
  let pinchX = 0;
  let pinchY = 0;
  let pinchAngle = 0;
  /** The current mouse gesture turns and leans the camera (middle button, or Shift held). */
  let orbit = false;

  const local = (e: MouseEvent) => {
    const rect = el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startPinch = () => {
    const [a, b] = [...pointers.values()];
    pinchDistance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    pinchX = (a.x + b.x) / 2;
    pinchY = (a.y + b.y) / 2;
    pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
  };

  // The right button drags the map too (handy while picking areas), so no menu.
  el.addEventListener('contextmenu', (e) => e.preventDefault());

  el.addEventListener('pointerdown', (e) => {
    const mouse = e.pointerType === 'mouse';
    if (mouse && e.button !== 0 && e.button !== 1 && e.button !== 2) return;
    if (mouse && pointers.size) return; // a second mouse button during a drag
    el.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.set(e.pointerId, p);
    h.interact();
    if (pointers.size === 1) {
      downX = p.x;
      downY = p.y;
      moved = false;
      orbit = mouse && (e.button === 1 || (e.button === 0 && e.shiftKey));
      panOnly = (mouse && e.button !== 0) || orbit;
      picking = !panOnly && h.selecting();
      if (picking) h.select('start', p.x, p.y);
    } else {
      moved = true; // a second finger turns the gesture into a pinch, never a tap
      if (picking) {
        picking = false;
        h.select('cancel', p.x, p.y);
      }
      if (pointers.size === 2) startPinch();
    }
  });

  el.addEventListener('pointermove', (e) => {
    const p = local(e);
    const prev = pointers.get(e.pointerId);
    if (!prev) {
      if (e.pointerType === 'mouse') h.hover(p.x, p.y);
      return;
    }
    pointers.set(e.pointerId, p);
    if (pointers.size === 1) {
      if (!moved && Math.hypot(p.x - downX, p.y - downY) > (TAP_SLOP[e.pointerType] ?? 6)) moved = true;
      if (picking) h.select('move', p.x, p.y);
      else if (moved && orbit) {
        h.turn(el.clientWidth / 2, el.clientHeight / 2, (p.x - prev.x) * 0.008);
        h.lean(p.y - prev.y);
      } else if (moved) h.pan(p.x - prev.x, p.y - prev.y);
      if (e.pointerType === 'mouse') h.hover(p.x, p.y);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      let twist = angle - pinchAngle;
      twist -= 2 * Math.PI * Math.round(twist / (2 * Math.PI));
      h.pan(x - pinchX, y - pinchY);
      h.pinch(x, y, distance / pinchDistance);
      h.turn(x, y, twist);
      pinchDistance = distance;
      pinchX = x;
      pinchY = y;
      pinchAngle = angle;
    }
  });

  const end = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.delete(e.pointerId)) return;
    const p = local(e);
    if (picking && pointers.size === 0) {
      picking = false;
      h.select(cancelled ? 'cancel' : 'end', p.x, p.y);
    } else if (pointers.size === 0 && !cancelled && !moved && !panOnly) {
      h.tap(p.x, p.y, e.pointerType === 'touch');
    }
    if (pointers.size === 2) startPinch();
  };
  el.addEventListener('pointerup', (e) => end(e, false));
  el.addEventListener('pointercancel', (e) => end(e, true));
  // A tap is taken on pointerup, and it may open a window right under the finger: the click a
  // touch fires after that would press whatever button of the window is there (a tree's
  // «Добувати», say). The map needs no clicks, so a touch on it makes none.
  el.addEventListener('touchend', (e) => {
    if (e.cancelable) e.preventDefault();
  });
  el.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'mouse' && pointers.size === 0) h.leave();
  });

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const p = local(e);
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientHeight : 1;
      h.interact();
      h.wheel(p.x, p.y, e.deltaY * unit, e.ctrlKey);
    },
    { passive: false },
  );
}
