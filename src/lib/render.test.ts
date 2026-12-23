import assert from "node:assert/strict";
import { test } from "node:test";
import { nightFromTime } from "./daylight";
import { demoActivity } from "./demo";
import { buildLayout } from "./garden";
import { USERNAME_RE } from "./github";
import { gardenGIF, gardenPNG, gardenSVG } from "./image";
import { computeProgression } from "./progression";
import { allow } from "./ratelimit";
import { buildRecord, sameGarden } from "./service";
import type { GardenRecord } from "./store";

const record = (tier: number, login = "demo-gardener") => buildRecord(login, demoActivity(tier), null);

test("layout is deterministic and never stacks two objects on one tile", () => {
  for (let tier = 0; tier < 6; tier++) {
    const p = computeProgression(demoActivity(tier));
    const a = buildLayout(p, "someone"), b = buildLayout(p, "someone");
    assert.deepEqual(a.placements.map((x) => [x.obj.id, x.gx, x.gy]), b.placements.map((x) => [x.obj.id, x.gx, x.gy]));
    const tiles = a.placements.filter((x) => x.obj.kind !== "grass" && x.obj.kind !== "pond").map((x) => `${x.gx},${x.gy}`);
    assert.equal(new Set(tiles).size, tiles.length, `tier ${tier}: overlapping objects`);
    const placed = new Set(a.placements.map((x) => x.obj.id));
    for (const o of p.objects) assert.ok(placed.has(o.id), `tier ${tier}: ${o.id} not placed`);
  }
});

test("PNG, GIF and SVG outputs are valid", () => {
  const rec = record(3);
  const png = gardenPNG(rec, { scale: 2 });
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.ok(png.readUInt32BE(16) >= 192 && png.readUInt32BE(20) >= 120);
  const gif = gardenGIF(rec, { scale: 1, frames: 6 });
  assert.equal(gif.subarray(0, 6).toString(), "GIF89a");
  const svg = gardenSVG(rec, { theme: "cherry" });
  assert.ok(svg.startsWith("<svg") && svg.includes("data:image/png;base64,"));
});

test("SVG never emits unescaped user text", () => {
  const rec = record(1);
  rec.activity.login = `x"><script>alert(1)</script>`;
  const svg = gardenSVG(rec, {});
  assert.ok(!svg.includes("<script>"));
});

test("usernames are validated before any request", () => {
  for (const ok of ["octocat", "a", "Kanneboinashivakumar", "a-b-c"]) assert.ok(USERNAME_RE.test(ok), ok);
  for (const bad of ["", "-a", "a-", "a--b", "a/b", "../etc", "a b", "x".repeat(40), "a?q=1"]) assert.ok(!USERNAME_RE.test(bad), bad);
});

test("day/night follows the local clock", () => {
  const at = (h: number, m = 0) => nightFromTime(new Date(2026, 0, 1, h, m));
  assert.equal(at(12), 0);
  assert.equal(at(23), 1);
  assert.equal(at(3), 1);
  assert.ok(at(18, 45) > 0 && at(18, 45) < 1, "dusk is a smooth transition");
  assert.ok(at(6, 15) > 0 && at(6, 15) < 1, "dawn is a smooth transition");
});

test("rate limiter blocks after the limit", () => {
  const key = `t-${Math.random()}`;
  for (let i = 0; i < 3; i++) assert.ok(allow(key, 3));
  assert.equal(allow(key, 3), false);
});

test("records keep history and never shrink across syncs", () => {
  const first = buildRecord("someone", demoActivity(4), null);
  const second = buildRecord("someone", demoActivity(1), first);
  assert.equal(second.createdAt, first.createdAt);
  assert.ok(second.progression.level >= first.progression.level);
  assert.equal(second.snapshots.length, 1, "one snapshot per day (idempotent)");
});

test("quiet days leave the garden file alone; real changes don't", (t) => {
  const run = (day: string, prev: GardenRecord | null, change: (a: ReturnType<typeof demoActivity>) => void = () => {}) => {
    t.mock.timers.setTime(Date.parse(`${day}T00:17:00Z`));
    const a = demoActivity(2);
    Object.assign(a, { fetchedAt: `${day}T00:17:00Z` });
    a.totals.lastActiveDate = "2026-12-10";
    change(a);
    return buildRecord("someone", a, prev);
  };
  t.mock.timers.enable({ apis: ["Date"] });
  const first = run("2026-12-20", null);
  assert.ok(sameGarden(first, run("2026-12-20", first)), "same day");
  assert.ok(sameGarden(first, run("2026-12-21", first)), "next day");
  assert.ok(sameGarden(JSON.parse(JSON.stringify(first)), run("2026-12-27", first)), "read back from disk a week later");
  assert.equal(sameGarden(first, run("2026-12-21", first, (a) => { a.totals.mergedPRs! += 1; })), false, "a new merge");
  assert.equal(sameGarden(first, run("2026-12-21", first, (a) => { a.totals.lastActiveDate = "2026-12-20"; })), false, "the mood changed");
});
