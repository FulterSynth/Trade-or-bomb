import { describe, expect, it } from 'vitest';
import { Camera } from '../src/camera';

function camera(width = 1200, height = 800): Camera {
  const c = new Camera(1440, 720);
  c.resize(width, height);
  return c;
}

describe('camera', () => {
  it('fits the whole world at minimum zoom', () => {
    const c = camera(1200, 800);
    expect(c.minZoom).toBeCloseTo(1200 / 1440);
    c.set(0, 0, 0.001);
    expect(c.zoom).toBeCloseTo(c.minZoom);
    expect(c.y).toBe(360); // the world is shorter than the screen, so it is centred
  });

  it('converts screen to world and back', () => {
    const c = camera();
    c.set(700, 300, 8);
    const w = c.screenToWorld(123, 456);
    const s = c.worldToScreen(w.x, w.y);
    expect(s.x).toBeCloseTo(123);
    expect(s.y).toBeCloseTo(456);
  });

  it('keeps the point under the cursor in place while zooming', () => {
    const c = camera();
    c.set(700, 300, 4);
    const before = c.screenToWorld(900, 200);
    c.zoomAt(900, 200, 3);
    const after = c.screenToWorld(900, 200);
    expect(c.zoom).toBeCloseTo(12);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it('wraps east-west and stops at the poles', () => {
    const c = camera();
    c.set(10, 300, 10);
    c.panBy(500, 0); // drag right: move west across the date line
    expect(c.x).toBeCloseTo(1440 - 40);
    c.panBy(0, 100000); // drag far down: stop at the north pole
    expect(c.y).toBeCloseTo(800 / 2 / 10);
  });

  it('limits zoom', () => {
    const c = camera();
    c.zoomAt(600, 400, 1e6);
    expect(c.zoom).toBe(c.maxZoom);
  });
});
