"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { biomeById, THEMES, themeById } from "@/lib/biomes";
import type { GitHubActivity } from "@/lib/github";
import { ACHIEVEMENTS, METRIC_LABELS, OBJECT_RULES, STAGES, type GardenObject, type Milestone, type Progression } from "@/lib/progression";
import dynamic from "next/dynamic";
import GardenCanvas, { type CameraApi } from "./GardenCanvas";
import { useDayNight } from "./useDayNight";

const Garden3D = dynamic(() => import("./Garden3D"), { ssr: false });
const GardenInsights = dynamic(() => import("./GardenInsights"), { ssr: false, loading: () => <p role="status">Loading…</p> });

export interface GardenData {
  activity: GitHubActivity;
  progression: Progression;
  milestones?: Milestone[];
  createdAt?: string;
  isDemo?: boolean;
  stale?: string;
}

type Panel = "garden" | "insights" | "stats" | "achievements" | "customize" | "share";
const NAV: { id: Panel; label: string; ic: string }[] = [
  { id: "garden", label: "Garden", ic: "🌳" },
  { id: "insights", label: "Explore activity", ic: "🔎" },
  { id: "stats", label: "Stats", ic: "📊" },
  { id: "achievements", label: "Achievements", ic: "🏆" },
  { id: "customize", label: "Customize", ic: "🎨" },
  { id: "share", label: "Share", ic: "🔗" },
];

const fmt = (n: number | null | undefined) =>
  n === null || n === undefined ? "—" : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : n.toLocaleString();

export default function GardenApp({ data, onRefresh, refreshing }: { data: GardenData; onRefresh?: () => void; refreshing?: boolean }) {
  const { activity: a, progression: p } = data;
  const [panel, setPanel] = useState<Panel>("garden");
  const [selected, setSelected] = useState<GardenObject | null>(null);
  const [themeId, setThemeId] = useState("classic");
  const sky = useDayNight();
  const night = sky.night;
  const [labels, setLabels] = useState(false);
  const [view, setView] = useState<"3d" | "pixel">("pixel");
  const [copied, setCopied] = useState("");
  const api = useRef<CameraApi | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const [about, setAbout] = useState<GardenObject | null>(null); // object the insights panel was opened from
  const lastPanel = useRef<Panel>("garden");

  // Move focus into an opened panel, and back to its button when it closes.
  useEffect(() => {
    const from = lastPanel.current;
    lastPanel.current = panel;
    if (from === panel) return;
    if (panel !== "garden") root.current?.querySelector<HTMLElement>(".drawer header button")?.focus();
    else root.current?.querySelector<HTMLElement>(`[data-panel="${from}"]`)?.focus();
  }, [panel]);

  useEffect(() => {
    setThemeId(localStorage.getItem("devgarden-theme") ?? "classic");
  }, []);

  const pickTheme = (id: string) => {
    setThemeId(id);
    localStorage.setItem("devgarden-theme", id);
  };
  const theme = themeById(themeId);
  const t = a.totals;
  const stageInfo = STAGES[p.stage - 1];
  const levelPct = Math.min(100, ((p.xp - p.levelFloorXp) / Math.max(1, p.nextLevelXp - p.levelFloorXp)) * 100);
  const origin = typeof window === "undefined" ? "" : process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;
  const login = a.login;
  const readme = `[![${login}'s DevGarden](${origin}/api/garden/${login}.svg${themeId !== "classic" ? `?theme=${themeId}` : ""})](${origin}/u/${login})`;

  const copy = async (what: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    setTimeout(() => setCopied(""), 1600);
  };

  const select = (o: GardenObject | null) => {
    setSelected(o);
    if (o) {
      api.current?.focus(o.id);
      if (panel !== "garden" && matchMedia("(max-width: 860px)").matches) setPanel("garden");
    }
  };

  const stats: [string, number | null, string][] = [
    ["Contributions (1y)", t.contributionsLastYear ?? null, "Same number as your GitHub contribution graph"],
    [t.commitsScope === "own-repos" ? "Commits (own repos)" : "Commits", t.commits, "commits"],
    ["Repositories", t.publicRepos ?? t.ownedRepos, t.forkRepos !== undefined ? `${t.ownedRepos} your own + ${t.forkRepos} forks. Only your own grow trees.` : "ownedRepos"],
    ["Merged PRs", t.mergedPRs, "mergedPRs"],
    ["Languages", t.languages.length, "languages"],
    ["Stars (own)", t.ownStars, "ownStars"],
    ["Collaborations", t.collaborationRepos?.length ?? null, "collaborations"],
    ["Releases", t.releases, "releases"],
    ["Active days", t.activeDays, "activeDays"],
  ];

  return (
    <div className="app" ref={root}>
      {view === "3d" ? (
        <Garden3D
          progression={p} seed={login} theme={theme} night={night} revealKey={login}
          selectedId={selected?.id} onSelect={select} api={api} labels={labels}
          label={`${login}'s 3D garden: stage ${p.stage} ${p.stageName}. Use the Stats panel for an accessible list of objects.`}
        />
      ) : (
        <GardenCanvas
          progression={p} seed={login} theme={theme} night={night} interactive revealKey={login}
          selectedId={selected?.id} onSelect={select} api={api} labels={labels}
          label={`${login}'s garden: stage ${p.stage} ${p.stageName}. Use the Stats panel for an accessible list of objects.`}
        />
      )}

      <div className="app-top">
        <div className="panel userchip">
          {a.avatarUrl ? <img src={a.avatarUrl} alt="" /> : <span style={{ fontSize: 28 }}>🌱</span>}
          <div>
            <div className="name">{data.isDemo ? "Demo garden" : `@${login}`}</div>
            <div className="meta">Lv {p.level} · Stage {p.stage} {p.stageName} · {biomeById(p.mainBiome).name}</div>
          </div>
          <a href="/" className="chip" style={{ marginLeft: 6 }} aria-label="DevGarden home">DevGarden</a>
        </div>
        <div className="controls" role="toolbar" aria-label="Garden controls">
          <button className="icon-btn" onClick={sky.cycle} title={`Sky: ${sky.label}. Click to switch Auto → Day → Night`} aria-label={`Sky mode: ${sky.label}`}>{sky.icon}</button>
          <button className="icon-btn" onClick={() => setView((v) => (v === "3d" ? "pixel" : "3d"))} title={view === "3d" ? "Switch to pixel art" : "Switch to 3D"} aria-label="Switch between 3D and pixel art">{view === "3d" ? "👾" : "🧊"}</button>
          <button className="icon-btn" aria-pressed={labels} onClick={() => setLabels((v) => !v)} title="Show name tags" aria-label="Toggle name tags">🏷️</button>
          <button className="icon-btn" onClick={() => api.current?.zoom(1.3)} title="Zoom in" aria-label="Zoom in">＋</button>
          <button className="icon-btn" onClick={() => api.current?.zoom(1 / 1.3)} title="Zoom out" aria-label="Zoom out">－</button>
          <button className="icon-btn" onClick={() => { setSelected(null); api.current?.reset(); }} title="Reset view" aria-label="Reset view">⟲</button>
          <button className="icon-btn" onClick={() => (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen())} title="Fullscreen" aria-label="Toggle fullscreen">⛶</button>
          {onRefresh && <button className="icon-btn" onClick={onRefresh} disabled={refreshing} title="Re-sync with GitHub" aria-label="Re-sync with GitHub">{refreshing ? "…" : "↻"}</button>}
        </div>
      </div>

      {!data.isDemo && !data.stale && p.mood && (
        <div className="toast chip" role="status" style={{ background: "rgba(5,18,13,.85)" }}>
          {p.mood.kind === "fresh" ? "✨" : p.mood.kind === "growing" ? "🌿" : "🌙"} {p.mood.text}
        </div>
      )}
      {(data.isDemo || data.stale) && (
        <div className="toast banner" role="status">
          {data.isDemo ? "Demo garden — sample data, not a real GitHub user." : data.stale}
        </div>
      )}

      <nav className="panel sidenav" aria-label="Garden sections" style={{ display: panel === "garden" ? undefined : "none" }}>
        {NAV.map((n) => (
          <button key={n.id} data-panel={n.id} aria-label={n.label} aria-current={panel === n.id} onClick={() => { if (n.id === "insights") setAbout(null); setPanel(n.id); }}>
            <span className="ic" aria-hidden>{n.ic}</span>{n.label}
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {panel !== "garden" && (
          <motion.aside
            key={panel} className={`panel drawer ${panel === "insights" ? "wide" : ""}`} aria-label={NAV.find((n) => n.id === panel)!.label}
            onKeyDown={(e) => e.key === "Escape" && setPanel("garden")}
            initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.22 }}
          >
            <header>
              <h2>{NAV.find((n) => n.id === panel)!.ic} {NAV.find((n) => n.id === panel)!.label}</h2>
              <button className="icon-btn" onClick={() => setPanel("garden")} aria-label="Close panel">✕</button>
            </header>
            <div className="scroll">
              {panel === "insights" && <GardenInsights key={login} login={data.isDemo ? "~demo" : login} objectId={about?.id} objectLabel={about?.label} onClearObject={() => setAbout(null)} />}
              {panel === "stats" && <StatsPanel data={data} onPick={select} />}
              {panel === "achievements" && (
                <>
                  <p className="muted" style={{ marginTop: 0 }}>{p.achievements.length} of {ACHIEVEMENTS.length} unlocked — all computed from your public GitHub data.</p>
                  {ACHIEVEMENTS.map((x) => (
                    <div key={x.id} className={`ach ${p.achievements.includes(x.id) ? "" : "locked"}`}>
                      <span className="i" aria-hidden>{x.icon}</span>
                      <div><b className="pixel" style={{ fontSize: 17 }}>{x.name}</b><div className="muted" style={{ fontSize: 13 }}>{x.description}</div></div>
                      <span className="sr-only">{p.achievements.includes(x.id) ? "Unlocked" : "Locked"}</span>
                    </div>
                  ))}
                </>
              )}
              {panel === "customize" && (
                <>
                  <p className="muted" style={{ marginTop: 0 }}>Themes are cosmetic: your earned growth never changes. Saved in this browser.</p>
                  <div className="theme-grid">
                    {THEMES.map((th) => (
                      <button key={th.id} className="theme-opt" aria-pressed={th.id === themeId} onClick={() => pickTheme(th.id)}>
                        <div className="thumb"><GardenCanvas progression={p} seed={login} theme={th} still /></div>
                        <span>{th.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {panel === "share" && (
                data.isDemo ? <p className="muted">The demo garden can&apos;t be shared. <a href="/">Grow your own</a> to get a profile and README image.</p> : (
                  <>
                    <p className="muted" style={{ marginTop: 0 }}>Public profile</p>
                    <div className="code">{origin}/u/{login}</div>
                    <div style={{ display: "flex", gap: 8, margin: "10px 0 20px", flexWrap: "wrap" }}>
                      <button className="btn small" onClick={() => copy("profile", `${origin}/u/${login}`)}>{copied === "profile" ? "Copied!" : "Copy link"}</button>
                      <a className="btn small ghost" href={`/u/${login}`}>Open profile</a>
                    </div>
                    <p className="muted">README embed (animated SVG, your real garden)</p>
                    <div className="code">{readme}</div>
                    <div style={{ display: "flex", gap: 8, margin: "10px 0 20px", flexWrap: "wrap" }}>
                      <button className="btn small" onClick={() => copy("readme", readme)}>{copied === "readme" ? "Copied!" : "Copy markdown"}</button>
                      <a className="btn small ghost" href={`/api/garden/${login}.png?scale=3&theme=${themeId}`} download={`${login}-devgarden.png`}>Download PNG</a>
                      <a className="btn small ghost" href={`/api/garden/${login}.svg?theme=${themeId}`} target="_blank" rel="noreferrer">View SVG</a>
                    </div>
                    <img src={`/api/garden/${login}.svg?theme=${themeId}`} alt="README preview" style={{ width: "100%", borderRadius: 10 }} />
                  </>
                )
              )}
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selected && (
          <motion.aside
            key={selected.id} className="panel inspector" aria-live="polite"
            initial={{ opacity: 0, x: 30, scale: 0.97 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 30 }} transition={{ type: "spring", stiffness: 320, damping: 28 }}
          >
            <Inspector o={selected} onClose={() => setSelected(null)} login={login} onExplore={() => { setAbout(selected); setPanel("insights"); if (matchMedia("(max-width: 860px)").matches) setSelected(null); }} />
          </motion.aside>
        )}
      </AnimatePresence>

      <div className="panel statbar" aria-label="Activity summary">
        {stats.map(([label, v, key]) => (
          <div key={label} className={`stat ${v === null ? "na" : ""}`} title={v === null ? "Unavailable from GitHub right now" : METRIC_LABELS[key as keyof typeof METRIC_LABELS] ?? key}>
            <b>{fmt(v)}</b><span>{label}</span>
          </div>
        ))}
      </div>

      <div className="panel stage-badge">
        <div className="pixel">🌱 Stage {p.stage} · {stageInfo.name}</div>
        <div className="muted" style={{ fontSize: 12, margin: "2px 0 6px" }}>Level {p.level} · {p.xp.toLocaleString()} XP</div>
        <div className="progress" role="progressbar" aria-valuenow={Math.round(levelPct)} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next level"><div style={{ width: `${levelPct}%` }} /></div>
      </div>
    </div>
  );
}

function Inspector({ o, onClose, login, onExplore }: { o: GardenObject; onClose: () => void; login: string; onExplore: () => void }) {
  const rule = o.kind === "repoTree" ? null : OBJECT_RULES[o.kind as keyof typeof OBJECT_RULES];
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div>
          <div className="chip gold" style={{ marginBottom: 8 }}>Stage {o.stage} / 6</div>
          <h3>{o.label}</h3>
          <div className="muted" style={{ fontSize: 14 }}>{o.stageName} · {biomeById(o.biome).name}</div>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close inspector">✕</button>
      </div>
      <div className="stagebar" aria-hidden>{[1, 2, 3, 4, 5, 6].map((i) => <i key={i} className={i <= o.stage ? "on" : ""} />)}</div>
      {rule && <div className="muted" style={{ fontSize: 12 }}>{rule.stages.join(" → ")}</div>}
      <p style={{ margin: "14px 0 4px", fontWeight: 600 }}>Why it grew</p>
      <ul>{o.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      {o.nextAt !== null && o.metric !== "repo" && (
        <p style={{ fontSize: 14 }}>
          <b>Next stage</b> at {o.nextAt.toLocaleString()} {METRIC_LABELS[o.metric].toLowerCase()} <span className="muted">(now {o.value.toLocaleString()})</span>
        </p>
      )}
      {o.stage === 6 && <p className="chip gold">✨ Fully grown</p>}
      {o.legacy && <p className="muted" style={{ fontSize: 13 }}>Legacy object: kept from an earlier sync.</p>}
      <p><button className="btn small" onClick={onExplore}>Explore activity</button></p>
      {o.ref && o.kind !== "bench" && login !== "demo-gardener" && <a href={`https://github.com/${login}/${o.ref}`} target="_blank" rel="noreferrer">View repository ↗</a>}
      {o.ref && o.kind === "bench" && <a href={`https://github.com/${o.ref}`} target="_blank" rel="noreferrer">View {o.ref} ↗</a>}
    </>
  );
}

function StatsPanel({ data, onPick }: { data: GardenData; onPick: (o: GardenObject) => void }) {
  const { progression: p, activity: a } = data;
  const notable = p.objects.filter((o) => !["flower", "bush", "rock", "grass"].includes(o.kind));
  const counts = (k: string) => p.objects.filter((o) => o.kind === k).length;
  return (
    <>
      <dl className="kv">
        <dt>Total XP</dt><dd>{p.xp.toLocaleString()}</dd>
        <dt>Level</dt><dd>{p.level}</dd>
        <dt>Stage</dt><dd>{p.stage} · {p.stageName}</dd>
        <dt>Main biome</dt><dd>{biomeById(p.mainBiome).name}</dd>
        {data.createdAt && <><dt>Garden planted</dt><dd>{data.createdAt.slice(0, 10)}</dd></>}
        <dt>Last synced</dt><dd>{data.isDemo ? "demo" : a.fetchedAt.slice(0, 16).replace("T", " ")}</dd>
      </dl>
      <h3 className="pixel" style={{ margin: "22px 0 4px" }}>How your XP was earned</h3>
      {p.breakdown.map((l) => (
        <div key={l.metric} className="xp-row">
          <span>{l.label}: <b>{l.available ? l.value.toLocaleString() : "unavailable"}</b></span>
          <b style={{ color: "var(--green-2)" }}>+{l.xp}</b>
          <small>{l.why}</small>
        </div>
      ))}
      <h3 className="pixel" style={{ margin: "22px 0 8px" }}>Biomes</h3>
      {p.biomes.length ? p.biomes.map((b) => (
        <div key={b.id} className="xp-row"><span>{b.name}</span><span className="muted">{b.languages.join(", ")}</span></div>
      )) : <p className="muted">No primary languages detected yet — a classic meadow.</p>}
      <h3 className="pixel" style={{ margin: "22px 0 8px" }}>Garden objects</h3>
      <p className="muted" style={{ fontSize: 13, marginTop: 0 }}>
        {counts("flower")} flowers · {counts("bush")} bushes · {counts("rock")} stones · {counts("lantern")} lanterns. Select one to inspect:
      </p>
      <div className="obj-list">
        {notable.map((o) => (
          <button key={o.id} onClick={() => onPick(o)}>
            <span>{o.label}</span><span className="muted">{o.stageName} · {o.stage}/6</span>
          </button>
        ))}
      </div>
      {data.milestones && data.milestones.length > 0 && (
        <>
          <h3 className="pixel" style={{ margin: "22px 0 8px" }}>Latest growth</h3>
          <ul className="timeline">{data.milestones.slice(0, 8).map((m) => <li key={m.id}><time>{m.date}</time>{m.text}</li>)}</ul>
        </>
      )}
      <h3 className="pixel" style={{ margin: "22px 0 8px" }}>Data coverage</h3>
      <ul style={{ fontSize: 13, color: "var(--muted)", paddingLeft: 18 }}>
        <li>Consistency source: {a.coverage.calendar === "contribution-calendar-1y" ? "contribution calendar (last year)" : a.coverage.calendar === "public-events-90d" ? "public events (last 90 days)" : "unavailable"}.</li>
        <li>Stars count only your own non-fork repositories.</li>
        {a.coverage.notes.map((n) => <li key={n}>{n}</li>)}
        <li>Garden growth reflects public activity only. It is not a measure of engineering skill.</li>
      </ul>
    </>
  );
}
