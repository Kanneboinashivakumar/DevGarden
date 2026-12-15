import assert from "node:assert/strict";
import { test } from "node:test";
import { demoActivity } from "./demo";
import { streaks } from "./github";
import { computeProgression, diffMilestones, stageForLevel, xpForLevel, levelForXp } from "./progression";

test("stage boundaries follow the level table", () => {
  assert.deepEqual([1, 10, 11, 25, 26, 51, 101, 200, 201, 300].map(stageForLevel), [1, 1, 2, 2, 3, 4, 5, 5, 6, 6]);
  for (const l of [1, 5, 50, 250]) assert.equal(levelForXp(xpForLevel(l)), l);
});

test("commit spam has diminishing returns", () => {
  const a = demoActivity(2), b = demoActivity(2);
  b.totals.commits = a.totals.commits! * 10;
  const xp = (x: typeof a) => computeProgression(x).breakdown.find((l) => l.metric === "commits")!.xp;
  assert.ok(xp(b) < xp(a) * 3.2, "10× commits must give < 3.2× commit XP");
});

test("deterministic and idempotent", () => {
  const a = demoActivity(3);
  const p1 = computeProgression(a);
  const p2 = computeProgression(a, { peaks: p1.peaks, objects: p1.objects, level: p1.level });
  assert.deepEqual(p2.objects.map((o) => [o.id, o.stage]), p1.objects.map((o) => [o.id, o.stage]));
  assert.equal(diffMilestones(p1.objects, p2, p1.level, "2026-01-01").length, 0);
});

test("gardens never shrink when activity drops or repos disappear", () => {
  const big = computeProgression(demoActivity(4));
  const small = demoActivity(1);
  const p = computeProgression(small, { peaks: big.peaks, objects: big.objects, level: big.level });
  assert.ok(p.level >= big.level);
  for (const o of big.objects) {
    const now = p.objects.find((x) => x.id === o.id);
    assert.ok(now, `lost ${o.id}`);
    assert.ok(now.stage >= o.stage, `${o.id} shrank`);
  }
  assert.ok(p.objects.some((o) => o.legacy), "removed repos are kept as legacy objects");
});

test("unavailable metrics are flagged, not invented", () => {
  const a = demoActivity(2);
  a.totals.commits = null;
  const line = computeProgression(a).breakdown.find((l) => l.metric === "commits")!;
  assert.equal(line.available, false);
  assert.equal(line.xp, 0);
});

test("objects grow independently", () => {
  const flowers = computeProgression(demoActivity(3)).objects.filter((o) => o.kind === "flower");
  assert.ok(new Set(flowers.map((f) => f.stage)).size > 1, "older flowers should be more mature than new ones");
});

test("streaks", () => {
  const d = (date: string, count = 1) => ({ date, count });
  const s = streaks([d("2026-01-01"), d("2026-01-02"), d("2026-01-03"), d("2026-01-05"), d("2026-01-06", 0)]);
  assert.equal(s.active, 4);
  assert.equal(s.longest, 3);
});

test("contribution graph parser matches GitHub's total", async () => {
  const { parseContributionsHTML } = await import("./github");
  let html = "";
  for (let i = 0; i < 365; i++) {
    const d = new Date(Date.UTC(2026, 0, 1) + i * 864e5).toISOString().slice(0, 10);
    html += `<td data-date="${d}" id="contribution-day-component-${i % 7}-${Math.floor(i / 7)}" data-level="1"></td>`;
    html += `<tool-tip for="contribution-day-component-${i % 7}-${Math.floor(i / 7)}" class="x">${i % 5 ? "No" : i === 0 ? "1,234" : "2"} contribution${i === 0 ? "s" : "s"} on Day.</tool-tip>`;
  }
  const days = parseContributionsHTML(html);
  assert.equal(days.length, 365);
  assert.equal(days.reduce((n, d) => n + d.count, 0), 1234 + 72 * 2);
});
