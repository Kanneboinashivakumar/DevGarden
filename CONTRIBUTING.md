# Contributing to DevGarden

Thanks for helping the garden grow! 🌱 Every kind of contribution is welcome: new plants and creatures, bug fixes, docs, translations and ideas.

## Before you start

- **Small fixes** (typos, bugs with a clear cause): open a pull request directly.
- **New features or new objects:** open an issue with the *Idea* template first, so we can agree on the design. Every object in the garden needs a **real, explainable GitHub trigger**.
- Be kind. This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).

## Set up

You need Node.js 22 or newer.

```bash
git clone https://github.com/<you>/DevGarden.git
cd DevGarden
npm install
npm run dev            # http://localhost:3000. Try /demo, which needs no network.
```

## Before you open a pull request

```bash
npm run typecheck      # must pass
npm test               # must pass; add a test for any new logic
npm run build          # must pass
npm run build:action   # if you touched src/lib or src/cli, commit the updated dist/
```

CI runs all of these on every pull request.

## Where things live

| You want to… | Edit |
|---|---|
| Change how activity turns into growth | `src/lib/progression.ts`. This is the **only** place thresholds live. |
| Draw a new plant or structure | `src/lib/render/sprites.ts`. Each sprite is a function of `(kind, stage, palette, time)`. |
| Change where things are placed | `src/lib/garden.ts` |
| Add a biome or theme | `src/lib/biomes.ts` |
| Change how GitHub data is read | `src/lib/github.ts` |
| Change facts, comparisons or drafts | `src/lib/insights/evidence.ts`. All arithmetic for insights lives here. |
| Change what a local model may do or say | `src/lib/insights/generate.ts` and `validate.ts`. Run `npm run eval -- <model>` and update `docs/EVALUATION.md`. |
| Change the website UI | `src/components/*`, `src/app/*` |

## The rules of the garden

1. **Never invent metrics.** If GitHub can't tell us something, show it as unavailable.
2. **Never punish inactivity.** Gardens only grow or rest.
3. **Every object explains itself.** Its inspector panel must say which activity grew it.
4. **Models never count, link or publish.** Code does. The model picks groups and copies phrases. It never writes sentences.
5. **No random progression.** Placement may be seeded, but growth comes only from activity.
6. **Respect `prefers-reduced-motion`**, and keep the canvas accessible through the Stats panel.
7. **Never commit secrets.** Use `.env.local`, which git ignores.

## Style

- TypeScript in strict mode. Prefer small pure functions, and keep side effects in `service.ts`, `store.ts` and the routes.
- Commit messages start with the area they touch, for example `render: add maple seeds` or `progression: weight releases`.
- Keep pull requests focused: one change per pull request.

## Reporting bugs

Use the *Bug report* issue template. Include the GitHub username (if it's public) and a screenshot. **Report security issues privately**, as described in [SECURITY.md](SECURITY.md).
