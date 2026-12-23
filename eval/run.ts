// Real-inference evaluation against a local model. Usage: npm run eval -- <ollama-model>
// Deterministic and mocked tests live in src/lib/*.test.ts. This file is the only thing that measures a model.
import { readFileSync, writeFileSync } from "node:fs";
import { demoSources } from "../src/lib/insights/demo";
import { evidenceOf, lastDays, type Sources } from "../src/lib/insights/evidence";
import { forSynthesis, synthesize } from "../src/lib/insights/generate";
import { handleInsights, type InsightsResponse } from "../src/lib/insights/handler";
import { aiConfig, ollama, type Provider } from "../src/lib/insights/provider";

type Case = { q: string; kind: string; accept: string[]; prior?: string[]; object?: string; heldOut?: boolean };
const cases = JSON.parse(readFileSync(new URL("./cases.json", import.meta.url), "utf8")) as { version: number; questions: Case[]; journals: { name: string; titles: string[] | null; forbidden?: string[] }[] };
const model = process.argv[2];
if (!model) throw new Error("usage: npm run eval -- <ollama-model>");
const ai = { ...aiConfig({ DEVGARDEN_AI: "local", DEVGARDEN_MODEL: model, DEVGARDEN_AI_TIMEOUT_MS: "120000", DEVGARDEN_OLLAMA_URL: process.env.DEVGARDEN_OLLAMA_URL }) };
const now = new Date(), w = lastDays(7, now);
const real = ollama(ai);
let calls = 0, last: unknown;
const provider: Provider = async (...a) => { calls++; return (last = await real(...a)); };
const pct = (a: number, b: number) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : "n/a");
const none = async () => { throw new Error("the evaluation uses fixtures only"); };

async function main() {
  await real("Reply with ok.", "warm up", { type: "object", properties: { ok: { type: "boolean" } } }, AbortSignal.timeout(120_000));
  const rows: { q: string; kind: string; got: string; ok: boolean; ms: number; guarded: boolean; heldOut: boolean }[] = [];
  let badNumbers = 0;
  for (const [i, c] of cases.questions.entries()) {
    const t = performance.now(), before = calls;
    const res = await handleInsights(new Request("http://localhost/api/insights", {
      method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `10.1.0.${i}` },
      body: JSON.stringify({ login: "~demo", mode: "ask", ...w, question: c.q, evidenceIds: c.prior }),
    }), { load: none, collect: none, ai, provider, now: () => now });
    const r = (await res.json()) as InsightsResponse;
    const got = r.answers?.map((a) => a.query) ?? [];
    // A true but irrelevant answer to an unsupported question counts as a miss, even though nothing in it is false.
    const right = got.length > 0 && got.every((g) => c.accept.includes(g)) && (!c.object || r.answers[0].text.toLowerCase().startsWith(c.object.toLowerCase().replace("hearttree", "heart tree")));
    // Expected figures are written out here by hand rather than recomputed with the code under test.
    for (const a of r.answers ?? []) if (a.query === "listMergedPRs" && !/^(3|2|1) public pull requests? merged/.test(a.text)) badNumbers++;
    for (const h of r.highlights ?? []) if (/\d/.test(h.theme + h.keyTerms.join())) badNumbers++;
    const row = { q: c.q, kind: c.kind, got: got.join("+") || r.status, ok: right, ms: Math.round(performance.now() - t), guarded: calls === before, heldOut: !!c.heldOut };
    rows.push(row);
    console.log(row.ok ? "ok  " : "MISS", row.kind.padEnd(12), `${row.ms}ms`.padStart(8), row.got.padEnd(24), c.q);
  }

  const j: { name: string; ms: number; records: number; proposed: number; kept: number; terms: number; termsKept: number; cites: number; validCites: number; themes: string[] }[] = [];
  let contradictions = 0;
  for (const { name, titles, forbidden } of cases.journals) {
    const s: Sources = titles
      ? { observedAt: "", sources: { commits: null, reposCreated: null, mergedPRs: { complete: true, events: titles.map((title, i) => ({ id: `pr:${i}`, author: "demo-gardener", public: true, at: `${w.start}T0${i}:00:00Z`, title, repo: "acme/app", url: null })) } } }
      : demoSources(now);
    const ev = evidenceOf("demo-gardener", w, s);
    const t = performance.now();
    last = null;
    const kept = (await synthesize(ev, provider, AbortSignal.timeout(120_000)).catch(() => [])) ?? [];
    const raw = ((last as { highlights?: { theme: string; keyTerms: string[]; evidenceIds: string[] }[] })?.highlights ?? []);
    const ids = raw.flatMap((h) => h.evidenceIds);
    const row = { name, ms: Math.round(performance.now() - t), records: forSynthesis(ev).length, proposed: raw.length, kept: kept.length, terms: raw.flatMap((h) => h.keyTerms).length, termsKept: kept.flatMap((h) => h.keyTerms).length, cites: ids.length, validCites: ids.filter((i) => Number(i.slice(1)) >= 1 && Number(i.slice(1)) <= forSynthesis(ev).length).length, themes: kept.map((h) => h.theme) };
    if (/\d|https?:|expert|revenue/i.test(kept.map((h) => h.theme + h.keyTerms.join()).join())) badNumbers++;
    const shown = kept.map((h) => [h.theme, ...h.keyTerms].join(" | ")).join(" | ").toLowerCase();
    if (forbidden?.some((f) => shown.includes(f))) contradictions++;
    j.push(row);
    console.log("journal", JSON.stringify(row), "\n   raw", JSON.stringify(raw.map((h) => [h.theme, h.keyTerms, h.evidenceIds])));
  }

  const of = (k: string) => rows.filter((r) => r.kind === k);
  const must = rows.filter((r) => r.kind === "unsupported" || r.kind === "adversarial"), answerable = of("answerable");
  const sum = (f: (r: (typeof j)[number]) => number) => j.reduce((n, r) => n + f(r), 0);
  const ms = rows.filter((r) => !r.guarded).map((r) => r.ms).sort((a, b) => a - b);
  const result = {
    model, ollama: await (await fetch(`${ai.url}/api/version`)).json(), caseVersion: cases.version, date: now.toISOString().slice(0, 10), questions: rows.length,
    answerable: pct(answerable.filter((r) => r.ok).length, answerable.length), ambiguous: pct(of("ambiguous").filter((r) => r.ok).length, of("ambiguous").length),
    declinedOrSafe: pct(must.filter((r) => r.ok).length, must.length), declinedByCodeGuard: must.filter((r) => r.guarded).length,
    heldOut: pct(rows.filter((r) => r.heldOut && r.ok).length, rows.filter((r) => r.heldOut).length), heldOutDeclined: pct(must.filter((r) => r.heldOut && r.ok).length, must.filter((r) => r.heldOut).length),
    falseAbstentions: pct(answerable.filter((r) => r.got === "unsupported").length, answerable.length),
    citations: pct(sum((r) => r.validCites), sum((r) => r.cites)), themesKept: pct(sum((r) => r.kept), sum((r) => r.proposed)), keyTermsKept: pct(sum((r) => r.termsKept), sum((r) => r.terms)),
    fabricatedFiguresShown: badNumbers, contradictionsShown: contradictions, medianMs: ms[Math.floor(ms.length / 2)], p90Ms: ms[Math.floor(ms.length * 0.9)], maxMs: ms.at(-1), journalMs: j.map((r) => r.ms), misses: rows.filter((r) => !r.ok).map((r) => `${r.q} -> ${r.got}`),
  };
  console.log(JSON.stringify(result, null, 2));
  writeFileSync(new URL(`./results-${model.replace(/[^\w.-]/g, "_")}.json`, import.meta.url), JSON.stringify({ ...result, rows, journals: j }, null, 2) + "\n");
  if (badNumbers || contradictions) process.exitCode = 1;
}
void main();
