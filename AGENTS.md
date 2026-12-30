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
- `lib/services.ts` reads `app/services.toml` via `readFile(join(process.cwd(), "app", "services.toml"), "utf8")` and accepts only valid `http:` or `https:` URLs, skipping malformed entries.
- Category ordering follows insertion order in `app/services.toml`. The `other` category renders in the footer rather than the main directory.
- `eslint.config.mjs` enables `eslint-config-next/core-web-vitals` (including `jsx-a11y` and React Hooks rules) and `eslint-config-next/typescript`.
- Service icons include `.ico` and `.svg` assets; render them with `next/image` passing explicit `width`/`height` and `unoptimized`.

## Code organization
- `app/layout.tsx`: root layout, metadata, `Inter` font, dark gradient body styling, and `<GravityGrid />`.
- `app/page.tsx`: async server component loading `app/services.toml` and rendering `HomePageClient`.
- `app/loading.tsx`: route-level loading skeleton built with `<Skeleton />`.
- `app/services.toml`: service catalog consumed by `lib/services.ts`.
- `app/globals.css`: Tailwind v4 import and root dark theme styles.
- `components/HomePageClient.tsx`: landing-page UI (hero, datacenter hardware, service directory, usage rules, footer, and lightbox trigger state).
- `components/GravityGrid.tsx`: interactive canvas particle-field background (`-z-10`, respects `prefers-reduced-motion`).
- `components/ui/Spinner.tsx`: shared `<Spinner />` primitive.
- `components/ui/Skeleton.tsx`: shared `<Skeleton />` primitive.
- `components/ui/InfoTip.tsx`: shared portaled `<InfoTip />` and `<Tooltip />` primitives.
- `components/ui/LightboxModal.tsx`: shared portaled `<LightboxModal />` with fixed aspect-ratio frame, `<Skeleton />` + `<Spinner />` loading overlay, Escape/backdrop close, and focus restoration.
- `lib/services.ts`: TOML parsing, HTTP/HTTPS URL validation, and category grouping.
- `eslint.config.mjs`: ESLint 9 flat config.
- `public/`: static assets (`fartcore_datacenter_1.webp`, `gpu-gardener.webp`, `favicon.png`, `logo.webp`, `icons/`).

## UI and Design Language Rules
1. **No colored left borders on containers**: never add accent `border-l-*` bars on cards, alerts, callouts, headers, or list containers; use hairline horizontal dividers (`border-b` / `divide-y`). Reserve subtle left indicators strictly for an active item in a nav/list.
2. **Show, don't tell**: avoid explanatory `<p>` captions, helper text under controls, and obvious subtitles. Move supplemental help into portaled `<InfoTip />` or `<Tooltip />` (`components/ui/InfoTip.tsx`).
3. **Never nest or stack modals**: use a single modal layer (`components/ui/LightboxModal.tsx`), in-place drill-downs, or mutually exclusive overlays.
4. **Write plain, direct copy**: avoid filler copy, SaaS cliches, and em dashes.
5. **Cut excess chrome**: avoid double outer bezels, isolated wrapper cards, nested cards inside panels, and redundant previews. Separate stacked bands inside a panel with hairline horizontal borders.
6. **Reserve pill badges for exceptions only**: keep pill badges for rare warnings or status signals. Render routine metadata inline in muted text separated by `·`.
7. **Prevent layout shift (CLS = 0)**: size all media/preview frames with explicit `width`/`height` or fixed `aspect-ratio`, apply `tabular-nums` to numbers/counts/years, and keep conditional buttons in steady slots.
8. **Make full rows and cards clickable**: make list rows full clickable `<a>` or `<div role="button" tabIndex={0}>` targets with keyboard focus styles; never nest `<button>` inside `<button>` or put `role="button"` directly on `<li>`.
9. **Stick to proven app patterns**: use portaled tooltips (`components/ui/InfoTip.tsx`) and portaled modals (`components/ui/LightboxModal.tsx`) instead of native `title=` tooltips or ad-hoc overlay divs.
10. **Use one loading system**: use only `components/ui/Spinner.tsx` and `components/ui/Skeleton.tsx` (respecting `motion-reduce:animate-none`); never add ad-hoc inline spinners, unicode spinners, or bare `"Loading..."` text.
