// 1. GitHub data collection + 2. activity normalization.
// Server-only: reads GITHUB_TOKEN. Every metric is either measured or `null` (unavailable) — never guessed.

import type { RawEvent, RawSource, Sources } from "./insights/evidence";

export interface RepoSummary {
  name: string;
  url: string;
  description: string | null;
  stars: number;
  forks: number;
  language: string | null;
  topics: string[];
  sizeKb: number;
  createdAt: string;
  pushedAt: string;
  archived: boolean;
  /** Release count, or null if not checked (rate-limit budget). */
  releases: number | null;
}

export type CalendarSource = "contribution-calendar-1y" | "public-events-90d" | "unavailable";

export interface GitHubActivity {
  login: string;
  name: string | null;
  avatarUrl: string;
  htmlUrl: string;
  accountType: "User" | "Organization";
  accountCreatedAt: string;
  fetchedAt: string;
  /** Owned, non-fork public repositories. */
  repos: RepoSummary[];
  totals: {
    ownedRepos: number;
    /** Stars on the user's own non-fork repos only. */
    ownStars: number;
    /** Public commits authored (GitHub commit search). */
    /** Commits: all-time from GitHub's contribution graph (token), else commits in your own repos (search). */
    commits: number | null;
    commitsScope?: "all-time" | "own-repos";
    /** Exactly what your GitHub profile shows: "N contributions in the last year". */
    contributionsLastYear?: number | null;
    /** Public repos as GitHub counts them (including forks), and how many of them are forks. */
    publicRepos?: number;
    forkRepos?: number;
    mergedPRs: number | null;
    /** Merged PRs into repositories the user does not own. */
    externalMergedPRs: number | null;
    /** Distinct external repositories with a merged PR (sampled from the latest 100). */
    collaborationRepos: string[] | null;
    releases: number | null;
    activeDays: number | null;
    longestStreak: number | null;
    currentStreak: number | null;
    /** Most recent day (YYYY-MM-DD) with any public contribution, if known. */
    lastActiveDate?: string | null;
    languages: { name: string; repos: number; sizeKb: number }[];
  };
  coverage: {
    calendar: CalendarSource;
    releasesCheckedRepos: number;
    authenticated: boolean;
    notes: string[];
  };
}

export class GitHubError extends Error {
  constructor(message: string, public status: number, public resetAt?: string) {
    super(message);
  }
}

export const USERNAME_RE = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;

const API = "https://api.github.com";
const MAX_REPO_PAGES = 3; // 300 repos
const RELEASE_CHECKS_ANON = 6;
const RELEASE_CHECKS_AUTH = 30;

function headers(): HeadersInit {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "DevGarden",
  };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

/** Every GitHub request has a deadline, and a failed connection is an ordinary GitHubError, so callers can fall back to saved data. */
async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(15_000) });
  } catch {
    throw new GitHubError("GitHub didn't respond. Try again shortly.", 504);
  }
}

async function gh(path: string, signal?: AbortSignal): Promise<Response> {
  const res = await send(`${API}${path}`, { headers: headers(), cache: "no-store", signal });
  if (res.status === 403 || res.status === 429) {
    const remaining = res.headers.get("x-ratelimit-remaining");
    const reset = res.headers.get("x-ratelimit-reset");
    if (remaining === "0" || res.status === 429) {
      throw new GitHubError(
        "GitHub API rate limit reached. Try again later" +
          (process.env.GITHUB_TOKEN ? "." : " (the server has no GITHUB_TOKEN configured)."),
        429,
        reset ? new Date(Number(reset) * 1000).toISOString() : undefined,
      );
    }
  }
  return res;
}

async function ghJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await gh(path, signal);
  if (!res.ok) throw new GitHubError(`GitHub request failed (${res.status}) for ${path}`, res.status);
  return res.json() as Promise<T>;
}

/** Optional metric: failures become `null` + a note instead of failing the whole garden. */
async function optional<T>(notes: string[], what: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof GitHubError && e.status === 429) notes.push(`${what}: rate limited, shown as unavailable.`);
    else notes.push(`${what}: unavailable.`);
    return null;
  }
}

async function searchCount(q: string): Promise<{ total: number; items: { repository_url: string }[] }> {
  const r = await ghJson<{ total_count: number; items: { repository_url: string }[] }>(
    `/search/issues?q=${encodeURIComponent(q)}&per_page=100&sort=updated`,
  );
  return { total: r.total_count, items: r.items };
}

/** Count releases with a single request by reading the pagination Link header. */
async function releaseCount(owner: string, repo: string): Promise<number> {
  const res = await gh(`/repos/${owner}/${repo}/releases?per_page=1`);
  if (!res.ok) throw new GitHubError("releases", res.status);
  const link = res.headers.get("link");
  const last = link?.match(/[?&]page=(\d+)>;\s*rel="last"/);
  if (last) return Number(last[1]);
  const body = (await res.json()) as unknown[];
  return body.length;
}

export function streaks(days: { date: string; count: number }[]): {
  active: number;
  longest: number;
  current: number;
  last: string | null;
} {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  let longest = 0, run = 0, active = 0;
  let prev: number | null = null;
  for (const d of sorted) {
    const t = Date.parse(d.date + "T00:00:00Z") / 86400000;
    if (d.count > 0) {
      active++;
      run = prev !== null && t - prev === 1 ? run + 1 : 1;
      prev = t;
      longest = Math.max(longest, run);
    }
  }
  // Current streak: consecutive active days ending today or yesterday.
  const today = Math.floor(Date.now() / 86400000);
  const activeSet = new Set(sorted.filter((d) => d.count > 0).map((d) => Date.parse(d.date + "T00:00:00Z") / 86400000));
  let current = 0;
  let cursor = activeSet.has(today) ? today : today - 1;
  while (activeSet.has(cursor)) {
    current++;
    cursor--;
  }
  const last = sorted.filter((d) => d.count > 0).at(-1)?.date ?? null;
  return { active, longest, current, last };
}

async function calendarFromGraphQL(login: string) {
  const query = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`;
  const res = await send(`${API}/graphql`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ query, variables: { login } }),
    cache: "no-store",
  });
  if (!res.ok) throw new GitHubError("graphql", res.status);
  const json = (await res.json()) as {
    data?: { user?: { contributionsCollection: { contributionCalendar: { weeks: { contributionDays: { date: string; contributionCount: number }[] }[] } } } };
  };
  const weeks = json.data?.user?.contributionsCollection.contributionCalendar.weeks;
  if (!weeks) throw new GitHubError("graphql: no calendar", 502);
  return weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
}

/** The public contribution graph (same data as your profile page). No token needed. */
async function calendarFromProfile(login: string) {
  const res = await send(`https://github.com/users/${login}/contributions`, { headers: { "User-Agent": "DevGarden" }, cache: "no-store" });
  if (!res.ok) throw new GitHubError("contributions page", res.status);
  return parseContributionsHTML(await res.text());
}

export function parseContributionsHTML(html: string) {
  const dates = new Map<string, string>();
  for (const m of html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"[^>]*?id="(contribution-day-component-[\d-]+)"/g)) dates.set(m[2], m[1]);
  const days: { date: string; count: number }[] = [];
  for (const m of html.matchAll(/for="(contribution-day-component-[\d-]+)"[^>]*>\s*(No|\d[\d,]*) contributions?/g)) {
    const date = dates.get(m[1]);
    if (date) days.push({ date, count: m[2] === "No" ? 0 : Number(m[2].replace(/,/g, "")) });
  }
  if (days.length < 300) throw new GitHubError("contributions page: unexpected format", 502);
  return days;
}

/** All-time commit contributions (what GitHub counts on profiles: no fork copies), one GraphQL call. */
async function commitsFromGraphQL(login: string, createdAt: string) {
  const first = new Date(createdAt).getUTCFullYear(), now = new Date().getUTCFullYear();
  const parts = [];
  for (let y = first; y <= now; y++)
    parts.push(`y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${y}-12-31T23:59:59Z") { totalCommitContributions }`);
  const res = await send(`${API}/graphql`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify({ query: `query($login:String!){user(login:$login){${parts.join(" ")}}}`, variables: { login } }),
    cache: "no-store",
  });
  if (!res.ok) throw new GitHubError("graphql", res.status);
  const json = (await res.json()) as { data?: { user?: Record<string, { totalCommitContributions: number }> } };
  if (!json.data?.user) throw new GitHubError("graphql: no user", 502);
  return Object.values(json.data.user).reduce((n, y) => n + y.totalCommitContributions, 0);
}

async function calendarFromEvents(login: string) {
  const days = new Map<string, number>();
  for (let page = 1; page <= 3; page++) {
    const events = await ghJson<{ created_at: string }[]>(`/users/${login}/events/public?per_page=100&page=${page}`);
    for (const e of events) {
      const d = e.created_at.slice(0, 10);
      days.set(d, (days.get(d) ?? 0) + 1);
    }
    if (events.length < 100) break;
  }
  return [...days].map(([date, count]) => ({ date, count }));
}

const AI_TOPICS = new Set([
  "machine-learning", "deep-learning", "ai", "artificial-intelligence", "ml", "llm", "llms", "nlp",
  "pytorch", "tensorflow", "neural-network", "computer-vision", "transformers", "generative-ai", "rag",
]);
export const isAiRepo = (r: Pick<RepoSummary, "topics" | "language">) =>
  r.language === "Jupyter Notebook" || r.topics.some((t) => AI_TOPICS.has(t));

export async function fetchGitHubActivity(username: string): Promise<GitHubActivity> {
  if (!USERNAME_RE.test(username)) throw new GitHubError("That is not a valid GitHub username.", 400);
  const authenticated = Boolean(process.env.GITHUB_TOKEN);
  const notes: string[] = [];

  const userRes = await gh(`/users/${username}`);
  if (userRes.status === 404) throw new GitHubError(`No GitHub user named “${username}”.`, 404);
  if (!userRes.ok) throw new GitHubError(`GitHub returned ${userRes.status}.`, 502);
  const user = (await userRes.json()) as {
    login: string; name: string | null; avatar_url: string; html_url: string; type: string; created_at: string; public_repos: number;
  };
  const login = user.login;

  type RawRepo = {
    name: string; html_url: string; description: string | null; fork: boolean; stargazers_count: number;
    forks_count: number; language: string | null; topics?: string[]; size: number; created_at: string;
    pushed_at: string; archived: boolean;
  };
  const raw: RawRepo[] = [];
  for (let page = 1; page <= MAX_REPO_PAGES; page++) {
    const kind = user.type === "Organization" ? "orgs" : "users";
    const batch = await ghJson<RawRepo[]>(`/${kind}/${login}/repos?type=owner&per_page=100&sort=pushed&page=${page}`);
    raw.push(...batch);
    if (batch.length < 100) break;
    if (page === MAX_REPO_PAGES) notes.push(`Only the ${raw.length} most recently pushed repositories were analysed.`);
  }

  const repos: RepoSummary[] = raw
    .filter((r) => !r.fork)
    .map((r) => ({
      name: r.name, url: r.html_url, description: r.description, stars: r.stargazers_count, forks: r.forks_count,
      language: r.language, topics: r.topics ?? [], sizeKb: r.size, createdAt: r.created_at, pushedAt: r.pushed_at,
      archived: r.archived, releases: null,
    }));

  // Releases: check the most notable repos (stars, then recency) within a request budget.
  const budget = authenticated ? RELEASE_CHECKS_AUTH : RELEASE_CHECKS_ANON;
  const toCheck = [...repos].sort((a, b) => b.stars - a.stars || b.pushedAt.localeCompare(a.pushedAt)).slice(0, budget);
  // Everything below is independent: run it concurrently (search API has its own rate limit).
  const getDays = async (): Promise<[CalendarSource, { date: string; count: number }[] | null]> => {
    if (authenticated) {
      const d = await optional(notes, "Contribution calendar", () => calendarFromGraphQL(login));
      if (d) return ["contribution-calendar-1y", d];
    }
    if (user.type !== "Organization") {
      const d = await optional(notes, "Contribution graph", () => calendarFromProfile(login));
      if (d) return ["contribution-calendar-1y", d];
    }
    const d = await optional(notes, "Public events", () => calendarFromEvents(login));
    if (!d) return ["unavailable", null];
    notes.push("Consistency is based on the last 90 days of public events (configure GITHUB_TOKEN for the full contribution calendar).");
    return ["public-events-90d", d];
  };
  const [, commits, merged, external, [calendar, days]] = await Promise.all([
    Promise.all(toCheck.map(async (r) => { r.releases = await optional(notes, `Releases for ${r.name}`, () => releaseCount(login, r.name)); })),
    optional(notes, "Commit count", async (): Promise<[number, "all-time" | "own-repos"]> => {
      if (authenticated) {
        const n = await commitsFromGraphQL(login, user.created_at).catch(() => null);
        if (n !== null) return [n, "all-time"];
      }
      const r = await ghJson<{ total_count: number }>(`/search/commits?q=${encodeURIComponent(`author:${login} user:${login}`)}&per_page=1`);
      return [r.total_count, "own-repos"];
    }),
    optional(notes, "Merged PRs", () => searchCount(`author:${login} type:pr is:merged`)),
    optional(notes, "External merged PRs", () => searchCount(`author:${login} type:pr is:merged -user:${login}`)),
    getDays(),
  ]);
  if (commits?.[1] === "own-repos") notes.push("Commits counted in your own repositories (configure GITHUB_TOKEN for all-time commits across GitHub, matching your contribution graph).");
  if (repos.length > toCheck.length) notes.push(`Releases were checked on the top ${toCheck.length} repositories.`);
  const collaborationRepos = external
    ? [...new Set(external.items.map((i) => i.repository_url.replace(`${API}/repos/`, "")))]
    : null;
  const s = days ? streaks(days) : null;

  const langMap = new Map<string, { repos: number; sizeKb: number }>();
  for (const r of repos) {
    const lang = isAiRepo(r) ? "AI/ML" : r.language;
    if (!lang) continue;
    const e = langMap.get(lang) ?? { repos: 0, sizeKb: 0 };
    e.repos++;
    e.sizeKb += r.sizeKb;
    langMap.set(lang, e);
  }
  const languages = [...langMap]
    .map(([name, v]) => ({ name, ...v }))
    .sort((a, b) => b.repos - a.repos || b.sizeKb - a.sizeKb);

  const checkedReleases = toCheck.filter((r) => r.releases !== null);
  return {
    login,
    name: user.name,
    avatarUrl: user.avatar_url,
    htmlUrl: user.html_url,
    accountType: user.type === "Organization" ? "Organization" : "User",
    accountCreatedAt: user.created_at,
    fetchedAt: new Date().toISOString(),
    repos,
    totals: {
      ownedRepos: repos.length,
      publicRepos: user.public_repos,
      forkRepos: raw.filter((r) => r.fork).length,
      contributionsLastYear: days && calendar === "contribution-calendar-1y" ? days.reduce((n, d) => n + d.count, 0) : null,
      commitsScope: commits?.[1],
      ownStars: repos.reduce((n, r) => n + r.stars, 0),
      commits: commits?.[0] ?? null,
      mergedPRs: merged?.total ?? null,
      externalMergedPRs: external?.total ?? null,
      collaborationRepos,
      releases: checkedReleases.length ? checkedReleases.reduce((n, r) => n + (r.releases ?? 0), 0) : null,
      activeDays: s?.active ?? null,
      longestStreak: s?.longest ?? null,
      currentStreak: s?.current ?? null,
      lastActiveDate: s?.last ?? null,
      languages,
    },
    coverage: { calendar, releasesCheckedRepos: checkedReleases.length, authenticated, notes },
  };
}

// ---------- dated public events for insights ----------
const EVENT_PAGES = 3; // 300 per metric; beyond that coverage is reported as partial

async function searchAll<T>(kind: "issues" | "commits" | "repositories", q: string, map: (item: T) => RawEvent): Promise<RawSource | null> {
  const events: RawEvent[] = [];
  let total = Infinity, incomplete = false;
  try {
    for (let page = 1; page <= EVENT_PAGES && events.length < total; page++) {
      const r = await ghJson<{ total_count: number; incomplete_results: boolean; items: T[] }>(
        `/search/${kind}?q=${encodeURIComponent(q)}&per_page=100&page=${page}`, AbortSignal.timeout(10_000));
      total = r.total_count;
      incomplete ||= r.incomplete_results;
      events.push(...r.items.map(map));
      if (!r.items.length) break;
    }
  } catch {
    return events.length ? { complete: false, events } : null; // page gap or rate limit: never pretend it's the whole picture
  }
  return { complete: !incomplete && events.length >= total, events };
}

/** Public merged PRs, own-repo commits and new repositories with their real timestamps. Three search requests per window. */
export async function fetchWindowEvents(login: string, start: string, end: string): Promise<Sources> {
  if (!USERNAME_RE.test(login)) throw new GitHubError("That is not a valid GitHub username.", 400);
  const range = `${start}T00:00:00Z..${end}T00:00:00Z`; // inclusive on GitHub's side; the exclusive end is enforced in evidence.ts
  const [mergedPRs, commits, reposCreated] = await Promise.all([
    searchAll<{ id: number; title: string; html_url: string; repository_url: string; user: { login: string } | null; pull_request?: { merged_at: string | null } }>(
      "issues", `author:${login} type:pr is:merged is:public merged:${range}`,
      (i) => ({ id: `pr:${i.id}`, author: i.user?.login ?? "", public: true, at: i.pull_request?.merged_at ?? null, title: i.title, repo: i.repository_url.replace(`${API}/repos/`, ""), url: i.html_url })),
    searchAll<{ sha: string; html_url: string; commit: { message: string; author: { date: string } }; author: { login: string } | null; repository: { full_name: string; private: boolean } }>(
      "commits", `author:${login} user:${login} is:public author-date:${range}`,
      (i) => ({ id: `commit:${i.sha}`, author: i.author?.login ?? "", public: !i.repository.private, at: i.commit.author.date, title: i.commit.message, repo: i.repository.full_name, url: i.html_url })),
    searchAll<{ id: number; full_name: string; description: string | null; html_url: string; private: boolean; created_at: string; owner: { login: string } }>(
      "repositories", `user:${login} is:public created:${range}`,
      (i) => ({ id: `repo:${i.id}`, author: i.owner.login, public: !i.private, at: i.created_at, title: i.description ?? i.full_name, repo: i.full_name, url: i.html_url })),
  ]);
  return { observedAt: new Date().toISOString(), sources: { mergedPRs, commits, reposCreated } };
}
