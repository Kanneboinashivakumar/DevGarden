"use client";

import { motion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { themeById, THEMES } from "@/lib/biomes";
import { demoActivity, demoBiomeActivity } from "@/lib/demo";
import { USERNAME_RE } from "@/lib/github";
import { computeProgression, STAGES } from "@/lib/progression";
import GardenCanvas from "./GardenCanvas";
import { useDayNight } from "./useDayNight";

const GH = (
  <svg width="20" height="20" viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);

export function UsernameForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const u = v.trim().replace(/^@/, "").replace(/^https?:\/\/github\.com\//, "").replace(/\/.*$/, "");
        if (!USERNAME_RE.test(u)) return setErr("GitHub usernames use letters, numbers and single hyphens (max 39).");
        setErr("");
        setBusy(true);
        router.push(`/g/${u}`);
      }}
    >
      <div className="gen-form">
        <label className="field">
          <span className="sr-only">GitHub username</span>
          {GH}
          <input className="input" placeholder="Enter GitHub username…" value={v} onChange={(e) => setV(e.target.value)} autoFocus={autoFocus} autoComplete="off" spellCheck={false} aria-invalid={!!err} aria-describedby="u-err" />
        </label>
        <button className="btn" disabled={busy}>{busy ? "Planting…" : "Generate My Garden →"}</button>
      </div>
      <div id="u-err" className="error" role="alert">{err}</div>
    </form>
  );
}

/** Hero: a live demo garden that evolves through the six stages. */
export function HeroGarden() {
  const tiers = useMemo(() => [0, 1, 2, 3, 4, 5].map((i) => computeProgression(demoActivity(i))), []);
  const [i, setI] = useState(3);
  const [auto, setAuto] = useState(true);
  const sky = useDayNight();
  const night = sky.night;
  const [wide, setWide] = useState(true);
  useEffect(() => setWide(innerWidth > 860), []);
  useEffect(() => {
    if (!auto || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % 6), 7000);
    return () => clearInterval(id);
  }, [auto]);
  return (
    <>
      <div className="hero-bg">
        <GardenCanvas progression={tiers[i]} seed="demo-gardener" theme={themeById("classic")} night={night} revealKey={i} focusX={wide ? 0.68 : 0.5} fill={wide ? 0.6 : 0.7} label="Animated sample garden (demo data)" />
      </div>
      <div className="demo-tag">
        <span className="chip gold">Sample garden · demo data</span>
        {STAGES.map((s, k) => (
          <button key={s.stage} className="chip" style={{ opacity: k === i ? 1 : 0.6, background: k === i ? "rgba(61,220,132,.3)" : undefined }} onClick={() => { setAuto(false); setI(k); }} aria-pressed={k === i}>
            {s.stage}. {s.name}
          </button>
        ))}
        <button className="chip" onClick={sky.cycle} title={`Sky: ${sky.label}`} aria-label={`Sky mode: ${sky.label}`}>{sky.icon}</button>
      </div>
    </>
  );
}

export function StageCards() {
  const tiers = useMemo(() => [0, 1, 2, 3, 4, 5].map((i) => computeProgression(demoActivity(i))), []);
  const ranges = ["Lv 1 – 10", "Lv 11 – 25", "Lv 26 – 50", "Lv 51 – 100", "Lv 101 – 200", "Lv 201+"];
  return (
    <div className="grid stages">
      {STAGES.map((s, i) => (
        <motion.article key={s.stage} className="card" initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }}>
          <div className="thumb"><GardenCanvas progression={tiers[i]} seed="demo-gardener" theme={themeById("classic")} fps={15} /></div>
          <div className="body">
            <span className="chip">{ranges[i]}</span>
            <h3 style={{ marginTop: 8 }}>Stage {s.stage} — {s.name}</h3>
            <p>{s.blurb}</p>
          </div>
        </motion.article>
      ))}
    </div>
  );
}

const BIOME_SHOWCASE = [
  ["Python", "Zen Grove", "🐍"],
  ["TypeScript", "Crystal Garden", "💎"],
  ["JavaScript", "Blue Water Garden", "💧"],
  ["Rust", "Autumn Woods", "🍁"],
  ["AI/ML", "Mystic Garden", "🔮"],
  ["Go", "Gopher Forest", "🌲"],
  ["Polyglot", "Patchwork of biomes", "🗺️"],
] as const;

/** Grows through stages 2 → 5 on a loop, so you can watch a biome change as activity adds up. */
function GrowingBiome({ lang, delay }: { lang: string; delay: number }) {
  const tiers = useMemo(
    () => [1, 2, 3, 4].map((t) => computeProgression(lang === "Polyglot" ? demoActivity(t) : demoBiomeActivity(lang, t))),
    [lang],
  );
  const [i, setI] = useState(3);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id: ReturnType<typeof setInterval>;
    const start = setTimeout(() => {
      setI(0);
      id = setInterval(() => setI((x) => (x + 1) % 4), 4200);
    }, delay);
    return () => { clearTimeout(start); clearInterval(id); };
  }, [delay]);
  return (
    <>
      <div className="thumb">
        <GardenCanvas progression={tiers[i]} seed={`biome-${lang}`} theme={themeById("classic")} revealKey={i} fps={15} />
        <span className="chip stage-chip">Stage {tiers[i].stage}</span>
      </div>
    </>
  );
}

export function BiomeCards() {
  return (
    <div className="grid biomes">
      {BIOME_SHOWCASE.map(([lang, name, ic], i) => (
        <article key={lang} className="card">
          <GrowingBiome lang={lang} delay={i * 600} />
          <div className="body"><h3>{ic} {lang}</h3><p>{name}</p></div>
        </article>
      ))}
    </div>
  );
}

export function ThemeCards() {
  const p = useMemo(() => computeProgression(demoActivity(4)), []);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <div className="grid stages">
      {THEMES.map((t) => (
        <article key={t.id} className="card" onMouseEnter={() => setHover(t.id)} onMouseLeave={() => setHover(null)}>
          <div className="thumb"><GardenCanvas progression={p} seed="demo-gardener" theme={t} fps={hover === t.id ? 30 : 12} /></div>
          <div className="body"><h3>{t.name}</h3></div>
        </article>
      ))}
    </div>
  );
}

export function ReadmePreview() {
  const p = useMemo(() => computeProgression(demoActivity(4)), []);
  const [origin, setOrigin] = useState("https://your-devgarden.app");
  useEffect(() => setOrigin(process.env.NEXT_PUBLIC_SITE_URL || location.origin), []);
  return (
    <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", alignItems: "center" }}>
      <div className="card"><div className="thumb"><GardenCanvas progression={p} seed="demo-gardener" theme={themeById("cherry")} fps={20} /></div></div>
      <div>
        <p className="muted">Paste into your profile README. The image is rendered from your real garden and refreshes daily.</p>
        <div className="code">{`[![My DevGarden](${origin}/api/garden/USERNAME.svg)](${origin}/u/USERNAME)`}</div>
        <p className="muted" style={{ fontSize: 14 }}>Also available: <code>.png</code> (with <code>?scale=1-4</code>), <code>?theme=cherry|cyber|forest|autumn|fantasy</code> and <code>?night=1</code>.</p>
      </div>
    </div>
  );
}
