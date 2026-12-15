"use client";

// Clean low-poly 3D garden (Three.js). Same layout + progression as the pixel renderer,
// so every object is in the same place, at the same stage, with the same explanation.

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { biomeById, mix, palette, ramp, type Palette, type Theme } from "@/lib/biomes";
import { buildLayout, GRID, type Placement } from "@/lib/garden";
import type { GardenObject, Progression } from "@/lib/progression";
import { hash } from "@/lib/render/pixel";
import type { CameraApi } from "./GardenCanvas";

interface Props {
  progression: Progression;
  seed: string;
  theme: Theme;
  night?: number;
  revealKey?: string | number;
  selectedId?: string | null;
  onSelect?: (o: GardenObject | null) => void;
  api?: React.RefObject<CameraApi | null>;
  labels?: boolean;
  autoRotate?: boolean;
  /** Shift the island sideways in the view (hero layout). */
  offsetX?: number;
  interactive?: boolean;
  label?: string;
}

const C = GRID / 2;
const TOP = 0.12; // ground surface height
const LABELLED: Partial<Record<GardenObject["kind"], string>> = {
  heartTree: "💚", repoTree: "", pond: "💧", fountain: "⛲", gazebo: "🚀", shrine: "⛩️", board: "🤝", bridge: "🌉",
};

// ---------- shared materials / geometries ----------
const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: number, opts: { emissive?: number; glow?: number; rough?: number; metal?: number; opacity?: number } = {}) {
  const key = `${color}|${opts.emissive ?? 0}|${opts.glow ?? 0}|${opts.rough ?? 0.85}|${opts.metal ?? 0}|${opts.opacity ?? 1}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color, flatShading: true, roughness: opts.rough ?? 0.85, metalness: opts.metal ?? 0,
      emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.glow ?? 0,
      transparent: (opts.opacity ?? 1) < 1, opacity: opts.opacity ?? 1,
    });
    mats.set(key, m);
  }
  return m;
}
const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 7),
  trunk: new THREE.CylinderGeometry(0.35, 0.5, 1, 6),
  cone: new THREE.ConeGeometry(0.5, 1, 7),
  pyramid: new THREE.ConeGeometry(0.71, 1, 4),
  ico: new THREE.IcosahedronGeometry(0.5, 0),
  ico1: new THREE.IcosahedronGeometry(0.5, 1),
  dodeca: new THREE.DodecahedronGeometry(0.5, 0),
  octa: new THREE.OctahedronGeometry(0.5, 0),
  sphere: new THREE.SphereGeometry(0.5, 8, 6),
  torus: new THREE.TorusGeometry(0.5, 0.04, 6, 32),
  star: (() => {
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 0.22 : 0.5, a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) s.moveTo(Math.cos(a) * r, Math.sin(a) * r); else s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: false });
    g.center();
    return g;
  })(),
};

function part(geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, sx: number, sy = sx, sz = sx) {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const WOOD = 0x8a5a34, WOOD_D = 0x5e3a22, STONE = 0x9aa3ae, STONE_D = 0x6c7580, LAMP = 0xffcf6b, RED = 0xc8402e;

interface Anim { obj: THREE.Object3D; kind: "sway" | "bob" | "spin" | "flicker" | "orbit" | "flow"; phase: number; amp?: number; base?: number; light?: THREE.PointLight | THREE.Mesh }

// ---------- object builders ----------
function tree(g: THREE.Group, s: number, pal: Palette, sd: number, big: boolean, anims: Anim[]) {
  const sp = pal.species;
  const k = (big ? 1.3 : 1) * [0.35, 0.55, 0.8, 1, 1.15, 1.3][s - 1];
  if (s === 1) {
    g.add(part(G.sphere, mat(0x5a3a20), 0, 0.02, 0, 0.35, 0.12, 0.35));
    const sprout = new THREE.Group();
    sprout.add(part(G.cyl, mat(pal.foliage[2]), 0, 0.1, 0, 0.03, 0.2, 0.03));
    sprout.add(part(G.sphere, mat(pal.foliage[3]), -0.06, 0.2, 0, 0.12, 0.04, 0.07));
    sprout.add(part(G.sphere, mat(pal.foliage[3]), 0.06, 0.24, 0, 0.12, 0.04, 0.07));
    g.add(sprout);
    anims.push({ obj: sprout, kind: "sway", phase: sd * 10, amp: 0.15 });
    return;
  }
  const trunkH = 0.35 + k * 0.7;
  const bark = sp === "crystal" ? 0xa8b4d0 : sp === "mystic" ? 0x4a3a5a : WOOD;
  g.add(part(G.trunk, mat(bark), 0, trunkH / 2, 0, 0.12 + k * 0.1, trunkH, 0.12 + k * 0.1));
  const crown = new THREE.Group();
  crown.position.y = trunkH;
  g.add(crown);
  anims.push({ obj: crown, kind: "sway", phase: sd * 10, amp: 0.035 });
  const leaf = sp === "cherry" && s >= 3 ? pal.blossom : pal.foliage;
  const glow = s >= 6 ? 0.35 : 0;
  if (sp === "pine") {
    const n = Math.min(4, s);
    for (let i = 0; i < n; i++) {
      const w = k * (0.9 - i * 0.16);
      crown.add(part(G.cone, mat(i % 2 ? pal.foliage[2] : pal.foliage[1], { emissive: pal.glow, glow: glow * 0.5 }), 0, 0.15 + i * k * 0.32, 0, w, k * 0.6, w));
    }
  } else if (sp === "crystal") {
    crown.add(part(G.ico, mat(mix(pal.foliage[1], 0x2a6a5a, 0.4)), 0, 0.2, 0, k * 0.8));
    const n = 2 + s * 2;
    for (let i = 0; i < n; i++) {
      const a = hash(sd, i) * Math.PI * 2, r = k * 0.35 * Math.sqrt(hash(sd, i, 2));
      const c = i % 4 === 0 && s >= 5 ? pal.blossom[3] : pal.foliage[3];
      const shard = part(G.octa, mat(c, { emissive: c, glow: s >= 4 ? 0.45 : 0.15, rough: 0.25, metal: 0.1 }), Math.cos(a) * r, 0.25 + hash(sd, i, 3) * k * 0.5, Math.sin(a) * r, k * 0.22, k * (0.4 + hash(sd, i, 4) * 0.3), k * 0.22);
      shard.rotation.z = (hash(sd, i, 5) - 0.5) * 0.6;
      crown.add(shard);
    }
  } else {
    const main = part(G.ico, mat(leaf[2], { emissive: sp === "mystic" ? pal.glow : 0, glow: sp === "mystic" ? 0.25 + glow : glow * 0.4 }), 0, k * 0.35, 0, k * 1.1, k * 0.95, k * 1.1);
    main.rotation.y = sd * 6;
    crown.add(main);
    if (s >= 4) {
      crown.add(part(G.ico, mat(leaf[1]), -k * 0.45, k * 0.15, k * 0.1, k * 0.65));
      crown.add(part(G.ico, mat(leaf[3]), k * 0.4, k * 0.25, -k * 0.15, k * 0.6));
      crown.add(part(G.ico, mat(leaf[3]), 0, k * 0.75, 0, k * 0.55));
    }
    if (sp === "willow")
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        crown.add(part(G.box, mat(pal.foliage[1]), Math.cos(a) * k * 0.5, -k * 0.05, Math.sin(a) * k * 0.5, 0.04, k * 0.5, 0.04));
      }
    if (s >= 5 || (sp === "cherry" && s >= 3)) {
      const bl = sp === "maple" ? ramp(0xffc23c) : pal.blossom;
      for (let i = 0; i < s * 3; i++) {
        const a = hash(sd, i, 7) * Math.PI * 2, el = hash(sd, i, 8) * 1.2;
        crown.add(part(G.ico, mat(bl[3 + (i % 2)], { emissive: bl[3], glow: s >= 6 ? 0.3 : 0 }), Math.cos(a) * k * 0.55, k * (0.3 + el * 0.4), Math.sin(a) * k * 0.55, k * 0.16));
      }
    }
  }
  if (s >= 6) {
    const light = new THREE.PointLight(pal.glow, 0, 2.5);
    light.position.y = trunkH + k * 0.4;
    g.add(light);
    anims.push({ obj: light, kind: "flicker", phase: sd, base: 0.6 });
  }
}

function flower(g: THREE.Group, s: number, pal: Palette, sd: number, anims: Anim[]) {
  const col = pal.flowers[Math.floor(hash(sd, 1) * pal.flowers.length)];
  const one = (x: number, z: number, h: number, size: number, i: number) => {
    const f = new THREE.Group();
    f.position.set(x, 0, z);
    f.add(part(G.cyl, mat(pal.grass[1]), 0, h / 2, 0, 0.025, h, 0.025));
    if (s === 1) f.add(part(G.sphere, mat(ramp(col)[1]), 0, h, 0, 0.06));
    else {
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        f.add(part(G.sphere, mat(col, { emissive: col, glow: s >= 6 ? 0.5 : 0 }), Math.cos(a) * size * 0.5, h, Math.sin(a) * size * 0.5, size * 0.55, size * 0.25, size * 0.55));
      }
      f.add(part(G.sphere, mat(0xffd23f), 0, h + 0.01, 0, size * 0.4));
    }
    g.add(f);
    anims.push({ obj: f, kind: "sway", phase: sd * 7 + i, amp: 0.12 });
  };
  const size = [0, 0.1, 0.12, 0.16, 0.16, 0.2, 0.22][s];
  if (s <= 3) one(0, 0, 0.15 + s * 0.06, size, 0);
  else {
    one(-0.12, 0.05, 0.25, size, 0);
    one(0.12, -0.04, 0.3, size, 1);
    one(0, 0.12, 0.36, size * 1.1, 2);
  }
  if (s >= 6) {
    const l = new THREE.PointLight(col, 0, 1.2);
    l.position.y = 0.4;
    g.add(l);
    anims.push({ obj: l, kind: "flicker", phase: sd, base: 0.5 });
  }
}

function bush(g: THREE.Group, s: number, pal: Palette, sd: number) {
  const k = [0.15, 0.25, 0.33, 0.4, 0.45, 0.5][s - 1];
  g.add(part(G.ico, mat(pal.foliage[2]), 0, k * 0.45, 0, k, k * 0.8, k));
  if (s >= 4) g.add(part(G.ico, mat(pal.foliage[1]), k * 0.5, k * 0.3, k * 0.2, k * 0.7));
  if (s >= 5)
    for (let i = 0; i < 5; i++) {
      const a = hash(sd, i) * Math.PI * 2;
      const c = s >= 6 ? pal.blossom[3] : 0xd8303a;
      g.add(part(G.sphere, mat(c, { emissive: c, glow: s >= 6 ? 0.3 : 0 }), Math.cos(a) * k * 0.45, k * 0.55, Math.sin(a) * k * 0.45, 0.07));
    }
}

function rock(g: THREE.Group, s: number, pal: Palette, sd: number, anims: Anim[]) {
  if (s >= 5) {
    const st = part(G.box, mat(STONE), 0, 0.35, 0, 0.22, 0.7, 0.16);
    st.rotation.y = sd * 5;
    g.add(st);
    g.add(part(G.box, mat(pal.grass[2]), 0, 0.71, 0, 0.18, 0.04, 0.12));
    if (s === 6) {
      const rune = part(G.box, mat(pal.glow, { emissive: pal.glow, glow: 1 }), 0, 0.4, 0.085, 0.06, 0.25, 0.01);
      rune.rotation.y = sd * 5;
      g.add(rune);
      const l = new THREE.PointLight(pal.glow, 0, 1.5);
      l.position.y = 0.4;
      g.add(l);
      anims.push({ obj: l, kind: "flicker", phase: sd, base: 0.6 });
    }
    return;
  }
  const k = [0.12, 0.22, 0.3, 0.26][s - 1];
  const r = part(G.dodeca, mat(STONE), 0, k * 0.35, 0, k, k * 0.7, k);
  r.rotation.set(sd, sd * 3, 0);
  g.add(r);
  if (s >= 3) g.add(part(G.sphere, mat(pal.grass[2]), 0, k * 0.62, 0, k * 0.7, k * 0.15, k * 0.6));
  if (s === 4) g.add(part(G.dodeca, mat(STONE_D), 0.25, 0.08, 0.1, 0.18, 0.14, 0.18));
}

function lantern(g: THREE.Group, s: number, pal: Palette, sd: number, anims: Anim[], lights: THREE.PointLight[]) {
  const lamp = (x: number, h: number) => {
    if (s <= 1) {
      g.add(part(G.box, mat(STONE), x, 0.06, 0, 0.14, 0.12, 0.14));
    } else if (s <= 3) {
      g.add(part(G.box, mat(WOOD_D), x, h / 2, 0, 0.05, h, 0.05));
    } else {
      g.add(part(G.box, mat(STONE_D), x, 0.05, 0, 0.22, 0.1, 0.22));
      g.add(part(G.box, mat(STONE), x, h / 2, 0, 0.09, h, 0.09));
      g.add(part(G.pyramid, mat(STONE), x, h + 0.2, 0, 0.32, 0.14, 0.32));
    }
    const y = s <= 1 ? 0.16 : h + 0.07;
    const bulb = part(G.box, mat(LAMP, { emissive: LAMP, glow: 0.6 }), x, y, 0, s <= 1 ? 0.06 : 0.14, s <= 1 ? 0.08 : 0.14, s <= 1 ? 0.06 : 0.14);
    g.add(bulb);
    const l = new THREE.PointLight(LAMP, 0, 3, 1.6);
    l.position.set(x, y, 0);
    g.add(l);
    lights.push(l);
    anims.push({ obj: l, kind: "flicker", phase: sd + x, base: 1, light: bulb });
  };
  const h = [0, 0.1, 0.55, 0.65, 0.5, 0.5, 0.6][s];
  if (s === 5) { lamp(-0.15, h); lamp(0.15, h); } else lamp(0, h);
  if (s === 6)
    for (let i = 0; i < 3; i++) {
      const orb = part(G.sphere, mat(pal.glow, { emissive: pal.glow, glow: 1.2 }), 0, 0.9, 0, 0.05);
      g.add(orb);
      anims.push({ obj: orb, kind: "orbit", phase: i * 2.1, amp: 0.3 });
    }
}

const STAR_TIERS = [0xcd7f32, 0xc0c8d0, 0xffcf3c, 0x7fe8ff, 0xff7ae0, 0xfff4c0];
function collectible(g: THREE.Group, s: number, anims: Anim[]) {
  g.add(part(G.cyl, mat(STONE), 0, 0.08, 0, 0.26, 0.16, 0.26));
  const c = STAR_TIERS[s - 1];
  const star = part(G.star, mat(c, { emissive: c, glow: 0.15 + s * 0.08, metal: 0.6, rough: 0.3 }), 0, 0.42, 0, 0.42);
  g.add(star);
  anims.push({ obj: star, kind: "spin", phase: 0, base: 0.42 });
}

function bridge(g: THREE.Group, s: number) {
  const wood = s === 6 ? RED : WOOD;
  const n = 9, L = 1.6, arch = 0.08 + s * 0.04;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) - 0.5;
    const plank = part(G.box, mat(i % 2 ? wood : mix(wood, 0x000000, 0.15)), t * L, 0.08 + arch * (1 - 4 * t * t), 0, L / n * 0.9, 0.05, 0.5);
    plank.rotation.z = -8 * arch * t * 0.9;
    g.add(plank);
  }
  if (s >= 3)
    for (const z of [-0.24, 0.24]) {
      for (let i = 0; i < 5; i++) {
        const t = i / 4 - 0.5;
        g.add(part(G.box, mat(wood), t * L, 0.25 + arch * (1 - 4 * t * t), z, 0.04, 0.25, 0.04));
      }
      g.add(part(G.box, mat(wood), 0, 0.37 + arch * 0.7, z, L, 0.04, 0.04));
    }
  g.rotation.y = Math.PI / 4;
}

function bench(g: THREE.Group, s: number, pal: Palette) {
  const w = s === 6 ? 0xd8a530 : WOOD;
  if (s === 1) {
    const log = part(G.cyl, mat(WOOD), 0, 0.1, 0, 0.2, 0.5, 0.2);
    log.rotation.z = Math.PI / 2;
    g.add(log);
    return;
  }
  g.add(part(G.box, mat(w), 0, 0.2, 0, 0.6, 0.05, 0.22));
  for (const x of [-0.25, 0.25]) g.add(part(G.box, mat(WOOD_D), x, 0.1, 0, 0.05, 0.2, 0.18));
  if (s >= 3) g.add(part(G.box, mat(w), 0, 0.36, -0.1, 0.6, 0.18, 0.04));
  if (s >= 4) {
    g.add(part(G.box, mat(0x8a5a34), 0.45, 0.08, 0, 0.16, 0.16, 0.16));
    g.add(part(G.ico, mat(pal.flowers[0]), 0.45, 0.2, 0, 0.14));
  }
  g.rotation.y = -Math.PI / 4;
}

function board(g: THREE.Group, s: number, sd: number) {
  for (const x of [-0.3, 0.3]) g.add(part(G.box, mat(WOOD_D), x, 0.35, 0, 0.06, 0.7, 0.06));
  g.add(part(G.box, mat(WOOD), 0, 0.55, 0, 0.7, s === 1 ? 0.12 : 0.36, 0.05));
  const notes = [0xffffff, 0xfff08a, 0x9fd8ff, 0xffb0c8];
  for (let i = 0; i < Math.min(6, s + 1) && s > 1; i++)
    g.add(part(G.box, mat(notes[(i + Math.floor(sd * 4)) % 4]), -0.2 + (i % 3) * 0.2, 0.62 - Math.floor(i / 3) * 0.14, 0.03, 0.12, 0.1, 0.01));
  if (s >= 6) g.add(part(G.pyramid, mat(RED), 0, 0.95, 0, 1.1, 0.25, 0.5));
  g.rotation.y = -Math.PI / 4;
}

function fountain(g: THREE.Group, s: number, theme: Theme, sd: number, anims: Anim[]) {
  const r = 0.2 + s * 0.06;
  g.add(part(G.cyl, mat(STONE), 0, 0.08, 0, r * 2, 0.16, r * 2));
  g.add(part(G.cyl, mat(theme.water, { rough: 0.15, emissive: theme.water, glow: 0.1 }), 0, 0.15, 0, r * 1.75, 0.02, r * 1.75));
  if (s >= 3) {
    g.add(part(G.cyl, mat(STONE), 0, 0.35, 0, 0.1, 0.45, 0.1));
    if (s >= 4) g.add(part(G.cyl, mat(STONE), 0, 0.55, 0, 0.4, 0.06, 0.4));
    for (let i = 0; i < 8; i++) {
      const d = part(G.sphere, mat(0xcff4ff, { emissive: 0x9fe8ff, glow: 0.4 }), 0, 0.6, 0, 0.035);
      g.add(d);
      anims.push({ obj: d, kind: "flow", phase: i / 8 + sd, amp: s >= 4 ? 0.3 : 0.2 });
    }
  }
}

function gazebo(g: THREE.Group, s: number, pal: Palette, anims: Anim[], lights: THREE.PointLight[]) {
  g.add(part(G.cyl, mat(STONE), 0, 0.04, 0, 1.1, 0.08, 1.1));
  for (const [x, z] of [[-0.4, -0.4], [0.4, -0.4], [-0.4, 0.4], [0.4, 0.4]]) g.add(part(G.box, mat(WOOD), x, 0.45, z, 0.07, 0.8, 0.07));
  if (s === 1) return;
  if (s === 2) {
    for (const z of [-0.4, 0, 0.4]) g.add(part(G.box, mat(WOOD_D), 0, 0.86, z, 1, 0.05, 0.06));
    g.add(part(G.box, mat(pal.foliage[2]), 0, 0.9, 0, 0.9, 0.04, 0.9));
    return;
  }
  const roofC = s >= 6 ? RED : s >= 5 ? 0x5a6aa8 : 0x7a4a3a;
  const roof = part(G.pyramid, mat(roofC), 0, 1.07, 0, 1.4, 0.45, 1.4);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  if (s >= 6) {
    const r2 = part(G.pyramid, mat(roofC), 0, 1.45, 0, 0.8, 0.35, 0.8);
    r2.rotation.y = Math.PI / 4;
    g.add(r2);
  }
  if (s >= 4) {
    const l = new THREE.PointLight(LAMP, 0, 3, 1.6);
    l.position.y = 0.7;
    g.add(l);
    lights.push(l);
    const bulb = part(G.box, mat(LAMP, { emissive: LAMP, glow: 0.7 }), 0, 0.72, 0, 0.12, 0.16, 0.12);
    g.add(bulb);
    anims.push({ obj: l, kind: "flicker", phase: 3, base: 1, light: bulb });
  }
  if (s === 5) for (let i = 0; i < 6; i++) g.add(part(G.ico, mat(pal.blossom[3]), Math.cos(i) * 0.5, 1, Math.sin(i) * 0.5, 0.14));
}

function shrine(g: THREE.Group, s: number, pal: Palette, anims: Anim[]) {
  if (s === 1) { g.add(part(G.box, mat(STONE), 0, 0.2, 0, 0.14, 0.4, 0.14)); return; }
  if (s <= 3) {
    const w = s === 2 ? 0.35 : 0.45;
    g.add(part(G.box, mat(WOOD), 0, 0.2, 0, w, 0.4, w));
    const roof = part(G.pyramid, mat(RED), 0, 0.5, 0, w * 1.6, 0.25, w * 1.6);
    roof.rotation.y = Math.PI / 4;
    g.add(roof);
    return;
  }
  const c = s >= 5 ? mix(RED, pal.glow, 0.2) : RED;
  const m = mat(c, { emissive: s >= 5 ? c : 0, glow: s >= 5 ? 0.25 : 0 });
  for (const x of [-0.3, 0.3]) g.add(part(G.cyl, m, x, 0.45, 0, 0.08, 0.9, 0.08));
  g.add(part(G.box, m, 0, 0.92, 0, 0.95, 0.07, 0.1));
  g.add(part(G.box, mat(0x2a1a14), 0, 1, 0, 1.05, 0.05, 0.12));
  g.add(part(G.box, m, 0, 0.72, 0, 0.75, 0.05, 0.07));
  g.rotation.y = -Math.PI / 4;
  if (s >= 6)
    for (let i = 0; i < 4; i++) {
      const orb = part(G.sphere, mat(pal.glow, { emissive: pal.glow, glow: 1.2 }), 0, 0.6, 0, 0.05);
      g.add(orb);
      anims.push({ obj: orb, kind: "orbit", phase: i * 1.57, amp: 0.55 });
    }
}

// ---------- component ----------
export default function Garden3D({
  progression, seed, theme, night = 0, revealKey, selectedId, onSelect, api, labels = false, autoRotate = false, offsetX = 0, interactive = true, label,
}: Props) {
  const wrap = useRef<HTMLDivElement>(null);
  const layout = useMemo(() => buildLayout(progression, seed), [progression, seed]);
  const tagged = useMemo(() => (labels ? layout.placements.filter((p) => LABELLED[p.obj.kind] !== undefined) : []), [labels, layout]);
  const tagEls = useRef<(HTMLButtonElement | null)[]>([]);
  const live = useRef({ night, selected: selectedId, onSelect, revealStart: 0, bounce: { id: "", t: 0 } });
  live.current.night = night;
  live.current.selected = selectedId;
  live.current.onSelect = onSelect;

  useEffect(() => {
    live.current.revealStart = performance.now() / 1000;
  }, [revealKey, layout]);

  useEffect(() => {
    const el = wrap.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("role", "img");
    renderer.domElement.setAttribute("aria-label", label ?? `3D garden at stage ${progression.stage}: ${progression.stageName}`);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    const radius = Math.sqrt(layout.land.length / Math.PI);
    const dist = 4 + radius * 2;
    const home = new THREE.Vector3(dist * 0.8, dist * 0.75, dist * 0.8);
    camera.position.copy(home);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 3;
    controls.maxDistance = dist * 2;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.autoRotate = autoRotate && !reduced;
    controls.autoRotateSpeed = 0.6;
    controls.enabled = interactive;
    controls.screenSpacePanning = true;

    // Lights.
    const hemi = new THREE.HemisphereLight(0xdff3ff, 0x3a5a2a, 1.1);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
    sun.position.set(-6, 12, 4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera as THREE.OrthographicCamera;
    sc.left = sc.bottom = -radius - 3;
    sc.right = sc.top = radius + 3;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    // Terrain.
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= GRID || y >= GRID ? null : layout.tiles[y * GRID + x]);
    const land = layout.land.filter((t) => t.kind !== "water");
    const dirt = new THREE.InstancedMesh(G.box, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), layout.land.length);
    const top = new THREE.InstancedMesh(G.box, new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.95 }), land.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    layout.land.forEach((t, i) => {
      const depth = 0.6 + hash(layout.seed, t.gx, t.gy) * 0.5;
      m4.compose(new THREE.Vector3(t.gx - C, -depth / 2, t.gy - C), new THREE.Quaternion(), new THREE.Vector3(1, depth, 1));
      dirt.setMatrixAt(i, m4);
      dirt.setColorAt(i, col.setHex(mix(0x7a4e2c, 0x5e3a22, hash(t.gx, t.gy, 4))));
    });
    land.forEach((t, i) => {
      m4.compose(new THREE.Vector3(t.gx - C, TOP / 2, t.gy - C), new THREE.Quaternion(), new THREE.Vector3(1, TOP, 1));
      top.setMatrixAt(i, m4);
      const g = palette(biomeById(t.biome), theme).grass;
      const c = t.kind === "path" ? mix(0xd8c49a, 0xc4ad82, hash(t.gx, t.gy, 6)) : mix(g[2], g[3], hash(t.gx, t.gy, 7) * 0.5);
      top.setColorAt(i, col.setHex(c));
    });
    dirt.receiveShadow = top.receiveShadow = true;
    top.castShadow = false;
    scene.add(dirt, top);

    // Water.
    const waterMat = new THREE.MeshStandardMaterial({ color: theme.water, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.85, emissive: theme.water, emissiveIntensity: 0.12 });
    for (const t of layout.pond) {
      const w = part(G.box, waterMat, t.gx - C, 0.02, t.gy - C, 1, 0.06, 1);
      w.castShadow = false;
      scene.add(w);
    }

    // Grass tufts (instanced).
    const grassObj = progression.objects.find((o) => o.kind === "grass");
    if (grassObj) {
      const per = [0, 2, 3, 5, 7, 9, 12][grassObj.stage];
      const tiles = land.filter((t) => t.kind === "grass");
      const tufts = new THREE.InstancedMesh(new THREE.ConeGeometry(0.035, 0.16, 3), new THREE.MeshStandardMaterial({ flatShading: true }), tiles.length * per);
      let n = 0;
      for (const t of tiles) {
        const g = palette(biomeById(t.biome), theme).grass;
        for (let k = 0; k < per; k++) {
          const h = 0.7 + hash(layout.seed, t.gx, t.gy, k) * 0.8;
          m4.compose(
            new THREE.Vector3(t.gx - C + (hash(t.gx, t.gy, k, 1) - 0.5) * 0.9, TOP + 0.07 * h, t.gy - C + (hash(t.gx, t.gy, k, 2) - 0.5) * 0.9),
            new THREE.Quaternion().setFromEuler(new THREE.Euler((hash(k, t.gx) - 0.5) * 0.4, 0, (hash(k, t.gy) - 0.5) * 0.4)),
            new THREE.Vector3(1, h, 1),
          );
          tufts.setMatrixAt(n, m4);
          tufts.setColorAt(n++, col.setHex(k % 3 ? g[3] : g[1]));
        }
      }
      tufts.receiveShadow = true;
      scene.add(tufts);
    }

    // Objects.
    const anims: Anim[] = [];
    const lanternLights: THREE.PointLight[] = [];
    const groups: { g: THREE.Group; pl: Placement; delay: number }[] = [];
    const rank = (k: string) => ["heartTree", "repoTree"].indexOf(k) + 1 || 3;
    const order = [...layout.placements].sort((a, b) => rank(a.obj.kind) - rank(b.obj.kind));
    const ring = new THREE.Mesh(G.torus, new THREE.MeshBasicMaterial({ color: 0xfff3a0 }));
    ring.rotation.x = Math.PI / 2;
    ring.visible = false;
    scene.add(ring);
    for (const pl of layout.placements) {
      const o = pl.obj;
      if (o.kind === "grass") continue;
      const g = new THREE.Group();
      const pal = palette(biomeById(o.biome), theme);
      const sd = pl.seed;
      if (o.kind === "pond") {
        // Pond extras sit on the water tiles; the group anchors at the pond centre for picking.
        const s = o.stage;
        layout.pond.forEach((t, i) => {
          const x = t.gx - C - (pl.gx - C), z = t.gy - C - (pl.gy - C);
          if (s >= 3 && hash(sd, i) < 0.5) {
            g.add(part(G.cyl, mat(pal.grass[2]), x + (hash(i, 1) - 0.5) * 0.5, 0.06, z + (hash(i, 2) - 0.5) * 0.5, 0.3, 0.01, 0.3));
            if (hash(sd, i, 3) < 0.5) g.add(part(G.sphere, mat(0xffb0d0), x, 0.09, z, 0.08));
          }
          if (s >= 4 && i < s) {
            const fish = part(G.sphere, mat(i % 2 ? 0xff8a3c : 0xffffff), x, 0.0, z, 0.16, 0.06, 0.07);
            g.add(fish);
            anims.push({ obj: fish, kind: "orbit", phase: i * 2, amp: 0.3, base: x * 100 + z });
          }
        });
        if (s >= 6) {
          g.add(part(G.dodeca, mat(STONE), -0.4, 0.5, -0.4, 0.9, 1.1, 0.7));
          const fall = part(G.box, mat(0xbfeeff, { emissive: 0x9fe8ff, glow: 0.5, opacity: 0.8 }), -0.05, 0.4, -0.05, 0.25, 0.8, 0.05);
          fall.rotation.y = Math.PI / 4;
          g.add(fall);
          anims.push({ obj: fall, kind: "flow", phase: 0, amp: -1 });
        }
        // Invisible pick target covering the pond.
        layout.pond.forEach((t) => {
          const hit = new THREE.Mesh(G.box, new THREE.MeshBasicMaterial({ visible: false }));
          hit.position.set(t.gx - pl.gx, 0.05, t.gy - pl.gy);
          hit.scale.set(1, 0.1, 1);
          g.add(hit);
        });
      } else
        switch (o.kind) {
          case "heartTree": tree(g, o.stage, pal, sd, true, anims); break;
          case "repoTree": tree(g, o.stage, pal, sd, false, anims); break;
          case "flower": flower(g, o.stage, pal, sd, anims); break;
          case "bush": bush(g, o.stage, pal, sd); break;
          case "rock": rock(g, o.stage, pal, sd, anims); break;
          case "lantern": lantern(g, o.stage, pal, sd, anims, lanternLights); break;
          case "collectible": collectible(g, o.stage, anims); break;
          case "bridge": bridge(g, o.stage); break;
          case "bench": bench(g, o.stage, pal); break;
          case "board": board(g, o.stage, sd); break;
          case "fountain": fountain(g, o.stage, theme, sd, anims); break;
          case "gazebo": gazebo(g, o.stage, pal, anims, lanternLights); break;
          case "shrine": shrine(g, o.stage, pal, anims); break;
        }
      g.position.set(pl.gx - C + (o.kind === "pond" ? 0 : (hash(sd, 9) - 0.5) * 0.25), TOP, pl.gy - C + (o.kind === "pond" ? 0 : (hash(sd, 10) - 0.5) * 0.25));
      if (o.kind !== "bridge" && o.kind !== "bench" && o.kind !== "board" && o.kind !== "shrine" && o.kind !== "pond") g.rotation.y = sd * Math.PI * 2;
      g.traverse((c) => (c.userData.index = pl.index));
      g.scale.setScalar(0.001);
      scene.add(g);
      groups.push({ g, pl, delay: Math.min(2.4, order.indexOf(pl) * 0.04) });
    }
    // Keep a handful of real lights; extra lanterns glow via emissive only (performance).
    lanternLights.slice(8).forEach((l) => (l.visible = false));

    // Clouds.
    const clouds: THREE.Group[] = [];
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group();
      const m = mat(0xffffff, { rough: 1 });
      for (let k = 0; k < 4; k++) c.add(part(G.ico1, m, k * 0.7 - 1, hash(i, k) * 0.3, hash(k, i) * 0.4, 0.9 + hash(i, k, 2) * 0.6));
      c.children.forEach((m2) => ((m2 as THREE.Mesh).castShadow = false));
      c.position.set(-radius - 6 + i * 5, 3.5 + i * 0.6, -radius - 4 - (i % 2) * 3);
      scene.add(c);
      clouds.push(c);
    }

    // Fireflies / butterflies.
    const ffGeo = new THREE.BufferGeometry();
    const ffN = 30;
    ffGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(ffN * 3), 3));
    const ff = new THREE.Points(ffGeo, new THREE.PointsMaterial({ color: 0xeaff8a, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(ff);
    const flies: THREE.Group[] = [];
    if (progression.ambient >= 3)
      for (let i = 0; i < Math.min(6, progression.ambient); i++) {
        const b = new THREE.Group();
        const c = progression.objects.length ? palette(biomeById(progression.mainBiome), theme).flowers[i % 3] : 0xffffff;
        for (const s of [-1, 1]) {
          const w = part(G.box, mat(c), s * 0.06, 0, 0, 0.1, 0.01, 0.08);
          w.castShadow = false;
          b.add(w);
        }
        scene.add(b);
        flies.push(b);
      }

    const resize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, -offsetX * w, 0, w, h);
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Picking.
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    let down: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (down = { x: e.clientX, y: e.clientY });
    const pick = (e: PointerEvent | MouseEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(groups.map((x) => x.g), true)[0];
      return hit ? layout.placements[(hit.object.userData.index as number) - 1] : null;
    };
    const onUp = (e: PointerEvent) => {
      if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
      const pl = pick(e);
      if (pl) live.current.bounce = { id: pl.obj.id, t: performance.now() / 1000 };
      live.current.onSelect?.(pl?.obj ?? null);
    };
    const onMove = (e: PointerEvent) => {
      if (e.buttons) return;
      renderer.domElement.style.cursor = pick(e) ? "pointer" : "grab";
    };
    if (interactive) {
      renderer.domElement.addEventListener("pointerdown", onDown);
      renderer.domElement.addEventListener("pointerup", onUp);
      renderer.domElement.addEventListener("pointermove", onMove);
    }

    // Camera API.
    const camGoal = { pos: null as THREE.Vector3 | null, target: null as THREE.Vector3 | null };
    if (api)
      api.current = {
        zoom: (f) => {
          const d = camera.position.clone().sub(controls.target).multiplyScalar(1 / f);
          camGoal.pos = controls.target.clone().add(d);
        },
        reset: () => { camGoal.pos = home.clone(); camGoal.target = new THREE.Vector3(); },
        focus: (id) => {
          const x = groups.find((q) => q.pl.obj.id === id);
          if (!x) return;
          const t = x.g.position.clone().setY(0.5);
          const off = camera.position.clone().sub(controls.target).setLength(Math.max(4, dist * 0.45));
          camGoal.target = t;
          camGoal.pos = t.clone().add(off);
        },
      };

    const ease = (x: number) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
    const v = new THREE.Vector3();
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const now = performance.now() / 1000;
      const t = reduced ? 0 : now;
      const L = live.current;
      const n = L.night;

      // Lighting / sky.
      hemi.intensity = 1.1 - n * 0.6;
      hemi.color.setHex(mix(0xdff3ff, 0x8090c0, n));
      sun.intensity = 2.2 - n * 1.9;
      sun.color.setHex(mix(0xfff1d6, 0x9fb4ff, n));
      lanternLights.forEach((l) => (l.userData.k = 0.25 + n * 1.6));
      ff.visible = n > 0.3;

      // Reveal growth.
      const rt = reduced ? 99 : now - L.revealStart;
      for (const { g, pl, delay } of groups) {
        let s = Math.max(0.001, Math.min(1, ease(Math.min(1, Math.max(0, (rt - delay) / 0.7)))));
        if (L.bounce.id === pl.obj.id) {
          const b = now - L.bounce.t;
          if (b < 0.5) s *= 1 + Math.sin((b / 0.5) * Math.PI) * 0.12;
        }
        g.scale.setScalar(s);
      }

      for (const a of anims) {
        switch (a.kind) {
          case "sway": a.obj.rotation.z = Math.sin(t * 1.4 + a.phase) * (a.amp ?? 0.05); a.obj.rotation.x = Math.cos(t * 1.1 + a.phase) * (a.amp ?? 0.05) * 0.5; break;
          case "spin": a.obj.rotation.y = t * 1.2; a.obj.position.y = (a.base ?? 0) + Math.sin(t * 2 + a.phase) * 0.05; break;
          case "flicker": {
            const k = (a.obj.userData.k ?? 0.3 + n) * (a.base ?? 1) * (0.88 + Math.sin(t * 9 + a.phase * 50) * 0.07 + Math.sin(t * 23 + a.phase) * 0.05);
            (a.obj as THREE.PointLight).intensity = k * 1.4;
            if (a.light) ((a.light as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0.5 + n * 1.5;
            break;
          }
          case "orbit": {
            const r = a.amp ?? 0.3, ph = t * (a.base !== undefined ? 0.7 : 1.2) + a.phase;
            if (a.base !== undefined) { a.obj.position.x += (Math.cos(ph) * r * 0.02); a.obj.position.z += (Math.sin(ph) * r * 0.02); a.obj.rotation.y = -ph; }
            else a.obj.position.set(Math.cos(ph) * r, 0.75 + Math.sin(ph * 1.3) * 0.12, Math.sin(ph) * r);
            break;
          }
          case "flow": {
            if ((a.amp ?? 0) < 0) { ((a.obj as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = 0.4 + Math.sin(t * 6) * 0.15; break; }
            const p = (t * 0.9 + a.phase) % 1, side = Math.floor(a.phase * 8) % 4;
            const ang = (side / 4) * Math.PI * 2 + a.phase;
            a.obj.position.set(Math.cos(ang) * p * (a.amp ?? 0.2), 0.62 + Math.sin(p * Math.PI) * 0.2 - p * 0.35, Math.sin(ang) * p * (a.amp ?? 0.2));
            break;
          }
        }
      }
      clouds.forEach((c, i) => (c.position.x = ((c.position.x + (reduced ? 0 : 0.004 + i * 0.001) + radius + 10) % (2 * radius + 20)) - radius - 10));
      flies.forEach((b, i) => {
        b.position.set(Math.sin(t * 0.3 + i * 2) * radius * 0.7, 1 + Math.sin(t * 0.9 + i) * 0.4, Math.cos(t * 0.23 + i * 1.3) * radius * 0.7);
        b.rotation.y = t * 0.3 + i;
        b.children.forEach((w, s) => (w.rotation.z = Math.sin(t * 16 + i) * 0.7 * (s ? 1 : -1)));
      });
      if (ff.visible) {
        const p = ffGeo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < ffN; i++) p.setXYZ(i, Math.sin(t * 0.4 + i * 1.7) * radius * 0.8, 0.4 + Math.sin(t * 0.8 + i) * 0.3 + (i % 3) * 0.2, Math.cos(t * 0.35 + i * 2.3) * radius * 0.8);
        p.needsUpdate = true;
        (ff.material as THREE.PointsMaterial).opacity = (n - 0.3) * 1.4 * (0.6 + Math.sin(t * 3) * 0.4);
      }
      waterMat.emissiveIntensity = 0.12 + Math.sin(t * 1.5) * 0.04 + n * 0.1;

      // Selection ring.
      const sel = groups.find((x) => x.pl.obj.id === L.selected);
      ring.visible = !!sel;
      if (sel) {
        ring.position.set(sel.g.position.x, TOP + 0.02, sel.g.position.z);
        ring.scale.setScalar(0.9 + Math.sin(now * 5) * 0.06);
      }

      if (camGoal.pos) { camera.position.lerp(camGoal.pos, 0.12); if (camera.position.distanceTo(camGoal.pos) < 0.02) camGoal.pos = null; }
      if (camGoal.target) { controls.target.lerp(camGoal.target, 0.12); if (controls.target.distanceTo(camGoal.target) < 0.02) camGoal.target = null; }
      controls.update();
      renderer.render(scene, camera);

      // Name tags.
      const w = el.clientWidth, h = el.clientHeight;
      tagged.forEach((pl, i) => {
        const tag = tagEls.current[i];
        const grp = groups.find((x) => x.pl === pl);
        if (!tag || !grp) return;
        const box = new THREE.Box3().setFromObject(grp.g);
        v.set(grp.g.position.x, box.max.y + 0.15, grp.g.position.z).project(camera);
        tag.style.transform = `translate3d(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px, 0) translate(-50%, -100%)`;
        tag.style.opacity = v.z < 1 ? "1" : "0";
      });
    };
    loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
      dirt.dispose(); top.dispose();
      renderer.domElement.remove();
      if (api) api.current = null;
    };
    // theme/layout changes rebuild the scene; night and selection are read live.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, theme, tagged, autoRotate, offsetX, interactive]);

  return (
    <div ref={wrap} className={`garden-3d ${interactive ? "" : "passive"}`} style={{ background: `linear-gradient(180deg, #${hex(mix(theme.skyTop, 0x0a1030, night * 0.85))}, #${hex(mix(theme.skyBottom, 0x24305a, night * 0.85))})` }}>
      {tagged.map((pl, i) => (
        <button
          key={pl.obj.id} ref={(el) => { tagEls.current[i] = el; }} className={`garden-tag tag-${pl.obj.kind}`}
          onClick={() => { live.current.bounce = { id: pl.obj.id, t: performance.now() / 1000 }; onSelect?.(pl.obj); }}
        >
          {LABELLED[pl.obj.kind] ? `${LABELLED[pl.obj.kind]} ` : ""}{pl.obj.label}
        </button>
      ))}
    </div>
  );
}

const hex = (c: number) => c.toString(16).padStart(6, "0");
