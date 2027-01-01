# Contributing to gpu.garden

This repository powers [gpu.garden](https://gpu.garden), a community-maintained
Next.js site deployed on Cloudflare Pages. Routine content updates (services,
icons, hardware rows, rules, and the top status banner) live in TOML files and do
not require editing React code.

## Prerequisites

- Node.js `>= 20.9.0` and `npm`

```bash
npm install
```

## Quick ways to make changes

### Option A: Use the local content CLI

Run `npm run manage -- help` to inspect or update `app/services.toml` and
`app/site.toml`. Every mutating command automatically updates
`lib/probe-targets.generated.ts` and runs full validation.

```bash
# Inspect current notice banner and services
npm run manage -- list

# Check live HTTP status of every service against TOML offline flags
npm run manage -- check-live

# Add a service
npm run manage -- add --category ai --name "Example" --href "https://example.gpu.garden/" --description "Short description" --icon "/icons/docs.svg"

# Toggle a service offline or back online (syncs /api/service-status probes)
npm run manage -- offline --name "Example"
npm run manage -- online --name "Example"

# Remove a service
npm run manage -- remove --name "Example"

# Update or hide the top notice banner
npm run manage -- notice --enable --badge "Maintenance" --message "Node upgrade in progress." --eta "ETA: Tonight"
npm run manage -- notice --disable
```

### Option B: Edit TOML files directly (including GitHub web UI)

1. **Services, categories, icons, and footer links:** edit [`app/services.toml`](app/services.toml).
   - If you add, remove, or toggle `offline = true` on a `https://*.gpu.garden`
     service manually, run `npm run sync:probes` locally so
     `lib/probe-targets.generated.ts` stays in sync (CI checks for drift).
   - Do not mark external (non-`*.gpu.garden`) URLs with `offline = true`.
2. **Notice banner, hero CTAs, hardware photo/list, and usage rules:** edit
   [`app/site.toml`](app/site.toml).
   - If you replace `public/fartcore_datacenter_1.webp` or `public/gpu-gardener.webp`,
     update `imageWidth`/`imageHeight` or `width`/`height` in `app/site.toml` to
     match the exact pixel dimensions.

## Adding icons and images safely

Oversized images can trigger high decode memory usage on Chromium and WebKitGTK.
`npm run validate` enforces asset budgets automatically:

- **Service icons (`public/icons/`):** keep raster icons `<= 256px` (max `1024px`)
  and `<= 256 KB`. SVGs must not contain `<script>`, `javascript:`, or inline
  `on*=` event attributes. Set `icon = "/icons/your-icon.png"` in `app/services.toml`.
- **Page images (`public/`):** keep hero/hardware photos `<= 1600px` on the longest
  side (max `2400px`) and `<= 1 MB`.

## Verification before opening a PR

Run the full check suite from the repo root:

```bash
npm run check
```

This runs, in order:
1. `npm run validate` (TOML schema, URL/path safety, image budgets, SVG check, probe sync)
2. `npm run typecheck` (`tsc --noEmit`)
3. `npm run lint` (ESLint + Next + `jsx-a11y` checks)
4. `npm test` (Node test suite for validator, CLI, and probe generator)
5. `npm run build` (`next build --webpack`)

## Deployment and Cloudflare Pages notes

- Pull requests trigger GitHub Actions CI (`.github/workflows/ci.yml`) and a
  Cloudflare Pages preview deployment.
- Merging to `main` deploys production automatically.
- **Cloudflare Access probing (admin setting):** `/api/service-status` treats
  Cloudflare Access login redirects as `"gated"` (shown as `Offline` in UI).
  Repository admins can set optional `CF_ACCESS_CLIENT_ID` and
  `CF_ACCESS_CLIENT_SECRET` environment variables in Cloudflare Pages if they
  want automated probes to pass Access for `*.gpu.garden` origins.

## Using an AI coding assistant

This repository includes `AGENTS.md` plus pointer files for Claude Code
(`CLAUDE.md`), Gemini/Antigravity (`GEMINI.md`), GitHub Copilot
(`.github/copilot-instructions.md`), and Cursor (`.cursor/rules/project.mdc`).
Ask your assistant to follow `AGENTS.md` and run `npm run check` before finishing.
