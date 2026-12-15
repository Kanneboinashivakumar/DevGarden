// 6. Layer-based scene renderer: sky → clouds → terrain → water → grass → objects → ambient life → lighting.
// Runs identically in the browser (animated) and on the server (README image).

import { biomeById, mix, palette, ramp, type Theme } from "../biomes";
import { DEPTH, GRID, H, iso, OX, W, type Layout, type Placement, type Tile } from "../garden";
import type { Progression } from "../progression";
import { hash, PixelBuffer } from "./pixel";
import * as S from "./sprites";

export interface SceneOpts {
  t: number;
  theme: Theme;
  night: number; // 0 day … 1 night
  motion: boolean;
  ambient: number; // 0..6
  /** Seconds since the growth reveal started; undefined = fully grown. */
  reveal?: number;
  /** Click reactions: placement index + start time. */
  effects?: { index: number; start: number }[];
  selected?: number;
}

interface Statics { key: string; sky: PixelBuffer; terrain: PixelBuffer }
const statics = new WeakMap<Layout, Statics>();

function buildSky(theme: Theme, seed: number) {
  const b = new PixelBuffer(W, H);
  for (let y = 0; y < H; y++) b.hline(0, W - 1, y, mix(theme.skyTop, theme.skyBottom, Math.min(1, y / 170)));
  // Distant mountains + tree line give depth behind the floating garden.
  const far = mix(theme.skyBottom, 0x4a7a9a, 0.35), near = mix(theme.skyBottom, 0x2f6a5a, 0.55);
  for (let x = 0; x < W; x++) {
    const h1 = 34 + Math.sin(x * 0.021 + seed) * 12 + Math.sin(x * 0.067 + seed * 2) * 5;
    for (let y = Math.round(150 - h1); y < H; y++) b.px(x, y, mix(far, theme.skyBottom, Math.max(0, (y - 150) / 120)));
    const h2 = 14 + Math.sin(x * 0.04 + seed * 3) * 6 + (hash(seed, Math.floor(x / 3)) > 0.5 ? 3 : 0);
    for (let y = Math.round(185 - h2); y < H; y++) b.px(x, y, mix(near, theme.skyBottom, Math.max(0, (y - 185) / 90)));
  }
  for (let y = 200; y < H; y++) b.hline(0, W - 1, y, theme.skyBottom, (y - 200) / 70);
  return b;
}

const OY_TOP = 60;
const DIRT = [0x8a5a34, 0x74482a, 0x5e3a22, 0x4a2e1c];

function diamondRows(sx: number, sy: number, fn: (x0: number, x1: number, y: number, cx: number) => void) {
  for (let r = 0; r < 8; r++) {
    const hw = r < 4 ? 2 * r + 2 : 2 * (7 - r) + 2;
    fn(sx - hw, sx + hw - 1, sy + r, sx);
  }
}

function buildTerrain(layout: Layout, theme: Theme) {
  const b = new PixelBuffer(W, H);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= GRID || y >= GRID ? null : layout.tiles[y * GRID + x]);
  const sorted = [...layout.land].sort((a, b2) => a.gx + a.gy - (b2.gx + b2.gy));
  for (const t of sorted) {
    const { x: sx, y: sy } = iso(t.gx, t.gy);
    const g = palette(biomeById(t.biome), theme).grass;
    if (!at(t.gx + 1, t.gy) || !at(t.gx, t.gy + 1)) {
      for (let d = DEPTH; d >= 1; d--)
        diamondRows(sx, sy + d, (x0, x1, y, cx) => {
          for (let x = x0; x <= x1; x++) {
            const left = x < cx;
            const n = hash(x, y, 3);
            let c = d <= 1 ? g[1] : d === 2 ? g[0] : DIRT[Math.min(3, Math.floor((d + n * 2) / 3.5))];
            if (d > 3 && n > 0.93) c = S.STONE[2];
            b.px(x, y, left ? mix(c, 0x1a1020, 0.28) : c);
          }
        });
    }
    const parity = (t.gx + t.gy) & 1 ? 0.04 : 0;
    diamondRows(sx, sy, (x0, x1, y) => {
      for (let x = x0; x <= x1; x++) {
        const n = hash(x >> 1, y >> 1, 11);
        let c: number;
        if (t.kind === "water") c = y === sy || y === sy + 1 ? 0x4a3a24 : 0x3a2e1e;
        else if (t.kind === "path") {
          const m = hash(Math.floor((x + (y & 2)) / 3), y >> 1, 5);
          c = m > 0.72 ? 0xe0cda4 : m < 0.2 ? 0x9a8462 : 0xcbb38a;
        } else {
          const patch = hash(x >> 3, y >> 2, 12) * 0.6 + hash(x >> 2, y >> 1, 13) * 0.4;
          c = patch > 0.66 ? mix(g[2], g[3], 0.55) : patch < 0.28 ? mix(g[2], g[1], 0.45) : g[2];
          if (n > 0.93) c = g[3];
          else if (n < 0.04) c = g[1];
        }
        // Sunlight from the top-left, a little shade toward the front.
        c = mix(c, 0x0a1a10, Math.max(0, Math.min(0.14, (y - OY_TOP) / 1400 - (x - OX) / 2600)));
        b.px(x, y, mix(c, 0x000000, parity));
      }
    });
    // Biome ground details.
    if (t.kind === "grass" && hash(layout.seed, t.gx, t.gy, 21) < 0.18) {
      const dx = sx + Math.round((hash(t.gx, t.gy, 1) - 0.5) * 8), dy = sy + 3 + Math.round(hash(t.gx, t.gy, 2) * 2);
      const pal = palette(biomeById(t.biome), theme);
      switch (t.biome) {
        case "crystal": b.px(dx, dy, pal.foliage[4]); b.px(dx, dy - 1, pal.foliage[3]); b.px(dx + 1, dy, pal.foliage[1]); break;
        case "mystic": b.px(dx, dy, 0xe8e0d0); b.px(dx - 1, dy - 1, 0xb04ad8); b.px(dx, dy - 1, 0xd070ff); b.px(dx + 1, dy - 1, 0xb04ad8); break;
        case "autumn": b.px(dx, dy, 0xe0652a); b.px(dx + 2, dy + 1, 0xffb43c); break;
        case "forest": b.px(dx, dy, g[0]); b.px(dx - 1, dy - 1, g[1]); b.px(dx + 1, dy - 1, g[1]); break;
        case "zen": b.px(dx, dy, S.STONE[3]); b.px(dx + 1, dy, S.STONE[1]); break;
        default: b.px(dx, dy, pal.flowers[0]); b.px(dx + 3, dy + 1, pal.flowers[1 % pal.flowers.length]);
      }
    }
  }
  return b;
}

function composite(dst: PixelBuffer, src: PixelBuffer) {
  const s = src.data, d = dst.data;
  for (let i = 0; i < s.length; i += 4)
    if (s[i + 3]) { d[i] = s[i]; d[i + 1] = s[i + 1]; d[i + 2] = s[i + 2]; d[i + 3] = 255; }
}

function cloud(b: PixelBuffer, x: number, y: number, s: number) {
  b.ellipse(x, y + 1, 9 * s, 3, 0xd8e4f2, 0.9);
  b.ellipse(x - 5 * s, y, 5 * s, 3, 0xffffff, 0.92);
  b.ellipse(x + 2 * s, y - 2, 6 * s, 4, 0xffffff, 0.92);
  b.ellipse(x + 7 * s, y, 4 * s, 2, 0xf4f8ff, 0.92);
}

const REVEAL_STEP = 0.32;
const REVEAL_FIRST = ["grass", "pond", "heartTree", "repoTree"];
const revealRank = (k: string) => (REVEAL_FIRST.indexOf(k) + 1 || 9);
export const revealDuration = (layout: Layout) =>
  Math.min(3.2, layout.placements.length * 0.06) + REVEAL_STEP * 6 + 0.4;

export function renderScene(b: PixelBuffer, layout: Layout, p: Progression, o: SceneOpts) {
  const key = `${o.theme.id}`;
  let st = statics.get(layout);
  if (!st || st.key !== key) {
    st = { key, sky: buildSky(o.theme, layout.seed % 7), terrain: buildTerrain(layout, o.theme) };
    statics.set(layout, st);
  }
  // Sun and moon sit just above the island's corners, so they stay in view at any zoom.
  let lx0 = W, lx1 = 0, ly0 = H;
  for (const t of layout.land) { const q = iso(t.gx, t.gy); lx0 = Math.min(lx0, q.x); lx1 = Math.max(lx1, q.x); ly0 = Math.min(ly0, q.y); }
  const moonX = lx0 + 14, sunX = lx1 - 14, skyY = Math.max(14, ly0 - 44);
  const night = Math.max(o.night, o.theme.id === "cyber" ? 0.55 : o.theme.id === "fantasy" ? 0.3 : 0);
  const t = o.t;
  b.copyFrom(st.sky);
  b.id = 0;

  // Sun + clouds (sky layer).
  if (night < 1) {
    b.ellipse(sunX, skyY, 8, 8, 0xfff4c0, 1 - night);
    b.glow(sunX, skyY, 22, 0xffe9a0, 0.6 * (1 - night));
  }
  for (let i = 0; i < 4; i++) {
    const x = ((hash(layout.seed, i) * (W + 80) + (o.motion ? t * (2.5 + i * 0.8) : 0)) % (W + 80)) - 40;
    cloud(b, x, 16 + i * 11, i === 1 ? 1.3 : 1);
  }
  composite(b, st.terrain);

  const ctx: S.Ctx = { b, t, motion: o.motion, theme: o.theme, night, lights: [], pal: palette(biomeById(p.mainBiome), o.theme) };
  const palOf = (id: string) => palette(biomeById(id), o.theme);
  const water = ramp(o.theme.water);

  // Reveal ordering: heart tree first, then repo sections, then the rest.
  const order = new Map<Placement, number>();
  [...layout.placements]
    .sort((a, c) => revealRank(a.obj.kind) - revealRank(c.obj.kind))
    .forEach((pl, i) => order.set(pl, Math.min(3.2, i * 0.06)));
  const shown = (pl: Placement) => {
    if (o.reveal === undefined) return pl.obj.stage;
    const e = o.reveal - order.get(pl)!;
    return e < 0 ? 0 : Math.min(pl.obj.stage, Math.floor(e / REVEAL_STEP) + 1);
  };

  for (const pl of layout.placements) {
    const s = shown(pl);
    if (!s) continue;
    b.id = pl.index;
    ctx.pal = palOf(pl.obj.biome);
    let { x, y } = pl;
    const fx = o.effects?.find((e) => e.index === pl.index && t - e.start < 0.6);
    if (fx) y -= Math.round(Math.sin(((t - fx.start) / 0.6) * Math.PI) * 3);
    if (o.selected === pl.index && pl.obj.kind !== "grass" && pl.obj.kind !== "pond") {
      const id = b.id;
      b.id = 0;
      const pulse = o.motion ? (Math.sin(t * 5) + 1) / 2 : 1;
      for (let a = 0; a < 40; a++) b.px(pl.x + Math.cos((a / 40) * Math.PI * 2) * 9, pl.y + Math.sin((a / 40) * Math.PI * 2) * 4.5, 0xfff3a0, 0.5 + pulse * 0.5);
      b.id = id;
    }
    switch (pl.obj.kind) {
      case "grass": {
        b.id = 0; // tufts stay unoutlined/unpickable; grass is listed in the Stats panel
        const per = [0, 1, 2, 3, 4, 5, 7][s];
        for (const tile of layout.land) {
          if (tile.kind !== "grass") continue;
          const g = palOf(tile.biome).grass;
          const { x: tx, y: ty } = iso(tile.gx, tile.gy);
          for (let k = 0; k < per; k++) {
            const h0 = hash(layout.seed, tile.gx, tile.gy, k);
            const bx = tx + Math.round((h0 - 0.5) * 10), by = ty + 2 + Math.round(hash(tile.gx, tile.gy, k, 4) * 4);
            const hgt = 2 + Math.round(h0 * (1 + s / 2));
            const sw = o.motion ? Math.round(Math.sin(t * 1.6 + tile.gx * 0.6 + tile.gy * 0.4 + k) * 0.8) : 0;
            b.px(bx, by, g[1]);
            for (let j = 1; j < hgt; j++) b.px(bx + (j === hgt - 1 ? sw : 0), by - j, j === hgt - 1 ? g[4] : g[3]);
            b.px(bx + 1, by - 1, g[2]);
            if (s >= 5 && h0 > 0.85) b.px(bx + sw, by - hgt, palOf(tile.biome).flowers[k % 3]);
          }
        }
        break;
      }
      case "pond": drawPond(ctx, layout.pond, s, water, layout.seed); break;
      case "heartTree": S.tree(ctx, x, y, s, ctx.pal.species, pl.seed, true); break;
      case "repoTree": S.tree(ctx, x, y, s, ctx.pal.species, pl.seed); break;
      case "flower": S.flower(ctx, x, y, s, pl.seed); break;
      case "bush": S.bush(ctx, x, y, s, pl.seed); break;
      case "rock": S.rock(ctx, x, y, s, pl.seed); break;
      case "lantern": S.lantern(ctx, x, y, s, pl.seed); break;
      case "collectible": S.collectible(ctx, x, y, s, pl.seed); break;
      case "bridge": S.bridge(ctx, x, y, s); break;
      case "bench": S.bench(ctx, x, y, s); break;
      case "board": S.board(ctx, x, y, s, Math.floor(pl.seed * 10)); break;
      case "fountain": S.fountain(ctx, x, y, s, pl.seed); break;
      case "gazebo": S.gazebo(ctx, x, y, s); break;
      case "shrine": S.shrine(ctx, x, y, s, pl.seed); break;
    }
    // Growth sparkle when an object steps up a stage during the reveal.
    if (o.reveal !== undefined && s > 0) {
      const e = o.reveal - order.get(pl)!;
      if (e < pl.obj.stage * REVEAL_STEP && e % REVEAL_STEP < 0.14) {
        b.id = 0;
        for (let k = 0; k < 4; k++) b.px(x + Math.cos(k * 1.57 + e * 9) * 5, y - 6 + Math.sin(k * 1.57 + e * 9) * 4, 0xfffbd0);
      }
    }
  }
  b.id = 0;
  outline(b);

  // Click particles.
  for (const e of o.effects ?? []) {
    const a = t - e.start;
    const pl = layout.placements[e.index - 1];
    if (!pl || a > 0.9) continue;
    const pal = palOf(pl.obj.biome);
    const cols = pl.obj.kind === "flower" ? pal.flowers : pl.obj.kind.endsWith("Tree") ? [pal.foliage[3], pal.blossom[3]] : [0xfff3a0, 0xffffff];
    for (let k = 0; k < 10; k++) {
      const ang = (k / 10) * Math.PI * 2 + hash(k, e.start) * 0.5;
      const sp = 14 + hash(k, 3) * 10;
      b.px(pl.x + Math.cos(ang) * sp * a, pl.y - 10 + Math.sin(ang) * sp * a * 0.6 + a * a * 20, cols[k % cols.length], 1 - a);
    }
  }

  ambient(ctx, layout, o.ambient, o.motion ? t : 0);
  // Today: fresh dew glints across the garden after a day with contributions.
  if (p.mood?.kind === "fresh")
    for (let k = 0; k < 24; k++) {
      const tile = layout.land[Math.floor(hash(layout.seed, k, 31) * layout.land.length)];
      const { x: sx, y: sy } = iso(tile.gx, tile.gy);
      const tw = Math.sin((o.motion ? t : 1) * 3 + k * 2.3);
      if (tw < 0.55) continue;
      const gx = sx + Math.round((hash(k, 32) - 0.5) * 10), gy = sy + 3 + Math.round(hash(k, 33) * 3);
      b.px(gx, gy, 0xffffff, tw);
      if (tw > 0.9) { b.px(gx - 1, gy, 0xe8fff8, 0.6); b.px(gx + 1, gy, 0xe8fff8, 0.6); b.px(gx, gy - 1, 0xe8fff8, 0.6); }
    }

  // Lighting.
  if (night > 0) b.tint(1 - 0.62 * night, 1 - 0.55 * night, 1 - 0.28 * night);
  if (night > 0.3) {
    for (let k = 0; k < 40; k++) {
      const sx = Math.floor(hash(k, 1) * W), sy = Math.floor(hash(k, 2) * 70);
      if (st.terrain.data[(sy * W + sx) * 4 + 3]) continue;
      b.px(sx, sy, 0xffffff, (night - 0.3) * (o.motion && Math.sin(t * 2 + k) > 0.7 ? 0.4 : 1));
    }
    b.ellipse(moonX, skyY, 6, 6, 0xf0f4ff, night);
    b.ellipse(moonX + 3, skyY - 2, 5, 5, mix(o.theme.skyTop, 0x000000, 0.6), night);
    b.glow(moonX, skyY, 16, 0xa0b8ff, 0.5 * night);
    if (o.ambient >= 6)
      for (let x = 0; x < W; x += 1) {
        const yy = 26 + Math.sin(x * 0.03 + t * 0.4) * 8 + Math.sin(x * 0.011) * 6;
        for (let j = 0; j < 10; j++) b.px(x, yy + j, j < 5 ? 0x7affc8 : 0xb07aff, 0.12 * night * (1 - j / 10));
      }
  }
  const lk = 0.25 + night * 0.55;
  for (const l of ctx.lights) b.glow(l.x, l.y, l.r, l.c, l.k * lk);
}

function drawPond(c: S.Ctx, pond: Tile[], s: number, water: number[], seed: number) {
  const { b, t } = c;
  const tt = c.motion ? t : 0;
  for (const tile of pond) {
    const { x: sx, y: sy } = iso(tile.gx, tile.gy);
    diamondRows(sx, sy + 1, (x0, x1, y) => {
      for (let x = x0; x <= x1; x++) {
        const n = hash(x >> 1, y, 4);
        const shimmer = Math.sin(x * 0.7 + y * 1.9 + tt * 2.2) + Math.sin(x * 0.23 - tt * 1.3);
        b.px(x, y, shimmer > 1.75 ? water[4] : shimmer > 1.2 ? water[3] : n < 0.3 ? water[1] : water[2]);
      }
    });
  }
  // Lily pads (3+), fish (4+), stone rim (5+), waterfall (6).
  pond.forEach((tile, i) => {
    const { x: sx, y: sy } = iso(tile.gx, tile.gy);
    if (s >= 3 && hash(seed, i, 1) < 0.45) {
      const lx = sx + Math.round((hash(seed, i, 2) - 0.5) * 6), ly = sy + 4;
      b.ellipse(lx, ly, 2, 1, c.pal.grass[2]); b.px(lx + 1, ly, c.pal.grass[0]);
      if (hash(seed, i, 3) < 0.5) { b.px(lx, ly - 1, 0xffb0d0); b.px(lx - 1, ly - 1, 0xffd0e4); }
    }
    if (s >= 5 && hash(seed, i, 5) < 0.5) { b.px(sx - 7, sy + 4, S.STONE[3]); b.px(sx - 6, sy + 4, S.STONE[2]); }
  });
  if (s >= 4)
    for (let k = 0; k < Math.min(pond.length, s); k++) {
      const tile = pond[(k * 3) % pond.length];
      const { x: sx, y: sy } = iso(tile.gx, tile.gy);
      const a = tt * (0.6 + k * 0.1) + k * 2;
      const fx = sx + Math.cos(a) * 4, fy = sy + 4 + Math.sin(a) * 1.5;
      const col = k % 2 ? 0xff8a3c : 0xffffff;
      b.px(fx, fy, col); b.px(fx - Math.sign(Math.cos(a + 1.57)) , fy, k % 2 ? 0xd85a2a : 0xffa060);
    }
  if (s >= 6) {
    const back = pond.reduce((m, x) => (x.gx + x.gy < m.gx + m.gy ? x : m), pond[0]);
    const { x: sx, y: sy } = iso(back.gx, back.gy);
    // Rocky cliff with a waterfall pouring into the pond.
    for (let j = 0; j < 20; j++) for (let i = -8; i <= 8; i++) {
      if (Math.abs(i) > 8 - j / 4 + hash(i, j) * 2) continue;
      const l = -i / 8 + (hash(seed, i, j) - 0.5);
      b.px(sx + i, sy + 2 - j, l > 0.4 ? S.STONE[3] : l > -0.3 ? S.STONE[2] : S.STONE[1]);
    }
    for (let i = -8; i <= 8; i += 2) b.px(sx + i, sy - 18 + Math.abs(i) / 2, c.pal.grass[3]);
    for (let j = 0; j < 20; j++) for (let i = -2; i <= 2; i++) {
      const flow = Math.sin((j - tt * 14) * 0.9 + i * 2);
      b.px(sx + i, sy + 3 - j, flow > 0.5 ? water[4] : flow > -0.3 ? water[3] : water[2]);
    }
    for (let k = 0; k < 6; k++) b.px(sx - 4 + k * 1.6, sy + 4 + Math.sin(tt * 6 + k) * 0.8, 0xffffff, 0.8);
    c.lights.push({ x: sx, y: sy - 4, r: 10, c: water[4], k: 0.3 });
  }
}

function ambient(c: S.Ctx, layout: Layout, level: number, t: number) {
  const { b, pal, night } = c;
  const land = layout.land;
  if (!land.length) return;
  const cx = OX, cy = 66 + 76;
  // Drifting leaves (2+) / petals (4+ or theme).
  const petals = c.theme.petals ?? (level >= 4 ? pal.blossom[3] : null);
  const leafCount = level >= 2 ? 6 + level * 2 : 0;
  for (let k = 0; k < leafCount; k++) {
    const p = (t * (0.05 + hash(k, 1) * 0.04) + hash(k, 2)) % 1;
    const x = (hash(k, 3) * W + p * 140 + Math.sin(t * 2 + k) * 4) % W;
    const y = p * 200 + 20;
    b.px(x, y, petals && k % 2 ? petals : pal.foliage[3], 0.9);
    if (k % 3 === 0) b.px(x + 1, y, petals ?? pal.foliage[2], 0.7);
  }
  // Butterflies (3+).
  if (level >= 3)
    for (let k = 0; k < Math.min(6, level - 1); k++) {
      const x = cx + Math.sin(t * 0.37 + k * 2.1) * (60 + k * 8) + Math.sin(t * 1.3 + k) * 6;
      const y = cy - 20 + Math.cos(t * 0.29 + k * 1.3) * 30 + Math.sin(t * 2.1 + k) * 3;
      const col = pal.flowers[k % pal.flowers.length];
      const up = Math.sin(t * 14 + k * 3) > 0;
      b.px(x, y, 0x2a1a10);
      b.px(x - 1, y + (up ? -1 : 0), col); b.px(x + 1, y + (up ? -1 : 0), col);
      if (up) { b.px(x - 2, y - 2, col); b.px(x + 2, y - 2, col); } else { b.px(x - 2, y, col); b.px(x + 2, y, col); }
    }
  // Fireflies (night, or 5+ at dusk).
  const ff = night > 0.25 ? 8 + level * 3 : 0;
  for (let k = 0; k < ff; k++) {
    const tile = land[Math.floor(hash(layout.seed, k, 6) * land.length)];
    const { x: sx, y: sy } = iso(tile.gx, tile.gy);
    const x = sx + Math.sin(t * 0.7 + k) * 8, y = sy - 6 + Math.cos(t * 0.9 + k * 1.7) * 5;
    const on = (Math.sin(t * 2.4 + k * 1.9) + 1) / 2;
    if (on < 0.2) continue;
    b.px(x, y, 0xf4ff9a, on);
    c.lights.push({ x, y, r: 5, c: 0xd8ff6a, k: on * 0.9 });
  }
}

/** Selective dark outline around every object so shapes read clearly against grass and each other. */
function outline(b: PixelBuffer) {
  const { w, h, ids, data } = b;
  const mark = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const id = ids[p];
      if (id) continue;
      if (ids[p - 1] || ids[p + 1] || ids[p - w] || ids[p + w]) mark[p] = 1;
    }
  for (let p = 0; p < mark.length; p++)
    if (mark[p]) {
      const i = p * 4;
      data[i] = data[i] * 0.42 + 6;
      data[i + 1] = data[i + 1] * 0.42 + 10;
      data[i + 2] = data[i + 2] * 0.42 + 14;
    }
}
