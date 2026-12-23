// Orchestrates collect → analyse → progress → persist. Daily refresh with stale-on-error fallback.
import { fetchGitHubActivity, GitHubError, USERNAME_RE, type GitHubActivity } from "./github";
import { computeProgression, diffMilestones, METRICS_VERSION } from "./progression";
import { getGarden, saveGarden, type GardenRecord } from "./store";

const DAY = 86_400_000;
const REFRESH_THROTTLE = 15 * 60_000;
const inflight = new Map<string, Promise<GardenRecord>>();

export interface GardenResult { record: GardenRecord; stale?: string }

export async function loadGarden(username: string, opts: { refresh?: boolean } = {}): Promise<GardenResult> {
  if (!USERNAME_RE.test(username)) throw new GitHubError("That is not a valid GitHub username.", 400);
  const u = username.toLowerCase();
  const existing = await getGarden(u);
  const age = existing ? Date.now() - Date.parse(existing.updatedAt) : Infinity;
  const current = existing?.progression.version === METRICS_VERSION;
  if (existing && current && age < (opts.refresh ? REFRESH_THROTTLE : DAY)) return { record: existing };

  let job = inflight.get(u);
  if (!job) {
    job = grow(u, existing).finally(() => inflight.delete(u));
    inflight.set(u, job);
  }
  try {
    return { record: await job };
  } catch (e) {
    if (existing && e instanceof GitHubError && e.status !== 404)
      return { record: existing, stale: `Showing your last saved garden: ${e.message}` };
    throw e;
  }
}

async function grow(u: string, prev: GardenRecord | null): Promise<GardenRecord> {
  const record = buildRecord(u, await fetchGitHubActivity(u), prev);
  await saveGarden(record);
  return record;
}

/** Pure: previous record + fresh activity → next record. Shared by the web app and the CLI/Action. */
export function buildRecord(username: string, activity: GitHubActivity, prev: GardenRecord | null): GardenRecord {
  const u = username.toLowerCase();
  // Older records used different metric definitions: start their growth fresh (milestones and planted date are kept).
  const p0 = prev?.progression.version === METRICS_VERSION ? prev.progression : undefined;
  const progression = computeProgression(activity, p0 ? { peaks: p0.peaks, objects: p0.objects, level: p0.level } : undefined);
  const now = new Date().toISOString();
  const date = now.slice(0, 10);

  const seen = new Set(prev?.milestones.map((m) => m.id));
  const fresh = prev && p0
    ? diffMilestones(p0.objects, progression, p0.level, date).filter((m) => !seen.has(m.id))
    : prev ? [] : [{ id: "planted", date, text: `Garden planted at Stage ${progression.stage} — ${progression.stageName}` }];

  const snapshots = (prev?.snapshots ?? []).filter((s) => s.date !== date);
  // Level never drops, but XP depends on what could be read. Record how it was measured so different collections are never compared.
  const scope = [METRICS_VERSION, activity.coverage.calendar, activity.totals.commitsScope ?? "none", activity.coverage.authenticated ? "token" : "anon", ...progression.breakdown.filter((b) => !b.available).map((b) => `-${b.metric}`)].join("|");
  snapshots.push({ date, xp: progression.xp, level: progression.level, stage: progression.stage, scope });

  return {
    username: u,
    createdAt: prev?.createdAt ?? now,
    updatedAt: now,
    activity,
    progression,
    milestones: [...fresh, ...(prev?.milestones ?? [])].slice(0, 60),
    snapshots: snapshots.slice(-400),
  };
}

/**
 * Is this the same garden as last time? Compares growth, milestones and mood, not sync times, raw activity or a snapshot
 * that only has a new date. The Action then keeps the old file, so quiet days add no commit.
 */
export function sameGarden(a: GardenRecord, b: GardenRecord): boolean {
  const key = ({ progression: { mood, ...growth }, milestones, snapshots }: GardenRecord) =>
    JSON.stringify([growth, mood?.kind, milestones, { ...snapshots.at(-1), date: "" }]);
  return key(a) === key(b);
}
