import type { Metadata } from "next";
import { headers } from "next/headers";
import { allow, clientKey } from "@/lib/ratelimit";
import { biomeById } from "@/lib/biomes";
import { GitHubError } from "@/lib/github";
import { ACHIEVEMENTS } from "@/lib/progression";
import { loadGarden } from "@/lib/service";
import CopyButton from "@/components/CopyButton";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  return {
    title: `@${username} · DevGarden profile`,
    openGraph: { title: `@${username}'s DevGarden`, images: [`/api/garden/${username}.png?scale=3`] },
    twitter: { card: "summary_large_image", images: [`/api/garden/${username}.png?scale=3`] },
  };
}

export default async function Profile({ params }: Props) {
  const { username } = await params;
  if (!allow(clientKey(await headers()), 30)) return <main className="loading"><div className="panel box"><h1 style={{ fontSize: 28 }}>Slow down a little 🌱</h1><p className="muted">Too many requests. Try again in a minute.</p></div></main>;
  let result;
  try {
    result = await loadGarden(decodeURIComponent(username));
  } catch (e) {
    return (
      <main className="loading">
        <div className="panel box">
          <h1 style={{ fontSize: 28 }}>No garden for @{username}</h1>
          <p className="muted">{e instanceof GitHubError ? e.message : "Something went wrong."}</p>
          <a className="btn" href="/">Back home</a>
        </div>
      </main>
    );
  }
  const { record: r, stale } = result;
  const a = r.activity, p = r.progression, t = a.totals;
  const biome = biomeById(p.mainBiome);
  const site = process.env.NEXT_PUBLIC_SITE_URL || "";
  const readme = `[![${a.login}'s DevGarden](${site}/api/garden/${a.login}.svg)](${site}/u/${a.login})`;
  const stats: [string, number | null][] = [
    ["Level", p.level], ["XP", p.xp], ["Contributions (last year)", t.contributionsLastYear ?? null],
    [t.commitsScope === "own-repos" ? "Commits in own repos" : "Commits (all time)", t.commits], ["Public repositories", t.publicRepos ?? t.ownedRepos], ["Own repos (no forks)", t.ownedRepos], ["Merged PRs", t.mergedPRs],
    ["External merged PRs", t.externalMergedPRs], ["Stars (own repos)", t.ownStars], ["Languages", t.languages.length],
    ["Projects contributed to", t.collaborationRepos?.length ?? null], ["Releases", t.releases], ["Active days", t.activeDays], ["Longest streak", t.longestStreak],
  ];

  return (
    <main className="profile">
      <nav className="nav"><a className="logo" href="/">Dev<b>Garden</b> 🌱</a></nav>
      {stale && <p className="banner">{stale}</p>}
      <div className="profile-head">
        <img className="avatar" src={a.avatarUrl} alt="" />
        <div style={{ flex: 1 }}>
          <h1>{a.name ?? a.login}&apos;s {biome.name}</h1>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <a className="chip" href={a.htmlUrl}>@{a.login} ↗</a>
            <span className="chip gold">Stage {p.stage} · {p.stageName}</span>
            <span className="chip">Lv {p.level}</span>
            <span className="chip">Planted {r.createdAt.slice(0, 10)}</span>
          </div>
        </div>
        <a className="btn" href={`/g/${a.login}`}>Explore garden →</a>
      </div>

      <div className="profile-grid">
        <div className="panel">
          <a href={`/g/${a.login}`}><img className="garden-img" src={`/api/garden/${a.login}.png?scale=3`} alt={`${a.login}'s pixel garden at stage ${p.stage}`} /></a>
          <h2 style={{ fontSize: 22, margin: "18px 0 10px" }}>Garden statistics</h2>
          <div className="stats-grid">
            {stats.map(([l, v]) => <div key={l} className={`stat ${v === null ? "na" : ""}`}><b>{v === null ? "—" : v.toLocaleString()}</b><span>{l}</span></div>)}
          </div>
          <h2 style={{ fontSize: 22, margin: "22px 0 10px" }}>Biomes</h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {p.biomes.length ? p.biomes.map((b) => <span key={b.id} className="chip">{b.name} · {b.languages.join(", ")}</span>) : <span className="muted">Classic meadow</span>}
          </div>
          <h2 style={{ fontSize: 22, margin: "22px 0 10px" }}>Add to your README</h2>
          <div className="code">{readme}</div>
          <div style={{ marginTop: 10 }}><CopyButton text={readme} /></div>
        </div>
        <div style={{ display: "grid", gap: 18, alignContent: "start" }}>
          <div className="panel">
            <h2 style={{ fontSize: 22, margin: "0 0 10px" }}>Achievements · {p.achievements.length}/{ACHIEVEMENTS.length}</h2>
            {ACHIEVEMENTS.map((x) => (
              <div key={x.id} className={`ach ${p.achievements.includes(x.id) ? "" : "locked"}`}>
                <span className="i" aria-hidden>{x.icon}</span>
                <div><b>{x.name}</b><div className="muted" style={{ fontSize: 13 }}>{x.description}</div></div>
              </div>
            ))}
          </div>
          <div className="panel">
            <h2 style={{ fontSize: 22, margin: "0 0 10px" }}>Latest growth</h2>
            <ul className="timeline">{r.milestones.slice(0, 10).map((m) => <li key={m.id}><time>{m.date}</time>{m.text}</li>)}</ul>
          </div>
        </div>
      </div>
      <p className="muted" style={{ fontSize: 13, marginTop: 24 }}>
        Based on public GitHub data, last synced {a.fetchedAt.slice(0, 10)}. Garden growth reflects activity, not engineering skill.
      </p>
    </main>
  );
}
