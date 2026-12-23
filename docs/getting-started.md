# Getting started

There are three ways to use DevGarden. Each one works on its own.

## 1. On your profile README (free, uses your own token)

GitHub shows the README of the repository named after you (for example `octocat/octocat`) on your profile page.

1. Add the markers to that repository's `README.md` where the garden should appear, and commit:

   ```markdown
   <!-- devgarden:start -->
   <!-- devgarden:end -->
   ```

2. Copy [`examples/profile-workflow.yml`](../examples/profile-workflow.yml) into it as `.github/workflows/devgarden.yml`, and commit. It uses `Kanneboinashivakumar/DevGarden@v1`. Committing it starts the first run, so the markers need to be there first.
3. Follow the run in the **Actions** tab. To start one yourself, pick **DevGarden** and click **Run workflow**.

The garden on your profile is an animated image. To click objects and explore activity, use [the website](#3-the-website).

The workflow runs every night just after midnight UTC. It reads your public activity with the workflow's built-in token, which costs nothing and needs no secrets. It writes `devgarden/garden.gif`, `garden.png`, `garden.svg` and `garden.json`, then a second job checks those files and commits them if anything changed.

The first job can only read your repository. Only the second can write, and it refuses unexpected files, unsafe content or any README change outside the markers. If you push something at the same moment, it adds its commit on top. If a run fails, nothing is committed and the next run starts fresh. If you change `output-dir` or `readme-path`, change the paths in both jobs. Workflows copied from an earlier version keep working.

`garden.json` is your garden's memory: peaks, objects and milestones. It is what keeps the garden from ever shrinking, so keep it committed.

| Input | Default | Meaning |
|---|---|---|
| `login` | repository owner | Account whose garden to grow |
| `theme` | `classic` | `classic`, `cherry`, `cyber`, `forest`, `autumn`, `fantasy` |
| `night` | `false` | Night garden with lanterns and fireflies |
| `scale` | `2` | Pixels per garden pixel, 1–4. Use 1 if the GIF is heavy on phones. |
| `frames` | `30` | GIF length at 10 fps, 6–48 |
| `output-dir` | `devgarden` | Where images and `garden.json` go |
| `readme-path` | _(empty)_ | README to update between the markers; empty skips it |
| `site` | _(empty)_ | DevGarden website URL; the image then links to your profile there |
| `token` | built-in token | Keep the default |

The README check is strict: each marker must appear **exactly once, on its own line**. If they don't, the step fails and the README is left untouched. CRLF files stay CRLF.

GitHub pauses scheduled workflows in repositories with no activity for 60 days. Days when your garden looks the same add no commit, and no snapshot is recorded for them, so a long quiet stretch can pause it. If that happens, re-enable it from the Actions tab.

## 2. Command line

Requires Node.js 22 or newer.

```bash
npm run build:action                      # builds dist/devgarden.mjs
GITHUB_TOKEN=$(gh auth token) node dist/devgarden.mjs <login> --out devgarden --theme cherry --readme README.md
```

## 3. The website

Run `npm run dev` and open `/g/<login>` for the interactive garden: pan, zoom, name tags, and click any object to see why it grew. **Explore activity** shows what changed in a period, with links to the public records; it needs no AI, and a [local model is optional](AI.md). Public profiles live at `/u/<login>`. See the main README for deployment.
