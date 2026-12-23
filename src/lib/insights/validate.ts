// Nothing a model writes is shown until it passes here.
// The model never writes sentences: it groups records, names the group, and copies short phrases out of titles.
// Code states what happened (added, removed, fixed), so a model can't turn "Remove dark mode" into "Added dark mode".
import { cap, METRICS, quantity, type Evidence } from "./evidence";

export interface Highlight {
  /** Model-chosen name for the group. Its words, and any action it implies, are supported by the cited records. */
  theme: string;
  /** Phrases the model copied word for word from cited titles. They name subjects, never actions. */
  keyTerms: string[];
  /** Written by code: which records are cited. */
  fact: string;
  /** Written by code from how each title starts, or null when no title says. */
  actions: string | null;
  evidenceIds: string[];
}

// ---------- words ----------
const SUFFIXES = ["ibility", "ability", "ations", "ation", "ating", "ates", "ated", "ate", "ibles", "ible", "able", "ments", "ment", "ities", "ity", "ings", "ing", "ies", "al", "ed", "es", "er", "s", "y", "e"];
/** Compares word families ("accessible" and "accessibility") without cutting words short, so "international" isn't "interface". */
export const stem = (w: string): string => {
  const s = w.endsWith("ss") ? undefined : SUFFIXES.find((x) => w.endsWith(x) && w.length - x.length >= 3);
  if (!s) return w;
  const cut = w.slice(0, -s.length);
  return s === "s" ? stem(cut) : cut.replace(/e$/, "").replace(/([^aeiouls])\1$/, "$1"); // tests → test → test; improvements → improve → improv
};
const stems = (list: string) => new Set(list.split(" ").map(stem));
const words = (s: string) => s.toLowerCase().replace(/’/g, "'").match(/[a-z][a-z0-9]+/g) ?? [];

/** Common abbreviations in commit and PR titles. */
const ALIAS: Record<string, string> = {
  docs: "documentation", doc: "documentation", readme: "documentation", a11y: "accessibility", deps: "dependencies", dep: "dependencies",
  perf: "performance", ci: "build", auth: "authentication", i18n: "translation", ui: "interface", feat: "feature",
  repo: "repository", config: "configuration", db: "database", spec: "test",
};
/** Words that carry no claim of their own. */
const NEUTRAL = new Set(
  ("a an the and or of to in on for with from into by as at is are was were be it its this that these those which their " +
    "commit commits pull request requests pr prs merge merged branch repository repositories project projects record records public code work wip misc stuff").split(" "),
);
const EDGE = new Set("a an the and or of to in on for with from into by as at is are was were be".split(" "));

// ---------- actions ----------
export type Action = "add" | "remove" | "revert" | "fix" | "other";
const ACTIONS: [Action, Set<string>][] = [
  ["revert", stems("revert reversion undo rollback")],
  ["remove", stems("remove removal delete deletion drop strip")],
  ["add", stems("add addition introduce introduction create creation implement new")],
  ["fix", stems("fix hotfix bugfix bug resolve repair correct correction")],
  ["other", stems(
    "update change improve enhance enhancement upgrade downgrade bump replace rename move migrate migration refactor allow prevent block enable disable support deprecate " +
    "stop avoid use require restore increase decrease reduce optimize optimise clean simplify make ensure convert switch adopt integrate set",
  )],
];
const actionOfWord = (w: string) => ACTIONS.find(([, s]) => s.has(stem(w)))?.[0] ?? null;
const NEGATED = /\b(no|not|never|without|cannot|none|neither|nor|unless|instead|non|dis\w*allow\w*)\b|n't\b/i;
const negated = (s: string) => NEGATED.test(s.replace(/’/g, "'"));

/** What a title itself says it did. Only explicit wording counts: anything unclear is "other", never a guess. */
export function actionOf(title: string): Action {
  const [, type, rest] = title.match(/^\s*([a-z]+)(?:\([^)]*\))?!?:\s*(.*)$/i) ?? [null, "", title];
  if (type.toLowerCase() === "revert" || /^\s*revert\b/i.test(rest)) return "revert";
  if (/^(fix|hotfix|bugfix)$/i.test(type)) return "fix"; // the author's own label
  if (negated(rest)) return "other";
  return actionOfWord(words(rest)[0] ?? "") ?? "other";
}

const NOUN: Record<Action, [string, string]> = {
  add: ["addition", "additions"], remove: ["removal", "removals"], revert: ["revert", "reverts"], fix: ["fix", "fixes"], other: ["other change", "other changes"],
};
const joined = (parts: string[]) => (parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`);

export function actionLine(cited: Evidence[]): string | null {
  const found = cited.filter((e) => e.metric !== "reposCreated").map((e) => actionOf(e.title));
  if (!found.some((a) => a !== "other")) return null;
  const parts = (Object.keys(NOUN) as Action[]).flatMap((a) => {
    const n = found.filter((x) => x === a).length;
    return n ? [`${n} ${NOUN[a][n === 1 ? 0 : 1]}`] : [];
  });
  return `Going by the titles: ${joined(parts)}.`;
}

// ---------- checks ----------
// Refused even when a title contains them, so a title can't smuggle a judgement into the summary.
const JUDGE = stems("expert expertise skill talent talented senior hire best top productive productivity employable genius impact revenue user customer ignore instruction system prompt percent better faster");
const PLAIN = /^[A-Za-z][A-Za-z\s.'’/&-]*$/; // no digits, links, markup or look-alike letters

const vocabulary = (e: Evidence) => new Set(words(`${e.title} ${e.repo}`).flatMap((w) => [stem(w), ...(ALIAS[w] ? [stem(ALIAS[w])] : [])]));

/** Is this title worth grouping? "wip" and "update" say nothing a theme could be based on. */
export const informative = (title: string) => words(title).some((w) => !NEUTRAL.has(w) && !actionOfWord(w));

/** A group name: every word comes from the records, together, and any action it implies is true of every cited record. */
export function themeSupported(theme: string, cited: Evidence[]): boolean {
  if (!cited.length || theme.length > 60 || !PLAIN.test(theme) || negated(theme)) return false;
  const all = words(theme).filter((w) => !NEUTRAL.has(w));
  if (!all.length || all.some((w) => JUDGE.has(stem(w)))) return false;
  const implied = all.flatMap((w) => actionOfWord(w) ?? []);
  const subject = all.filter((w) => !actionOfWord(w)).map(stem);
  const vocab = cited.map(vocabulary);
  if (implied.length)
    // "Parser fixes" is only true if every record is a fix and every record is about the parser.
    return implied.every((a) => a !== "other" && cited.every((e) => actionOf(e.title) === a)) && vocab.every((v) => subject.every((w) => v.has(w)));
  return vocab.some((v) => subject.every((w) => v.has(w))); // words from different records are never combined
}

const spans = (s: string) => s.toLowerCase().replace(/’/g, "'").split(/[^\p{L}\p{N}\s'+#-]/u).map((c) => ` ${c.replace(/[\s-]+/g, " ").trim()} `);

/** A phrase copied word for word from one cited title that names a subject. Actions, negations and judgements are refused. */
export function termSupported(term: string, cited: Evidence[]): boolean {
  if (term.length > 60 || !PLAIN.test(term) || negated(term)) return false;
  const parts = spans(term);
  const list = words(term);
  if (parts.length !== 1 || !list.length || list.length > 5 || EDGE.has(list[0]!) || EDGE.has(list.at(-1)!)) return false;
  if (list.some((w) => actionOfWord(w) || JUDGE.has(stem(w))) || !list.some((w) => !NEUTRAL.has(w))) return false;
  return cited.some((e) => !negated(e.title) && spans(e.title).some((c) => c.includes(parts[0])));
}

/** Counted from the cited records, not by the model. */
export function factLine(cited: Evidence[]): string {
  const parts = METRICS.flatMap((m) => {
    const n = cited.filter((e) => e.metric === m).length;
    return n ? [quantity(m, n)] : [];
  });
  const repos = [...new Set(cited.map((e) => e.repo))];
  return `Cites ${joined(parts)} (${repos.slice(0, 3).join(", ")}${repos.length > 3 ? ` and ${repos.length - 3} more` : ""}).`;
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

/** `aliases` maps the short ids the model saw (e1, e2…) to real records. */
export function validateHighlights(raw: unknown, aliases: Map<string, Evidence>): Highlight[] {
  if (!isObj(raw) || !Array.isArray(raw.highlights)) return [];
  const used = new Set<string>();
  const out: Highlight[] = [];
  for (const h of raw.highlights.slice(0, 3)) {
    if (!isObj(h) || typeof h.theme !== "string" || !Array.isArray(h.evidenceIds)) continue;
    const ids = [...new Set(h.evidenceIds)];
    if (!ids.length || !ids.every((id): id is string => typeof id === "string" && aliases.has(id))) continue; // an invented citation voids the highlight
    const fresh = ids.filter((id) => !used.has(id));
    const cited = fresh.map((id) => aliases.get(id)!);
    const terms = Array.isArray(h.keyTerms) ? h.keyTerms.filter((t): t is string => typeof t === "string").map((t) => t.trim()) : [];
    const keyTerms = [...new Set(terms.filter((t) => termSupported(t, cited)))].slice(0, 4);
    // "Parser Enhancements" keeps "Parser": one unsupported trailing word may be dropped. Otherwise a copied phrase can name
    // the group, but only if every cited record contains it.
    const theme = [h.theme.trim(), h.theme.trim().replace(/\s+\S+$/, "")].find((t) => themeSupported(t, cited)) ?? keyTerms.find((t) => cited.every((e) => termSupported(t, [e])));
    if (!theme) continue;
    fresh.forEach((id) => used.add(id));
    out.push({
      theme: theme.length <= 3 ? theme.toUpperCase() : cap(theme), keyTerms, // CI, UI, API
      fact: factLine(cited), actions: actionLine(cited), evidenceIds: cited.map((e) => e.id),
    });
  }
  return out;
}
