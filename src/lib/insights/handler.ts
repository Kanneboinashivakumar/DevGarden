// POST /api/insights as a plain function, so tests can run it with fixtures. Questions and answers are never logged or cached.
import { GitHubError, USERNAME_RE } from "../github";
import { allow, clientKey } from "../ratelimit";
import type { GardenRecord } from "../store";
import { DEMO_ID, demoRecord, demoSources } from "./demo";
import { compare, daysIn, evidenceOf, factOf, isDay, LABEL, METRICS, previous, relatedTo, timelineOf, cap, type Comparison, type Evidence, type Fact, type Sources, type Timeline, type Window } from "./evidence";
import { lookup, route, synthesize, type Answer } from "./generate";
import { goalFor, nextGoals, type Goal } from "./planner";
import { readBounded, type AiConfig, type Provider } from "./provider";
import type { Highlight } from "./validate";

export type Mode = "facts" | "journal" | "ask";
export type Status = "generated" | "facts_only" | "insufficient_data" | "disabled" | "temporarily_unavailable";
export interface InsightsRequest { login: string; mode: Mode; start: string; end: string; question?: string; objectId?: string; evidenceIds?: string[] }
export interface InsightsResponse {
  login: string; mode: Mode; window: Window; status: Status; synthetic: boolean;
  ai: { enabled: boolean; model: string | null };
  facts: Fact[]; comparisons: Comparison[]; evidence: Evidence[]; evidenceTotal: number;
  highlights: Highlight[]; answers: Answer[]; timeline: Timeline; goals: Goal[];
  object: { label: string; stage: number; reasons: string[]; goal: Goal } | null;
  caveats: string[];
}
export interface Deps {
  load: (login: string) => Promise<GardenRecord>;
  collect: (login: string, start: string, end: string) => Promise<Sources>;
  ai: AiConfig;
  provider: Provider;
  now?: () => Date;
}

const MAX_BODY = 8 * 1024, MAX_DAYS = 90, MAX_QUESTION = 500;
const FIELDS = new Set(["login", "mode", "start", "end", "question", "objectId", "evidenceIds"]);
const TTL = 10 * 60_000;
const cache = new Map<string, { at: number; s: Promise<Sources> }>(); // public evidence only
let busy = false;

const bad = (status: number, error: string, extra: Record<string, string> = {}) =>
  Response.json({ error }, { status, headers: { "Cache-Control": "no-store", ...extra } });

export function parseRequest(x: unknown, today: string): InsightsRequest | string {
  if (typeof x !== "object" || x === null || Array.isArray(x)) return "Send a JSON object.";
  const r = x as Record<string, unknown>;
  if (Object.keys(r).some((k) => !FIELDS.has(k))) return "Unknown field in request.";
  if (typeof r.login !== "string" || (r.login !== DEMO_ID && !USERNAME_RE.test(r.login))) return "That is not a valid GitHub username.";
  if (r.mode !== "facts" && r.mode !== "journal" && r.mode !== "ask") return "mode must be facts, journal or ask.";
  if (!isDay(r.start) || !isDay(r.end) || r.start < "2008-01-01") return "start and end must be real dates written as YYYY-MM-DD.";
  if (r.start >= r.end) return "start must be before end.";
  if (r.end > today) return "end can't be later than today (UTC), because only complete days are used.";
  if (daysIn({ start: r.start, end: r.end }) > MAX_DAYS) return `Choose a period of at most ${MAX_DAYS} days.`;
  if (r.mode === "ask" ? typeof r.question !== "string" || !r.question.trim() || r.question.length > MAX_QUESTION : r.question !== undefined)
    return `question is required for ask only, up to ${MAX_QUESTION} characters.`;
  if (r.objectId !== undefined && (typeof r.objectId !== "string" || r.objectId.length > 150)) return "Invalid objectId.";
  if (r.evidenceIds !== undefined && (!Array.isArray(r.evidenceIds) || r.evidenceIds.length > 20 || !r.evidenceIds.every((i) => typeof i === "string" && i.length <= 100)))
    return "Invalid evidenceIds.";
  return r as unknown as InsightsRequest;
}

/** Browsers always send Origin on cross-site POSTs. Refuse them so other sites can't spend this server's model time. */
function sameOrigin(req: Request): boolean {
  const o = req.headers.get("origin");
  if (!o) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    // A proxy may rewrite Host and pass the original on. Browsers can't set either header themselves.
    return [req.headers.get("host") ?? new URL(req.url).host, req.headers.get("x-forwarded-host")].includes(new URL(o).host);
  } catch {
    return false;
  }
}

function collectCached(d: Deps, login: string, start: string, end: string): Promise<Sources> {
  const key = `${login.toLowerCase()}|${start}|${end}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.s;
  if (cache.size > 200) cache.clear();
  const s = d.collect(login, start, end);
  cache.set(key, { at: Date.now(), s });
  // Failures are not remembered.
  s.then((r) => { if (METRICS.some((m) => !r.sources[m])) cache.delete(key); }, () => cache.delete(key));
  return s;
}

export async function handleInsights(req: Request, d: Deps): Promise<Response> {
  if (!sameOrigin(req)) return bad(403, "Cross-site requests aren't allowed.");
  if (!req.headers.get("content-type")?.startsWith("application/json")) return bad(415, "Send JSON.");
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return bad(413, "Request is too large.");
  const key = clientKey(req.headers);
  if (!allow(`insights:${key}`, 20) || !allow("insights:global", 200)) return bad(429, "Too many requests. Try again in a minute.", { "Retry-After": "60" });
  const body = req.body ? await readBounded(req.body, MAX_BODY) : "";
  if (body === null) return bad(413, "Request is too large.");
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return bad(400, "That isn't valid JSON.");
  }
  const now = d.now?.() ?? new Date();
  const r = parseRequest(json, now.toISOString().slice(0, 10));
  if (typeof r === "string") return bad(400, r);

  const model = r.mode !== "facts" && d.ai.enabled;
  if (model) {
    if (busy) return bad(429, "The local model is busy with another request. Try again shortly.", { "Retry-After": "15" });
    // The per-visitor key can be spoofed when self-hosted without a trusted proxy, so the global quota is the real ceiling.
    if (!allow(`ai:${key}`, 3) || !allow("ai:global", 30))
      return bad(429, "Generation limit reached. Try again in a minute. Measured facts are still available.", { "Retry-After": "60" });
    busy = true;
  }
  try {
    return Response.json(await build(r, d, now, req.signal), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof GitHubError) return [400, 404, 429].includes(e.status) ? bad(e.status, e.message) : bad(502, "GitHub couldn't be read just now. Try again shortly.");
    console.error("insights failed:", e instanceof Error ? e.name : "unknown"); // name only: no questions, prompts or provider traces
    return bad(500, "Something went wrong while reading this activity.");
  } finally {
    if (model) busy = false;
  }
}

async function build(r: InsightsRequest, d: Deps, now: Date, clientSignal: AbortSignal): Promise<InsightsResponse> {
  const synthetic = r.login === DEMO_ID;
  const window = { start: r.start, end: r.end }, before = previous(window);
  const rec = synthetic ? demoRecord(now) : await d.load(r.login);
  const login = rec.activity.login;
  // One read covers both periods, so they always share a source, scope and observation time.
  const sources = synthetic ? demoSources(now) : await collectCached(d, login, before.start, window.end);
  const facts = METRICS.map((m) => factOf(m, login, window, sources, synthetic));
  const comparisons = METRICS.map((m, i) => compare(facts[i], factOf(m, login, before, sources, synthetic)));

  const obj = r.objectId ? rec.progression.objects.find((o) => o.id === r.objectId) : undefined;
  const scoped = obj && r.mode !== "ask"; // Ask keeps the whole period available and uses the object as context
  const related = scoped ? relatedTo(obj, login) : null;
  const evidence = scoped && !related ? [] : evidenceOf(login, window, sources, related ?? undefined);

  const caveats = [
    synthetic
      ? "Synthetic demo records. They don't describe a real person."
      : "Counts come from GitHub search over public data. Its index can lag and covers default branches only, and commits are counted only in the account's own repositories.",
    ...facts.filter((f) => f.coverage === "partial").map((f) => `${cap(LABEL[f.metric][1])}: more exist than could be read, so totals and comparisons are withheld.`),
    ...facts.filter((f) => f.coverage === "unavailable").map((f) => `${cap(LABEL[f.metric][1])}: GitHub couldn't be read just now, often because of its rate limit. This is unknown, not zero.`),
    ...(scoped && !related ? [`${obj.label} grows from totals that have no dated public records here, so only its growth rule is shown.`] : []),
  ];
  const res: InsightsResponse = {
    login: synthetic ? DEMO_ID : login, mode: r.mode, window, status: "facts_only", synthetic,
    ai: { enabled: d.ai.enabled, model: d.ai.enabled ? d.ai.model : null },
    facts, comparisons, evidence, evidenceTotal: facts.reduce((n, f) => n + f.evidenceIds.length, 0), highlights: [], answers: [],
    timeline: timelineOf(rec, window), goals: nextGoals(rec.progression, rec.activity.repos),
    object: obj ? { label: obj.label, stage: obj.stage, reasons: obj.reasons, goal: goalFor(obj, rec.progression, rec.activity.repos) } : null,
    caveats,
  };
  if (r.mode === "facts") return res;
  if (!d.ai.enabled) {
    res.status = "disabled";
    if (d.ai.problem) caveats.push("Local AI is switched on but isn't configured correctly. See docs/AI.md.");
    return res;
  }

  const signal = AbortSignal.any([AbortSignal.timeout(d.ai.timeoutMs), clientSignal]); // one deadline for every model call in this request
  try {
    if (r.mode === "ask") {
      const prior = new Set(r.evidenceIds);
      const ctx = { rec, window, sources, evidence, synthetic, objectId: obj?.id, prior: evidence.filter((e) => prior.has(e.id)) };
      const plan = await route(r.question!, ctx, d.provider, signal);
      res.answers = plan.map((l) => lookup(l, ctx));
      res.status = plan[0].query === "unsupported" ? "insufficient_data" : "generated";
      if (!plan.some((l) => l.query === "groupByTheme")) return res;
    }
    if (!evidence.length) {
      res.status = "insufficient_data";
      caveats.push("There are no readable public records to summarise in this period.");
      return res;
    }
    const highlights = await synthesize(evidence, d.provider, signal);
    res.highlights = highlights ?? [];
    res.status = highlights?.length ? "generated" : "facts_only";
    if (!highlights) caveats.push("The titles in this period are too short to group, so only measured facts are shown.");
    else if (!highlights.length) caveats.push("The model's grouping wasn't supported by the records, so only measured facts are shown.");
  } catch {
    res.highlights = [];
    res.status = "temporarily_unavailable";
    caveats.push(signal.aborted ? "The local model took too long. Measured facts are shown instead." : "The local model didn't return a usable answer. Measured facts are shown instead.");
  }
  return res;
}
