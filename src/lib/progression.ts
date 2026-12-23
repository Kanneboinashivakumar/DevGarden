// 3. Progression engine. ALL growth rules live in this file — UI and renderer only read its output.
// Pure + deterministic: same activity + same previous state ⇒ same result (idempotent refreshes).

import { biomeFor, type Biome } from "./biomes";
import { isAiRepo, type GitHubActivity, type RepoSummary } from "./github";

export type MetricKey =
  | "commits" | "activeDays" | "longestStreak" | "ownedRepos" | "mergedPRs"
  | "externalMergedPRs" | "ownStars" | "languages" | "collaborations" | "releases";

export type Metrics = Record<MetricKey, number>;

export const METRIC_LABELS: Record<MetricKey, string> = {
  commits: "Public commits",
  activeDays: "Active days",
  longestStreak: "Longest streak (days)",
  ownedRepos: "Own repositories",
  mergedPRs: "Merged pull requests",
  externalMergedPRs: "PRs merged into others' repos",
  ownStars: "Stars on your own repos",
  languages: "Languages",
  collaborations: "Projects contributed to",
  releases: "Releases published",
};

// --- XP ------------------------------------------------------------------
interface XpRule { metric: MetricKey; weight: number; curve: "sqrt" | "linear"; cap?: number; why: string }

export const XP_RULES: XpRule[] = [
  { metric: "commits", weight: 4, curve: "sqrt", why: "4 × √commits — diminishing returns, so commit spam barely moves the needle." },
  { metric: "activeDays", weight: 2, curve: "linear", cap: 365, why: "2 per day with any contribution: consistency beats volume." },
  { metric: "longestStreak", weight: 3, curve: "linear", cap: 100, why: "3 per day of your best streak (capped at 100)." },
  { metric: "ownedRepos", weight: 20, curve: "sqrt", why: "20 × √repositories you own (forks excluded)." },
  { metric: "mergedPRs", weight: 10, curve: "sqrt", why: "10 × √merged pull requests." },
  { metric: "externalMergedPRs", weight: 15, curve: "sqrt", why: "15 × √PRs merged into projects you don't own." },
  { metric: "ownStars", weight: 12, curve: "sqrt", why: "12 × √stars on your own repositories." },
  { metric: "languages", weight: 25, curve: "linear", cap: 8, why: "25 per language (up to 8)." },
  { metric: "collaborations", weight: 20, curve: "linear", cap: 25, why: "20 per distinct external project (up to 25)." },
  { metric: "releases", weight: 15, curve: "sqrt", why: "15 × √releases shipped." },
];

const LEVEL_BASE = 3.5;
const LEVEL_EXP = 1.35;
export const xpForLevel = (level: number) => Math.round(LEVEL_BASE * Math.pow(Math.max(0, level - 1), LEVEL_EXP));
export const levelForXp = (xp: number) => Math.floor(Math.pow(Math.max(0, xp) / LEVEL_BASE, 1 / LEVEL_EXP)) + 1;

export const STAGES = [
  { stage: 1, name: "Seed", minLevel: 1, blurb: "A humble beginning. Your first steps take root." },
  { stage: 2, name: "Sprout", minLevel: 11, blurb: "Activity brings new life. Your garden starts to grow." },
  { stage: 3, name: "Growing Garden", minLevel: 26, blurb: "Projects and contributions add plants, paths and water." },
  { stage: 4, name: "Flourishing Garden", minLevel: 51, blurb: "Mature trees, ponds, bridges and lanterns." },
  { stage: 5, name: "Enchanted Garden", minLevel: 101, blurb: "Rare glowing plants, waterfalls and creatures." },
  { stage: 6, name: "Living Paradise", minLevel: 201, blurb: "A complete, personal ecosystem." },
] as const;

export const stageForLevel = (level: number) => [...STAGES].reverse().find((s) => level >= s.minLevel)!.stage;

// --- Object rules ----------------------------------------------------------
export type ObjectKind =
  | "heartTree" | "repoTree" | "grass" | "flower" | "bush" | "rock" | "pond" | "lantern"
  | "collectible" | "bridge" | "bench" | "board" | "fountain" | "gazebo" | "shrine";

interface ObjectRule {
  label: string;
  metric: MetricKey;
  /** Value needed for stage 1..6. */
  thresholds: [number, number, number, number, number, number];
  stages: [string, string, string, string, string, string];
  why: string;
}

export const OBJECT_RULES: Record<Exclude<ObjectKind, "repoTree" | "collectible" | "bench">, ObjectRule> & {
  seasons: ObjectRule; collectible: ObjectRule; bench: ObjectRule;
} = {
  heartTree: {
    label: "Heart Tree", metric: "mergedPRs", thresholds: [0, 1, 3, 10, 40, 150],
    stages: ["Seedling", "Small plant", "Young tree", "Mature tree", "Flowering tree", "Ancient rare tree"],
    why: "Your central tree grows with merged pull requests.",
  },
  grass: {
    label: "Meadow grass", metric: "commits", thresholds: [0, 15, 60, 250, 1000, 4000],
    stages: ["Tufts", "Sparse grass", "Lawn", "Lush lawn", "Wild meadow", "Ancient meadow"],
    why: "Grass density reflects garden vitality from commits.",
  },
  flower: {
    label: "Flower", metric: "activeDays", thresholds: [1, 4, 10, 25, 60, 120],
    stages: ["Bud", "Small flower", "Blooming flower", "Flower cluster", "Rare flower", "Glowing flower"],
    why: "One flower is planted for every 4 active days; each matures as you keep showing up.",
  },
  bush: {
    label: "Bush", metric: "commits", thresholds: [5, 30, 120, 400, 1500, 5000],
    stages: ["Shoot", "Small bush", "Round bush", "Dense bush", "Berry bush", "Blossoming bush"],
    why: "Bushes sprout from commits (one per growing √commits).",
  },
  rock: {
    label: "Garden stone", metric: "ownedRepos", thresholds: [1, 3, 8, 15, 30, 60],
    stages: ["Pebble", "Stone", "Mossy stone", "Stone cluster", "Standing stone", "Glowing runestone"],
    why: "Stones mark the foundations you laid: repositories you own.",
  },
  pond: {
    label: "Pond", metric: "commits", thresholds: [10, 50, 200, 600, 1500, 4000],
    stages: ["Water patch", "Small pond", "Pond with lilies", "Pond with fish", "Decorative pond", "Waterfall ecosystem"],
    why: "Water flows as commits keep the garden alive.",
  },
  lantern: {
    label: "Lantern", metric: "ownStars", thresholds: [1, 5, 20, 75, 300, 1000],
    stages: ["Candle stone", "Post lantern", "Hanging lantern", "Stone lantern", "Twin lantern", "Spirit lantern"],
    why: "Lanterns light up as your own repositories earn stars.",
  },
  collectible: {
    label: "Star collectible", metric: "ownStars", thresholds: [5, 15, 50, 150, 500, 2000],
    stages: ["Bronze star", "Silver star", "Gold star", "Crystal star", "Radiant star", "Legendary star"],
    why: "Each repo with 5+ stars earns a collectible; rarity follows that repo's stars.",
  },
  bridge: {
    label: "Bridge", metric: "externalMergedPRs", thresholds: [1, 3, 10, 30, 80, 200],
    stages: ["Plank", "Footbridge", "Railed bridge", "Arched bridge", "Lantern bridge", "Grand bridge"],
    why: "Bridges connect you to other projects: PRs merged into repos you don't own.",
  },
  bench: {
    label: "Community bench", metric: "externalMergedPRs", thresholds: [1, 2, 4, 8, 15, 30],
    stages: ["Log seat", "Bench", "Carved bench", "Bench with planter", "Lantern bench", "Golden bench"],
    why: "One bench per external project you've had a PR merged into; it grows with PRs to that project.",
  },
  board: {
    label: "Community board", metric: "collaborations", thresholds: [3, 5, 8, 12, 18, 25],
    stages: ["Sign post", "Notice board", "Busy board", "Flag board", "Banner board", "Community pavilion"],
    why: "A community board rises once you've contributed to 3+ external projects.",
  },
  fountain: {
    label: "Fountain", metric: "releases", thresholds: [1, 3, 8, 20, 50, 120],
    stages: ["Spring", "Stone basin", "Fountain", "Tiered fountain", "Grand fountain", "Celestial fountain"],
    why: "Shipping releases fills the fountain.",
  },
  gazebo: {
    label: "Gazebo", metric: "releases", thresholds: [5, 12, 30, 60, 120, 250],
    stages: ["Frame", "Pergola", "Gazebo", "Lantern gazebo", "Blossom gazebo", "Pagoda"],
    why: "A gazebo is built after 5 releases and keeps expanding.",
  },
  shrine: {
    label: "Polyglot shrine", metric: "languages", thresholds: [3, 4, 5, 6, 8, 10],
    stages: ["Stone marker", "Small shrine", "Shrine", "Torii shrine", "Glowing shrine", "Celestial shrine"],
    why: "Writing in 3+ languages raises a shrine to your diverse ecosystem.",
  },
  seasons: {
    label: "Seasonal life", metric: "longestStreak", thresholds: [2, 5, 10, 21, 45, 90],
    stages: ["Breeze", "Drifting leaves", "Butterflies", "Falling petals", "Fireflies", "Aurora"],
    why: "Contribution streaks bring seasonal effects and creatures.",
  },
};

const stageOf = (value: number, t: readonly number[]) => t.filter((x) => value >= x).length;
const nextOf = (value: number, t: readonly number[]) => t.find((x) => value < x) ?? null;

// --- Output types ------------------------------------------------------------
export interface GardenObject {
  id: string;
  kind: ObjectKind;
  stage: number; // 1..6
  stageName: string;
  label: string;
  biome: string; // biome id
  metric: MetricKey | "repo";
  value: number;
  nextAt: number | null;
  reasons: string[];
  /** Set when an object was earned earlier but its source is no longer visible (kept — gardens never shrink). */
  legacy?: boolean;
  /** For repo / collaboration objects. */
  ref?: string;
}

export interface Achievement { id: string; name: string; description: string; icon: string; test: (m: Metrics) => boolean }

export const ACHIEVEMENTS: Achievement[] = [
  { id: "first-seed", name: "First Seed", description: "Own a public repository.", icon: "🌱", test: (m) => m.ownedRepos >= 1 },
  { id: "green-thumb", name: "Green Thumb", description: "100 public commits.", icon: "🌿", test: (m) => m.commits >= 100 },
  { id: "consistent", name: "Consistent Gardener", description: "30 active days.", icon: "📅", test: (m) => m.activeDays >= 30 },
  { id: "week-streak", name: "Seven Suns", description: "A 7-day contribution streak.", icon: "☀️", test: (m) => m.longestStreak >= 7 },
  { id: "month-streak", name: "Moon Cycle", description: "A 30-day contribution streak.", icon: "🌙", test: (m) => m.longestStreak >= 30 },
  { id: "first-merge", name: "First Graft", description: "First merged pull request.", icon: "🔀", test: (m) => m.mergedPRs >= 1 },
  { id: "bridge-builder", name: "Bridge Builder", description: "A PR merged into someone else's project.", icon: "🌉", test: (m) => m.externalMergedPRs >= 1 },
  { id: "community", name: "Community Grove", description: "Contributed to 5 external projects.", icon: "🤝", test: (m) => m.collaborations >= 5 },
  { id: "stargazer", name: "Stargazer", description: "10 stars on your own repos.", icon: "⭐", test: (m) => m.ownStars >= 10 },
  { id: "constellation", name: "Constellation", description: "100 stars on your own repos.", icon: "🌟", test: (m) => m.ownStars >= 100 },
  { id: "shipper", name: "Shipper", description: "Published a release.", icon: "🚀", test: (m) => m.releases >= 1 },
  { id: "polyglot", name: "Polyglot", description: "5 languages across your repos.", icon: "🗺️", test: (m) => m.languages >= 5 },
  { id: "century", name: "Century Merge", description: "100 merged pull requests.", icon: "💯", test: (m) => m.mergedPRs >= 100 },
  { id: "architect", name: "Landscape Architect", description: "Own 25 repositories.", icon: "🏗️", test: (m) => m.ownedRepos >= 25 },
];

export interface XpLine { metric: MetricKey; label: string; value: number; xp: number; why: string; available: boolean }

/** Bump when metric definitions change, so old (possibly inflated) peaks are not carried forward. */
export const METRICS_VERSION = 2;

export interface Progression {
  version?: number;
  xp: number;
  level: number;
  levelFloorXp: number;
  nextLevelXp: number;
  stage: number;
  stageName: string;
  breakdown: XpLine[];
  peaks: Metrics;
  objects: GardenObject[];
  achievements: string[];
  ambient: number; // 0..6
  mainBiome: string;
  biomes: { id: string; name: string; weight: number; languages: string[] }[];
  /** How the garden feels today. Inactivity never removes anything: it only rests. */
  mood: { kind: "fresh" | "growing" | "resting"; text: string };
  /** Repos that own a garden section, in section order. */
  sections: { repo: string; biome: string }[];
}

export interface PreviousState { peaks: Metrics; objects: GardenObject[]; level: number }

export function metricsOf(a: GitHubActivity): Record<MetricKey, number | null> {
  const t = a.totals;
  return {
    commits: t.commits, activeDays: t.activeDays, longestStreak: t.longestStreak, ownedRepos: t.ownedRepos,
    mergedPRs: t.mergedPRs, externalMergedPRs: t.externalMergedPRs, ownStars: t.ownStars,
    languages: t.languages.length, collaborations: t.collaborationRepos?.length ?? null, releases: t.releases,
  };
}

export const MAX_SECTIONS = 12;

/** Explicit, explainable per-repository tree stage. */
export function repoTreeStage(r: RepoSummary): { stage: number; reasons: string[]; unmet: string[] } {
  const rel = r.releases ?? 0;
  const checks: [boolean, string][] = [
    [r.sizeKb >= 50, "has real code (50 KB+)"],
    [r.stars >= 1 || rel >= 1, "earned a first star or release"],
    [r.stars >= 10, "reached 10 stars"],
    [r.stars >= 50 || rel >= 5, "reached 50 stars or 5 releases"],
    [r.stars >= 250, "reached 250 stars"],
  ];
  const met = checks.filter(([ok]) => ok);
  return {
    stage: 1 + met.length,
    reasons: [`Planted when you created ${r.name} (${r.createdAt.slice(0, 10)}).`, ...met.map(([, why]) => `Grew because it ${why}.`)],
    unmet: checks.filter(([ok]) => !ok).map(([, why]) => why),
  };
}

const sectionScore = (r: RepoSummary) => r.stars * 10 + (r.releases ?? 0) * 5 + Math.log2(1 + r.sizeKb) + (Date.parse(r.pushedAt) / 8.64e7 / 3650);

function counted(kind: ObjectKind, key: keyof typeof OBJECT_RULES, value: number, count: number, every: number, biomes: string[]): GardenObject[] {
  const rule = OBJECT_RULES[key];
  return Array.from({ length: count }, (_, i) => {
    // Object i was unlocked at value i*every; it matures with what came after — so objects grow independently.
    const own = value - i * every;
    const stage = Math.max(1, stageOf(own, rule.thresholds));
    const next = nextOf(own, rule.thresholds);
    return {
      id: `${kind}-${i}`, kind, stage, stageName: rule.stages[stage - 1], label: rule.label,
      biome: biomes[i % biomes.length], metric: rule.metric, value,
      nextAt: next === null ? null : next + i * every,
      reasons: [rule.why, `Unlocked at ${i * every || rule.thresholds[0]} ${METRIC_LABELS[rule.metric].toLowerCase()}.`],
    };
  });
}

export function computeProgression(a: GitHubActivity, prev?: PreviousState): Progression {
  const current = metricsOf(a);
  const peaks = {} as Metrics;
  for (const k of Object.keys(current) as MetricKey[]) peaks[k] = Math.max(current[k] ?? 0, prev?.peaks[k] ?? 0);

  // XP
  const breakdown: XpLine[] = XP_RULES.map((r) => {
    const v = Math.min(peaks[r.metric], r.cap ?? Infinity);
    const xp = Math.round(r.weight * (r.curve === "sqrt" ? Math.sqrt(v) : v));
    return { metric: r.metric, label: METRIC_LABELS[r.metric], value: peaks[r.metric], xp, why: r.why, available: current[r.metric] !== null };
  });
  const xp = breakdown.reduce((n, l) => n + l.xp, 0);
  const level = Math.max(levelForXp(xp), prev?.level ?? 1);
  const stage = stageForLevel(level);

  // Biomes from languages (weighted by repo count).
  const langs = a.totals.languages;
  const biomeMap = new Map<string, { b: Biome; weight: number; languages: string[] }>();
  for (const l of langs) {
    const b = biomeFor(l.name);
    const e = biomeMap.get(b.id) ?? { b, weight: 0, languages: [] };
    e.weight += l.repos;
    e.languages.push(l.name);
    biomeMap.set(b.id, e);
  }
  const biomes = [...biomeMap.values()]
    .sort((x, y) => y.weight - x.weight)
    .map((e) => ({ id: e.b.id, name: e.b.name, weight: e.weight, languages: e.languages }));
  const mainBiome = biomes[0]?.id ?? "meadow";
  const biomeIds = biomes.length ? biomes.map((b) => b.id) : ["meadow"];

  const objects: GardenObject[] = [];
  const R = OBJECT_RULES;
  const single = (kind: ObjectKind, key: keyof typeof OBJECT_RULES, biome = mainBiome) => {
    const rule = R[key];
    const value = peaks[rule.metric];
    const s = stageOf(value, rule.thresholds);
    if (s === 0) return;
    objects.push({
      id: kind, kind, stage: s, stageName: rule.stages[s - 1], label: rule.label, biome, metric: rule.metric, value,
      nextAt: nextOf(value, rule.thresholds), reasons: [rule.why, `You have ${value} ${METRIC_LABELS[rule.metric].toLowerCase()}.`],
    });
  };

  single("heartTree", "heartTree");
  single("grass", "grass");
  single("pond", "pond");
  single("bridge", "bridge");
  single("board", "board");
  single("fountain", "fountain");
  single("gazebo", "gazebo");
  single("shrine", "shrine");

  // Repo sections + their trees.
  const sectionRepos = [...a.repos].sort((x, y) => sectionScore(y) - sectionScore(x)).slice(0, MAX_SECTIONS);
  const sections = sectionRepos.map((r) => ({ repo: r.name, biome: biomeFor(isAiRepo(r) ? "AI/ML" : r.language).id }));
  sectionRepos.forEach((r, i) => {
    const { stage: s, reasons } = repoTreeStage(r);
    objects.push({
      id: `repo:${r.name}`, kind: "repoTree", stage: s, stageName: R.heartTree.stages[s - 1], label: r.name,
      biome: sections[i].biome, metric: "repo", value: r.stars, nextAt: null, ref: r.name,
      reasons: [...reasons, `${r.stars} ★ · ${r.releases ?? "?"} releases · ${r.language ?? "no primary language"}`],
    });
  });

  objects.push(...counted("flower", "flower", peaks.activeDays, Math.min(48, Math.ceil(peaks.activeDays / 4)), 4, biomeIds));
  objects.push(...counted("bush", "bush", peaks.commits, Math.min(14, Math.floor(Math.sqrt(peaks.commits) / 2.5)), 25, biomeIds));
  objects.push(...counted("rock", "rock", peaks.ownedRepos, Math.min(8, Math.ceil(peaks.ownedRepos / 3)), 3, biomeIds));
  objects.push(
    ...counted("lantern", "lantern", peaks.ownStars, peaks.ownStars > 0 ? Math.min(8, 1 + Math.floor(Math.log2(peaks.ownStars + 1))) : 0, 10, [mainBiome]),
  );

  // Star collectibles: one per repo with 5+ stars.
  for (const r of [...a.repos].filter((r) => r.stars >= 5).sort((x, y) => y.stars - x.stars).slice(0, 6)) {
    const s = stageOf(r.stars, R.collectible.thresholds);
    objects.push({
      id: `star:${r.name}`, kind: "collectible", stage: s, stageName: R.collectible.stages[s - 1], label: `${r.name} star`,
      biome: biomeFor(r.language).id, metric: "ownStars", value: r.stars, nextAt: nextOf(r.stars, R.collectible.thresholds), ref: r.name,
      reasons: [R.collectible.why, `${r.name} has ${r.stars} stars.`],
    });
  }

  // Benches: one per external project (from the latest 100 merged external PRs).
  const collab = a.totals.collaborationRepos ?? [];
  for (const repo of collab.slice(0, 6)) {
    const rule = R.bench;
    // We only know the distinct list, so each bench starts at stage 1 and grows with the user's total external merges.
    const s = Math.max(1, Math.min(stageOf(peaks.externalMergedPRs / Math.max(1, collab.length), rule.thresholds), 6));
    objects.push({
      id: `bench:${repo}`, kind: "bench", stage: s, stageName: rule.stages[s - 1], label: `Bench for ${repo}`,
      biome: mainBiome, metric: "externalMergedPRs", value: peaks.externalMergedPRs, nextAt: null, ref: repo,
      reasons: [rule.why, `You had a pull request merged into ${repo}.`],
    });
  }

  // Monotonic merge: never lose or shrink previously earned objects.
  if (prev) {
    const byId = new Map(objects.map((o) => [o.id, o]));
    for (const old of prev.objects) {
      const now = byId.get(old.id);
      if (!now) objects.push({ ...old, legacy: true, reasons: [...old.reasons.filter((r) => !r.startsWith("Kept")), "Kept: earned earlier — gardens never shrink."] });
      else if (old.stage > now.stage) Object.assign(now, { stage: old.stage, stageName: old.stageName });
    }
  }

  const last = a.totals.lastActiveDate;
  const since = last ? Math.floor((Date.parse(a.fetchedAt) - Date.parse(last + "T00:00:00Z")) / 86400000) : null;
  const mood: Progression["mood"] =
    since !== null && since <= 1 ? { kind: "fresh", text: "Fresh blooms: you contributed in the last day." }
    : since !== null && since <= 7 ? { kind: "growing", text: `Growing: last contribution ${since} days ago.` }
    : { kind: "resting", text: "Resting quietly. Gardens never shrink, they wait for you." };

  const seasons = stageOf(peaks.longestStreak, R.seasons.thresholds);
  return {
    version: METRICS_VERSION, xp, level, levelFloorXp: xpForLevel(level), nextLevelXp: xpForLevel(level + 1), stage,
    stageName: STAGES[stage - 1].name, breakdown, peaks, objects,
    achievements: ACHIEVEMENTS.filter((x) => x.test(peaks)).map((x) => x.id),
    ambient: Math.max(seasons, stage - 1), mainBiome, biomes, sections, mood,
  };
}

export interface Milestone { id: string; date: string; text: string }

/** Milestones = objects that appeared or grew since the previous state. Ids make this idempotent. */
export function diffMilestones(prev: GardenObject[] | undefined, next: Progression, prevLevel: number | undefined, date: string): Milestone[] {
  const out: Milestone[] = [];
  const before = new Map((prev ?? []).map((o) => [o.id, o.stage]));
  if (prevLevel !== undefined && stageForLevel(prevLevel) < next.stage)
    out.push({ id: `stage@${next.stage}`, date, text: `Garden evolved to Stage ${next.stage} — ${next.stageName}` });
  for (const o of next.objects) {
    if (o.kind === "flower" || o.kind === "bush" || o.kind === "rock") continue; // too noisy
    const b = before.get(o.id);
    if (b === undefined) out.push({ id: `${o.id}@${o.stage}`, date, text: `${o.label} appeared (${o.stageName})` });
    else if (o.stage > b) out.push({ id: `${o.id}@${o.stage}`, date, text: `${o.label} grew into ${o.stageName}` });
  }
  return out;
}
