// 7. Persistence: local JSON files (.data/gardens), falling back to memory on read-only hosts.
// Gardens are re-derived from GitHub, so losing the cache never loses growth; the GitHub Action keeps
// its own history in the user's repository (devgarden/garden.json).
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { GitHubActivity } from "./github";
import type { Milestone, Progression } from "./progression";

export interface GardenRecord {
  username: string; // lowercase login
  createdAt: string; // first time this garden was generated
  updatedAt: string;
  activity: GitHubActivity;
  progression: Progression;
  milestones: Milestone[];
  /** One snapshot per UTC day (idempotent upsert by date). */
  snapshots: { date: string; xp: number; level: number; stage: number; /** How it was measured. Only equal, defined scopes are comparable. */ scope?: string }[];
}

const DIR = path.join(process.cwd(), ".data", "gardens");
const memory = new Map<string, GardenRecord>();

/** Newest 500 gardens. Older ones are read back from disk, or rebuilt from GitHub on a read-only host. */
function remember(rec: GardenRecord) {
  memory.delete(rec.username);
  memory.set(rec.username, rec);
  if (memory.size > 500) memory.delete(memory.keys().next().value!);
}

export async function getGarden(username: string): Promise<GardenRecord | null> {
  const u = username.toLowerCase();
  if (memory.has(u)) return memory.get(u)!;
  try {
    const rec = JSON.parse(await readFile(path.join(DIR, `${u}.json`), "utf8")) as GardenRecord;
    remember(rec);
    return rec;
  } catch {
    return null;
  }
}

export async function saveGarden(rec: GardenRecord): Promise<void> {
  remember(rec);
  try {
    await mkdir(DIR, { recursive: true });
    await writeFile(path.join(DIR, `${rec.username}.json`), JSON.stringify(rec));
  } catch {
    // Read-only filesystem (e.g. Vercel): memory only. Fine: gardens are rebuilt from GitHub on demand.
  }
}
