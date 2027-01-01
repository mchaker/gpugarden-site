# gpu.garden

The homepage for [gpu.garden](https://gpu.garden), a community hub of free,
self-hosted AI services (image generation, LLMs, notebooks, file sharing, and
utilities) running on the fartcore datacenter.

It is a single-page site showing a status notice banner, datacenter hardware
summary, a directory of hosted services with live offline-recovery detection,
and community usage rules. All content is driven by TOML files so contributors
can update services, icons, hardware, rules, or notices without editing React
code.

## Tech stack

- **Next.js 16** (App Router) + **React 19**
- **Tailwind CSS v4** (via PostCSS)
- **TypeScript** (strict)
- **next/image** for responsive images (`sharp` at build/runtime)
- **smol-toml** to parse TOML content files
- **lucide-react** for icons

## Getting started

**Prerequisites:** Node.js >= 20.9.0

```bash
npm install      # install dependencies
npm run dev      # sync probes and start dev server (http://localhost:3000)
npm run manage -- help  # CLI for listing, checking live status, and editing TOML
npm run check    # validate TOML/assets + typecheck + lint + unit tests + production build
npm run start    # serve the production build
```

## Project structure

```text
app/
  layout.tsx            Root layout: dynamic metadata from site.toml, fonts, <GravityGrid />
  page.tsx              Server component: loads services.toml and site.toml
  loading.tsx           Route loading skeleton matching page layout
  api/
    service-status/
      route.ts          Edge API route probing offline services (60s edge cache)
  globals.css           Minimal global styles; Tailwind v4 import
  services.toml         Service catalog, categories, icons, and offline flags
  site.toml             Site metadata, notice banner, hero CTAs, hardware, and rules
components/
  HomePageClient.tsx    Landing-page UI
  GravityGrid.tsx       Animated particle-field background (canvas)
  ui/
    Spinner.tsx         Shared loading spinner primitive
    Skeleton.tsx        Shared layout-matched skeleton primitive
    InfoTip.tsx         Portaled <InfoTip /> and <Tooltip /> primitives
    LightboxModal.tsx   Portaled image modal with aspect-ratio lock and focus trap
lib/
  services.ts           Reads, validates, and groups app/services.toml
  site.ts               Reads and validates app/site.toml
  probe-targets.generated.ts  Auto-generated Edge allow-list from services.toml
  service-status.ts     Status types, Access redirect checks, and probe targets
scripts/
  manage.mjs            Contributor CLI (`list`, `add`, `remove`, `offline`/`online`, `notice`, `check-live`)
  sync-probe-targets.mjs Generates lib/probe-targets.generated.ts from services.toml
  validate.mjs          Validates TOML schemas, image budgets, SVG safety, and probe sync
tests/                  Node built-in test suite (`npm test`)
.github/
  workflows/ci.yml      PR and main CI (`validate`, `typecheck`, `lint`, `test`, `build`)
  ISSUE_TEMPLATE/       GitHub Issue Forms for service updates and site changes
  PULL_REQUEST_TEMPLATE.md
  copilot-instructions.md
AGENTS.md               Canonical guide and UI rules for coding LLMs (plus CLAUDE.md, GEMINI.md, .cursor/rules)
CONTRIBUTING.md         Step-by-step contributor and deployment guide
eslint.config.mjs       ESLint 9 flat config (Next Core Web Vitals + TypeScript)
public/                 Static assets (images, service icons, favicons)
```

## Updating content

See [CONTRIBUTING.md](CONTRIBUTING.md) for full recipes, or use the CLI:

```bash
npm run manage -- list
npm run manage -- check-live
npm run manage -- add --category ai --name "My Service" --href "https://my.gpu.garden/" --description "Short description"
npm run manage -- offline --name "My Service"
npm run manage -- notice --disable
npm run check
```

If you edit `app/services.toml` or `app/site.toml` by hand:
- Run `npm run sync:probes` after adding, removing, or changing `offline = true`
  on any `https://*.gpu.garden` service.
- Keep icons in `public/icons/` `<= 256px` / `<= 256 KB` (safe SVGs with no scripts)
  and page photos `<= 1600px` / `<= 1 MB`.
- Run `npm run check` before opening a pull request.

## Deployment

- Pull requests and pushes to `main` run `.github/workflows/ci.yml` and deploy
  via Cloudflare Pages (preview deployments on PRs, production on `main`).
- Optional `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` environment
  variables can be set on Cloudflare Pages so `/api/service-status` can probe
  `*.gpu.garden` origins behind Cloudflare Access (otherwise Access redirects stay
  marked `"gated"`).
- The production build is pinned to webpack via `next build --webpack` rather
  than Turbopack.

## AI coding assistants

Read [AGENTS.md](AGENTS.md) before editing. Pointer files for Claude Code
(`CLAUDE.md`), Gemini/Antigravity (`GEMINI.md`), GitHub Copilot
(`.github/copilot-instructions.md`), and Cursor (`.cursor/rules/project.mdc`)
all point to `AGENTS.md`.
