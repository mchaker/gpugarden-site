# GitHub Copilot Instructions

Read and follow [AGENTS.md](../AGENTS.md) before making changes to this repository.

Quick reminders:
- Prefer `app/services.toml`, `app/site.toml`, and `npm run manage -- help` for content updates instead of hardcoding values in TSX.
- Run `npm run sync:probes` after modifying `offline = true` entries in `app/services.toml`.
- Verify every change with `npm run check` (`validate`, `typecheck`, `lint`, `test`, `build`).
- Enforce all 10 UI and Design Language Rules in `AGENTS.md` and keep text plain ASCII (no em dashes, no personal maintainer credits).
