# AGENTS.md

## Project snapshot
- Next.js App Router site with a single route in `app/page.tsx`.
- Server-side data loading happens in `app/page.tsx`, which calls `getServiceGroups()` from `lib/services.ts` and passes grouped data into the client component in `components/HomePageClient.tsx`.
- `app/services.toml` is the content source for the service directory shown on the homepage. There is no `services.txt`; the running code reads only the TOML file in `app/`.
- Service icon paths live in `app/services.toml` (`icon` and `hoverIcon`), not in hardcoded maps in the component.

## Essential commands
- Install dependencies: `npm install`
- Start local dev server: `npm run dev`
- Production build: `npm run build`
- Start production server: `npm run start`
- Lint: `npm run lint`

Run build only when asked, you can suggest to run it.

## Important gotchas
- Build uses `next build --webpack` (`package.json`), so do not assume the default Turbopack production pipeline.
- There is no test suite or typecheck script configured.
- `package.json` defines `npm run clean` as `next clean`. Keep this only if you verify the command still exists in the installed Next.js version before relying on it.
- `lib/services.ts` reads `app/services.toml` via `readFile(join(process.cwd(), "app", "services.toml"), "utf8")`. Changes to service listings belong in that TOML file, not in the React component.
- `getServiceGroups()` silently skips malformed TOML entries and returns an empty array if `services` is missing or not an array. UI changes that depend on the list should account for the empty-state possibility.
- Category ordering on the page currently follows insertion order from `app/services.toml` because grouping is built with a `Map` and then converted directly to arrays. Reordering entries in TOML changes rendered section order.
- `app/layout.tsx` sets `viewport.themeColor = "#f73533"`, which Discord uses as the link embed accent color.
- The previous `components/GravityGrid.tsx` particle-dot background was removed; there is no canvas background component now.

## Code organization
- `app/layout.tsx`: root layout, global metadata, viewport theme color, font setup, and body background styling.
- `app/page.tsx`: async server component that loads service data and renders the homepage client component.
- `app/services.toml`: service catalog consumed by the homepage loader.
- `components/HomePageClient.tsx`: primary UI for the landing page, including hero, server move notice, service listings, rules, footer, and image lightbox.
- `lib/services.ts`: TOML parsing, validation, and grouping logic for services.
- `app/globals.css`: very small global stylesheet; Tailwind is brought in via `@import "tailwindcss"` and the body radial-gradient background is defined here.
- `public/`: static assets referenced directly by path, including `public/icons/`.

## Architecture and control flow
1. Request hits the App Router page in `app/page.tsx`.
2. The page runs on the server and awaits `getServiceGroups()`.
3. `getServiceGroups()` reads and parses `app/services.toml` with `smol-toml`, validates and normalizes each entry with `parseServiceLink()` into plain objects (so they can be serialized to the Client Component), and groups valid services by `category`.
4. The grouped data is passed as props to `HomePageClient`.
5. `HomePageClient` handles presentation and local UI state (`lightboxImage`, `hoveredService`), while service content, icons, and disabled state stay data-driven from TOML.

## Observed style and conventions
- TypeScript is strict (`tsconfig.json` has `strict: true`) and uses `moduleResolution: "bundler"` with `noEmit`.
- Imports in the current files use relative paths (`../components/HomePageClient`, `../lib/services`) rather than path aliases.
- Components and types use explicit exported types (`ServiceLink`, `ServiceGroup`, prop types) instead of loose objects.
- Styling is utility-first with Tailwind classes inline in JSX; custom reusable styling is limited to local constants such as `cardClass` in `components/HomePageClient.tsx`.
- The client/server split matters: interactive state lives in `components/HomePageClient.tsx` behind a top-level `"use client"`, while file-system access stays in server code.
- `next/image` is used for the datacenter photo, lightbox image, and footer favicon. Service icons use plain `<img>` tags.
- The hero title has a small responsive leaf button overlaid on the leading `W`; its offsets are breakpoint-tuned so it tucks against the `W` across screen sizes.

## Tailwind and CSS notes
- Tailwind v4 is wired through PostCSS in `postcss.config.mjs` using `@tailwindcss/postcss`.
- Global CSS is intentionally minimal; most visual work is done directly in component class strings.
- `app/globals.css` applies the dark base color and radial-gradient background on the `<body>`, while `app/layout.tsx` sets the shared body classes.

## Content/data patterns
- A valid service entry in `app/services.toml` must have `category`, `name`, and `href` as strings. Optional fields are `description`, `icon`, `hoverIcon`, and `disabled` (boolean).
- `icon` is the service button icon path; `hoverIcon` replaces it on hover (used by SwarmUI).
- `disabled = true` renders the service as a greyed-out, non-interactive pill (`<span>`, `aria-disabled`) with no link or hover translation. Disabled services are still included in their category in the order they appear in TOML.
- Service links are rendered with `title={service.description}`, so descriptions surface as hover text rather than visible copy.
- The homepage still includes hard-coded rule cards, hardware rows, the hero CTAs, the disabled Open SwarmUI button, and the server move notice inside `HomePageClient.tsx`; only the service listing is data-driven today.

## Testing and validation
- For data-file edits, run `npm run build` if the change could affect server-side parsing or rendering, since there are no automated tests covering `app/services.toml` parsing.
- No test suite, CI workflow, or editor rule files are present in the current repository tree.
