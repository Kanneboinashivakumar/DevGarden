"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { addDays, daysIn, draftOf, isDay, lastDays, type DraftFormat, type Evidence, type Window } from "@/lib/insights/evidence";
import type { InsightsResponse, Mode } from "@/lib/insights/handler";
import type { Highlight } from "@/lib/insights/validate";

type Tab = "journal" | "ask" | "timeline" | "planner" | "export";
const TABS: [Tab, string][] = [["journal", "Journal"], ["ask", "Ask"], ["timeline", "Timeline"], ["planner", "Planner"], ["export", "Export"]];
const EXAMPLES = ["What changed since the period before?", "Which projects did those merges belong to?", "What should I aim for next?"];
/** Shown with every answer, so a misunderstood question is easy to spot. */
const LOOKED_UP: Record<string, string> = {
  comparePeriods: "period comparison", listMergedPRs: "merged pull requests", listCommits: "commits", listNewRepositories: "new repositories",
  explainObject: "garden growth rule", nextGoals: "next targets", groupByTheme: "themes",
};
const KIND = { mergedPRs: "Merged PR", commits: "Commit", reposCreated: "New repository" } as const;

/** Mount with key={login}: switching profile drops every answer and piece of evidence. Nothing here is saved. */
export default function GardenInsights({ login, objectId, objectLabel, onClearObject }: { login: string; objectId?: string; objectLabel?: string; onClearObject: () => void }) {
  const [tab, setTab] = useState<Tab>("journal");
  const [win, setWin] = useState<Window>(() => lastDays(7));
  const [data, setData] = useState<InsightsResponse | null>(null);
  const [journal, setJournal] = useState<InsightsResponse | null>(null);
  const [chat, setChat] = useState<{ q: string; r: InsightsResponse }[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState<Mode | null>(null);
  const [error, setError] = useState("");
  const [format, setFormat] = useState<DraftFormat>("weekly");
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  const running = useRef<AbortController | null>(null);

  const call = useCallback(async (mode: Mode, extra: object = {}): Promise<InsightsResponse | null> => {
    running.current?.abort(); // a newer request always wins; older responses are discarded
    const c = (running.current = new AbortController());
    setBusy(mode);
    setError("");
    try {
      const res = await fetch("/api/insights", {
        method: "POST", signal: c.signal, headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login, mode, ...win, ...(objectId ? { objectId } : {}), ...extra }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
      return c.signal.aborted ? null : (json as InsightsResponse);
    } catch (e) {
      if (!c.signal.aborted) setError(e instanceof Error ? e.message : "Something went wrong.");
      return null;
    } finally {
      if (running.current === c) setBusy(null);
    }
  }, [login, win, objectId]);

  // A new period or object clears everything measured for the old one. Facts only: opening the panel never runs a model.
  useEffect(() => {
    setData(null);
    setJournal(null);
    setChat([]);
    const t = setTimeout(() => void call("facts").then((r) => r && setData(r)), 250);
    return () => { clearTimeout(t); running.current?.abort(); };
  }, [call]);

  const facts = journal ?? data;
  useEffect(() => {
    if (data) setDraft(draftOf(format, data.synthetic ? "the demo garden" : data.login, data.window, data.facts, data.evidence));
  }, [data, format]);

  const generate = async () => {
    const r = await call("journal");
    if (r) setJournal(r);
  };
  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    const prior = chat.at(-1)?.r.answers.flatMap((a) => a.evidenceIds).slice(0, 20);
    const r = await call("ask", { question: q.trim(), ...(prior?.length ? { evidenceIds: prior } : {}) });
    if (r) { setChat((c) => [...c.slice(-9), { q: q.trim(), r }]); setQuestion(""); }
  };

  const ai = data?.ai.enabled;
  const today = lastDays(1).end;
  const setDay = (k: keyof Window, v: string) => {
    if (!isDay(v)) return;
    const next = { ...win, [k]: k === "end" ? addDays(v, 1) : v };
    if (next.start < next.end && daysIn(next) <= 90 && next.end <= today) setWin(next);
    else setError("Choose complete days, up to 90 at a time, ending yesterday at the latest.");
  };
  const generateButton = (label: string) => (
    <button className="btn small" onClick={generate} disabled={!data || !!busy || !data.evidence.length}>{busy === "journal" ? "Generating…" : label}</button>
  );

  return (
    <div className="insights">
      <fieldset className="period">
        <legend>Period, in complete UTC days</legend>
        <div className="row">
          {[7, 30, 90].map((n) => (
            <button key={n} className="chip" aria-pressed={win.start === lastDays(n).start && win.end === lastDays(n).end} onClick={() => setWin(lastDays(n))}>Last {n} days</button>
          ))}
        </div>
        <div className="row">
          <label>From <input type="date" value={win.start} max={addDays(win.end, -1)} onChange={(e) => setDay("start", e.target.value)} /></label>
          <label>To <input type="date" value={addDays(win.end, -1)} max={addDays(today, -1)} onChange={(e) => setDay("end", e.target.value)} /></label>
        </div>
        {objectId && <div className="row"><span className="chip gold">About {objectLabel}</span><button className="chip" onClick={onClearObject}>Show everything</button></div>}
      </fieldset>

      <div className="row tabs" role="group" aria-label="Insights view">
        {TABS.map(([id, label]) => <button key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
      </div>

      <p className="status" role="status">
        {busy === "facts" ? "Reading public activity…" : busy ? "The local model is working. On a computer without a graphics card this can take up to a minute." : ""}
      </p>
      {error && <p className="error" role="alert">{error}</p>}

      {facts && tab === "journal" && (
        <>
          {facts.object && (
            <section>
              <h3>{facts.object.label}: stage {facts.object.stage} of 6</h3>
              <ul>{facts.object.reasons.map((x) => <li key={x}>{x}</li>)}</ul>
            </section>
          )}
          <h3>{facts.object ? "What changed across the whole account" : "What changed"}</h3>
          <ul>{facts.comparisons.map((c) => <li key={c.metric}>{c.text}</li>)}</ul>
          {ai ? generateButton(journal ? "Generate again" : "Generate journal") : <AiOff />}
          {journal && <Highlights r={journal} />}
          <Records title="Public records" list={facts.evidence} total={facts.object ? facts.evidence.length : facts.evidenceTotal} />
          <Caveats list={facts.caveats} />
        </>
      )}

      {facts && tab === "ask" && (
        <>
          {ai ? (
            <>
              <form onSubmit={(e) => { e.preventDefault(); void ask(question); }}>
                <label htmlFor="ask-q">Ask about this period{objectLabel ? ` or ${objectLabel}` : ""}</label>
                <textarea id="ask-q" rows={2} maxLength={500} value={question} onChange={(e) => setQuestion(e.target.value)} />
                <button className="btn small" disabled={!!busy || !question.trim()}>{busy === "ask" ? "Looking it up…" : "Ask"}</button>
              </form>
              {!chat.length && <div className="row">{EXAMPLES.map((q) => <button key={q} className="chip wrap" disabled={!!busy} onClick={() => void ask(q)}>{q}</button>)}</div>}
            </>
          ) : <AiOff />}
          <div aria-live="polite">
            {[...chat].reverse().map(({ q, r }, i) => (
              <section key={chat.length - i}>
                <h3>{q}</h3>
                {r.answers.map((a) => (
                  <div key={a.query}>
                    {LOOKED_UP[a.query] && <p className="muted">Looked up: {LOOKED_UP[a.query]}</p>}
                    <p>{a.text}</p>
                    {a.items.length > 0 && <ul>{a.items.map((x) => <li key={x}>{x}</li>)}</ul>}
                    <Records title="Evidence" list={r.evidence.filter((e) => a.evidenceIds.includes(e.id))} />
                  </div>
                ))}
                <Highlights r={r} />
                {r.status === "temporarily_unavailable" && <Caveats list={r.caveats.slice(-1)} />}
              </section>
            ))}
          </div>
        </>
      )}

      {facts && tab === "timeline" && (
        <>
          <ul>
            <li>GitHub account created {facts.timeline.accountCreated}</li>
            <li>First seen by this DevGarden {facts.timeline.firstObserved}. Growth before that date wasn&apos;t recorded.</li>
          </ul>
          <h3>Recorded in this period</h3>
          {facts.timeline.milestones.length
            ? <ul className="timeline">{facts.timeline.milestones.map((m) => <li key={m.id}><time>Recorded {m.date}</time>{m.text}</li>)}</ul>
            : <p className="muted">No growth milestones were recorded in this period.</p>}
          {facts.timeline.netChange && (
            <p>{facts.timeline.netChange.from} to {facts.timeline.netChange.to}: {signed(facts.timeline.netChange.levels)} levels, {signed(facts.timeline.netChange.xp)} XP.</p>
          )}
          <p className="muted">{facts.timeline.note}</p>
          {ai ? generateButton("Generate retrospective") : <AiOff />}
          {journal && <Highlights r={journal} />}
        </>
      )}

      {facts && tab === "planner" && (
        <>
          <p className="muted">Taken from the garden&apos;s growth rules. These describe the garden, not how good a developer someone is.</p>
          <ul className="goals">
            {[...(facts.object ? [facts.object.goal] : []), ...facts.goals.filter((g) => g.id !== objectId)].map((g) => (
              <li key={g.id}>{g.text}{g.conditions.length > 0 && <ul>{g.conditions.map((c) => <li key={c}>{c}</li>)}</ul>}</li>
            ))}
          </ul>
        </>
      )}

      {facts && tab === "export" && (
        <>
          <div className="row" role="group" aria-label="Draft format">
            {([["weekly", "Activity update"], ["profile", "Profile line"], ["resume", "Resume bullets"]] as [DraftFormat, string][]).map(([id, label]) => (
              <button key={id} className="chip" aria-pressed={format === id} onClick={() => setFormat(id)}>{label}</button>
            ))}
          </div>
          <label htmlFor="draft">Draft from verified facts. Edit it before you use it.</label>
          <textarea id="draft" rows={12} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="btn small" onClick={async () => { await navigator.clipboard.writeText(draft); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>{copied ? "Copied!" : "Copy draft"}</button>
          <p className="muted">Nothing is posted for you.{facts.synthetic ? " This draft uses synthetic demo records." : ""}</p>
        </>
      )}
    </div>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function Highlights({ r }: { r: InsightsResponse }) {
  if (!r.highlights.length) return r.mode === "journal" ? <Caveats list={r.caveats.slice(-1)} /> : null;
  return (
    <section aria-live="polite">
      <h3>Themes</h3>
      <p className="muted">Groups, their names and the phrases were chosen by {r.ai.model} on the computer running this app. Counts, actions and links are worked out by code.</p>
      {r.highlights.map((h: Highlight) => (
        <div key={h.evidenceIds[0]} className="highlight">
          <h4>{h.theme}</h4>
          {h.keyTerms.length > 0 && <p><span className="muted">Phrases from the titles: </span>{h.keyTerms.join(", ")}</p>}
          <p>{h.fact} {h.actions}</p>
          <Records title="Evidence" list={r.evidence.filter((e) => h.evidenceIds.includes(e.id))} />
        </div>
      ))}
    </section>
  );
}

function Records({ title, list, total = list.length }: { title: string; list: Evidence[]; total?: number }) {
  if (!list.length) return null;
  return (
    <details>
      <summary>{title} ({total > list.length ? `${list.length} of ${total}` : list.length})</summary>
      <ul className="records">
        {list.map((e) => (
          <li key={e.id}>
            {e.url ? <a href={e.url} target="_blank" rel="noreferrer">{e.title || e.repo}</a> : <span>{e.title || e.repo}</span>}
            <small>{KIND[e.metric]} · {e.repo} · {e.at.slice(0, 16).replace("T", " ")} UTC</small>
          </li>
        ))}
      </ul>
    </details>
  );
}

const Caveats = ({ list }: { list: string[] }) => <>{list.map((c) => <p key={c} className="muted">{c}</p>)}</>;

const AiOff = () => (
  <p className="muted">Generated summaries and questions are off. Everything here is measured, not generated. To turn them on, run a local model on the computer hosting this app: see <a href="https://github.com/Kanneboinashivakumar/DevGarden/blob/main/docs/AI.md" target="_blank" rel="noreferrer">docs/AI.md</a>.</p>
);
