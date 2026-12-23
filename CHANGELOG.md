# Changelog

## 1.1.1 (2026-12-23)

- Updated Next.js to 16.5.3, TypeScript to 7.1 and the GitHub Actions used by CI, the Action and the example workflow.
- The Action never caches or reads npm files in the repository it runs in.
- Setup instructions now add the README markers before the workflow. The workflow starts as soon as it is committed, so the first run failed without them.
- The README now separates the animated profile garden from the interactive web app, and lists which features need the optional local AI.
- Growth rules, XP and placement are unchanged.

## 1.1.0 (2026-12-23)

- **Explore activity:** dated public records, period comparison, recorded timeline, next targets and editable drafts. Works without AI.
- **Optional local AI** through Ollama, off by default: themes for a period and questions in plain language. Code does all counting, linking and wording. The model only groups records, copies phrases from titles and picks a lookup.
- **Safer example workflow:** drawing has read-only access, and a separate job checks and commits. Actions are pinned to commit SHAs. Existing workflows keep working.
- Days without a visible change no longer create a commit.
- Snapshots in `garden.json` now record how they were measured (`scope`). Older files still load.
- README updates now keep every byte outside the markers, including mixed line endings.
- Requests to GitHub have a 15-second deadline, and a failed connection falls back to the saved garden.
- Made-up visitor addresses can no longer reset the overall rate limits, and the in-memory garden cache is bounded.
- On phones, long usernames and status messages no longer cover the garden controls.
- Growth rules, XP and placement are unchanged.

## 1.0.0

- Interactive isometric garden website: six stages, 15 object kinds with six growth stages each, language biomes, themes, day/night, name tags, and an inspector that explains why each object grew.
- Progression engine: diminishing-returns XP, peaks so gardens never shrink, idempotent milestones, and a daily mood (fresh, growing, resting).
- README images: animated GIF, PNG and SVG from the same renderer.
- GitHub Action and CLI that run on the user's own built-in token, with history kept in `garden.json`.
- Accurate metrics: the contribution graph without a token, repository counts that match GitHub (own + forks), and commits that never count copies in forks.
- Automatic day/night from the viewer's local time, with dawn and dusk transitions.
- Optional Three.js 3D view.
- Production hardening: security headers, per-visitor rate limiting, a CSP on SVG output, and 17 automated tests.
