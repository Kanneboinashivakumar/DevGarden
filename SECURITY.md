# Security Policy

## Reporting a vulnerability

Please **do not** open a public issue. Report it privately through
[GitHub Security Advisories](https://github.com/Kanneboinashivakumar/DevGarden/security/advisories/new).
You'll get a response within a few days.

## How DevGarden protects you

- It reads **public** GitHub data only. There is no login, and nothing private is stored.
- `GITHUB_TOKEN` is read on the server only and is never sent to the browser.
- The GitHub Action uses the workflow's built-in token by default. That token reaches only your profile repository, for one job. Don't pass a personal access token unless you need to.
- Usernames are validated before any request. SVG output escapes all text. Responses send security headers, and the API is rate-limited per visitor.
