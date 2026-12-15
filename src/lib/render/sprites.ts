// Procedural pixel-art sprites. Each object kind × stage (1..6) is independently renderable.
// All coordinates are buffer pixels; (x, y) is the ground anchor (tile center).

import { mix, ramp, shade, type Palette, type RGB, type Theme, type TreeSpecies } from "../biomes";
import { hash, type PixelBuffer } from "./pixel";

export interface Light { x: number; y: number; r: number; c: RGB; k: number }
export interface Ctx {
  b: PixelBuffer;
  t: number;
  motion: boolean;
  theme: Theme;
  night: number;
  lights: Light[];
  pal: Palette;
}

export const WOOD = [0x3a2414, 0x5a3a20, 0x7a4e2a, 0x9a6a3a, 0xb88a52];
export const STONE = [0x3e4450, 0x5c6470, 0x7e8794, 0xa3acb8, 0xc8d0da];
const GOLD = [0x6a4a10, 0xa07018, 0xd8a530, 0xf2cf5a, 0xfff0a8];
const RED = [0x5a1010, 0x8a1c1c, 0xc0302a, 0xe0583c, 0xff8a60];
const LAMP = 0xffd36b;

const sway = (c: Ctx, seed: number, amp = 1, speed = 1.3) => (c.motion ? Math.sin(c.t * speed + seed * 40) * amp : 0);
const blink = (c: Ctx, seed: number, speed = 3) => (c.motion ? Math.sin(c.t * speed + seed * 31) > 0.6 : hash(seed) > 0.6);

export function shadow(b: PixelBuffer, x: number, y: number, rx: number) {
  const id = b.id;
  b.id = 0;
  b.ellipse(x, y, rx, Math.max(1, Math.round(rx / 2)), 0x10240c, 0.28);
  b.id = id;
}

/** Leafy canopy: per-pixel lighting from the top-left, clumped noise, ragged edges, wind shear. */
export function foliage(b: PixelBuffer, cx: number, cy: number, rx: number, ry: number, r: RGB[], seed: number, sw = 0) {
  cx = Math.round(cx); cy = Math.round(cy);
  for (let y = -ry; y <= ry; y++) {
    const ox = Math.round((sw * (ry - y)) / (2 * ry));
    for (let x = -rx; x <= rx; x++) {
      const nd = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      const n = hash(seed, x, y);
      if (nd > 0.78 + n * 0.3) continue;
      const clump = hash(seed, Math.floor((x + 40) / 3), Math.floor((y + 40) / 3)) - 0.5;
      const l = (-x / rx) * 0.45 + (-y / ry) * 0.75 - nd * 0.35 + clump * 0.55 + (n - 0.5) * 0.25;
      const c = l > 0.62 ? r[4] : l > 0.22 ? r[3] : l > -0.2 ? r[2] : l > -0.6 ? r[1] : r[0];
      b.px(cx + x + ox, cy + y, c);
    }
  }
}

function trunk(b: PixelBuffer, x: number, y: number, h: number, w: number, bark: RGB[], lean = 0) {
  for (let j = 0; j < h; j++) {
    const off = Math.round((lean * j) / h);
    const ww = w + (j < 2 ? 2 : 0); // flared roots
    const x0 = x - Math.floor(ww / 2) + off;
    for (let i = 0; i < ww; i++) b.px(x0 + i, y - j, i === 0 ? bark[1] : i === ww - 1 ? bark[3] : bark[2]);
  }
}

function blossoms(c: Ctx, cx: number, cy: number, rx: number, ry: number, n: number, r: RGB[], seed: number, sw = 0) {
  for (let k = 0; k < n; k++) {
    const a = hash(seed, k, 1) * Math.PI * 2;
    const d = Math.sqrt(hash(seed, k, 2)) * 0.85;
    const x = Math.round(cx + Math.cos(a) * rx * d + sw * 0.5);
    const y = Math.round(cy + Math.sin(a) * ry * d);
    c.b.px(x, y, r[4]);
    c.b.px(x + 1, y, r[3]);
    c.b.px(x, y + 1, r[3]);
    c.b.px(x + 1, y + 1, r[1]);
  }
}

const TREE_DIMS = [null, null, null, { th: 7, tw: 2, rx: 6, ry: 5 }, { th: 11, tw: 3, rx: 9, ry: 7 }, { th: 13, tw: 3, rx: 10, ry: 8 }, { th: 15, tw: 4, rx: 12, ry: 9 }];

export function tree(c: Ctx, x: number, y: number, s: number, species: TreeSpecies, seed: number, big = false) {
  const { b, pal } = c;
  const f = pal.foliage, bl = pal.blossom;
  const sw = sway(c, seed, s >= 4 ? 1.4 : 0.8);
  if (s <= 1) {
    // Tilled soil patch with a fresh sprout.
    b.ellipse(x, y, big ? 6 : 3, big ? 3 : 1, 0x4a2e1c);
    if (big) for (let i = -4; i <= 4; i += 2) b.hline(x + i - 1, x + i, y - 1 + (i & 2 ? 1 : 0), 0x7a4e2a);
    const lean = sw > 0.4 ? 1 : 0;
    b.line(x, y - 1, x + lean, y - 4, f[1]);
    b.px(x - 1 + lean, y - 4, f[3]); b.px(x - 2 + lean, y - 5, f[4]); b.px(x - 1 + lean, y - 5, f[3]);
    b.px(x + 1 + lean, y - 5, f[2]); b.px(x + 2 + lean, y - 6, f[3]);
    return;
  }
  if (s === 2) {
    shadow(b, x, y, 4);
    b.line(x, y, x, y - 7, WOOD[2]);
    b.px(x + 1, y - 3, WOOD[3]);
    foliage(b, x + sw * 0.5, y - 9, 4, 4, species === "cherry" ? pal.blossom : f, seed);
    return;
  }
  const d = TREE_DIMS[s]!;
  const th = d.th + (big ? 3 : 0), rx = d.rx + (big ? 3 : 0), ry = d.ry + (big ? 2 : 0);
  shadow(b, x, y, Math.round(rx * 0.8));
  const bark = species === "crystal" ? ramp(0x8a96b8) : species === "mystic" ? ramp(0x4a3a5a) : WOOD;
  const top = y - th;

  if (species === "pine") {
    trunk(b, x, y, Math.round(th * 0.6), Math.max(2, d.tw - 1), bark);
    const layers = s;
    for (let i = 0; i < layers; i++) {
      const base = Math.round(y - th * 0.45 - i * (ry * 0.75));
      const hw = Math.round(rx * (1 - i / (layers + 1.2)));
      const hh = Math.round(ry * 0.95);
      const ox = Math.round((sw * (i + 1)) / layers);
      for (let r = 0; r < hh; r++) {
        const w = Math.round((hw * (r + 1)) / hh);
        for (let k = -w; k <= w; k++) {
          const n = hash(seed, i, r, k);
          const l = -k / (w + 1) * 0.7 + (n - 0.5) * 0.6 - r / hh * 0.2;
          b.px(x + k + ox, base - hh + r, r === hh - 1 && n > 0.5 ? f[0] : l > 0.35 ? f[4] : l > 0 ? f[3] : l > -0.4 ? f[2] : f[1]);
        }
      }
      if (s >= 6 && hash(seed, i) > 0.3) c.lights.push({ x: x + ox, y: base - hh, r: 5, c: pal.glow, k: 0.4 });
    }
    if (s >= 5) blossoms(c, x, top - ry * 0.4, rx * 0.7, ry * 1.2, s * 3, bl, seed);
    if (s >= 6) c.lights.push({ x, y: top - ry, r: rx + 6, c: pal.glow, k: 0.35 });
    return;
  }

  trunk(b, x, y, th + 2, d.tw, bark, sw * 0.4);
  const cy = top - Math.round(ry * 0.45);
  const canopy = species === "cherry" && s >= 4 ? bl : f;
  if (s >= 4) {
    b.line(x, top + 3, x - Math.round(rx * 0.55), top - 1, bark[1]);
    b.line(x, top + 2, x + Math.round(rx * 0.55), top - 2, bark[2]);
    foliage(b, x - rx * 0.6 + sw * 0.6, cy + 2, Math.round(rx * 0.55), Math.round(ry * 0.7), canopy.map((k) => shade(k, 0.85)), seed + 1, sw);
    foliage(b, x + rx * 0.6 + sw * 0.6, cy + 3, Math.round(rx * 0.55), Math.round(ry * 0.7), canopy, seed + 2, sw);
  }

  if (species === "crystal") {
    foliage(b, x + sw * 0.3, cy, Math.round(rx * 0.7), Math.round(ry * 0.7), ramp(mix(f[2], 0x2a6a5a, 0.5)), seed, sw);
    const shards = s * 3;
    for (let k = 0; k < shards; k++) {
      const a = hash(seed, k, 3) * Math.PI * 2;
      const dd = Math.sqrt(hash(seed, k, 4)) * 0.8;
      const sx = Math.round(x + Math.cos(a) * rx * dd + sw * 0.5);
      const sy = Math.round(cy + Math.sin(a) * ry * dd);
      const h = 3 + Math.round(hash(seed, k, 5) * (s + 1));
      const r = k % 4 === 0 && s >= 5 ? bl : f;
      for (let j = 0; j < h; j++) {
        const w = j < 2 ? j : j > h - 2 ? h - j : 2;
        for (let i = -w; i <= w; i++) b.px(sx + i, sy - j, i < 0 ? r[3] : i === 0 ? r[4] : r[1]);
      }
      if (s >= 4 && k % 3 === 0) c.lights.push({ x: sx, y: sy - h / 2, r: 4, c: r[3], k: 0.5 });
    }
  } else {
    foliage(b, x + sw * 0.4, cy, rx, ry, canopy, seed, sw);
    if (species === "cherry" && s === 3) blossoms(c, x, cy, rx, ry, 8, bl, seed, sw);
    if (s >= 5 && species !== "maple") blossoms(c, x, cy, rx, ry, s * 5, bl, seed + 9, sw);
    if (species === "maple" && s >= 5) blossoms(c, x, cy, rx, ry, s * 4, ramp(0xffc23c), seed + 9, sw);
    if (species === "willow")
      for (let k = -rx + 1; k < rx; k += 2) {
        const len = 2 + Math.round(hash(seed, k) * ry * 0.9);
        const base = cy + Math.round(ry * 0.5 * Math.sqrt(Math.max(0, 1 - (k * k) / (rx * rx))));
        b.line(x + k + sw, base, x + k + sw * 1.6, base + len, k % 4 === 0 ? f[3] : f[1]);
      }
    if (species === "mystic" && s >= 4)
      for (let k = 0; k < s; k++) {
        const ox = Math.cos(c.t * 0.8 + k * 1.7) * (rx + 2);
        const oy = Math.sin(c.t * 1.1 + k * 2.3) * ry * 0.6;
        b.px(x + ox, cy + oy, 0xffffff);
        c.lights.push({ x: x + ox, y: cy + oy, r: 4, c: pal.glow, k: 0.6 });
      }
  }
  if (s >= 6) {
    c.lights.push({ x, y: cy, r: rx + 8, c: pal.glow, k: 0.3 });
    for (let k = 0; k < 6; k++)
      if (blink(c, seed + k, 2.5)) b.px(x + (hash(seed, k, 7) - 0.5) * rx * 2.4, cy + (hash(seed, k, 8) - 0.5) * ry * 2.4, 0xffffff);
  }
}

export function flower(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b, pal } = c;
  const col = pal.flowers[Math.floor(hash(seed, 1) * pal.flowers.length)];
  const r = ramp(col);
  const stem = pal.grass[1];
  const one = (fx: number, fy: number, h: number, big: boolean, sd: number) => {
    const bob = c.motion && Math.sin(c.t * 2.2 + sd * 30) > 0.5 ? -1 : 0;
    const sw = Math.round(sway(c, sd, 0.6, 1.8));
    b.line(fx, fy, fx + sw, fy - h, stem);
    if (h > 3) b.px(fx + 1, fy - 2, pal.grass[3]);
    const hx = fx + sw, hy = fy - h + bob;
    if (big) {
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) b.px(hx + dx, hy + dy, Math.abs(dx) + Math.abs(dy) === 2 ? r[2] : r[3]);
      b.px(hx - 2, hy, r[1]); b.px(hx + 2, hy, r[2]); b.px(hx, hy - 2, r[4]);
    } else for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) b.px(hx + dx, hy + dy, dy < 0 ? r[4] : r[3]);
    b.px(hx, hy, 0xffd23f);
  };
  if (s === 1) {
    b.line(x, y, x, y - 2, stem);
    b.px(x, y - 3, r[1]);
    return;
  }
  if (s === 2) return one(x, y, 3, false, seed);
  if (s === 3) {
    b.px(x - 1, y - 1, pal.grass[3]);
    return one(x, y, 4, true, seed);
  }
  one(x - 2, y, 3, s >= 5, seed + 1);
  one(x + 2, y + 1, 4, s >= 5, seed + 2);
  one(x, y - 1, 5, true, seed + 3);
  if (s >= 6) {
    c.lights.push({ x, y: y - 6, r: 6, c: col, k: 0.55 });
    if (blink(c, seed)) b.px(x + 2, y - 9, 0xffffff);
  }
}

export function bush(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b, pal } = c;
  const f = pal.foliage;
  const sw = sway(c, seed, 0.6);
  if (s === 1) {
    b.px(x, y, f[1]); b.px(x - 1, y - 1, f[3]); b.px(x + 1, y - 1, f[2]); b.px(x, y - 2, f[4]);
    return;
  }
  const rx = [0, 0, 3, 4, 5, 5, 6][s], ry = [0, 0, 2, 3, 4, 4, 4][s];
  shadow(b, x, y, rx);
  if (s >= 4) foliage(b, x - rx * 0.6, y - ry, Math.round(rx * 0.7), ry, f.map((k) => shade(k, 0.85)), seed + 3, sw);
  foliage(b, x, y - ry, rx, ry, f, seed, sw);
  if (s >= 5) blossoms(c, x, y - ry, rx * 0.8, ry * 0.8, 5, s >= 6 ? pal.blossom : ramp(0xd8303a), seed);
  if (s >= 6) c.lights.push({ x, y: y - ry, r: rx + 3, c: pal.glow, k: 0.3 });
}

export function rock(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b, pal } = c;
  const st = (cx: number, cy: number, rx: number, ry: number, sd: number) => {
    for (let j = -ry; j <= ry; j++)
      for (let i = -rx; i <= rx; i++) {
        const nd = (i * i) / (rx * rx) + (j * j) / (ry * ry);
        if (nd > 1 || (j > 0 && nd > 0.85)) continue;
        const l = -i / rx * 0.5 - j / ry * 0.8 + (hash(sd, i, j) - 0.5) * 0.3;
        b.px(cx + i, cy + j, l > 0.5 ? STONE[4] : l > 0.1 ? STONE[3] : l > -0.3 ? STONE[2] : STONE[1]);
      }
  };
  if (s === 1) {
    b.px(x, y, STONE[3]); b.px(x + 1, y, STONE[1]);
    return;
  }
  shadow(b, x, y + 1, s >= 4 ? 5 : 3);
  if (s === 5 || s === 6) {
    for (let j = 0; j < 11; j++) for (let i = -2; i <= 2; i++) b.px(x + i, y - j, i < 0 ? STONE[3] : i === 0 ? STONE[2] : STONE[1]);
    b.hline(x - 1, x + 1, y - 11, STONE[4]);
    b.px(x - 2, y - 4, pal.grass[2]); b.px(x - 1, y - 3, pal.grass[3]); b.px(x + 2, y - 1, pal.grass[1]);
    if (s === 6) {
      const g = pal.glow;
      for (const [i, j] of [[0, 3], [-1, 5], [1, 6], [0, 8]]) b.px(x + i, y - j, g);
      c.lights.push({ x, y: y - 6, r: 7, c: g, k: 0.5 + (c.motion ? Math.sin(c.t * 2) * 0.15 : 0) });
    }
    return;
  }
  if (s === 4) {
    st(x - 3, y - 1, 3, 2, seed);
    st(x + 2, y - 2, 3, 3, seed + 1);
  } else st(x, y - 2, s === 2 ? 3 : 4, s === 2 ? 2 : 3, seed);
  if (s >= 3) for (let i = -2; i <= 1; i++) b.px(x + i, y - (s === 4 ? 4 : 4) - (i === -1 ? 1 : 0), pal.grass[2 + (i & 1)]);
}

export function lantern(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b } = c;
  const flick = c.motion ? 0.85 + Math.sin(c.t * 9 + seed * 50) * 0.08 + Math.sin(c.t * 23 + seed) * 0.05 : 0.9;
  const light = (lx: number, ly: number, r = 8) => c.lights.push({ x: lx, y: ly, r, c: LAMP, k: flick });
  shadow(b, x, y, 2);
  if (s === 1) {
    b.rect(x - 1, y - 2, 3, 2, STONE[2]); b.px(x - 1, y - 2, STONE[3]);
    b.px(x, y - 3, LAMP); b.px(x, y - 4, 0xfff6c0);
    return light(x, y - 3, 5);
  }
  if (s === 2 || s === 3) {
    b.rect(x, y - 10, 1, 11, WOOD[1]); b.rect(x + 1, y - 10, 1, 11, WOOD[3]);
    if (s === 2) {
      b.rect(x - 1, y - 14, 4, 4, WOOD[1]); b.rect(x, y - 13, 2, 2, LAMP);
      return light(x + 0.5, y - 12);
    }
    b.hline(x + 1, x + 5, y - 10, WOOD[2]);
    b.px(x + 5, y - 9, WOOD[0]);
    b.rect(x + 4, y - 8, 3, 4, RED[2]); b.px(x + 5, y - 7, LAMP); b.px(x + 5, y - 6, LAMP);
    b.hline(x + 4, x + 6, y - 8, RED[3]);
    return light(x + 5, y - 6);
  }
  // Stone toro.
  const toro = (tx: number, scale: number) => {
    b.rect(tx - 2, y - 1, 5, 2, STONE[1]); b.hline(tx - 2, tx + 2, y - 1, STONE[3]);
    b.rect(tx - 1, y - 7, 3, 6, STONE[2]); b.px(tx - 1, y - 6, STONE[3]);
    b.rect(tx - 2, y - 11, 5, 4, STONE[1]); b.rect(tx - 1, y - 10, 3, 2, LAMP);
    b.hline(tx - 3, tx + 3, y - 12, STONE[3]); b.hline(tx - 2, tx + 2, y - 13, STONE[4]); b.px(tx, y - 14, STONE[3]);
    light(tx, y - 9, 9 * scale);
  };
  if (s === 5) {
    toro(x - 3, 1); toro(x + 3, 1);
  } else toro(x, s === 6 ? 1.3 : 1);
  if (s === 6)
    for (let k = 0; k < 3; k++) {
      const a = c.t * 1.2 + k * 2.1;
      const ox = Math.cos(a) * 6, oy = Math.sin(a * 1.3) * 3 - 16;
      b.px(x + ox, y + oy, 0xfff6c0);
      c.lights.push({ x: x + ox, y: y + oy, r: 4, c: c.pal.glow, k: 0.6 });
    }
}

const STAR_TIERS = [GOLD.map((k) => mix(k, 0xa0582a, 0.5)), STONE, GOLD, ramp(0x7fe8ff), ramp(0xff7ae0), ramp(0xfff4c0)];
export function collectible(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b } = c;
  shadow(b, x, y, 3);
  b.rect(x - 2, y - 3, 5, 3, STONE[2]); b.hline(x - 2, x + 2, y - 3, STONE[4]); b.px(x + 2, y - 2, STONE[1]);
  const r = STAR_TIERS[s - 1];
  const bob = c.motion ? Math.round(Math.sin(c.t * 2 + seed * 10) * 1.2) : 0;
  const sy = y - 9 + bob;
  const star = [[0, -3], [0, -2], [-1, -1], [0, -1], [1, -1], [-3, 0], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [3, 0], [-1, 1], [0, 1], [1, 1], [-2, 2], [-1, 2], [1, 2], [2, 2]];
  for (const [i, j] of star) b.px(x + i, sy + j, i < 0 || j < 0 ? r[3] : r[2]);
  b.px(x - 1, sy - 1, r[4]); b.px(x, sy - 2, r[4]);
  if (s >= 3) c.lights.push({ x, y: sy, r: 4 + s, c: r[3], k: 0.35 + s * 0.06 });
  if (s >= 5 && blink(c, seed)) b.px(x + 4, sy - 3, 0xffffff);
}

export function bridge(c: Ctx, x: number, y: number, s: number) {
  const { b } = c;
  const wood = s === 6 ? RED : WOOD;
  const L = 10 + s;
  const arch = [0, 1, 2, 3, 4, 4, 5][s];
  for (let i = -L; i <= L; i++) {
    const h = Math.round(arch * (1 - (i / L) ** 2));
    const px = x + i, py = y + Math.round(i / 2) - h - 1;
    for (let j = -2; j <= 2; j++) b.px(px - j, py + Math.round(j / 2), i % 2 === 0 ? wood[2] : wood[3]);
    b.px(px + 2, py + 2, wood[0]);
    if (s >= 3) {
      if (i % 4 === 0) { b.line(px - 3, py - 1, px - 3, py - 4, wood[1]); b.line(px + 3, py + 1, px + 3, py - 2, wood[1]); }
      b.px(px - 3, py - 4, wood[3]); b.px(px + 3, py - 2, wood[3]);
    }
  }
  if (s >= 5) for (const e of [-L, L]) {
    const py = y + Math.round(e / 2) - 1;
    b.rect(x + e - 4, py - 8, 2, 6, STONE[2]); b.px(x + e - 4, py - 9, LAMP);
    c.lights.push({ x: x + e - 4, y: py - 9, r: 7, c: LAMP, k: 0.8 });
  }
}

export function bench(c: Ctx, x: number, y: number, s: number) {
  const { b } = c;
  const w = s === 6 ? GOLD : WOOD;
  shadow(b, x, y, 5);
  if (s === 1) {
    b.ellipse(x, y - 2, 4, 2, WOOD[2]); b.hline(x - 3, x + 3, y - 3, WOOD[3]); b.ellipse(x + 4, y - 2, 1, 2, 0xc8a070);
    return;
  }
  for (let i = -5; i <= 5; i++) {
    const py = y - 3 + Math.round(i / 2.5);
    b.px(x + i, py, w[3]); b.px(x + i, py + 1, w[2]);
    if (s >= 3) { b.px(x + i, py - 3, w[3]); b.px(x + i, py - 4, w[2]); }
  }
  for (const i of [-4, 4]) b.line(x + i, y - 2 + Math.round(i / 2.5), x + i, y + Math.round(i / 2.5), w[0]);
  if (s >= 4) { b.rect(x + 6, y - 2, 3, 3, 0x8a5a34); b.px(x + 7, y - 3, 0xff6a8a); b.px(x + 6, y - 4, 0xffd23f); b.px(x + 8, y - 3, c.pal.foliage[3]); }
  if (s >= 5) { b.rect(x - 7, y - 8, 1, 8, WOOD[1]); b.px(x - 7, y - 9, LAMP); c.lights.push({ x: x - 7, y: y - 9, r: 6, c: LAMP, k: 0.7 }); }
}

export function board(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b } = c;
  shadow(b, x, y, 5);
  b.rect(x - 5, y - 12, 1, 12, WOOD[1]); b.rect(x + 5, y - 12, 1, 12, WOOD[1]);
  if (s === 1) { b.rect(x - 4, y - 12, 9, 3, WOOD[3]); b.hline(x - 4, x + 4, y - 12, WOOD[4]); return; }
  b.rect(x - 6, y - 14, 13, 8, WOOD[2]); b.rect(x - 5, y - 13, 11, 6, 0xc8a070);
  const notes = [0xffffff, 0xfff08a, 0x9fd8ff, 0xffb0c8];
  for (let k = 0; k < Math.min(6, s + 1); k++) b.rect(x - 4 + (k % 3) * 3, y - 12 + Math.floor(k / 3) * 3, 2, 2, notes[(k + seed) % 4]);
  if (s >= 4) for (const [fx, col] of [[x - 5, 0xe0583c], [x + 5, 0x49b6ff]] as const) {
    b.line(fx, y - 14, fx, y - 20, WOOD[1]);
    const wv = c.motion && Math.sin(c.t * 4 + fx) > 0 ? 1 : 0;
    b.rect(fx + 1, y - 20 + wv, 3, 2, col);
  }
  if (s >= 6) { b.hline(x - 8, x + 8, y - 15, RED[2]); b.hline(x - 7, x + 7, y - 16, RED[3]); b.hline(x - 5, x + 5, y - 17, RED[3]); }
}

export function fountain(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b, theme } = c;
  const water = ramp(theme.water);
  const rx = [0, 3, 5, 6, 7, 8, 8][s];
  shadow(b, x, y + 1, rx + 1);
  if (s === 1) {
    b.ellipse(x, y, rx, 1, water[2]);
    if (blink(c, seed, 5)) b.px(x, y - 1, water[4]);
    return;
  }
  b.ellipse(x, y - 1, rx, Math.ceil(rx / 2), STONE[2]);
  b.ellipse(x, y - 2, rx - 1, Math.ceil(rx / 2) - 1, water[2]);
  b.hline(x - rx + 1, x + rx - 1, y - 2 - Math.ceil(rx / 2) + 1, STONE[4]);
  for (let i = -rx + 2; i < rx - 1; i += 3) if (blink(c, seed + i, 4)) b.px(x + i, y - 2, water[4]);
  if (s >= 3) {
    const ph = s >= 4 ? 9 : 6;
    b.rect(x - 1, y - ph, 2, ph - 2, STONE[3]);
    if (s >= 4) { b.ellipse(x, y - ph, 3, 1, STONE[2]); b.hline(x - 2, x + 2, y - ph - 1, water[3]); }
    // Water jet: animated droplets falling in arcs.
    for (let k = 0; k < 8; k++) {
      const p = c.motion ? (c.t * 1.4 + k / 8) % 1 : k / 8;
      const side = k % 2 ? 1 : -1;
      const dx = side * p * (s >= 4 ? 4 : 3);
      const dy = -ph - 3 - Math.sin(p * Math.PI) * 4 + p * (ph - 1);
      b.px(x + dx, y + dy, p < 0.3 ? water[4] : water[3]);
    }
  }
  if (s >= 6) {
    c.lights.push({ x, y: y - 8, r: 12, c: c.pal.glow, k: 0.45 });
    for (let k = 0; k < 4; k++) if (blink(c, seed + k)) b.px(x - 6 + k * 4, y - 13 - (k % 2) * 3, 0xffffff);
  }
}

export function gazebo(c: Ctx, x: number, y: number, s: number) {
  const { b, pal } = c;
  const roof = s >= 6 ? RED : s >= 5 ? ramp(0x5a6aa8) : ramp(0x7a4a3a);
  shadow(b, x, y, 10);
  b.ellipse(x, y, 9, 4, STONE[2]); b.ellipse(x, y - 1, 8, 3, STONE[3]);
  for (const px of [-7, -3, 3, 7]) b.rect(x + px, y - 14 + (Math.abs(px) === 3 ? 1 : 0), 1, 14 - (Math.abs(px) === 3 ? 2 : 0), px < 0 ? WOOD[1] : WOOD[3]);
  if (s === 1) { b.hline(x - 7, x + 7, y - 14, WOOD[2]); return; }
  if (s === 2) {
    for (let i = -9; i <= 9; i += 2) b.line(x + i, y - 15, x + i + 1, y - 16, WOOD[2]);
    b.hline(x - 9, x + 9, y - 14, WOOD[3]);
    for (let k = 0; k < 10; k++) b.px(x - 8 + k * 2, y - 16 - (k % 3 === 0 ? 1 : 0), pal.foliage[2 + (k % 3 === 0 ? 1 : 0)]);
    return;
  }
  const tier = (base: number, hw: number, h: number) => {
    for (let j = 0; j < h; j++) {
      const w = Math.round(hw * (1 - j / h)) + 1;
      for (let i = -w; i <= w; i++) b.px(x + i, base - j, j === 0 ? roof[0] : i < -w / 3 ? roof[3] : i > w / 3 ? roof[1] : roof[2]);
    }
    b.px(x - hw - 1, base + 1, roof[1]); b.px(x + hw + 1, base + 1, roof[1]);
  };
  tier(y - 14, 11, 7);
  if (s >= 6) tier(y - 21, 7, 6);
  b.px(x, s >= 6 ? y - 28 : y - 22, GOLD[3]);
  if (s >= 4) for (const lx of [-7, 7]) {
    b.rect(x + lx, y - 12, 1, 2, RED[2]); b.px(x + lx, y - 11, LAMP);
    c.lights.push({ x: x + lx, y: y - 11, r: 7, c: LAMP, k: 0.8 });
  }
  if (s === 5) blossoms(c, x, y - 17, 10, 3, 10, pal.blossom, 7);
  if (s >= 6) c.lights.push({ x, y: y - 10, r: 14, c: LAMP, k: 0.25 });
}

export function shrine(c: Ctx, x: number, y: number, s: number, seed: number) {
  const { b, pal } = c;
  shadow(b, x, y, 5);
  if (s === 1) {
    b.rect(x - 1, y - 6, 3, 6, STONE[2]); b.px(x - 1, y - 6, STONE[4]); b.px(x + 1, y - 1, STONE[1]);
    return;
  }
  if (s <= 3) {
    const w = s === 2 ? 3 : 4;
    b.rect(x - w, y - 6, w * 2 + 1, 6, WOOD[2]); b.rect(x - 1, y - 4, 3, 4, WOOD[0]);
    for (let j = 0; j < 3; j++) b.hline(x - w - 2 + j, x + w + 2 - j, y - 7 - j, j === 0 ? RED[1] : RED[2]);
    if (s === 3) { b.px(x, y - 3, LAMP); c.lights.push({ x, y: y - 3, r: 5, c: LAMP, k: 0.6 }); }
    return;
  }
  // Torii gate.
  const col = s >= 5 ? ramp(mix(RED[2], pal.glow, 0.25)) : RED;
  b.rect(x - 6, y - 14, 2, 14, col[2]); b.rect(x + 5, y - 14, 2, 14, col[1]);
  b.hline(x - 9, x + 9, y - 15, col[3]); b.hline(x - 9, x + 9, y - 16, col[2]); b.px(x - 10, y - 17, col[2]); b.px(x + 10, y - 17, col[2]);
  b.hline(x - 7, x + 7, y - 11, col[2]);
  b.rect(x - 1, y - 14, 2, 3, WOOD[0]);
  if (s >= 5) c.lights.push({ x, y: y - 10, r: 13, c: pal.glow, k: 0.35 });
  if (s >= 6)
    for (let k = 0; k < 4; k++) {
      const a = c.t * 0.9 + k * 1.57;
      const ox = Math.cos(a) * 9, oy = -8 + Math.sin(a) * 3;
      b.px(x + ox, y + oy, 0xffffff);
      c.lights.push({ x: x + ox, y: y + oy, r: 4, c: pal.glow, k: 0.7 });
    }
  if (blink(c, seed)) b.px(x, y - 18, 0xffffff);
}
