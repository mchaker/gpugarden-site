# GEMINI.md

Read and follow [AGENTS.md](AGENTS.md) before editing this repository.

Quick reminders:
- Routine content belongs in `app/services.toml` and `app/site.toml` (or use `npm run manage -- help`) rather than React code.
- If you edit `offline = true` entries in `app/services.toml` by hand, run `npm run sync:probes` so `lib/probe-targets.generated.ts` stays in sync.
- Run `npm run check` (`validate`, `typecheck`, `lint`, `test`, `build`) before finishing any change.
- Follow all 10 UI and Design Language Rules in `AGENTS.md` and keep prose plain ASCII (no em dashes, no personal maintainer credits).
