"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import type { GardenRecord } from "@/lib/store";
import GardenApp from "./GardenApp";

const STEPS = [
  "Validating username",
  "Fetching public profile",
  "Reading repositories",
  "Analysing languages & biomes",
  "Counting commits, PRs & releases",
  "Measuring contribution consistency",
  "Calculating growth",
  "Planting your garden",
];

export default function GardenExplorer({ username }: { username: string }) {
  const [data, setData] = useState<{ record: GardenRecord; stale?: string } | null>(null);
  const [error, setError] = useState<{ message: string; status: number } | null>(null);
  const [step, setStep] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (refresh = false) => {
    const res = await fetch(`/api/garden/${encodeURIComponent(username)}${refresh ? "?refresh=1" : ""}`);
    const json = await res.json();
    if (!res.ok) throw Object.assign(new Error(json.error ?? "Failed"), { status: res.status, resetAt: json.resetAt });
    return json as { record: GardenRecord; stale?: string };
  }, [username]);

  useEffect(() => {
    let alive = true;
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 520);
    const started = Date.now();
    load()
      .then(async (d) => {
        // Let the sequence breathe a moment even on a cache hit.
        await new Promise((r) => setTimeout(r, Math.max(0, 1400 - (Date.now() - started))));
        if (alive) { setStep(STEPS.length); setData(d); }
      })
      .catch((e: Error & { status?: number; resetAt?: string }) => {
        if (alive) setError({ message: e.message + (e.resetAt ? ` (resets ${new Date(e.resetAt).toLocaleTimeString()})` : ""), status: e.status ?? 500 });
      })
      .finally(() => clearInterval(timer));
    return () => { alive = false; clearInterval(timer); };
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try { setData(await load(true)); } catch { /* keep current garden */ } finally { setRefreshing(false); }
  };

  if (data)
    return (
      <GardenApp
        data={{ activity: data.record.activity, progression: data.record.progression, milestones: data.record.milestones, createdAt: data.record.createdAt, stale: data.stale }}
        onRefresh={refresh} refreshing={refreshing}
      />
    );

  return (
    <main className="loading">
      <AnimatePresence mode="wait">
        {error ? (
          <motion.div key="err" className="panel box" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div style={{ fontSize: 48 }} aria-hidden>{error.status === 404 ? "🍂" : "🌧️"}</div>
            <h1 style={{ fontSize: 30, margin: "8px 0" }}>{error.status === 404 ? "No garden here" : "The garden couldn't grow"}</h1>
            <p className="muted" role="alert">{error.message}</p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 18, flexWrap: "wrap" }}>
              <a className="btn" href="/">Try another username</a>
              <a className="btn ghost" href="/demo">See the demo garden</a>
            </div>
          </motion.div>
        ) : (
          <motion.div key="load" className="panel box" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.04 }}>
            <Sprout step={step} />
            <h1 style={{ fontSize: 28, margin: "14px 0 0" }}>Growing @{username}&apos;s garden</h1>
            <ol aria-live="polite">
              {STEPS.map((s, i) => (
                <motion.li key={s} className={i < step ? "done" : i === step ? "active" : ""} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
                  <span className="dot">{i < step ? "✓" : ""}</span>{s}
                </motion.li>
              ))}
            </ol>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

/** A pixel seed that sprouts as the steps complete. */
function Sprout({ step }: { step: number }) {
  const h = Math.min(8, step + 1);
  const px = 8;
  return (
    <div className="sprout" aria-hidden>
      <svg width={15 * px} height={12 * px} viewBox="0 0 15 12" shapeRendering="crispEdges">
        <rect x="3" y="10" width="9" height="2" fill="#5a3a20" />
        <rect x="4" y="9" width="7" height="1" fill="#7a4e2a" />
        {Array.from({ length: h }, (_, i) => (
          <motion.rect key={i} x="7" y={9 - i} width="1" height="1" fill="#3ddc84" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
        ))}
        {h > 3 && <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} style={{ originX: "7px", originY: `${10 - h}px` }}>
          <rect x="5" y={9 - h + 1} width="2" height="1" fill="#7dffb0" />
          <rect x="8" y={9 - h + 2} width="2" height="1" fill="#5ff59d" />
          {h > 6 && <><rect x="4" y={9 - h} width="2" height="1" fill="#7dffb0" /><rect x="9" y={9 - h + 1} width="2" height="1" fill="#7dffb0" /></>}
          {h >= 8 && <rect x="6" y={9 - h - 1} width="3" height="1" fill="#ff9ec8" />}
        </motion.g>}
      </svg>
    </div>
  );
}
