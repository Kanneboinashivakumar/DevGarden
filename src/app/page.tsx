import { BiomeCards, HeroGarden, ReadmePreview, StageCards, ThemeCards, UsernameForm } from "@/components/Landing";
import { OBJECT_RULES } from "@/lib/progression";

const MAPPING: { ic: string; activity: string; garden: string; detail: string }[] = [
  { ic: "⌨️", activity: "Commits", garden: "Plant growth & vitality", detail: `${OBJECT_RULES.grass.why} ${OBJECT_RULES.pond.why}` },
  { ic: "📦", activity: "Repositories", garden: "New garden sections", detail: "Each repo you own gets its own section and tree, shaped by its language." },
  { ic: "🔀", activity: "Merged PRs", garden: "Tree growth & rare plants", detail: OBJECT_RULES.heartTree.why },
  { ic: "🗺️", activity: "Languages", garden: "Species & biomes", detail: "Python grows a Zen Grove, Rust an Autumn Wood, TypeScript a Crystal Garden…" },
  { ic: "📅", activity: "Consistency", garden: "Flowers & seasons", detail: `${OBJECT_RULES.flower.why} ${OBJECT_RULES.seasons.why}` },
  { ic: "⭐", activity: "Stars (your repos)", garden: "Lanterns & collectibles", detail: `${OBJECT_RULES.lantern.why} Stars on repos you don't own never count.` },
  { ic: "🤝", activity: "Collaborations", garden: "Benches, boards & bridges", detail: `${OBJECT_RULES.bench.why} ${OBJECT_RULES.bridge.why}` },
  { ic: "🚀", activity: "Releases", garden: "Fountains & gazebos", detail: `${OBJECT_RULES.fountain.why} ${OBJECT_RULES.gazebo.why}` },
];

export default function Home() {
  return (
    <>
      <nav className="nav">
        <a className="logo" href="/">Dev<b>Garden</b> 🌱</a>
        <div style={{ display: "flex", gap: 10 }}>
          <a className="btn small ghost" href="/demo">Demo</a>
          <a className="btn small ghost hide-sm" href="#how">How it works</a>
        </div>
      </nav>

      <header className="hero">
        <HeroGarden />
        <div className="hero-content">
          <span className="chip">🌱 GitHub-powered pixel garden</span>
          <h1 style={{ marginTop: 16 }}>Your GitHub<br /><span className="grad">grows here.</span></h1>
          <p className="lead">Turn your coding journey into a living garden. Every contribution helps your world grow.</p>
          <UsernameForm autoFocus />
          <div className="badges">
            <span className="chip">Public data only · no login</span>
            <span className="chip">Animated garden</span>
            <span className="chip">README embed</span>
          </div>
        </div>
      </header>

      <section className="section" id="how">
        <h2>How it works</h2>
        <p className="sub">Real activity creates real changes. Nothing is random: every plant, pond and lantern can tell you exactly which part of your GitHub journey grew it.</p>
        <div className="steps" style={{ marginBottom: 40 }}>
          {[
            ["1", "Enter a username", "Any public GitHub account. No OAuth needed."],
            ["2", "We read public activity", "Repos, languages, commits, merged PRs, releases, stars and streaks."],
            ["3", "The engine grows it", "Weighted, diminishing-returns XP. Commit spam barely helps; consistency does."],
            ["4", "Explore & share", "Click anything to see why it grew. Embed it in your README."],
          ].map(([n, h, p]) => (
            <div key={n} className="panel step"><b>{n}</b><h3 style={{ margin: "6px 0" }}>{h}</h3><p className="muted" style={{ margin: 0 }}>{p}</p></div>
          ))}
        </div>
        <div className="grid map">
          {MAPPING.map((m) => (
            <div key={m.activity} className="panel map-row">
              <span className="ico" aria-hidden>{m.ic}</span>
              <div>
                <h3>{m.activity} <span className="arrow">→</span> {m.garden}</h3>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 14 }}>{m.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="section">
        <h2>Six stages of evolution</h2>
        <p className="sub">Early growth comes fast: your first commits sprout within minutes. Later stages take meaningful, accumulated work. Gardens never shrink when you take a break.</p>
        <StageCards />
      </section>

      <section className="section">
        <h2>Your stack shapes the land</h2>
        <p className="sub">Each repository grows in the biome of its language. Watch each one grow from Sprout to Enchanted as activity adds up. Polyglots get a patchwork ecosystem, not a single biome.</p>
        <BiomeCards />
      </section>

      <section className="section">
        <h2>Garden themes</h2>
        <p className="sub">Restyle your world without touching what you&apos;ve earned.</p>
        <ThemeCards />
      </section>

      <section className="section">
        <h2>Show it off in your README</h2>
        <p className="sub">An animated image of your actual garden, rendered by the same engine you see here.</p>
        <ReadmePreview />
      </section>

      <section className="section">
        <div className="cta">
          <h2>Plant your garden</h2>
          <p className="muted">It takes about ten seconds. Your history is already waiting to bloom.</p>
          <UsernameForm />
        </div>
      </section>

      <footer className="site">
        DevGarden visualises public GitHub activity. It celebrates your journey. It does not measure engineering skill.
        <br />Not affiliated with GitHub.
      </footer>
    </>
  );
}
