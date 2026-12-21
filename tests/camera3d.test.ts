import { describe, expect, it } from 'vitest';
import { Camera, START_PITCH, TOP_DOWN } from '../src/camera';

function leaning(yaw = 0.4): Camera {
  const c = new Camera(115200, 57600);
  c.resize(1200, 800);
  c.pitch = START_PITCH;
  c.yaw = yaw;
  c.set(60000, 12000, 40);
  return c;
}

describe('camera leaning and turned', () => {
  it('converts screen to ground and back', () => {
    const c = leaning();
    const w = c.screenToWorld(123, 456);
    const s = c.worldToScreen(w.x, w.y);
    expect(s.x).toBeCloseTo(123);
    expect(s.y).toBeCloseTo(456);
  });

  it('keeps the grabbed ground under the pointer while dragging and zooming', () => {
    const c = leaning();
    const grabbed = c.screenToWorld(300, 200);
    c.panBy(80, 120);
    const now = c.screenToWorld(380, 320);
    expect(now.x).toBeCloseTo(grabbed.x);
    expect(now.y).toBeCloseTo(grabbed.y);
    const before = c.screenToWorld(900, 200);
    c.zoomAt(900, 200, 1.5);
    const after = c.screenToWorld(900, 200);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('turns round the ground under the pointer', () => {
    const c = leaning();
    const before = c.screenToWorld(500, 300);
    c.turnAt(500, 300, 0.7);
    const after = c.screenToWorld(500, 300);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('lays the flat map on the screen as the camera sees it', () => {
    const c = leaning();
    const { view, transform } = c.flatView(2);
    const [a, b, cc, d, e, f] = transform;
    // A world point, through the flat view and its transform, lands where the camera puts it.
    const wx = 60003.3;
    const wy = 11998.2;
    const fx = (wx - (view.x - view.width / 2 / c.zoom)) * c.zoom;
    const fy = (wy - (view.y - view.height / 2 / c.zoom)) * c.zoom;
    const s = c.worldToScreen(wx, wy);
    expect(a * fx + cc * fy + e).toBeCloseTo(s.x);
    expect(b * fx + d * fy + f).toBeCloseTo(s.y);
  });

  it('looks straight down far out, whatever is set', () => {
    const c = leaning();
    c.set(60000, 12000, 1);
    expect(c.pitchNow).toBeCloseTo(TOP_DOWN);
    expect(c.yawNow).toBeCloseTo(0);
    expect(c.flat).toBe(true);
  });

  it('shows tall things higher up the screen', () => {
    const c = leaning(0);
    expect(c.worldToScreen(60000, 12000, 1).y).toBeLessThan(c.worldToScreen(60000, 12000, 0).y);
  });
});
