// Clearly labelled DEMO data for previews. Never mixed with real GitHub data:
// demo gardens use the reserved login "demo-gardener" and `isDemo` flags in the UI.
import type { GitHubActivity, RepoSummary } from "./github";

export const DEMO_LOGIN = "demo-gardener";

const repo = (name: string, language: string, stars: number, releases: number, sizeKb = 800, topics: string[] = []): RepoSummary => ({
  name, url: "#", description: "Demo repository", stars, forks: Math.floor(stars / 8), language, topics, sizeKb,
  createdAt: "2022-03-01T00:00:00Z", pushedAt: "2026-11-30T00:00:00Z", archived: false, releases,
});

/** Six illustrative activity levels, one per evolution stage (used on the landing page). */
export const DEMO_TIERS: { commits: number; days: number; streak: number; prs: number; ext: number; repos: RepoSummary[]; collab: string[] }[] = [
  { commits: 6, days: 3, streak: 2, prs: 0, ext: 0, collab: [], repos: [repo("hello-world", "Python", 0, 0, 20)] },
  { commits: 45, days: 18, streak: 4, prs: 2, ext: 0, collab: [], repos: [repo("dotfiles", "Shell", 1, 0, 60), repo("todo-app", "JavaScript", 2, 0, 300), repo("scripts", "Python", 0, 0, 90)] },
  { commits: 320, days: 70, streak: 9, prs: 14, ext: 3, collab: ["acme/ui-kit", "oss/docs"],
    repos: [repo("portfolio", "TypeScript", 12, 2), repo("cli-tool", "Rust", 8, 3), repo("notebook", "Python", 3, 0), repo("blog", "JavaScript", 1, 0), repo("bot", "Go", 0, 0)] },
  { commits: 1200, days: 160, streak: 22, prs: 60, ext: 18, collab: ["acme/ui-kit", "oss/docs", "rust-lang/book", "vercel/examples"],
    repos: [repo("design-system", "TypeScript", 140, 12), repo("fast-parse", "Rust", 60, 6), repo("ml-lab", "Python", 30, 1, 2000, ["machine-learning"]), repo("api", "Go", 18, 4), repo("site", "JavaScript", 9, 0), repo("dots", "Shell", 3, 0), repo("game", "C#", 2, 0)] },
  { commits: 4200, days: 260, streak: 48, prs: 260, ext: 90, collab: ["acme/ui-kit", "oss/docs", "rust-lang/book", "vercel/examples", "pytorch/tutorials", "golang/tools"],
    repos: [repo("design-system", "TypeScript", 900, 40), repo("fast-parse", "Rust", 420, 22), repo("ml-lab", "Python", 300, 8, 4000, ["llm"]), repo("api", "Go", 120, 15), repo("site", "JavaScript", 60, 3), repo("compiler", "C++", 45, 5), repo("shop", "Ruby", 20, 2), repo("css-art", "CSS", 30, 0), repo("dots", "Shell", 8, 0)] },
  { commits: 14000, days: 350, streak: 120, prs: 1400, ext: 600, collab: ["acme/ui-kit", "oss/docs", "rust-lang/book", "vercel/examples", "pytorch/tutorials", "golang/tools"],
    repos: [repo("design-system", "TypeScript", 12000, 140), repo("fast-parse", "Rust", 5200, 90), repo("ml-lab", "Python", 3100, 40, 8000, ["llm"]), repo("api", "Go", 1500, 60), repo("site", "JavaScript", 700, 12), repo("compiler", "C++", 420, 25), repo("shop", "Ruby", 260, 9), repo("css-art", "CSS", 300, 0), repo("dots", "Shell", 90, 0), repo("app", "Kotlin", 140, 14), repo("notebooks", "Jupyter Notebook", 80, 0), repo("svelte-ui", "Svelte", 200, 18)] },
];

export function demoActivity(tier = 3): GitHubActivity {
  const d = DEMO_TIERS[Math.max(0, Math.min(5, tier))];
  const langs = new Map<string, { repos: number; sizeKb: number }>();
  for (const r of d.repos) {
    const name = r.language === "Jupyter Notebook" || r.topics.length ? "AI/ML" : r.language!;
    const e = langs.get(name) ?? { repos: 0, sizeKb: 0 };
    e.repos++;
    e.sizeKb += r.sizeKb;
    langs.set(name, e);
  }
  return {
    login: DEMO_LOGIN, name: "Demo Gardener (sample data)", avatarUrl: "", htmlUrl: "#", accountType: "User",
    accountCreatedAt: "2021-01-01T00:00:00Z", fetchedAt: new Date(0).toISOString(), repos: d.repos,
    totals: {
      ownedRepos: d.repos.length, publicRepos: d.repos.length, forkRepos: 0, contributionsLastYear: d.days * 3, commitsScope: "all-time",
      ownStars: d.repos.reduce((n, r) => n + r.stars, 0), commits: d.commits,
      mergedPRs: d.prs, externalMergedPRs: d.ext, collaborationRepos: d.collab,
      releases: d.repos.reduce((n, r) => n + (r.releases ?? 0), 0), activeDays: d.days, longestStreak: d.streak, currentStreak: 0,
      languages: [...langs].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.repos - a.repos),
    },
    coverage: { calendar: "contribution-calendar-1y", releasesCheckedRepos: d.repos.length, authenticated: false, notes: ["Demo data — not a real GitHub user."] },
  };
}

/** Demo garden where every repo uses one language — shows that biome's look. */
export function demoBiomeActivity(language: string, tier = 3): GitHubActivity {
  const a = demoActivity(tier);
  const topics = language === "AI/ML" ? ["machine-learning"] : [];
  const lang = language === "AI/ML" ? "Python" : language;
  a.repos = a.repos.map((r) => ({ ...r, language: lang, topics }));
  a.totals.languages = [{ name: language, repos: a.repos.length, sizeKb: 1000 }];
  return a;
}
