# Changelog

## 1.0.0

- Interactive isometric garden website: six stages, 15 object kinds with six growth stages each, language biomes, themes, day/night, name tags, and an inspector that explains why each object grew.
- Progression engine: diminishing-returns XP, peaks so gardens never shrink, idempotent milestones, and a daily mood (fresh, growing, resting).
- README images: animated GIF, PNG and SVG from the same renderer.
- GitHub Action and CLI that run on the user's own built-in token, with history kept in `garden.json`.
- Accurate metrics: the contribution graph without a token, repository counts that match GitHub (own + forks), and commits that never count copies in forks.
- Automatic day/night from the viewer's local time, with dawn and dusk transitions.
- Optional Three.js 3D view.
- Production hardening: security headers, per-visitor rate limiting, a CSP on SVG output, and 17 automated tests.
