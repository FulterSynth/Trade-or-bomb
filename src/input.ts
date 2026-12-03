/** Map gestures, in CSS pixels relative to the map element. */
export interface MapInputHandlers {
  /** Drag by (dx, dy); the pointer is now at (x, y). */
  pan(dx: number, dy: number, x: number, y: number): void;
  pinch(x: number, y: number, factor: number): void;
  wheel(x: number, y: number, deltaPixels: number, isPinch: boolean): void;
  hover(x: number, y: number): void;
  leave(): void;
  tap(x: number, y: number): void;
  interact(): void;
}

// How far a pointer may move and still count as a tap rather than a drag.
const TAP_SLOP: Record<string, number> = { mouse: 4, pen: 6, touch: 10 };

export function attachMapInput(el: HTMLElement, h: MapInputHandlers): void {
  const pointers = new Map<number, { x: number; y: number }>();
  let downX = 0;
  let downY = 0;
  let moved = false;
  let pinchDistance = 1;
  let pinchX = 0;
  let pinchY = 0;

  const local = (e: MouseEvent) => {
    const rect = el.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  };

  const startPinch = () => {
    const [a, b] = [...pointers.values()];
    pinchDistance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    pinchX = (a.x + b.x) / 2;
    pinchY = (a.y + b.y) / 2;
  };

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    el.setPointerCapture(e.pointerId);
    const p = local(e);
    pointers.set(e.pointerId, p);
    h.interact();
    if (pointers.size === 1) {
      downX = p.x;
      downY = p.y;
      moved = false;
    } else {
      moved = true; // a second finger turns the gesture into a pinch, never a tap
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
      if (moved) h.pan(p.x - prev.x, p.y - prev.y, p.x, p.y);
      if (e.pointerType === 'mouse') h.hover(p.x, p.y);
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      h.pan(x - pinchX, y - pinchY, x, y);
      h.pinch(x, y, distance / pinchDistance);
      pinchDistance = distance;
      pinchX = x;
      pinchY = y;
    }
  });

  const end = (e: PointerEvent, cancelled: boolean) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size === 0 && !cancelled && !moved) {
      const p = local(e);
      h.tap(p.x, p.y);
    }
    if (pointers.size === 2) startPinch();
  };
  el.addEventListener('pointerup', (e) => end(e, false));
  el.addEventListener('pointercancel', (e) => end(e, true));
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
