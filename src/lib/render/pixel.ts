// A tiny RGBA pixel buffer. The SAME renderer draws into it in the browser (→ putImageData)
// and on the server (→ PNG for README embeds), so shared images are the real garden.

import type { RGB } from "../biomes";

export class PixelBuffer {
  data: Uint8ClampedArray;
  /** Per-pixel object id (0 = none) for pixel-perfect click picking. */
  ids: Uint16Array;
  id = 0;

  constructor(public w: number, public h: number) {
    this.data = new Uint8ClampedArray(w * h * 4);
    this.ids = new Uint16Array(w * h);
  }

  px(x: number, y: number, c: RGB, a = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const p = y * this.w + x;
    const i = p * 4;
    const d = this.data;
    if (a >= 1) {
      d[i] = (c >> 16) & 255;
      d[i + 1] = (c >> 8) & 255;
      d[i + 2] = c & 255;
      d[i + 3] = 255;
    } else if (a > 0) {
      d[i] += (((c >> 16) & 255) - d[i]) * a;
      d[i + 1] += (((c >> 8) & 255) - d[i + 1]) * a;
      d[i + 2] += ((c & 255) - d[i + 2]) * a;
      d[i + 3] = 255;
    }
    if (this.id && a >= 0.5) this.ids[p] = this.id;
  }

  rect(x: number, y: number, w: number, h: number, c: RGB, a = 1) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c, a);
  }

  hline(x0: number, x1: number, y: number, c: RGB, a = 1) {
    for (let x = Math.round(x0); x <= Math.round(x1); x++) this.px(x, y, c, a);
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1) {
    for (let y = -ry; y <= ry; y++) {
      const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry + 0.01))));
      this.hline(cx - w, cx + w, cy + y, c, a);
    }
  }

  /** Additive light. Does not affect picking. */
  glow(cx: number, cy: number, r: number, c: RGB, k = 1) {
    const id = this.id;
    this.id = 0;
    const cr = (c >> 16) & 255, cg = (c >> 8) & 255, cb = c & 255;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) {
      if (y < 0 || y >= this.h) continue;
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        if (x < 0 || x >= this.w) continue;
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d >= 1) continue;
        // Quantized falloff keeps the light "pixel art" banded rather than smooth.
        const f = (Math.ceil((1 - d) * (1 - d) * 4) / 4) * k * 0.5;
        const i = (y * this.w + x) * 4;
        this.data[i] += cr * f;
        this.data[i + 1] += cg * f;
        this.data[i + 2] += cb * f;
      }
    }
    this.id = id;
  }

  copyFrom(src: PixelBuffer) {
    this.data.set(src.data);
    this.ids.set(src.ids);
  }

  /** Multiply the whole image by a tint (day/night lighting). */
  tint(r: number, g: number, b: number) {
    const d = this.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] *= r;
      d[i + 1] *= g;
      d[i + 2] *= b;
    }
  }
}

/** Deterministic hash → [0,1). */
export function hash(...n: number[]): number {
  let h = 2166136261;
  for (const v of n) {
    h ^= Math.floor(v * 1000) | 0;
    h = Math.imul(h, 16777619);
    h ^= h >>> 13;
    h = Math.imul(h, 0x5bd1e995);
  }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}

export const strHash = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return (h >>> 0) % 100000;
};
