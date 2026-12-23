// DevGarden CLI — also what the GitHub Action runs. Uses YOUR token (GITHUB_TOKEN / GH_TOKEN), so it's free.
//   devgarden <login> [--out devgarden] [--theme classic] [--night] [--scale 2] [--frames 30] [--readme README.md] [--site URL]
// Writes garden.gif, garden.png, garden.svg and garden.json (history, so the garden never shrinks) into --out.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { THEMES } from "../lib/biomes";
import { fetchGitHubActivity, GitHubError, USERNAME_RE } from "../lib/github";
import { gardenGIF, gardenPNG, gardenSVG } from "../lib/image";
import { buildRecord, sameGarden } from "../lib/service";
import { updateReadme } from "../lib/readme";
import type { GardenRecord } from "../lib/store";

function parse(argv: string[]) {
  const o: Record<string, string | boolean> = {};
  const pos: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) { pos.push(a); continue; }
    const [k, v] = a.slice(2).split("=", 2);
    if (v !== undefined) o[k] = v;
    else if (k === "night" || k === "help") o[k] = true;
    else if (i + 1 < argv.length) o[k] = argv[++i];
    else throw new Error(`--${k} needs a value`);
  }
  return { o, pos };
}

const fail = (msg: string): never => { console.error(`devgarden: ${msg}`); process.exit(1); };

async function main() {
  const { o, pos } = parse(process.argv.slice(2));
  if (o.help || pos.length !== 1)
    return console.log("usage: devgarden <login> [--out dir] [--theme id] [--night] [--scale 1-4] [--frames 6-48] [--readme path] [--site url]");
  const login = pos[0];
  if (!USERNAME_RE.test(login)) fail(`"${login}" is not a valid GitHub username`);
  const theme = String(o.theme ?? "classic");
  if (!THEMES.some((t) => t.id === theme)) fail(`unknown theme "${theme}" (use ${THEMES.map((t) => t.id).join(", ")})`);
  const scale = Number(o.scale ?? 2);
  if (!(scale >= 1 && scale <= 4)) fail("--scale must be 1 through 4");
  const out = String(o.out ?? "devgarden");
  if (!out.trim()) fail("--out must not be empty");
  if (!process.env.GITHUB_TOKEN && process.env.GH_TOKEN) process.env.GITHUB_TOKEN = process.env.GH_TOKEN;
  if (!process.env.GITHUB_TOKEN) console.warn("devgarden: no GITHUB_TOKEN; using the anonymous rate limit and 90 days of events");

  const statePath = path.join(out, "garden.json");
  const prev: GardenRecord | null = await readFile(statePath, "utf8").then((s) => JSON.parse(s) as GardenRecord, () => null);
  const activity = await fetchGitHubActivity(login).catch((e) => fail(e instanceof GitHubError ? e.message : String(e)));
  const rec = buildRecord(login, activity, prev);
  const opts = { theme, night: Boolean(o.night), scale };

  await mkdir(out, { recursive: true });
  await Promise.all([
    writeFile(path.join(out, "garden.gif"), gardenGIF(rec, { ...opts, frames: Number(o.frames ?? 30) })),
    writeFile(path.join(out, "garden.png"), gardenPNG(rec, opts)),
    writeFile(path.join(out, "garden.svg"), gardenSVG(rec, opts)),
    ...(prev && sameGarden(prev, rec) ? [] : [writeFile(statePath, JSON.stringify(rec))]),
  ]);

  const p = rec.progression;
  const line = [
    `🌱 Stage ${p.stage} · ${p.stageName}`, `Lv ${p.level}`,
    p.mood?.kind === "fresh" ? "✨ fresh blooms today" : p.mood?.kind === "growing" ? "🌿 growing" : "🌙 resting",
    rec.activity.totals.longestStreak ? `${rec.activity.totals.longestStreak}-day best streak` : null,
    `${rec.activity.totals.ownedRepos} repos`,
  ].filter(Boolean).join(" · ");
  console.log(line);

  if (o.readme) {
    const readme = String(o.readme);
    const img = path.posix.join(out.split(path.sep).join("/"), "garden.gif");
    const site = o.site ? String(o.site).replace(/\/$/, "") : null;
    const pic = `<img src="${img}" width="100%" alt="${login}'s DevGarden: Stage ${p.stage} ${p.stageName}" />`;
    const block = [site ? `<a href="${site}/u/${login}">${pic}</a>` : pic, "", `<sub>${line}</sub>`].join("\n");
    const text = await readFile(readme, "utf8").catch(() => fail(`cannot read ${readme}`));
    try { await writeFile(readme, updateReadme(text, block)); } catch (e) { fail((e as Error).message); }
  }
  const known = new Set(prev?.milestones.map((m) => m.id));
  for (const m of rec.milestones) if (!known.has(m.id)) console.log(`  + ${m.text}`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
