# AGENTS.md - read this first in every new session

Instructions for any AI coding agent or human contributor working on Photo Sheet Maker.
When a new session starts, read in this order: this file, the latest entries in
`TODO.md`, the top updates in `NOTES.md`, `README.md`, and `git log --oneline -10`.
The current phase number and version are in `git log`, `src/version.ts`, and the
last Phase section of `TODO.md`. Confirm them with `git status` (tree should be
clean) before starting work. Never guess the phase number.

## Non-negotiable workflow: phases and versioning

- Work in numbered phases. One phase per commit, and push after every phase to
  `origin main`. Never batch two phases into one commit. Never push a commit that
  is not a phase commit.
- The next phase number is the highest existing phase number plus one.
- Commit message format: `Phase N: short summary` with a body saying what changed,
  why, and the test result. Example subjects already in history follow this shape.
- **Every phase bumps the version.** The sub-version equals the phase number.
  Update all three places in the same commit:
  1. `src/version.ts`: `APP_VERSION = '1.N'` and the comment "(Phase N shows v1.N)".
  2. `package.json`: `"version": "1.N.0"`.
  3. `tests/e2e.mjs`: the version-label assertion expecting `v1.N`.
- Every phase updates `TODO.md`: add a `## Phase N` section at the end with a
  checklist, and tick items only when they are done and tested.
- Every phase updates `NOTES.md`: add a `## Update - Phase N` section near the top
  recording decisions, reasons, what was verified, bugs found, and limitations.
- Update `README.md` in the same phase whenever user-facing behaviour or deploy
  steps change.
- Test before every push: run `npm test` (unit tests, typecheck, production build,
  and the Playwright e2e suite). Fix any failure before pushing. For visual UI
  changes, also capture desktop and mobile screenshots headlessly and inspect them.
- Do not stop mid-phase. If something is blocked, record it in `TODO.md` with the
  reason instead of silently dropping it.

## Writing style rules (from the user)

- Do not use em dashes or semicolons in UI copy, documentation prose, commit
  bodies, or final chat answers. Code syntax that requires them is exempt.
- No emoji anywhere in the UI. Use inline SVG icons from `src/icons.tsx`.
- Do not add screenshots to the README. They were deliberately removed.
- Prefer short plain wording in labels. Examples already adopted: "Gap (mm)",
  "Photo size", a save button that just says "Save", "App" for the share button.

## Project facts

- Stack: React 19 + TypeScript + Vite, static site only. No backend, no build
  output committed (`dist/` is gitignored). All photo processing is local in the
  browser. Photos are never uploaded. Since Phase 70 the current photo is
  also saved in IndexedDB on the device only, so a reload or accidental
  exit restores it. Settings persist in `localStorage` under key
  `photoSheetMaker.v1`, typed in `src/types.ts`.
- Commands: `npm run dev` (5173), `npm run build` (tsc + vite build), `npm run preview`
  (4173), `npm test` (everything), `npm run test:unit`, `npm run test:e2e`.
- Layout of the code:
  - `src/App.tsx` - the whole app UI, state, crop editor, exports, i18n wiring.
  - `src/layout.ts` - pure packing engine, no DOM. Unit-tested directly by Node.
  - `src/i18n.ts` - base strings for English and Indonesian.
  - `src/i18n-extra.ts` - the other 13 languages (15 total).
  - `src/types.ts` - shared types including `Settings` and `CropState`.
  - `src/exportUtils.ts` - download helper and the fallback PDF writer.
  - `src/icons.tsx` - inline SVG icon components.
  - `src/version.ts` - display version. Bump it every phase (see above).
  - `src/index.css` - all styling, including print rules. Warm retro design:
    cream paper, brown ink, terracotta and mustard, serif headings, solid
    section rules, hard offset shadows. Keep that look. No glossy defaults.
  - `public/manifest.webmanifest`, `public/sw.js`, `public/icons/` - PWA assets.

## Key invariants - do not break these

- Physical sizes must print exactly at 100% scale. The layout engine works in
  millimetres, grouped by size with one size per row group and wrapping inside
  the group. Margins and gaps are subtracted before packing. The e2e and unit
  suites verify overflow warnings and exact fit boundaries. Keep them green.
- Conversions are exact: CSS mm at 96 px per inch, PDF MediaBox in points
  (mm x 72 / 25.4), PNG at 300 DPI (mm x 300 / 25.4 px, A4 is 2480 x 3508).
- Print path: `@page` size is emitted in reference px (Phase 29), dimensions are
  converted mm-to-px on `beforeprint` and restored on `afterprint`, and print
  media forces plain block flow so screen centering cannot offset the sheet
  (Phase 31). Overflow copies are flagged in preview and excluded from print
  and both exports.
- Android printing: the original browser print prompt is used, and the user must
  pick the same paper size in the Android preview or it shrinks to fit. The
  "App" button shares the exact-size PDF through the Web Share file API so vendor
  print apps such as Epson iPrint can take it. It is mobile-only.
- Crop model (Phases 39 and 42 to 46): one shared crop box mirrored to every
  photo size, stored as centre, width fraction, and ratio mode over the
  rotated and flipped photo. The Crop ratio dropdown lists Native, Free,
  3:4, 4:3, and each photo size ratio. Tiles cover-fit the box centred, so a
  mismatched ratio crops the symmetric overflow with no gaps and no
  distortion, and matching ratios fill the tile exactly. Zoom slider and
  pinch scale every size box by the same ratio. Rotation and flip are
  global. The editor is a fixed 4:3 frame with protruding pill and corner
  handles, the photo display never changes size while cropping, and the
  surrounding area is dimmed with masks clipped inside the editor window
  only, with the dimming masks clipped to the displayed photo rectangle so
  the frame margins are never darkened.
- Camera: on mobile Take Photo delegates to the system camera app through the
  capture file input, which owns flash, HDR, and focus. Web pages cannot control
  that flash. The in-app `getUserMedia` camera remains for desktop, with a flash
  button rendered only when the track reports torch support.

## UI structure rules

- Desktop is an app shell: header-free, a resizable sidebar (260 to 560 px,
  persisted, keyboard draggable) that scrolls independently, and a fixed preview
  workspace that fits the whole sheet. Crop controls sit above the preview on
  mobile and below the zoom slider on desktop.
- Mobile has a fixed bottom navbar with four items (Photo, Paper, Sizes, Other).
  Tapping an item opens a bottom sheet showing only that group: Photo shows the
  upload and crop cards, Sizes shows the size and preset cards, Other shows
  language, the on-device note, the GitHub link, and the version. Tapping the
  active item again closes the sheet. The sheet sits above the navbar (fixed
  navbar height, safe-area padding capped at 10 px - see Phase 25) and the paper
  workspace fills all remaining height above it.
- Mobile toolbar: details row on top, then a full-width zoom row, then a
  full-width Print/PDF/PNG/App row. The zoom percentage wording stays visible.
  The PNG button drops its "300 DPI" wording on mobile only.
- Mobile Photo section is buttons only (Choose, Take, Sample). No drag hints.
- Preview zoom works by toolbar buttons, mouse wheel with ctrl for trackpad
  pinch, and two-finger touchscreen pinch around the focal point.

## Internationalisation rules

- Every new string key must be added to English and Indonesian in `src/i18n.ts`
  AND to all 13 languages in `src/i18n-extra.ts` in the same phase. Run
  `node tests/i18n.test.mjs`: it fails if any language misses a key, leaves one
  empty, or changes a `{placeholder}`. Arabic switches the document to RTL.
- Language list lives in `LANGUAGES` in `src/i18n.ts`. Settings store one of those
  codes. Old saved settings missing new fields must keep loading (normalizers in
  `App.tsx` handle this, see `normalizeCrop`).

## PWA and deployment rules

- PWA: manifest with standalone display, icons from `public/icon.svg`, and a
  service worker that is network-first for navigations and
  stale-while-revalidate for assets. Registration uses `updateViaCache: 'none'`,
  rechecks hourly, and reloads once when a new worker takes control. When
  `public/sw.js` itself changes, bump `CACHE_VERSION` in it.
- GitHub Pages must use the GitHub Actions workflow (`.github/workflows/deploy.yml`),
  never legacy branch deployment. Legacy deployment serves the raw TypeScript
  source and breaks with a MIME error on `src/main.tsx`. Verify with
  `gh api repos/VictoSN/Photo-Sheet-Maker/pages` that `build_type` is `workflow`.
  Live URL: https://victosn.github.io/Photo-Sheet-Maker/
- Vercel uses the Vite preset with no extra configuration.
- If the live site misbehaves, check the Pages build type and the latest workflow
  run before changing app code.

## Testing rules

- `npm run test:unit` runs `tests/layout.test.js` (imports `src/layout.ts`
  directly through Node type stripping), `tests/pdf.test.mjs` (fallback PDF
  writer), and `tests/i18n.test.mjs` (language coverage).
- `tests/e2e.mjs` serves the production build with `vite preview` on port 4173
  and drives system Edge or Chrome through playwright-core, including fake media
  devices for the camera tests. It asserts zero console errors. Downloads and
  screenshots go to `tests/_downloads/` (gitignored). Temporary screenshot
  scripts (`tests/_shot.mjs` style) must be deleted before committing.
- New features need new e2e assertions. Bug fixes need a regression assertion
  that would have caught the bug (see the print-origin and navbar-height checks).
