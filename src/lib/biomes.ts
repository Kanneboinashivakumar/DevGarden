// 5. Visual identity: language → biome, plus cosmetic themes. Themes never touch progression.

export type RGB = number; // 0xRRGGBB
export type TreeSpecies = "oak" | "pine" | "cherry" | "maple" | "crystal" | "willow" | "mystic";

export interface Biome {
  id: string;
  name: string;
  languages: string[];
  species: TreeSpecies;
  grass: RGB;
  foliage: RGB;
  blossom: RGB;
  flowers: RGB[];
  glow: RGB;
}

export const BIOMES: Biome[] = [
  { id: "zen", name: "Zen Grove", languages: ["Python"], species: "oak", grass: 0x5cb83a, foliage: 0x4fa83a, blossom: 0xf7a1c4, flowers: [0xf7a1c4, 0xffffff, 0xffd34f], glow: 0xbaffc9 },
  { id: "crystal", name: "Crystal Garden", languages: ["TypeScript"], species: "crystal", grass: 0x3fae7f, foliage: 0x49b6ff, blossom: 0x9be7ff, flowers: [0x7fd6ff, 0xc3a6ff, 0xffffff], glow: 0x7fe8ff },
  { id: "water", name: "Blue Water Garden", languages: ["JavaScript", "CoffeeScript"], species: "willow", grass: 0x4dbb5a, foliage: 0x3fa889, blossom: 0xffe36e, flowers: [0xffe36e, 0x6ec8ff, 0xffffff], glow: 0x9ff4ff },
  { id: "autumn", name: "Autumn Woods", languages: ["Rust", "Zig"], species: "maple", grass: 0x8fae3a, foliage: 0xe0652a, blossom: 0xffb43c, flowers: [0xff8a3c, 0xffd23f, 0xd9432b], glow: 0xffc36b },
  { id: "mystic", name: "Mystic Garden", languages: ["AI/ML", "Jupyter Notebook", "R", "Julia"], species: "mystic", grass: 0x3d9a6e, foliage: 0x9a5cff, blossom: 0xff7ae0, flowers: [0xc77dff, 0xff7ae0, 0x7af0ff], glow: 0xd49bff },
  { id: "forest", name: "Gopher Forest", languages: ["Go", "Shell", "Dockerfile", "HCL", "Nix"], species: "pine", grass: 0x3f9a3c, foliage: 0x2f8a4a, blossom: 0xd8f0a0, flowers: [0xffffff, 0xa0d8ff, 0xfff08a], glow: 0xc9ffb0 },
  { id: "highland", name: "Coffee Highlands", languages: ["Java", "Kotlin", "Scala", "Groovy", "Clojure"], species: "oak", grass: 0x7aa83c, foliage: 0x5d9a2e, blossom: 0xffcf73, flowers: [0xffcf73, 0xff9e6b, 0xffffff], glow: 0xffe1a1 },
  { id: "iron", name: "Ironwood Ridge", languages: ["C", "C++", "C#", "Assembly", "Objective-C"], species: "pine", grass: 0x5a9a6a, foliage: 0x3c7f6a, blossom: 0xb8e0ff, flowers: [0xb8e0ff, 0xffffff, 0x9fb7ff], glow: 0xb8e0ff },
  { id: "rose", name: "Ruby Rose Garden", languages: ["Ruby", "Elixir", "PHP", "Erlang", "Crystal"], species: "cherry", grass: 0x58b048, foliage: 0x4f9e3a, blossom: 0xff5d7a, flowers: [0xff5d7a, 0xff9eb5, 0xffffff], glow: 0xffa3b6 },
  { id: "bloom", name: "Bloom Meadow", languages: ["HTML", "CSS", "SCSS", "Vue", "Svelte", "Astro", "Dart", "Swift", "MDX"], species: "cherry", grass: 0x62bd4a, foliage: 0x52a83c, blossom: 0xffa6d0, flowers: [0xffa6d0, 0xfff07a, 0xa6c8ff], glow: 0xffc6e6 },
];

export const MEADOW: Biome = {
  id: "meadow", name: "Classic Meadow", languages: [], species: "oak", grass: 0x5cb83a, foliage: 0x4b9e34,
  blossom: 0xffffff, flowers: [0xffffff, 0xffe36e, 0xff9ec4], glow: 0xfff3b0,
};

export function biomeFor(language: string | null | undefined): Biome {
  if (!language) return MEADOW;
  return BIOMES.find((b) => b.languages.includes(language)) ?? MEADOW;
}

export const biomeById = (id: string) => BIOMES.find((b) => b.id === id) ?? MEADOW;

export interface Theme {
  id: string;
  name: string;
  skyTop: RGB;
  skyBottom: RGB;
  /** Optional overrides, mixed into biome colors by `amount`. */
  foliage?: RGB;
  grass?: RGB;
  blossom?: RGB;
  amount: number;
  water: RGB;
  glow: RGB;
  petals: RGB | null;
  neon: boolean;
}

export const THEMES: Theme[] = [
  { id: "classic", name: "Classic", skyTop: 0x5fb4e8, skyBottom: 0xc6ecff, amount: 0, water: 0x3a9be0, glow: 0xffe9a0, petals: null, neon: false },
  { id: "cherry", name: "Cherry Blossom", skyTop: 0xf0a8c8, skyBottom: 0xffe4ef, foliage: 0xff9ec8, blossom: 0xffc4de, amount: 0.65, water: 0x5ab4e8, glow: 0xffd0e6, petals: 0xffb8d6, neon: false },
  { id: "cyber", name: "Cyber Garden", skyTop: 0x120a3a, skyBottom: 0x3a1a6a, foliage: 0x22e0d0, grass: 0x1a6a6a, blossom: 0xff4fd8, amount: 0.6, water: 0x2040ff, glow: 0x3ff0ff, petals: null, neon: true },
  { id: "forest", name: "Forest", skyTop: 0x6fae9a, skyBottom: 0xcbe8c8, foliage: 0x1f6e34, grass: 0x3a8a34, amount: 0.55, water: 0x2f8a8a, glow: 0xd8ffb0, petals: null, neon: false },
  { id: "autumn", name: "Autumn", skyTop: 0xe8a060, skyBottom: 0xffe0b0, foliage: 0xe0682a, grass: 0x9aa83a, blossom: 0xffb43c, amount: 0.65, water: 0x4a8ac0, glow: 0xffc36b, petals: 0xe8742e, neon: false },
  { id: "fantasy", name: "Fantasy", skyTop: 0x4a2a8a, skyBottom: 0xb48ae8, foliage: 0xa65cff, grass: 0x3aa88a, blossom: 0xff7ae0, amount: 0.55, water: 0x6a5aff, glow: 0xe0a8ff, petals: 0xe6b8ff, neon: false },
];

export const themeById = (id: string | null | undefined) => THEMES.find((t) => t.id === id) ?? THEMES[0];

// --- color helpers -------------------------------------------------------
export const mix = (a: RGB, b: RGB, t: number): RGB => {
  const r = ((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * t;
  const g = ((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * t;
  const bl = (a & 255) + ((b & 255) - (a & 255)) * t;
  return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(bl);
};
export const shade = (c: RGB, f: number): RGB =>
  f > 1 ? mix(c, 0xffffff, Math.min(1, f - 1)) : mix(0x000000, c, Math.max(0, f));

/** 5-step ramp: deep shadow → highlight. Shadows lean cool, highlights warm, like hand-painted pixel art. */
export const ramp = (c: RGB): RGB[] => [
  mix(shade(c, 0.45), 0x1a2a4a, 0.25),
  mix(shade(c, 0.7), 0x1a3a4a, 0.12),
  c,
  mix(shade(c, 1.18), 0xfff0a0, 0.12),
  mix(shade(c, 1.4), 0xfff8d0, 0.2),
];

export interface Palette {
  grass: RGB[];
  foliage: RGB[];
  blossom: RGB[];
  flowers: RGB[];
  glow: RGB;
  species: TreeSpecies;
}

const cache = new Map<string, Palette>();
export function palette(biome: Biome, theme: Theme): Palette {
  const key = biome.id + theme.id;
  let p = cache.get(key);
  if (!p) {
    const m = (c: RGB, o?: RGB) => (o ? mix(c, o, theme.amount) : c);
    p = {
      grass: ramp(m(biome.grass, theme.grass)),
      foliage: ramp(m(biome.foliage, theme.foliage)),
      blossom: ramp(m(biome.blossom, theme.blossom)),
      flowers: biome.flowers.map((f) => m(f, theme.blossom && theme.amount > 0.5 ? theme.blossom : undefined)),
      glow: theme.neon ? theme.glow : mix(biome.glow, theme.glow, 0.3),
      species: theme.id === "cherry" && biome.species !== "crystal" && biome.species !== "mystic" ? "cherry" : biome.species,
    };
    cache.set(key, p);
  }
  return p;
}
