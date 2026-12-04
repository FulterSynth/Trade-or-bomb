// Decodes the 8-bit grayscale map PNG straight into one byte per cell.
// Going through <canvas> would need a 4-byte RGBA copy of the whole map
// (over 100 MB at 0.05° cells), which is too much for phones.

/** The pieces of a PNG needed to decode it: size and the zlib stream. */
export function parseGrayPng(png: Uint8Array): { width: number; height: number; zlib: Uint8Array<ArrayBuffer> } {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (sig.some((b, i) => png[i] !== b)) throw new Error('Not a PNG file');
  let width = 0;
  let height = 0;
  const parts: Uint8Array[] = [];
  let total = 0;
  for (let off = 8; off + 8 <= png.length; ) {
    const length = view.getUint32(off);
    const type = String.fromCharCode(png[off + 4], png[off + 5], png[off + 6], png[off + 7]);
    const data = png.subarray(off + 8, off + 8 + length);
    if (type === 'IHDR') {
      width = view.getUint32(off + 8);
      height = view.getUint32(off + 12);
      if (data[8] !== 8 || data[9] !== 0 || data[12] !== 0) throw new Error('Expected an 8-bit grayscale PNG');
    } else if (type === 'IDAT') {
      parts.push(data);
      total += length;
    } else if (type === 'IEND') {
      break;
    }
    off += 12 + length;
  }
  const zlib = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    zlib.set(p, at);
    at += p.length;
  }
  return { width, height, zlib };
}

/** Undoes the PNG row filters of an 8-bit grayscale image (one byte per pixel). */
export function unfilterGray(raw: Uint8Array, width: number, height: number): Uint8Array {
  // The whole coarse map (millions of pixels) goes through here at the start,
  // so each filter has its own tight loop over the row.
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const src = y * (width + 1) + 1;
    const filter = raw[src - 1];
    const o = y * width;
    const up = o - width;
    switch (filter) {
      case 0:
        out.set(raw.subarray(src, src + width), o);
        break;
      case 1:
        out[o] = raw[src];
        for (let i = 1; i < width; i++) out[o + i] = raw[src + i] + out[o + i - 1];
        break;
      case 2:
        if (y === 0) out.set(raw.subarray(src, src + width), o);
        else for (let i = 0; i < width; i++) out[o + i] = raw[src + i] + out[up + i];
        break;
      case 3:
        for (let i = 0; i < width; i++) {
          const a = i > 0 ? out[o + i - 1] : 0;
          const b = y > 0 ? out[up + i] : 0;
          out[o + i] = raw[src + i] + ((a + b) >> 1);
        }
        break;
      case 4:
        for (let i = 0; i < width; i++) {
          const a = i > 0 ? out[o + i - 1] : 0;
          const b = y > 0 ? out[up + i] : 0;
          const c = i > 0 && y > 0 ? out[up + i - 1] : 0;
          const p = a + b - c;
          const pa = Math.abs(p - a);
          const pb = Math.abs(p - b);
          const pc = Math.abs(p - c);
          out[o + i] = raw[src + i] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
        }
        break;
      default:
        throw new Error(`Unknown PNG filter ${filter}`);
    }
  }
  return out;
}

/** Fetches and decodes a grayscale PNG with the browser's own inflate. */
export async function fetchGrayPng(url: string, signal?: AbortSignal): Promise<{ width: number; height: number; pixels: Uint8Array }> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Не вдалося завантажити мапу (${response.status})`);
  const { width, height, zlib } = parseGrayPng(new Uint8Array(await response.arrayBuffer()));
  const stream = new Blob([zlib]).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());
  if (raw.length < (width + 1) * height) throw new Error('Мапа пошкоджена');
  return { width, height, pixels: unfilterGray(raw, width, height) };
}
