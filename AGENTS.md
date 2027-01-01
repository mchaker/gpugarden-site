# AGENTS.md

Canonical instructions for AI coding agents working on `gpu.garden` (`mchaker/gpugarden-site`).

## Project snapshot and architecture
- Next.js 16 App Router site with one route (`app/page.tsx`), a route loading skeleton (`app/loading.tsx`), and one Edge API route (`app/api/service-status/route.ts`).
- **Content-first design:** nearly all routine updates live in TOML files rather than React components:
  - `app/services.toml`: categories, hosted services, tooltips, icons, hover icons, footer icons, and `offline = true` flags.
  - `app/site.toml`: site titles/metadata, top notice banner, hero CTAs and easter egg, hardware photo and list rows, and usage rules.
- **Server-to-client data flow:**
  1. `app/layout.tsx` (`generateMetadata()`) and `app/page.tsx` read `app/site.toml` via `lib/site.ts` and `app/services.toml` via `lib/services.ts` using Node's `fs/promises` + `smol-toml`.
  2. `app/page.tsx` passes typed props (`serviceGroups`, `categoryLabels`, `siteConfig`, `currentYear`) into `components/HomePageClient.tsx`.
  3. If any visible service has `offline = true`, `HomePageClient.tsx` fetches `/api/service-status` once on mount and swaps matching services from `Offline` to live links when `"online"`.
  4. `app/api/service-status/route.ts` runs on the Edge runtime (`runtime = "edge"`), which cannot read files from disk, so it imports the generated `OFFLINE_PROBE_TARGETS` allow-list from `lib/probe-targets.generated.ts` (re-exported via `lib/service-status.ts`).

## Essential commands
- Full verification gate (run before committing/opening a PR): `npm run check`
  (runs `validate`, `typecheck`, `lint`, `test`, and `build` in sequence)
- Content management CLI: `npm run manage -- help`
  - Inspect services & notice: `npm run manage -- list`
  - Probe live service health: `npm run manage -- check-live`
  - Add/remove/toggle offline: `npm run manage -- add ...`, `remove ...`, `offline ...`, `online ...`
  - Toggle/edit top banner: `npm run manage -- notice --enable|--disable ...`
- Sync Edge probe allow-list after manual `app/services.toml` edits: `npm run sync:probes`
- Validate TOML schemas, asset paths, image decode budgets, SVG safety, and probe sync: `npm run validate`
- Typecheck: `npm run typecheck`
- Lint and accessibility check: `npm run lint`
- Unit tests: `npm test`
- Local dev server (`http://localhost:3000`): `npm run dev`
- Production build (`next build --webpack`): `npm run build`

## Task playbook
| Task | Preferred CLI or files to edit | Verification |
| --- | --- | --- |
| Add, remove, or edit a service | `npm run manage -- add/remove ...` or edit `app/services.toml` (+ `npm run sync:probes` if `offline` changed) | `npm run check` |
| Mark a `*.gpu.garden` service offline/online | `npm run manage -- offline --name "..."` / `online --name "..."` | `npm run check` |
| Check which services are actually up | `npm run manage -- check-live` | Review mismatches printed in table |
| Update or hide the top notice banner | `npm run manage -- notice ...` or edit `[notice]` in `app/site.toml` | `npm run check` |
| Add a service icon | Drop file in `public/icons/` (`<= 256px`, `<= 256 KB`), set `icon = "/icons/..."` in `app/services.toml` | `npm run check` |
| Update hardware rows, rules, or hero CTAs | Edit `app/site.toml` (update image pixel dimensions if replacing photos) | `npm run check` |
| Add a new footer icon shape | Add icon name to `FOOTER_ICON_NAMES` in `lib/services.ts` + `scripts/validate.mjs` and map it in `footerIconComponents` in `components/HomePageClient.tsx` | `npm run check` |
| Change layout, styles, or primitives | Edit `components/`, `app/loading.tsx`, `app/globals.css` following the UI rules below | `npm run check` |

## Important gotchas and invariants
- **Production bundler:** `package.json` pins `next build --webpack` instead of Turbopack. Keep that flag unless intentionally migrating and testing Cloudflare Pages compatibility.
- **Edge probe allow-list (`lib/probe-targets.generated.ts`):** Do not edit `lib/probe-targets.generated.ts` by hand. `scripts/sync-probe-targets.mjs` generates it from `offline = true` entries in `app/services.toml` whose `href` is strictly `https://gpu.garden` or `https://*.gpu.garden` (SSRF protection; `/api/service-status` never accepts client-supplied URLs). `predev` and `prebuild` auto-sync locally, while `npm run validate` (and CI) fails if the committed file is stale.
- **Image decode memory crash prevention:** An earlier version crashed WebKitGTK and Chromium renderers due to ~118 MB of decoded textures. Keep page photos in `public/` at `<= 1600px` (`<= 2400px` and `<= 1 MB` enforced by `npm run validate`) and service icons at `<= 256px` (`<= 1024px` and `<= 256 KB` enforced). Use `next/image` with lazy lightbox loading; pass `width`, `height`, and `unoptimized` on service icons (`.ico`/`.svg`).
- **Cloudflare Access `"gated"` status:** Redirects to `*.cloudflareaccess.com` or `/cdn-cgi/access/login` are classified as `"gated"`, keeping services `Offline` unless optional `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` env vars are configured on Cloudflare Pages (only sent to `https://*.gpu.garden` URLs).
- **Category ordering & footer:** Sections render in the order categories first appear in `app/services.toml`, using display headers from `[categories]`. The `other` category renders in the footer instead of the main directory.
- **Unique service names:** `/api/service-status` keys statuses by `service.name`, so `name` values must be unique across `app/services.toml`.
- **Authorship & plain ASCII:** Do not add personal maintainer credits, contact links, AI attribution, em dashes, or curly quotes to UI copy, docs, or commits. Use plain ASCII (`-` or `,`) in authored prose.
- **ESLint rules:** `eslint.config.mjs` enables `eslint-config-next/core-web-vitals` (including `jsx-a11y` and React Hooks rules) and `eslint-config-next/typescript`.

## Codebase map
- `app/services.toml`: Service directory source of truth (categories, services, tooltips, icons, `offline` flags).
- `app/site.toml`: Landing-page content source of truth (site metadata, notice banner, hero CTAs, easter egg, hardware rows, usage rules).
- `app/layout.tsx`: Root layout, dynamic metadata from `getSiteConfig()`, `Inter` font, dark gradient body styling, and `<GravityGrid />`.
- `app/page.tsx`: Async server component loading `app/services.toml` and `app/site.toml` and rendering `HomePageClient`.
- `app/loading.tsx`: Route-level loading skeleton built with `<Skeleton />`.
- `app/api/service-status/route.ts`: Edge API endpoint probing `OFFLINE_PROBE_TARGETS` (`Cache-Control: public, s-maxage=60, stale-while-revalidate=120`).
- `app/globals.css`: Tailwind v4 import and root dark theme styles.
- `components/HomePageClient.tsx`: Landing-page UI (notice, hero, datacenter hardware, service directory with live status detection, usage rules, footer, lightbox trigger).
- `components/GravityGrid.tsx`: Interactive canvas particle-field background (`-z-10`, respects `prefers-reduced-motion`).
- `components/ui/{Spinner,Skeleton,InfoTip,LightboxModal}.tsx`: Shared UI primitives.
- `lib/services.ts`: Reads, validates, and groups `app/services.toml`.
- `lib/site.ts`: Reads and validates `app/site.toml`.
- `lib/probe-targets.generated.ts`: Generated Edge-safe allow-list for offline probes.
- `lib/service-status.ts`: Status types, Access redirect detection, and re-exported `OFFLINE_PROBE_TARGETS`.
- `scripts/sync-probe-targets.mjs`: Generates and checks `lib/probe-targets.generated.ts`.
- `scripts/validate.mjs`: Validates TOML schemas, local asset paths, image budgets, SVG XSS safety, and probe sync.
- `scripts/manage.mjs`: Contributor CLI (`list`, `add`, `remove`, `set-offline`/`offline`/`online`, `notice`, `check-live`).
- `tests/*.test.mjs`: Node test suite (`node --test`) for probe sync, validator, and CLI helpers.
- `.github/workflows/ci.yml`: CI workflow running `validate`, `typecheck`, `lint`, `test`, and `build`.
- `.github/ISSUE_TEMPLATE/`, `.github/PULL_REQUEST_TEMPLATE.md`, `CONTRIBUTING.md`: Community contribution templates and guide.
- `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/project.mdc`: Cross-tool pointers referencing this file.
- `public/`: Static assets (`fartcore_datacenter_1.webp`, `gpu-gardener.webp`, `favicon.png`, `logo.webp`, `icons/`).

## UI and Design Language Rules (Mandatory)
All LLM agents MUST strictly enforce these rules on all UI work (components, pages, modals, CSS, copy, and docs) while preserving 100% feature parity, **unless the user explicitly requests something that overrides a specific rule**. When a user explicitly asks for an exception, deviate only on that specific rule and continue following all others.

1. **No colored left borders on containers**: forbid accent `border-l-*` bars on cards, alerts, callouts, headers, and list containers; replace them with plain rounded containers or hairline horizontal dividers (`border-b` / `divide-y`). Keep subtle left indicators strictly for an active selection item inside a list or navigation menu (such as the active TOC item or playing track).
2. **Show, don't tell**: omit explanatory `<p>` captions, helper lines under controls, obvious modal subtitles, and descriptive subtitles under names. Trust clear labels; put genuinely needed help into an instant hover/focus/click tooltip rendered in a portal (`<InfoTip />` or `<Tooltip />` from `components/ui/InfoTip.tsx`) so it is never clipped by overflow containers. Keep empty states, group headers, and toasts brief.
3. **Never nest or stack modals**: forbid modal-over-modal or drawer-over-modal flows. Use a single modal layer (`components/ui/LightboxModal.tsx`), an in-place drill-down view with a Back button, a single stepped flow, or mutually exclusive overlays that hide or close the previous layer first (for example, close a mobile navigation drawer before opening search).
4. **Write plain, direct copy**: rewrite marketing fluff, SaaS cliches ("Get started in minutes", "No manual configuration needed"), filler intro paragraphs, robotic phrasing, and em dashes into short, direct labels and status lines.
5. **Critique, then cut more chrome**: strip double outer bezels, isolated wrapper cards, nested bordered cards inside panels, duplicate links/CTAs, redundant preview boxes, and inline rows of 5+ action buttons. Separate stacked sections inside a panel with hairline horizontal borders (`border-b`) and move secondary row actions into a `...` overflow menu while keeping every action accessible.
6. **Reserve badges for exceptions only**: keep pill badges strictly for rare status signals or warnings (`18+`, `Beta`, `Experimental`, `Recommended`, `Gated`, active detections, or error counts). Convert routine metadata (folders, file sizes, runtimes, formats, categories, "Absent", "On demand", or "Unsorted") into muted inline text separated by `·`.
7. **Prevent layout shift (CLS = 0)**: set explicit `width`/`height` or fixed `aspect-ratio` containers on all images, previews, and tabbed media frames so content never jumps on load or tab switches; apply `tabular-nums` to all live counters, percentages, timers, counts, years, and byte/metric readouts; float transient progress bars as overlays instead of pushing layout down; keep conditional action buttons (such as Cancel) in a steady slot; and never gate above-the-fold hero content behind scroll-reveal opacity or transform animations.
8. **Make full rows and cards clickable**: update list items, table rows, and cards so clicking anywhere triggers the primary action (with `Enter`/`Space` keyboard support and hover/focus feedback), rather than forcing clicks onto tiny inner links or buttons. Stop propagation only on nested checkboxes, selects, or secondary controls, and keep valid HTML/ARIA semantics (never nest `<button>` inside `<button>` or `<a>`, and never put `role="button"` directly on `<li>`; use `<li><div role="button" tabIndex={0}>` or wrap full cards/rows in `<a>`).
9. **Stick to proven app patterns**: replace bespoke interaction widgets with familiar desktop and web conventions (in-place drill-downs, `...` overflow menus, portaled tooltips/modals, segmented controls) instead of native `title=` tooltips or unportaled overlay divs.
10. **Use one loading system**: use only the shared `<Spinner />` (`components/ui/Spinner.tsx`) and `<Skeleton />` (`components/ui/Skeleton.tsx`, sized to match the loaded grid or row geometry and respecting `motion-reduce:animate-none`). Forbid ad-hoc CSS border rings, custom inline spinner SVGs, unicode spinners, and bare `"Loading..."` text where a layout-matched skeleton belongs.

### UI Change Checklist
- Search touched files and docs for `border-l-`, nested modals/z-index stacking, native `title=`, ad-hoc `animate-spin` outside `components/ui/Spinner.tsx`, unicode spinners, bare `"Loading..."` text, un-sized media frames, em dashes, and filler copy.
- Keep shared primitives (`components/ui/{Spinner,Skeleton,InfoTip,LightboxModal}.tsx`) and docs (`AGENTS.md`, `README.md`, `CONTRIBUTING.md`) aligned with any UI changes.
- Before finishing, run `npm run check` (`validate`, `typecheck`, `lint`, `test`, `build`) and confirm zero errors or accessibility warnings.
