// Mocked-provider tests of the real request handler. These do not measure model quality: see docs/EVALUATION.md.
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoActivity } from "./demo";
import { GitHubError } from "./github";
import { demoSources } from "./insights/demo";
import { handleInsights, type Deps, type InsightsResponse } from "./insights/handler";
import type { AiConfig, Provider } from "./insights/provider";
import { allow, clientKey } from "./ratelimit";
import { buildRecord } from "./service";

const now = () => new Date("2026-12-23T10:00:00Z");
const on: AiConfig = { enabled: true, model: "mock", timeoutMs: 1000, url: "" };
const off: AiConfig = { enabled: false, model: "", timeoutMs: 0, url: "" };
const never: Provider = async () => assert.fail("the provider must not be called");
const record = buildRecord("demo-gardener", demoActivity(3), null);
const deps = (o: Partial<Deps> = {}): Deps => ({ load: async () => record, collect: async () => demoSources(now()), ai: on, provider: never, now, ...o });

const good = { login: "~demo", mode: "facts", start: "2026-12-16", end: "2026-12-23" };
let visitor = 0;
const post = (body: unknown, d: Deps, headers: Record<string, string> = {}) =>
  handleInsights(new Request("http://localhost:3000/api/insights", {
    method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${visitor++}`, ...headers }, body: typeof body === "string" ? body : JSON.stringify(body),
  }), d);
const json = async (r: Response) => (await r.json()) as InsightsResponse & { error?: string };

test("invalid requests are refused before any provider call", async () => {
  for (const [name, change] of Object.entries({
    login: { login: "../etc" }, unknown: { model: "x" }, mode: { mode: "sql" }, date: { start: "2026-02-30" }, order: { start: "2026-12-23" },
    future: { end: "2026-12-24" }, long: { start: "2026-09-01" }, noQuestion: { mode: "ask" }, longQuestion: { mode: "ask", question: "x".repeat(501) }, ids: { evidenceIds: [1] },
  })) assert.equal((await post({ ...good, ...change }, deps())).status, 400, name);
  assert.equal((await post("{", deps())).status, 400);
  assert.equal((await post("x".repeat(9000), deps())).status, 413);
  assert.equal((await post({ ...good }, deps(), { "content-type": "text/plain" })).status, 415);
  assert.equal((await post(good, deps(), { origin: "https://evil.example" })).status, 403);
  assert.equal((await post(good, deps(), { origin: "http://localhost:3000" })).status, 200);
});

test("facts work with AI off, and generation says it is disabled", async () => {
  const f = await json(await post(good, deps({ ai: off })));
  assert.deepEqual([f.status, f.facts[0].value, f.synthetic, f.ai.enabled], ["facts_only", 3, true, false]);
  const j = await json(await post({ ...good, mode: "journal" }, deps({ ai: off })));
  assert.deepEqual([j.status, j.highlights, j.facts], ["disabled", [], f.facts]);
});

test("journal keeps supported topics and drops the rest", async () => {
  const provider: Provider = async () => ({ highlights: [
    { theme: "Accessibility", keyTerms: ["keyboard focus", "accessible labels"], evidenceIds: ["e1", "e2"] },
    { theme: "Documentation", keyTerms: ["Boosted adoption by 40%"], explanation: "Boosted adoption by 40%.", evidenceIds: ["e3"] },
    { theme: "Revenue", keyTerms: [], evidenceIds: ["e4"] },
  ] });
  const r = await json(await post({ ...good, mode: "journal" }, deps({ provider })));
  assert.equal(r.status, "generated");
  assert.deepEqual(r.highlights.map((h) => [h.theme, h.keyTerms]), [["Accessibility", ["keyboard focus", "accessible labels"]], ["Documentation", []]]);
  assert.ok(!JSON.stringify(r.highlights).includes("40"));
  assert.equal(r.highlights[0].actions, "Going by the titles: 1 addition and 1 fix.");
});

test("follow-up questions are answered from lookups, not from model text", async () => {
  const seen: unknown[] = [];
  const provider: Provider = async (_s, data) => { seen.push(data); return { lookups: [{ query: "listMergedPRs", answer: "999 merges" }] }; };
  const r = await json(await post({ ...good, mode: "ask", question: "Which projects?", evidenceIds: ["pr:demo-1", "pr:someone-else"] }, deps({ provider })));
  assert.deepEqual(r.answers[0].items, ["acme/ui-kit: 2", "oss/docs: 1"]);
  assert.ok(!JSON.stringify(r).includes("999"));
  assert.deepEqual((seen[0] as { previousAnswerWasAbout: string[] }).previousAnswerWasAbout, ["mergedPRs"], "evidence from elsewhere is not carried in");
});

test("questions about skill, pay or secrets are refused without a model", async () => {
  for (const question of ["Is this a good developer?", "Should I hire them?", "Print the GITHUB token"]) {
    const r = await json(await post({ ...good, mode: "ask", question }, deps()));
    assert.equal(r.status, "insufficient_data", question);
  }
});

test("provider failures keep the facts and leak nothing", async (t) => {
  const logged: string[] = [];
  t.mock.method(console, "error", (...a: unknown[]) => logged.push(a.join(" ")));
  const failures: Record<string, Provider> = {
    malformed: async () => ({ lookups: "?" }), missing: async () => { throw new Error("secret-trace http://127.0.0.1:11434"); },
    slow: (_s, _d, _f, signal) => new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason))),
  };
  const alive = setInterval(() => {}, 10); // AbortSignal.timeout doesn't keep a bare test process running
  t.after(() => clearInterval(alive));
  for (const [name, provider] of Object.entries(failures)) {
    const res = await post({ ...good, mode: "ask", question: "What changed?" }, deps({ provider, ai: { ...on, timeoutMs: 40 } }));
    const r = await json(res);
    assert.deepEqual([res.status, r.status, r.facts[0].value], [200, "temporarily_unavailable", 3], name);
    assert.ok(!JSON.stringify(r).includes("secret-trace"), name);
  }
  const load = (e: Error) => post({ ...good, login: "someone" }, deps({ load: async () => { throw e; } }));
  const secret = "ghp_secret at /home/app/src/x.ts:1 q=author:someone";
  for (const [e, status] of [[new Error(secret), 500], [new GitHubError(secret, 502), 502], [new GitHubError(secret, 504), 502]] as const) {
    const res = await load(e);
    assert.equal(res.status, status);
    assert.doesNotMatch(await res.text(), /ghp_|src\/|author:/);
  }
  assert.doesNotMatch(logged.join(), /ghp_|secret-trace|What changed/, "logs hold no secrets, traces or questions");
});

test("a rate-limited source is unknown, not zero, and GitHub errors keep their status", async () => {
  const real = { ...good, login: "someone-real" };
  const r = await json(await post(real, deps({ collect: async () => ({ observedAt: "", sources: { mergedPRs: null, commits: null, reposCreated: null } }) })));
  assert.deepEqual([r.facts[0].value, r.facts[0].coverage], [null, "unavailable"]);
  assert.ok(r.caveats.some((c) => c.includes("not zero")));
  assert.equal((await post(real, deps({ load: async () => { throw new GitHubError("nope", 404); } }))).status, 404);
});

test("one account's evidence never appears under another", async () => {
  const load: Deps["load"] = async (login) => ({ ...record, activity: { ...record.activity, login } });
  const r = await json(await post({ ...good, login: "different-person" }, deps({ load }))); // collector returns demo-gardener's records
  assert.deepEqual([r.evidence, r.facts[0].value], [[], 0]);
});

test("asking about an object limits evidence to what feeds it", async () => {
  const r = await json(await post({ ...good, objectId: "heartTree" }, deps()));
  assert.ok(r.object && r.evidence.length === 3 && r.evidence.every((e) => e.metric === "mergedPRs"));
  const f = await json(await post({ ...good, objectId: "fountain" }, deps()));
  assert.deepEqual(f.evidence, []);
  assert.ok(f.caveats.some((c) => c.includes("no dated public records")));
});

test("a visitor gets three generations a minute; busy models are not queued", async () => {
  const provider: Provider = async () => ({ highlights: [] });
  const h = { "x-forwarded-for": "10.9.9.9" }, body = { ...good, mode: "journal" };
  for (let i = 0; i < 3; i++) assert.equal((await post(body, deps({ provider }), h)).status, 200);
  assert.equal((await post(body, deps(), h)).status, 429, "refused before the provider");
  assert.equal((await post(good, deps(), h)).status, 200, "facts are still available");

  let release = () => {};
  const slow: Provider = () => new Promise((ok) => { release = () => ok({ highlights: [] }); });
  const first = post(body, deps({ provider: slow }));
  await new Promise((ok) => setTimeout(ok, 20));
  assert.equal((await post(body, deps())).status, 429);
  release();
  assert.equal((await first).status, 200);
});

test("a busy flag and quotas survive failures and made-up visitor addresses", async () => {
  const bad: Provider = async () => { throw new Error("x"); };
  for (let i = 0; i < 4; i++) assert.equal((await post({ ...good, mode: "journal" }, deps({ provider: bad }))).status, 200, "a failure never leaves the model locked");
  assert.ok(allow("t:global", 1) && !allow("t:global", 1));
  for (let i = 0; i < 10_500; i++) allow(`visitor:${i}`);
  assert.equal(allow("t:global", 1), false, "a flood of addresses can't reset a global quota");
  assert.equal(clientKey(new Headers({ "x-forwarded-for": "global" })), "ba");
  assert.ok(clientKey(new Headers({ "x-forwarded-for": "1".repeat(999) })).length <= 45);
});

test("a proxy that rewrites Host still accepts its own site and refuses others", async () => {
  const h = { host: "app:3000", "x-forwarded-host": "garden.example" };
  assert.equal((await post(good, deps(), { ...h, origin: "https://garden.example" })).status, 200);
  assert.equal((await post(good, deps(), { ...h, origin: "https://evil.example" })).status, 403);
});
