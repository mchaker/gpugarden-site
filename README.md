# gpu.garden

The homepage for [gpu.garden](https://gpu.garden), a community hub of free,
self-hosted AI services (image generation, LLMs, notebooks, file sharing, and
utilities) running on the fartcore datacenter.

It is a single-page site showing the datacenter hardware summary, a directory of
hosted services, and community usage rules. The directory is data-driven from a
TOML file so adding or updating a service is a content edit.

## Tech stack

- **Next.js 16** (App Router) + **React 19**
- **Tailwind CSS v4** (via PostCSS)
- **TypeScript** (strict)
- **next/image** for responsive images (`sharp` at build/runtime)
- **smol-toml** to parse the service catalog
- **lucide-react** for icons

## Getting started

**Prerequisites:** Node.js >= 20.9.0

```bash
npm install     # install dependencies
npm run dev     # local dev server (http://localhost:3000)
npx tsc --noEmit # typecheck
npm run lint    # ESLint + Next + jsx-a11y checks
npm run build   # production build (uses webpack: `next build --webpack`)
npm run start   # serve the production build
```

## Project structure

```
app/
  layout.tsx        Root layout: metadata, fonts, background, <GravityGrid />
  page.tsx          Server component: loads services, renders the client UI
  loading.tsx       Route loading skeleton matching page layout
  api/
    service-status/
      route.ts      Edge API route probing relocating services (60s edge cache)
  globals.css       Minimal global styles; Tailwind v4 import
  services.toml     Content source for the service directory
components/
  HomePageClient.tsx  Landing-page UI (notice, hero, hardware, directory, rules, footer)
  GravityGrid.tsx     Animated particle-field background (canvas)
  ui/
    Spinner.tsx       Shared loading spinner primitive
    Skeleton.tsx      Shared layout-matched skeleton primitive
    InfoTip.tsx       Portaled <InfoTip /> and <Tooltip /> primitives
    LightboxModal.tsx Portaled image modal with aspect-ratio lock and focus trap
lib/
  services.ts       Reads, validates, and groups services.toml into typed data
  service-status.ts Strict *.gpu.garden allow-list and probe helpers
eslint.config.mjs   ESLint 9 flat config (Next Core Web Vitals + TypeScript)
public/             Static assets (images, service icons, favicons)
```

## Editing content

The service directory is driven by [`app/services.toml`](app/services.toml).
Each entry looks like:

```toml
[[services]]
category = "ai"          # one of: ai, services, tools, other
name = "SwarmUI"
href = "https://swarmui.gpu.garden/"
description = "Image generation in a convenient interface with ComfyUI"
offline = true           # optional: marks service offline until auto-detected up
```

Notes:
- `category`, `name`, and `href` (HTTP/HTTPS URL) are required; `description`
  is optional and appears in a portaled tooltip on hover or keyboard focus.
- Setting `offline = true` shows the service as `Offline` in place and polls
  `/api/service-status` (allowed targets defined in `lib/service-status.ts`)
  so it switches back to an active link automatically once reachable.
- Optional `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` environment
  variables can be set on Cloudflare Pages so `/api/service-status` can probe
  origins behind Cloudflare Access (otherwise Access login redirects stay
  marked `"gated"`).
- Sections render in the order categories first appear in the file.
- The `other` category renders as icon links in the footer rather than in the
  main directory.
- Malformed entries and non-HTTP(S) URLs are skipped rather than breaking the
  build.
- To give a service an icon, drop the file in `public/icons/` and map its name
  in the `serviceIcons` object in `components/HomePageClient.tsx`.

## Notes

- Keep images in `public/` reasonably sized: they are served through
  `next/image`, which generates responsive derivatives, while oversized source
  files increase decode memory.
- The build is pinned to webpack via `next build --webpack` rather than the
  default Turbopack production pipeline.
