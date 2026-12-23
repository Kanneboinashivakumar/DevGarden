// Next targets, read straight from existing progression output. Never invents a goal and never scores a person.
import { METRIC_LABELS, repoTreeStage, STAGES, xpForLevel, type GardenObject, type Progression } from "../progression";
import type { RepoSummary } from "../github";

export interface Goal { id: string; label: string; stage: number; text: string; remaining: number | null; conditions: string[] }

export function goalFor(o: GardenObject, p: Progression, repos: RepoSummary[]): Goal {
  const base = { id: o.id, label: o.label, stage: o.stage, remaining: null, conditions: [] as string[] };
  if (o.stage >= 6) return { ...base, text: `${o.label} is fully grown. There is no further stage.` };
  if (o.kind === "repoTree") {
    const r = repos.find((x) => x.name === o.ref);
    if (!r) return { ...base, text: `${o.label} was kept from an earlier sync; its repository is no longer visible, so it has no next target.` };
    const conditions = repoTreeStage(r).unmet.map((c) => (r.releases === null && c.includes("release") ? `${c} (releases weren't checked for this repository)` : c));
    return { ...base, conditions, text: `${o.label} grows one stage for each condition it meets. Not met yet:` };
  }
  if (o.metric === "repo" || o.nextAt === null) return { ...base, text: `${o.label} has no single numeric target.` };
  if (p.breakdown.find((b) => b.metric === o.metric)?.available === false)
    return { ...base, text: `${METRIC_LABELS[o.metric]} is unavailable right now, so the next target for ${o.label} can't be measured.` };
  const remaining = Math.max(0, o.nextAt - o.value);
  return { ...base, remaining, text: `${o.label} reaches its next stage at ${o.nextAt} ${METRIC_LABELS[o.metric].toLowerCase()} (best recorded: ${o.value}, ${remaining} to go).` };
}

/** Closest measurable target per metric, plus the next garden stage. */
export function nextGoals(p: Progression, repos: RepoSummary[], max = 5): Goal[] {
  const best = new Map<string, Goal>();
  for (const o of p.objects) {
    if (o.legacy || o.metric === "repo") continue;
    const g = goalFor(o, p, repos);
    if (g.remaining === null) continue;
    const cur = best.get(o.metric);
    if (!cur || g.remaining < cur.remaining!) best.set(o.metric, g);
  }
  const next = STAGES.find((s) => s.stage === p.stage + 1);
  const stage: Goal = next
    ? { id: "garden", label: "Garden", stage: p.stage, remaining: Math.max(0, xpForLevel(next.minLevel) - p.xp), conditions: [], text: `The garden reaches Stage ${next.stage}, ${next.name}, at level ${next.minLevel} (now level ${p.level}, ${Math.max(0, xpForLevel(next.minLevel) - p.xp)} XP to go).` }
    : { id: "garden", label: "Garden", stage: p.stage, remaining: null, conditions: [], text: "The garden is at its highest stage, Living Paradise." };
  return [stage, ...[...best.values()].sort((a, b) => a.remaining! - b.remaining!).slice(0, max - 1)];
}
