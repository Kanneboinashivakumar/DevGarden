// Synthetic, clearly labelled records, so both modes can be reproduced without a GitHub account or network.
import { demoActivity } from "../demo";
import { buildRecord } from "../service";
import type { GardenRecord } from "../store";
import type { RawEvent, Sources } from "./evidence";

/** Not a possible GitHub username, so it can never collide with a real account. */
export const DEMO_ID = "~demo";

export function demoRecord(now: Date): GardenRecord {
  const activity = demoActivity(3);
  return buildRecord(activity.login, { ...activity, fetchedAt: now.toISOString() }, null);
}

type Row = [daysAgo: number, repo: string, title: string];
const PRS: Row[] = [
  [2, "acme/ui-kit", "Fix keyboard focus order in dialog"],
  [3, "acme/ui-kit", "Add accessible labels to icon buttons"],
  [5, "oss/docs", "docs: explain offline install"],
  [10, "vercel/examples", "Add caching example"],
  [40, "rust-lang/book", "Fix typo in ownership chapter"],
];
const COMMITS: Row[] = [
  [1, "demo-gardener/fast-parse", "parser: handle nested quotes"],
  [2, "demo-gardener/fast-parse", "parser: add tests for nested quotes"],
  [6, "demo-gardener/design-system", "docs: describe color tokens"],
  [9, "demo-gardener/api", "Add request timeout"],
  [12, "demo-gardener/api", "Log slow requests"],
];

export function demoSources(now: Date): Sources {
  const noon = Date.parse(now.toISOString().slice(0, 10) + "T12:00:00Z");
  const events = (kind: string, rows: Row[]): RawEvent[] =>
    rows.map(([ago, repo, title], i) => ({
      id: `${kind}:demo-${i + 1}`, author: "demo-gardener", public: true, at: new Date(noon - ago * 86_400_000).toISOString(), title, repo, url: null,
    }));
  return {
    observedAt: now.toISOString(),
    sources: {
      mergedPRs: { complete: true, events: events("pr", PRS) },
      commits: { complete: true, events: events("commit", COMMITS) },
      reposCreated: { complete: true, events: [] },
    },
  };
}
