import { type Hsv, hsvChannel, hsvToHex } from './colors';

/**
 * A colour wheel: hue goes round the circle, saturation grows from the white
 * centre to the rim, and a slider sets the brightness. Drag or tap the wheel,
 * or use the arrow keys on it (left and right turn the hue, up and down change
 * the saturation).
 */
export class ColorWheel {
  private hsv: Hsv = { h: 0, s: 1, v: 1 };
  private image: ImageData | null = null;
  private imageV = -1;
  private size = 0;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly slider: HTMLInputElement,
    private readonly onInput: (hsv: Hsv) => void,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.ctx = ctx;

    let dragging = false;
    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
      this.pick(e);
    });
    canvas.addEventListener('pointermove', (e) => dragging && this.pick(e));
    const stop = () => (dragging = false);
    canvas.addEventListener('pointerup', stop);
    canvas.addEventListener('pointercancel', stop);
    canvas.addEventListener('keydown', (e) => {
      const { h, s, v } = this.hsv;
      const next =
        e.key === 'ArrowLeft' ? { h: (h + 355) % 360, s, v } :
        e.key === 'ArrowRight' ? { h: (h + 5) % 360, s, v } :
        e.key === 'ArrowUp' ? { h, s: Math.min(1, s + 0.05), v } :
        e.key === 'ArrowDown' ? { h, s: Math.max(0, s - 0.05), v } :
        null;
      if (!next) return;
      e.preventDefault();
      this.change(next);
    });
    slider.addEventListener('input', () => this.change({ ...this.hsv, v: Number(slider.value) / 100 }));
    new ResizeObserver(() => this.draw()).observe(canvas);
  }

  get value(): Hsv {
    return this.hsv;
  }

  /** Shows a colour without reporting it back. */
  set(hsv: Hsv): void {
    this.hsv = { ...hsv, v: Math.max(Number(this.slider.min) / 100, hsv.v) };
    this.slider.value = String(Math.round(this.hsv.v * 100));
    this.draw();
  }

  private change(hsv: Hsv): void {
    this.set(hsv);
    this.onInput(this.hsv);
  }

  private pick(e: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const r = rect.width / 2;
    const dx = e.clientX - rect.left - r;
    const dy = e.clientY - rect.top - r;
    const h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
    this.change({ h, s: Math.min(1, Math.hypot(dx, dy) / r), v: this.hsv.v });
  }

  private draw(): void {
    const css = this.canvas.clientWidth;
    if (!css) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const size = Math.round(css * dpr);
    if (size !== this.size) {
      this.size = this.canvas.width = this.canvas.height = size;
      this.imageV = -1;
    }
    const { ctx } = this;
    const r = size / 2;
    if (this.imageV !== this.hsv.v || !this.image) {
      // The wheel itself only changes with the brightness.
      const image = ctx.createImageData(size, size);
      const data = image.data;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const dx = x + 0.5 - r;
          const dy = y + 0.5 - r;
          const d = Math.hypot(dx, dy);
          if (d > r) continue;
          const h = ((Math.atan2(dx, -dy) * 180) / Math.PI + 360) % 360;
          const s = Math.min(1, d / (r - 1));
          const i = (y * size + x) * 4;
          data[i] = hsvChannel(5, h, s, this.hsv.v);
          data[i + 1] = hsvChannel(3, h, s, this.hsv.v);
          data[i + 2] = hsvChannel(1, h, s, this.hsv.v);
          data[i + 3] = Math.round(255 * Math.min(1, r - d)); // soft rim
        }
      }
      this.image = image;
      this.imageV = this.hsv.v;
    }
    ctx.putImageData(this.image, 0, 0);

    // The marker: a ring in the picked colour where it sits on the wheel.
    const a = (this.hsv.h * Math.PI) / 180;
    const mx = r + Math.sin(a) * this.hsv.s * (r - 1);
    const my = r - Math.cos(a) * this.hsv.s * (r - 1);
    ctx.beginPath();
    ctx.arc(mx, my, 7 * dpr, 0, Math.PI * 2);
    ctx.fillStyle = hsvToHex(this.hsv);
    ctx.fill();
    ctx.lineWidth = 3 * dpr;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineWidth = 1 * dpr;
    ctx.strokeStyle = 'rgba(24, 50, 74, 0.6)';
    ctx.beginPath();
    ctx.arc(mx, my, 8.6 * dpr, 0, Math.PI * 2);
    ctx.stroke();
    this.slider.style.setProperty('--low', hsvToHex({ ...this.hsv, v: Number(this.slider.min) / 100 }));
    this.slider.style.setProperty('--full', hsvToHex({ ...this.hsv, v: 1 }));
  }
}
