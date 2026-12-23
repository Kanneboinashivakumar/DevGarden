# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue. Report it privately through
[GitHub Security Advisories](https://github.com/Kanneboinashivakumar/DevGarden/security/advisories/new).
You'll get a response within a few days.

## How DevGarden protects you

- It reads **public** GitHub data only. There is no login, and nothing private is stored.
- `GITHUB_TOKEN` is read on the server only and is never sent to the browser.
- The example workflow renders with read-only access and commits from a separate job. That job accepts only the expected files, checks their types and sizes, refuses links and active content in the SVG, and requires the README to be unchanged byte for byte outside the markers. `src/lib/workflow.test.ts` runs that script against tampered output.
- Local AI is off by default, can only reach a loopback address, and can only choose from a fixed list of read-only lookups. Record titles, questions and model output are treated as untrusted data, and the model never writes a sentence, number or link that is shown. See [docs/AI.md](docs/AI.md).
- The GitHub Action uses the workflow's built-in token by default. That token reaches only your profile repository, for one job. Don't pass a personal access token unless you need to.
- Usernames are validated before any request. SVG output escapes all text. Responses send security headers, and the API is rate-limited per visitor. Limits are kept in memory for each server process: several instances each have their own. A flood of made-up addresses can't reset the overall limits. The visitor address can still be spoofed if you host the app without a proxy that sets `X-Forwarded-For`.
- Errors shown to visitors never include provider messages, search queries, stack traces or tokens. Logs from Explore activity hold only the type of error.

## Dependency and code scanning

- `.github/dependabot.yml` checks npm packages, the workflows, `action.yml` and `examples/` every week. An update that changes `dist/devgarden.mjs` fails CI until `npm run build:action` is run and committed.
- `.github/workflows/codeql.yml` is GitHub's *advanced* setup. GitHub rejects its results if CodeQL *default setup* is on, so use one or the other: either leave default setup off, or turn it on and delete that file.
