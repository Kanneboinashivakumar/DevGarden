// Runs the real publish script from examples/profile-workflow.yml against throwaway git repositories.
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { demoActivity } from "./demo";
import { gardenGIF, gardenPNG, gardenSVG } from "./image";
import { updateReadme } from "./readme";
import { buildRecord } from "./service";

const yml = readFileSync("examples/profile-workflow.yml", "utf8").replace(/\r/g, "");
const script = yml.slice(yml.lastIndexOf("run: |\n") + 7).replace(/^ {10}/gm, "");
const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash"; // plain "bash" on Windows may be WSL
const has = (cmd: string) => { try { execFileSync(bash, ["-c", cmd], { stdio: "ignore" }); return true; } catch { return false; } };
const skip = !has("command -v git") ? "needs bash and git" : false;

const rec = buildRecord("someone", demoActivity(1), null);
const art = { "garden.gif": gardenGIF(rec, { scale: 1, frames: 6 }), "garden.png": gardenPNG(rec, { scale: 1 }), "garden.svg": gardenSVG(rec, {}), "garden.json": JSON.stringify(rec) };
const README = "# Hi\n\n<!-- devgarden:start -->\n<!-- devgarden:end -->\n\nbye\n\n";
const block = (sub = "Stage 2") => `<a href="https://x.example/u/someone"><img src="devgarden/garden.gif" width="100%" alt="someone's DevGarden: Stage 2 Sprout" /></a>\n\n<sub>${sub}</sub>`;
const env = { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", GIT_CONFIG_GLOBAL: "/dev/null", GIT_CONFIG_NOSYSTEM: "1" };

function setup(readme = README) {
  const dir = mkdtempSync(path.join(tmpdir(), "dg-"));
  const repo = path.join(dir, "repo"), src = path.join(dir, "art");
  mkdirSync(repo);
  mkdirSync(path.join(src, "devgarden"), { recursive: true });
  const git = (cwd: string, ...a: string[]) => execFileSync("git", a, { cwd, env, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  git(dir, "init", "-q", "--bare", "-b", "main", "remote.git");
  git(repo, "init", "-q", "-b", "main");
  writeFileSync(path.join(repo, "README.md"), readme);
  git(repo, "add", "-A");
  git(repo, "commit", "-qm", "init");
  git(repo, "remote", "add", "origin", path.join(dir, "remote.git"));
  git(repo, "push", "-qu", "origin", "main");
  for (const [f, data] of Object.entries(art)) writeFileSync(path.join(src, "devgarden", f), data);
  writeFileSync(path.join(src, "README.md"), updateReadme(readme, block()));
  const run = () => new Promise<{ code: number; out: string }>((ok) =>
    execFile(bash, ["-c", script], { cwd: repo, env: { ...env, SRC: src.replace(/\\/g, "/") }, encoding: "utf8" }, (e, a, b) => ok({ code: e ? Number(e.code) || 1 : 0, out: a + b })));
  return { dir, repo, src, git, run, commits: () => Number(git(repo, "rev-list", "--count", "origin/main")), done: () => rmSync(dir, { recursive: true, force: true }) };
}
type Env = ReturnType<typeof setup>;

test("publish commits the garden once, keeps the README byte for byte, and does nothing when nothing changed", { skip }, async () => {
  const x = setup();
  try {
    const first = await x.run();
    assert.equal(first.code, 0, first.out);
    assert.equal(x.commits(), 2);
    assert.deepEqual(x.git(x.repo, "show", "--name-only", "--format=", "HEAD").trim().split("\n").sort(), ["README.md", ...Object.keys(art).map((f) => `devgarden/${f}`)].sort());
    assert.equal(readFileSync(path.join(x.repo, "README.md"), "utf8"), README.replace("start -->\n", `start -->\n${block()}\n`));
    assert.match((await x.run()).out, /No change today/);
    assert.equal(x.commits(), 2);
  } finally { x.done(); }
});

test("publish recovers when someone else pushed first", { skip }, async () => {
  const x = setup();
  try {
    x.git(x.dir, "clone", "-q", "remote.git", "other");
    writeFileSync(path.join(x.dir, "other", "notes.txt"), "mine");
    x.git(path.join(x.dir, "other"), "add", "-A");
    x.git(path.join(x.dir, "other"), "commit", "-qm", "mine");
    x.git(path.join(x.dir, "other"), "push", "-q");
    const r = await x.run();
    assert.equal(r.code, 0, r.out);
    assert.equal(x.commits(), 3);
    assert.ok(existsSync(path.join(x.repo, "notes.txt")), "the other commit is kept");
  } finally { x.done(); }
});

const w = (x: Env, f: string, s: string | Buffer) => writeFileSync(path.join(x.src, f), s);
const readme = (x: Env) => readFileSync(path.join(x.src, "README.md"), "utf8");
const attacks: Record<string, [RegExp, (x: Env) => void]> = {
  "text outside the markers": [/outside/, (x) => w(x, "README.md", `${readme(x)}spam\n`)],
  "a trailing blank line removed": [/outside/, (x) => w(x, "README.md", readme(x).replace(/\n$/, ""))],
  "end marker removed": [/one end marker/, (x) => w(x, "README.md", readme(x).replace("<!-- devgarden:end -->\n", ""))],
  "markers duplicated": [/one start marker/, (x) => w(x, "README.md", `${readme(x)}<!-- devgarden:start -->\n<!-- devgarden:end -->\n`)],
  "a foreign image inside the markers": [/between the README markers/, (x) => w(x, "README.md", readme(x).replace("devgarden/garden.gif", "https://evil.example/x.gif"))],
  "a script link inside the markers": [/between the README markers/, (x) => w(x, "README.md", readme(x).replace("https://x.example/u/someone", "javascript:alert(1)"))],
  "an extra workflow file": [/unexpected files/, (x) => { mkdirSync(path.join(x.src, ".github")); w(x, ".github/x.yml", "x"); }],
  "a missing file": [/unexpected files/, (x) => rmSync(path.join(x.src, "devgarden/garden.png"))],
  "a fake GIF": [/not a GIF/, (x) => w(x, "devgarden/garden.gif", "MZ")],
  "a script in the SVG": [/active content/, (x) => w(x, "devgarden/garden.svg", `${art["garden.svg"]}<script>1</script>`)],
  "an event handler in the SVG": [/active content/, (x) => w(x, "devgarden/garden.svg", art["garden.svg"].replace("<svg ", "<svg onload=\"x\" "))],
  "broken JSON": [/not a garden/, (x) => w(x, "devgarden/garden.json", "{")],
};
test("publish refuses tampered output and commits nothing", { skip, concurrency: 4 }, async (t) => {
  await Promise.all(Object.entries(attacks).map(([name, [message, change]]) => t.test(name, async () => {
    const x = setup();
    try {
      change(x);
      const r = await x.run();
      assert.notEqual(r.code, 0, "must fail");
      assert.match(r.out, message);
      assert.equal(x.commits(), 1);
    } finally { x.done(); }
  })));
});

test("publish never writes through a link in the repository", { skip: skip || (process.platform === "win32" ? "links need extra rights on Windows; runs in CI" : false) }, async () => {
  const x = setup();
  try {
    mkdirSync(path.join(x.dir, "elsewhere"));
    symlinkSync(path.join(x.dir, "elsewhere"), path.join(x.repo, "devgarden"));
    assert.match((await x.run()).out, /is a link/);
  } finally { x.done(); }
});

test("the drawing job can't write, and every third-party action is pinned to a full commit", () => {
  const [render, publish] = yml.slice(yml.indexOf("jobs:")).split("\n  publish:");
  assert.match(render, /contents: read/);
  assert.doesNotMatch(render, /contents: write/);
  assert.match(render, /persist-credentials: false/);
  assert.match(yml, /^permissions: \{\}/m);
  assert.doesNotMatch(publish, /DevGarden@/);
  for (const f of ["examples/profile-workflow.yml", "action.yml", ".github/workflows/ci.yml", ".github/workflows/codeql.yml"])
    for (const [, name, ref] of readFileSync(f, "utf8").matchAll(/uses: (\S+)@(\S+)/g))
      if (!name.startsWith("Kanneboinashivakumar/")) assert.match(ref, /^[0-9a-f]{40}$/, `${f}: ${name}`);
});
