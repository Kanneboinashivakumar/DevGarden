// Pure, typed facts over public GitHub events. ALL arithmetic for insights lives here; a model never computes a number.
// Client-safe: no network, no environment access.
import type { GardenObject, Milestone } from "../progression";
import type { GardenRecord } from "../store";

export type EventMetric = "mergedPRs" | "commits" | "reposCreated";
export const METRICS: EventMetric[] = ["mergedPRs", "reposCreated", "commits"];

/** UTC calendar days: `start` inclusive, `end` exclusive (YYYY-MM-DD). */
export interface Window { start: string; end: string }

/** A normalized event as collected, before any filtering. */
export interface RawEvent { id: string; author: string; public: boolean; at: string | null; title: string; repo: string; url: string | null }
/** `complete` is true only when every page of a finished search was read. A null source means "could not be read". */
export interface RawSource { complete: boolean; events: RawEvent[] }
export interface Sources { observedAt: string; sources: Record<EventMetric, RawSource | null> }

export interface Evidence { id: string; metric: EventMetric; title: string; repo: string; at: string; url: string | null }

export interface Fact {
  id: string;
  login: string;
  metric: EventMetric;
  /** null = unknown. A genuine zero stays 0. */
  value: number | null;
  start: string;
  end: string;
  aggregation: "event-count";
  source: "github-search" | "synthetic-demo";
  coverage: "complete" | "partial" | "unavailable";
  observedAt: string;
  /** Per-repository counts; empty unless coverage is complete. */
  repos: { repo: string; count: number }[];
  evidenceIds: string[];
}

export const LABEL: Record<EventMetric, [one: string, many: string]> = {
  mergedPRs: ["public pull request merged", "public pull requests merged"],
  commits: ["public commit in own repositories", "public commits in own repositories"],
  reposCreated: ["public repository created", "public repositories created"],
};
export const quantity = (m: EventMetric, n: number) => `${n} ${LABEL[m][n === 1 ? 0 : 1]}`;

const DAY = 86_400_000;
const ms = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const isDay = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ms(s)) && new Date(ms(s)).toISOString().slice(0, 10) === s;
export const addDays = (day: string, n: number) => new Date(ms(day) + n * DAY).toISOString().slice(0, 10);
export const daysIn = (w: Window) => (ms(w.end) - ms(w.start)) / DAY;
export const previous = (w: Window): Window => ({ start: addDays(w.start, -daysIn(w)), end: w.start });
/** The last n complete UTC days: today is excluded because it isn't over yet. */
export const lastDays = (n: number, now = new Date()): Window => {
  const end = now.toISOString().slice(0, 10);
  return { start: addDays(end, -n), end };
};

/** Public text we show or send to a local model: one line, no control/bidi characters, no email addresses, bounded. */
export const cleanTitle = (s: string) =>
  (s.split(/\r?\n/)[0] ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ").replace(/\S+@\S+\.\S+/g, "[email removed]").replace(/\s+/g, " ").trim().slice(0, 160);

/** Links are built from known shapes only. Anything else is shown without a link. */
export const safeUrl = (u: string | null) =>
  u && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+(\/(pull\/\d+|commit\/[0-9a-f]{7,40}))?$/.test(u) ? u : null;

/** Events of one metric inside a window: public, by this author, deduplicated by stable id, by actual event time. */
export function select(src: RawSource | null, login: string, w: Window): { coverage: Fact["coverage"]; events: RawEvent[] } {
  const none = { coverage: "unavailable" as const, events: [] };
  if (!src) return none;
  const seen = new Map<string, RawEvent>();
  for (const e of src.events) {
    if (!e.public || e.author.toLowerCase() !== login.toLowerCase() || e.at === null) continue;
    if (!e.id || Number.isNaN(Date.parse(e.at))) return none;
    const dup = seen.get(e.id);
    if (dup && dup.at !== e.at) return none; // conflicting records: don't guess which one is right
    seen.set(e.id, e);
  }
  const events = [...seen.values()]
    .filter((e) => Date.parse(e.at!) >= ms(w.start) && Date.parse(e.at!) < ms(w.end))
    .sort((a, b) => Date.parse(b.at!) - Date.parse(a.at!) || a.id.localeCompare(b.id));
  return { coverage: src.complete ? "complete" : "partial", events };
}

export function factOf(metric: EventMetric, login: string, w: Window, s: Sources, synthetic = false): Fact {
  const { coverage, events } = select(s.sources[metric], login, w);
  const complete = coverage === "complete";
  const counts = new Map<string, number>();
  if (complete) for (const e of events) counts.set(e.repo, (counts.get(e.repo) ?? 0) + 1);
  return {
    id: `${metric}:${w.start}:${w.end}`, login, metric, value: complete ? events.length : null, start: w.start, end: w.end,
    aggregation: "event-count", source: synthetic ? "synthetic-demo" : "github-search", coverage, observedAt: s.observedAt,
    repos: [...counts].map(([repo, count]) => ({ repo, count })).sort((a, b) => b.count - a.count || a.repo.localeCompare(b.repo)),
    evidenceIds: events.map((e) => e.id),
  };
}

export const MAX_EVIDENCE = 20;

/** At most 20 records, shared fairly between metrics so many commits can't hide a merged PR. */
export function evidenceOf(login: string, w: Window, s: Sources, only?: (e: Evidence) => boolean): Evidence[] {
  const lists = METRICS.map((metric) =>
    select(s.sources[metric], login, w).events
      .map((e): Evidence => ({ id: e.id, metric, title: cleanTitle(e.title), repo: e.repo, at: new Date(e.at!).toISOString(), url: safeUrl(e.url) }))
      .filter((e) => !only || only(e)),
  );
  const out: Evidence[] = [];
  for (let i = 0; out.length < MAX_EVIDENCE && lists.some((l) => i < l.length); i++)
    for (const l of lists) if (i < l.length && out.length < MAX_EVIDENCE) out.push(l[i]);
  return out.sort((a, b) => METRICS.indexOf(a.metric) - METRICS.indexOf(b.metric) || Date.parse(b.at) - Date.parse(a.at));
}

export interface Comparison { metric: EventMetric; current: number | null; prior: number | null; direction: "up" | "down" | "same" | null; text: string }

/** Only two complete counts of the same metric, account and window length are comparable. */
export function compare(now: Fact, before: Fact): Comparison {
  const ok = now.value !== null && before.value !== null && now.metric === before.metric && now.login === before.login && daysIn(now) === daysIn(before);
  const base = { metric: now.metric, current: now.value, prior: before.value };
  if (now.value === null)
    return { ...base, direction: null, text: now.coverage === "partial" ? `${cap(LABEL[now.metric][1])}: only part of the history could be read, so no total is given.` : `${cap(LABEL[now.metric][1])}: unavailable right now.` };
  if (!ok) return { ...base, direction: null, text: `${quantity(now.metric, now.value)}. The previous ${daysIn(now)} days can't be compared.` };
  const direction = now.value > before.value! ? "up" : now.value < before.value! ? "down" : "same";
  const tail = direction === "same" ? "the same as" : `${direction} from ${before.value} in`;
  return { ...base, direction, text: `${quantity(now.metric, now.value)}, ${tail} the previous ${daysIn(now)} days.` };
}
export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Which public events are relevant to a garden object. */
export function relatedTo(o: GardenObject, login: string): ((e: Evidence) => boolean) | null {
  if (o.kind === "repoTree" || o.kind === "collectible") return (e) => e.repo.toLowerCase() === `${login}/${o.ref}`.toLowerCase();
  if (o.kind === "bench") return (e) => e.metric === "mergedPRs" && e.repo === o.ref;
  if (o.kind === "bridge" || o.kind === "board") return (e) => e.metric === "mergedPRs" && !e.repo.toLowerCase().startsWith(`${login.toLowerCase()}/`);
  if (o.kind === "heartTree") return (e) => e.metric === "mergedPRs";
  if (o.kind === "grass" || o.kind === "bush" || o.kind === "pond") return (e) => e.metric === "commits";
  if (o.kind === "rock") return (e) => e.metric === "reposCreated";
  return null; // stars, releases, active days and languages have no per-event evidence here
}

// ---------- timeline ----------
export interface Timeline {
  /** When DevGarden first saw the account — not when the account was created. */
  firstObserved: string;
  accountCreated: string;
  milestones: Milestone[];
  snapshots: { date: string; level: number; stage: number }[];
  /** Net change between the first and last comparable snapshot in the window. */
  netChange: { from: string; to: string; levels: number; xp: number } | null;
  note: string;
}

export function timelineOf(rec: GardenRecord, w: Window): Timeline {
  const inside = (d: string) => d >= w.start && d < w.end;
  const snaps = rec.snapshots.filter((s) => inside(s.date)).sort((a, b) => a.date.localeCompare(b.date));
  const a = snaps[0], b = snaps.at(-1);
  const comparable = a && b && a !== b && a.scope !== undefined && a.scope === b.scope;
  return {
    firstObserved: rec.createdAt.slice(0, 10), accountCreated: rec.activity.accountCreatedAt.slice(0, 10),
    milestones: rec.milestones.filter((m) => inside(m.date)),
    snapshots: snaps.map(({ date, level, stage }) => ({ date, level, stage })),
    netChange: comparable ? { from: a.date, to: b.date, levels: b.level - a.level, xp: b.xp - a.xp } : null,
    note: !snaps.length ? "DevGarden recorded no snapshots in this period, so past garden stages are unknown."
      : a === b ? "Only one snapshot was recorded in this period, so there is nothing to compare it with."
      : comparable ? "Net change between recorded snapshots. It is not a count of events in the period."
      : "These snapshots were collected in different ways, so they aren't compared.",
  };
}

// ---------- drafts ----------
export type DraftFormat = "weekly" | "profile" | "resume";
const md = (s: string) => s.replace(/[\\`*_[\]()<>#|~]/g, "\\$&");

const NAME: Record<EventMetric, string> = { mergedPRs: "merged pull requests", commits: "commits in own repositories", reposCreated: "new repositories" };
const either = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs.at(-1)}`);

/** Editable text built only from verified facts. "None" and "couldn't be read" are always told apart. Nothing is posted anywhere. */
export function draftOf(format: DraftFormat, login: string, w: Window, facts: Fact[], evidence: Evidence[]): string {
  const period = `${w.start} to ${addDays(w.end, -1)} (UTC)`;
  const names = (test: (f: Fact) => boolean) => facts.filter(test).map((f) => NAME[f.metric]);
  const known = facts.filter((f) => f.value !== null && f.value > 0);
  const zero = names((f) => f.value === 0), partial = names((f) => f.coverage === "partial"), missing = names((f) => f.coverage === "unavailable");
  const gaps = [
    ...(partial.length ? [`Only part of the record could be read for ${either(partial).replace(" or ", " and ")}, so no total is given.`] : []),
    ...(missing.length ? [`GitHub couldn't be read for ${either(missing).replace(" or ", " and ")}. That is unknown, not zero.`] : []),
  ];
  if (!facts.length || missing.length === facts.length) return `Public activity for ${login} from ${period} couldn't be read, so there is nothing to report yet. This doesn't mean there was none. Try again later.`;
  if (!known.length) return [...(zero.length ? [`No public ${either(zero)} were found for ${login} from ${period}.`] : [`There are no complete counts for ${login} from ${period}.`]), ...gaps].join("\n");
  const note = [...(facts[0].source === "synthetic-demo" ? ["This is synthetic demo data."] : []), ...gaps];
  const finish = (text: string) => (note.length ? `${text}\n\nNote, remove before using: ${note.join(" ")}` : text);
  const where = (f: Fact) => (f.metric === "reposCreated" ? "" : ` across ${f.repos.length} ${f.repos.length === 1 ? "repository" : "repositories"}`);
  if (format === "weekly")
    return finish([
      `**Public GitHub activity, ${period}**`, "",
      ...known.map((f) => `- ${cap(quantity(f.metric, f.value!))}${where(f)}`), "",
      "Details:",
      ...evidence.filter((e) => known.some((f) => f.metric === e.metric)).slice(0, 8).map((e) => `- ${md(e.title || e.repo)} (${e.url ?? e.repo})`),
    ].join("\n"));
  const list = (f: Fact) => f.repos.slice(0, 3).map((r) => r.repo).join(", ") + (f.repos.length > 3 ? ` and ${f.repos.length - 3} more` : "");
  if (format === "profile") return finish(`Recent public GitHub activity (${period}): ${known.map((f) => `${quantity(f.metric, f.value!)}${where(f)}`).join("; ")}.`);
  return finish(known.map((f) => `- ${cap(quantity(f.metric, f.value!))}${where(f)}: ${list(f)} (${period})`).join("\n"));
}
