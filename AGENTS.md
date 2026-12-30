# AGENTS.md

## Project snapshot
- Next.js 16 App Router site with a single route in `app/page.tsx` and route loading skeleton in `app/loading.tsx`.
- Server-side data loading runs in `app/page.tsx`, calling `getServiceGroups()` from `lib/services.ts` and passing grouped data into `components/HomePageClient.tsx`.
- `app/services.toml` is the single content source for the service directory.

## Essential commands
- Install dependencies: `npm install`
- Start local dev server: `npm run dev`
- Typecheck: `npx tsc --noEmit`
- Lint and accessibility check: `npm run lint`
- Production build: `npm run build`
- Start production server: `npm run start`

## Important gotchas
- Production build uses `next build --webpack` (`package.json`), not Turbopack.
- `lib/services.ts` reads `app/services.toml` via `readFile(join(process.cwd(), "app", "services.toml"), "utf8")` and accepts only valid `http:` or `https:` URLs, skipping malformed entries. Services with `offline = true` render as disabled `Offline` rows until live probes report them online.
- `app/api/service-status/route.ts` runs on the Edge runtime (`runtime = "edge"`) with `Cache-Control: public, s-maxage=60, stale-while-revalidate=120` and probes only the fixed allow-list in `lib/service-status.ts` (never client-supplied URLs).
- Redirects to Cloudflare Access login (`*.cloudflareaccess.com` / `/cdn-cgi/access/login`, such as `swarmui.gpu.garden`) are classified as `"gated"` so services stay marked `Offline` unless optional `CF_ACCESS_CLIENT_ID` and `CF_ACCESS_CLIENT_SECRET` env vars are configured on Cloudflare Pages for automated probing.
- Category ordering follows insertion order in `app/services.toml`. The `other` category renders in the footer rather than the main directory.
- `eslint.config.mjs` enables `eslint-config-next/core-web-vitals` (including `jsx-a11y` and React Hooks rules) and `eslint-config-next/typescript`.
- Service icons include `.ico` and `.svg` assets; render them with `next/image` passing explicit `width`/`height` and `unoptimized`.

## Code organization
- `app/layout.tsx`: root layout, metadata, `Inter` font, dark gradient body styling, and `<GravityGrid />`.
- `app/page.tsx`: async server component loading `app/services.toml` and rendering `HomePageClient`.
- `app/loading.tsx`: route-level loading skeleton built with `<Skeleton />`.
- `app/api/service-status/route.ts`: Edge API endpoint probing relocating services and returning cached `"online"`, `"offline"`, or `"gated"` statuses.
- `app/services.toml`: service catalog consumed by `lib/services.ts`.
- `app/globals.css`: Tailwind v4 import and root dark theme styles.
- `components/HomePageClient.tsx`: landing-page UI (server-move notice, hero, datacenter hardware, service directory with live status detection, usage rules, footer, and lightbox trigger state).
- `components/GravityGrid.tsx`: interactive canvas particle-field background (`-z-10`, respects `prefers-reduced-motion`).
- `components/ui/Spinner.tsx`: shared `<Spinner />` primitive.
- `components/ui/Skeleton.tsx`: shared `<Skeleton />` primitive.
- `components/ui/InfoTip.tsx`: shared portaled `<InfoTip />` and `<Tooltip />` primitives.
- `components/ui/LightboxModal.tsx`: shared portaled `<LightboxModal />` with fixed aspect-ratio frame, `<Skeleton />` + `<Spinner />` loading overlay, Escape/backdrop close, and focus restoration.
- `lib/services.ts`: TOML parsing, HTTP/HTTPS URL validation, optional `offline` flag parsing, and category grouping.
- `lib/service-status.ts`: strict `*.gpu.garden` allow-list and response helpers for `/api/service-status`.
- `eslint.config.mjs`: ESLint 9 flat config.
- `public/`: static assets (`fartcore_datacenter_1.webp`, `gpu-gardener.webp`, `favicon.png`, `logo.webp`, `icons/`).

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
- Keep shared primitives (`components/ui/{Spinner,Skeleton,InfoTip,LightboxModal}.tsx`) and docs (`AGENTS.md`, `README.md`) aligned with any UI changes.
- Before finishing, run `npx tsc --noEmit`, `npm run lint`, and `npm run build` and confirm zero errors or accessibility warnings.
