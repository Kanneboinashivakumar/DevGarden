// 4. Garden state generation: turns a Progression into a deterministic isometric layout.
// Placement is seeded by username (stable look), never random progression.

import type { GardenObject, Progression } from "./progression";
import { hash, strHash } from "./render/pixel";

export const GRID = 20;
/** Wide buffer so the whole island fits on wide screens without cropping. */
export const W = 576;
export const H = 256;
export const OX = 288;
export const OY = 66;
export const DEPTH = 12;

export type TileKind = "grass" | "path" | "water";
export interface Tile { gx: number; gy: number; kind: TileKind; biome: string; edge: boolean }
export interface Placement { obj: GardenObject; gx: number; gy: number; x: number; y: number; seed: number; index: number }

export interface Layout {
  seed: number;
  tiles: (Tile | null)[];
  land: Tile[];
  placements: Placement[];
  pond: Tile[];
  stage: number;
}

export const iso = (gx: number, gy: number) => ({ x: OX + (gx - gy) * 8, y: OY + (gx + gy) * 4 });
const C = GRID / 2;

const POND_TILES = [0, 1, 3, 5, 8, 11, 14];

/** Every earned object must be visible: grow the island until everything fits. */
export function buildLayout(p: Progression, username: string): Layout {
  let extra = 0;
  for (;;) {
    const l = layoutWith(p, username, extra);
    const placed = new Set(l.placements.map((x) => x.obj));
    if (p.objects.every((o) => placed.has(o)) || l.land.length >= GRID * GRID - 40) return l;
    extra += 12;
  }
}

function layoutWith(p: Progression, username: string, extra: number): Layout {
  const seed = strHash(username.toLowerCase());
  const tiles: (Tile | null)[] = Array(GRID * GRID).fill(null);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= GRID || y >= GRID ? null : tiles[y * GRID + x]);

  // Land grows with sections (repos) and global stage.
  // Land fits what was earned: dense and cozy for new accounts, never a big empty field.
  const needTiles = p.objects.filter((o) => o.kind !== "grass" && o.kind !== "pond").length;
  const pondTiles = POND_TILES[p.objects.find((o) => o.kind === "pond")?.stage ?? 0];
  const want = Math.min(GRID * GRID - 40, Math.max(26, Math.round(10 + needTiles * 1.3 + pondTiles + p.sections.length * 3 + p.stage * 4) + extra));
  const order: { gx: number; gy: number; d: number }[] = [];
  for (let gy = 0; gy < GRID; gy++)
    for (let gx = 0; gx < GRID; gx++) {
      const d = Math.hypot(gx + 0.5 - C, gy + 0.5 - C) + hash(seed, gx, gy) * 1.8;
      if (gx > 0 && gy > 0 && gx < GRID - 1 && gy < GRID - 1) order.push({ gx, gy, d });
    }
  order.sort((a, b) => a.d - b.d);
  for (const o of order.slice(0, want)) tiles[o.gy * GRID + o.gx] = { gx: o.gx, gy: o.gy, kind: "grass", biome: p.mainBiome, edge: false };
  const land = tiles.filter(Boolean) as Tile[];
  const radius = Math.sqrt(want / Math.PI);

  // Section anchors around the core; tiles take the biome of the nearest anchor (Voronoi).
  const anchors = p.sections.map((s, i) => {
    const ang = i * 2.39996 + (seed % 628) / 100;
    const r = Math.min(radius - 1.5, 2.6 + Math.sqrt(i + 1) * 1.3);
    let best = land[0], bd = Infinity;
    const tx = C + Math.cos(ang) * r, ty = C + Math.sin(ang) * r;
    for (const t of land) {
      const d = Math.hypot(t.gx + 0.5 - tx, t.gy + 0.5 - ty);
      if (d < bd) { bd = d; best = t; }
    }
    return { ...s, gx: best.gx, gy: best.gy };
  });
  for (const t of land) {
    if (Math.hypot(t.gx + 0.5 - C, t.gy + 0.5 - C) < 2.2 || !anchors.length) continue;
    let bd = Infinity;
    for (const a of anchors) {
      const d = Math.hypot(t.gx - a.gx, t.gy - a.gy) + hash(seed, t.gx * 3, t.gy * 7) * 0.8;
      if (d < bd) { bd = d; t.biome = a.biome; }
    }
  }
  for (const t of land) t.edge = !at(t.gx + 1, t.gy) || !at(t.gx, t.gy + 1) || !at(t.gx - 1, t.gy) || !at(t.gx, t.gy - 1);

  // Pond: grows from a fixed spot in front-right of the core.
  const pondObj = p.objects.find((o) => o.kind === "pond");
  const pond: Tile[] = [];
  if (pondObj) {
    const pc = { x: C + 2.5, y: C - 1.5 };
    const cands = land
      .filter((t) => !t.edge && [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, -1]].every(([dx, dy]) => at(t.gx + dx, t.gy + dy)))
      .map((t) => ({ t, d: Math.hypot(t.gx - pc.x, t.gy - pc.y) + hash(seed, t.gx, t.gy, 9) * 0.6 }))
      .sort((a, b) => a.d - b.d);
    for (const c of cands.slice(0, POND_TILES[pondObj.stage])) {
      c.t.kind = "water";
      pond.push(c.t);
    }
  }

  // Paths (stage 3+): from the core to each section anchor.
  if (p.stage >= 3) {
    for (const a of anchors) {
      let x = Math.round(C), y = Math.round(C);
      while (x !== a.gx || y !== a.gy) {
        if (x !== a.gx && (y === a.gy || hash(seed, x, y, 5) < 0.5)) x += Math.sign(a.gx - x);
        else y += Math.sign(a.gy - y);
        const t = at(x, y);
        if (t && t.kind === "grass" && !(x === a.gx && y === a.gy)) t.kind = "path";
      }
    }
  }

  // Object placement.
  const used = new Set<number>();
  const key = (x: number, y: number) => y * GRID + x;
  const free = (t: Tile) => t.kind === "grass" && !used.has(key(t.gx, t.gy));
  const claim = (t: Tile, r = 0) => {
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) used.add(key(t.gx + dx, t.gy + dy));
  };
  const nearest = (x: number, y: number, ok: (t: Tile) => boolean = free) => {
    let best: Tile | null = null, bd = Infinity;
    for (const t of land) {
      if (!ok(t)) continue;
      const d = Math.hypot(t.gx - x, t.gy - y) + hash(seed, t.gx, t.gy, 2) * 0.3;
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  };

  const placements: Placement[] = [];
  const place = (obj: GardenObject, t: Tile | null, r = 0) => {
    if (!t) return;
    claim(t, r);
    const s = iso(t.gx, t.gy);
    placements.push({ obj, gx: t.gx, gy: t.gy, x: s.x, y: s.y + 4, seed: hash(seed, t.gx, t.gy, strHash(obj.id)), index: 0 });
  };
  const byKind = (k: GardenObject["kind"]) => p.objects.filter((o) => o.kind === k);

  // Reserve the heart tree spot first so nothing overlaps it.
  const heart = byKind("heartTree")[0];
  const core = nearest(C - 0.5, C - 0.5)!;
  if (heart) place(heart, core, 1);
  else claim(core, 1);

  for (const o of byKind("repoTree")) {
    const a = anchors.find((x) => `repo:${x.repo}` === o.id);
    place(o, a ? nearest(a.gx, a.gy) : nearest(C + 4, C + 4), o.stage >= 4 ? 1 : 0);
  }
  // Legacy repo trees (repo gone): place on the outskirts.
  const spots: [GardenObject["kind"], number, number, number][] = [
    ["gazebo", C - 3, C + 2, 1],
    ["fountain", C + 1, C + 3, 0],
    ["shrine", C - 3, C - 3, 0],
    ["board", C + 3, C + 3, 0],
  ];
  for (const [k, x, y, r] of spots) for (const o of byKind(k)) place(o, nearest(x, y), r);

  const bridge = byKind("bridge")[0];
  if (bridge && pond.length) {
    const cx = pond.reduce((n, t) => n + t.gx, 0) / pond.length;
    const cy = pond.reduce((n, t) => n + t.gy, 0) / pond.length;
    place(bridge, nearest(cx, cy, (t) => t.kind === "water"));
  }
  if (pondObj && pond.length) {
    // The pond object is drawn with the water tiles; anchor it at the back-most tile for depth.
    const back = [...pond].sort((a, b) => a.gx + a.gy - (b.gx + b.gy))[0];
    const s = iso(back.gx, back.gy);
    placements.push({ obj: pondObj, gx: back.gx, gy: back.gy, x: s.x, y: s.y + 4, seed, index: 0 });
  }

  // Benches by the pond / core, lanterns along paths, collectibles ring the heart tree.
  const pondC = pond[0] ?? core;
  byKind("bench").forEach((o, i) => place(o, nearest(pondC.gx + Math.cos(i * 1.4) * 2.5, pondC.gy + Math.sin(i * 1.4) * 2.5)));
  const paths = land.filter((t) => t.kind === "path");
  byKind("lantern").forEach((o, i) => {
    const pt = paths[Math.floor((i + 0.5) * (paths.length / Math.max(1, byKind("lantern").length)))];
    place(o, pt ? nearest(pt.gx + 0.6, pt.gy - 0.6) : nearest(C + Math.cos(i * 2.1) * 3, C + Math.sin(i * 2.1) * 3));
  });
  byKind("collectible").forEach((o, i) => place(o, nearest(C + Math.cos(i * 1.05 + 0.4) * 2.2, C + Math.sin(i * 1.05 + 0.4) * 2.2)));

  // Scatter: deterministic shuffle of the remaining land.
  const scatter = land.filter(free).sort((a, b) => hash(seed, a.gx, a.gy, 77) - hash(seed, b.gx, b.gy, 77));
  let si = 0;
  for (const k of ["rock", "bush", "flower"] as const)
    for (const o of byKind(k)) {
      while (si < scatter.length && !free(scatter[si])) si++;
      if (si < scatter.length) place(o, scatter[si++]);
    }

  // Legacy objects whose kind had no slot logic above (e.g. removed repos).
  for (const o of p.objects) if (!placements.some((pl) => pl.obj === o) && o.kind !== "grass" && o.kind !== "pond") place(o, nearest(C + 5, C - 5));

  const grass = byKind("grass")[0];
  if (grass) placements.push({ obj: grass, gx: -1, gy: -1, x: 0, y: 0, seed, index: 0 });

  placements.sort((a, b) => a.gx + a.gy - (b.gx + b.gy) || a.x - b.x);
  placements.forEach((pl, i) => (pl.index = i + 1));
  return { seed, tiles, land, placements, pond, stage: p.stage };
}
