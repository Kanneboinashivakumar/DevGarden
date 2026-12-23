<div align="center">

# 🌱 DevGarden

### Your GitHub activity grows a living pixel-art garden.

Every commit, repository, merged pull request and release grows something real in your garden.<br/>
Put it on your profile as an animated image, or open the web app and click any tree to see **why** it grew.

[![CI](https://github.com/Kanneboinashivakumar/DevGarden/actions/workflows/ci.yml/badge.svg)](https://github.com/Kanneboinashivakumar/DevGarden/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-3ddc84.svg)](LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)

<img src="docs/hero.gif" width="720" alt="An animated pixel-art DevGarden: a floating island with trees, a pond with a bridge, lanterns and flowers swaying in the wind" />

<sub>The animation above is a real garden, rendered by DevGarden from sample data.</sub>

[**Add it to your profile**](#-add-it-to-your-github-profile-free) · [How it works](#-how-your-activity-becomes-a-garden) · [Run it yourself](#-run-it-yourself) · [Contributing](CONTRIBUTING.md)

</div>

---

## ✨ What is DevGarden?

You type a GitHub username, and DevGarden reads that account's **public** activity. It then grows a small floating island garden from it.

- A **new developer** gets a cozy little island with a seedling and a few flowers.
- A **long-time open-source contributor** gets a paradise of cherry trees, waterfalls, lanterns and bridges.

Nothing in the garden is random decoration. Every object comes from real activity, and every object can explain itself.

### Two ways to enjoy it

| | 🖼️ On your GitHub profile | 🌐 In the web app |
|---|---|---|
| **What you get** | An animated image of your garden in your README | Your garden as a place to explore |
| **What you can do** | Watch it move. GitHub shows it as an image, so it can't be clicked or zoomed. | Move, zoom, click anything to see why it grew, change themes, and use [Explore activity](#-explore-activity) |
| **How it updates** | A GitHub Action checks every night and updates it when your garden changes | When you open or refresh it |
| **Setup** | [Two lines and one file](#-add-it-to-your-github-profile-free) | [Run it on your computer](#-run-it-yourself) or host it yourself |
| **AI** | Never used | Optional, off by default |

Most people only need the first one. Both are free and draw the same garden.

**The web app:**

<table>
<tr>
<td width="50%"><img src="docs/explorer.jpg" alt="The interactive garden explorer: the garden fills the screen, with navigation on the left and an activity summary along the bottom" /></td>
<td width="50%"><img src="docs/inspector.jpg" alt="Clicking a tree opens a panel that explains it was planted when the repository was created and grew because it reached 10 stars" /></td>
</tr>
<tr>
<td align="center"><b>Explore</b>: drag, zoom in close and watch it move</td>
<td align="center"><b>Click anything</b>: see why it grew and what its next stage needs</td>
</tr>
</table>

## 🌳 The six stages

Your garden levels up as your activity adds up. Early growth is quick: your first commits sprout right away. Later stages take real, sustained work.

| Stage 1 · Seed | Stage 2 · Sprout | Stage 3 · Growing |
|:---:|:---:|:---:|
| <img src="docs/stages/stage-1.png" width="260" alt="Stage 1: a small island with a seedling" /> | <img src="docs/stages/stage-2.png" width="260" alt="Stage 2: young plants and a small pond" /> | <img src="docs/stages/stage-3.png" width="260" alt="Stage 3: young trees, paths and water" /> |
| **Level 1–10** · a seed and a patch of soil | **Level 11–25** · sprouts and first sections | **Level 26–50** · young trees, paths and a pond |

| Stage 4 · Flourishing | Stage 5 · Enchanted | Stage 6 · Living Paradise |
|:---:|:---:|:---:|
| <img src="docs/stages/stage-4.png" width="260" alt="Stage 4: mature trees, a bridge and lanterns" /> | <img src="docs/stages/stage-5.png" width="260" alt="Stage 5: glowing plants, a waterfall and a gazebo" /> | <img src="docs/stages/stage-6.png" width="260" alt="Stage 6: a dense paradise of blossoms, waterfalls and a pagoda" /> |
| **Level 51–100** · mature trees, bridges, lanterns | **Level 101–200** · glowing plants, waterfall | **Level 201+** · a complete ecosystem |

On top of the six global stages, **every object grows on its own** through six stages of its own. For example, a tree goes from seedling to small plant, young tree, mature tree, flowering tree and finally a rare ancient tree.

## 🗺️ Your languages shape the land

Each repository grows as its own tree, in the biome of its language. If you write in several languages, you get a patchwork of biomes.

| 🐍 Python · Zen Grove | 💎 TypeScript · Crystal Garden | 💧 JavaScript · Blue Water |
|:---:|:---:|:---:|
| <img src="docs/biomes/python.png" width="260" alt="Python Zen Grove biome" /> | <img src="docs/biomes/typescript.png" width="260" alt="TypeScript Crystal Garden biome" /> | <img src="docs/biomes/javascript.png" width="260" alt="JavaScript Blue Water Garden biome" /> |
| **🍁 Rust · Autumn Woods** | **🔮 AI/ML · Mystic Garden** | **🌲 Go · Gopher Forest** |
| <img src="docs/biomes/rust.png" width="260" alt="Rust Autumn Woods biome" /> | <img src="docs/biomes/aiml.png" width="260" alt="AI/ML Mystic Garden biome" /> | <img src="docs/biomes/go.png" width="260" alt="Go Gopher Forest biome" /> |

Java, Kotlin, C, C++, C#, Ruby, PHP, HTML/CSS, Swift and more each have a biome as well.

## 🎨 Themes, and day and night

Themes only restyle your garden. They never change what you've earned.

| Classic | Cherry Blossom | Cyber | Forest | Autumn | Fantasy |
|:---:|:---:|:---:|:---:|:---:|:---:|
| <img src="docs/themes/classic.png" width="130" alt="Classic theme" /> | <img src="docs/themes/cherry.png" width="130" alt="Cherry Blossom theme" /> | <img src="docs/themes/cyber.png" width="130" alt="Cyber theme" /> | <img src="docs/themes/forest.png" width="130" alt="Forest theme" /> | <img src="docs/themes/autumn.png" width="130" alt="Autumn theme" /> | <img src="docs/themes/fantasy.png" width="130" alt="Fantasy theme" /> |

<img align="right" src="docs/night.gif" width="320" alt="The garden at night: lanterns glow and fireflies drift" />

**Day and night follow your clock in the web app.** In the default 🕒 **Auto** mode the sky follows your local time:

- dawn brightens it from 05:30 to 07:00
- dusk darkens it from 18:00 to 19:30
- at night, lanterns glow and fireflies come out

Click the sky button to cycle **Auto → Day → Night**. On your profile, the image shows day, or night if you set `night: true`.

**It's always alive.** Grass and leaves sway, water flows, fish swim, butterflies fly, lanterns flicker and clouds drift.

**It has a daily mood:**
- ✨ **Fresh blooms** if you contributed in the last day
- 🌿 **Growing** if your last contribution was within a week
- 🌙 **Resting** otherwise. A garden **never shrinks** when you take a break.

If you have motion sensitivity, DevGarden respects your system's *reduce motion* setting.

<br clear="right"/>

## 🔍 How your activity becomes a garden

| GitHub activity | What grows |
|---|---|
| ⌨️ **Commits** | Grass, bushes, and a pond that becomes a waterfall |
| 📦 **Repositories you own** | A new garden section and a tree for each repo, in its language's biome |
| 🔀 **Merged pull requests** | The central **Heart Tree**, from seedling to ancient tree |
| 🗺️ **Languages** | Tree species, biomes and a Polyglot Shrine |
| 📅 **Consistency** (active days, streaks) | Flowers, butterflies, petals, fireflies and auroras |
| ⭐ **Stars on your own repos** | Lanterns and star collectibles, from bronze to legendary |
| 🤝 **PRs merged into other people's projects** | Bridges, a bench for each project and a community board |
| 🚀 **Releases** | A fountain, and a gazebo that grows into a pagoda |

### Fair by design

- **Accurate numbers.** Contributions come from the same graph your GitHub profile shows. Repositories are counted the way GitHub counts them, with your own repos and forks shown separately. Commits never include copies of your work in other people's forks.
- **Spam doesn't help.** Commit points grow with the square root of your commit count, and consistency counts *days*, not commits.
- **Never punishes breaks.** Your best values are remembered, so your garden only grows or rests.
- **Never makes things up.** If GitHub can't provide a number, it is shown as *unavailable*. Stars on repos you don't own never count.
- **Not a skill score.** DevGarden celebrates your journey. It does not measure how good an engineer you are.

All growth rules live in one readable file: [`src/lib/progression.ts`](src/lib/progression.ts).

## 🔎 Explore activity

**Part of the web app.** Choose **Explore activity** in any garden, or on any tree, to see what changed in a period and open the public records behind it.

<img src="docs/activity.jpg" width="720" alt="The Explore activity panel: records grouped under Accessibility and Parser, with phrases from the titles, counts and links to the evidence" />

<sub>Sample data, with the optional local model on.</sub>

| Feature | Needs local AI? |
|---|---|
| **Journal:** counts for the period, compared with the one before, with links | No |
| **Timeline:** growth DevGarden actually recorded, never reconstructed | No |
| **Planner:** the closest next targets from the growth rules | No |
| **Export:** an editable update, profile line or resume bullets | No |
| **Themes** in the Journal and Timeline: related work grouped together | **Yes** |
| **Ask:** typed questions such as "Which projects did those merges belong to?" | **Yes** |

Local AI is a model running on the same computer as the web app. It is off by default and needs no account or key. The model picks groups and copies phrases from titles; code writes every sentence, number and link. Setup, hardware needs and limits are in [docs/AI.md](docs/AI.md), and measured results are in [docs/EVALUATION.md](docs/EVALUATION.md).

## 🚀 Add it to your GitHub profile (free)

DevGarden runs as a **GitHub Action** in your own profile repository. It uses the free built-in token, so you need no server, no API key and no payment.

**1. Add the markers first.** In your profile repository (the public one named after you, such as `octocat/octocat`), add these two lines to `README.md` where you want the garden, and commit:

```markdown
<!-- devgarden:start -->
<!-- devgarden:end -->
```

**2. Then add the workflow.** Create `.github/workflows/devgarden.yml`, paste in [`examples/profile-workflow.yml`](examples/profile-workflow.yml), and commit. This starts the first run, which stops with an error if the markers aren't there yet.

It has two jobs. One draws the garden and can only read your repository. The other checks the result and commits it, and never runs DevGarden's code.

**3. Wait a minute or two.** You can follow the run in the **Actions** tab. To start one yourself, choose **DevGarden** and click **Run workflow**.

Your animated garden then appears on your profile. It is checked every night and updated when it changes. Its memory is kept in `devgarden/garden.json` inside your own repository. All options are in [docs/getting-started.md](docs/getting-started.md).

## 💻 Run it yourself

You need **Node.js 22 or newer**.

```bash
git clone https://github.com/Kanneboinashivakumar/DevGarden.git
cd DevGarden
npm install
cp .env.example .env.local   # optional: add a GITHUB_TOKEN for higher limits
npm run dev                  # open http://localhost:3000
```

| Page | What it does |
|---|---|
| `/` | Landing page with live, animated example gardens |
| `/g/<username>` | Interactive garden: drag to move, scroll to zoom in close, click anything, themes, day/night and a 3D view |
| `/u/<username>` | Public profile with stats, achievements and growth milestones |
| `/demo` | A garden built from clearly labelled **sample data** |
| `/api/garden/<username>.gif` · `.png` · `.svg` | Images for READMEs (`?theme=`, `?night=1`, `?scale=1-4`) |

### Configuration

DevGarden works with **no configuration at all**. For a public deployment, set one variable:

| Variable | Why |
|---|---|
| `GITHUB_TOKEN` | A token with **no scopes** is enough. It raises GitHub's limit from 60 to 5,000 requests an hour and gives all-time commit counts. It stays on the server and never reaches the browser. |

### Deploy to Vercel

1. Import the repository in Vercel.
2. Add `GITHUB_TOKEN` as an environment variable.
3. Deploy.

You don't need a database. Gardens are rebuilt from GitHub and cached, and the GitHub Action keeps each user's garden history in their own repository.

### Scripts

```bash
npm test              # growth engine, layout, images, evidence rules, API limits
npm run typecheck     # strict TypeScript
npm run build         # production build
npm run build:action  # rebuild dist/devgarden.mjs (the GitHub Action)
npm run eval -- <model>  # measure a local model (see docs/EVALUATION.md)
```

## 🏗️ How it's built

```mermaid
flowchart LR
    U([GitHub username]) --> C
    subgraph Engine
      C[Collect<br/>public GitHub data] --> P[Progression engine<br/>XP · stages · object growth]
      P --> L[Layout<br/>isometric island]
      L --> R[Pixel renderer<br/>sprites · water · light]
    end
    R --> W[🌐 Website<br/>animated, interactive]
    R --> I[🖼️ README images<br/>GIF · PNG · SVG]
    R --> A[⚙️ GitHub Action<br/>nightly, on your profile]
```

The website and the README images use **the same renderer**, so the image on your profile is your real garden. All growth rules live in one file, [`src/lib/progression.ts`](src/lib/progression.ts).

**Built with:** Next.js 16, React 19, TypeScript, Canvas 2D, Three.js (optional 3D view) and Framer Motion.

## 🔒 Security and privacy

**What DevGarden reads**
- **Public GitHub data only:**
  - your username, name and avatar
  - your public repositories (names, languages, stars, releases)
  - your public pull requests and commit titles
  - your contribution graph, which includes private counts if you chose to show them on GitHub
- No login, no OAuth and no access to private repositories.

**What it stores**
- **GitHub Action:** your garden's state (`devgarden/garden.json`) and images live only in **your own repository**. Nothing is sent anywhere else.
- **Website:** a cached copy of that same public data, used to draw your garden. Caches refresh daily.
- **In your browser:** only your theme and day/night choice, in local storage.
- No cookies, no tracking, no analytics. Your data is never sold or shared.
- Details, including questions and local AI: [docs/PRIVACY.md](docs/PRIVACY.md).

**Removing your data**
- **Action:** delete the workflow and the `devgarden/` folder from your profile repository.
- **Hosted website:** open an issue and your cached garden will be deleted.

**Security**
- Tokens are used on the server only and are never sent to the browser.
- The Action uses GitHub's short-lived built-in token by default.
- Pages send security headers, and the API is rate-limited per visitor.
- Please report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## 🤝 Contributing

Ideas, new plants, creatures and bug fixes are all welcome. Please read the [contributing guidelines](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md) first.

## 📄 License

[MIT](LICENSE) © 2026 Kanneboinashivakumar

<div align="center"><sub>If DevGarden made you smile, consider giving it a ⭐. It helps the garden grow.</sub></div>
