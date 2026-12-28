# Photo Sheet Maker

A static, client-side web app that composes **one printable page** of your
photo in multiple sizes (passport 3×4, 4×6, 2×3, …), packed in rows.
No backend, no build step, no uploads - every photo is processed locally
in your browser.

**Features**

- Upload by file picker, drag & drop, pasting (Ctrl+V on desktop, or the
  Paste photo button on touch devices, which reads the clipboard
  directly), or camera
  capture (mobile devices open the phone's own camera app, with its
  flash controls; desktop uses an in-app camera view); a generated
  sample photo is included for trying things out. It is a close-up
  portrait on a transparent background, so the background colour
  choice shows around him right away.
- Crop tool: drag to pan, slider/scroll/pinch to zoom, flip, reset (reset
  keeps the chosen ratio), plus a Crop ratio dropdown (Native, Free,
  3:4, 4:3, and every photo size ratio). Freeform lets each edge move on
  its own and shows the current width to height ratio under the dropdown.
  One crop applies to every size on the sheet, including sizes added
  after cropping, and cropping also works before any size exists. Tiles
  fill their size by a centred zoom when the crop ratio differs.
- Background colour dropdown in the Photo section (white, red, blue, or a
  custom colour picked with the colour control or typed as a hex value)
  fills the transparent areas of a photo with that colour in the crop
  editor (behind the photo rectangle only, with the checkerboard kept
  in the frame margins so the photo bounds stay clear), the preview, the
  print output, and both exports. The White paper background toggle in
  the Paper section only changes the surrounding sheet (white, or the
  checkerboard in the preview when off), never the photos themselves.
  The Color mode switch in the Photo section toggles between Color
  and Grayscale with the knob on the active side, and the crop
  preview shows the chosen mode as well. There is no in-app
  background remover. A Background remover link to removebg.net
  opens that site in a new tab, where you can download a cutout PNG
  and then load it here with Choose photo.
- Export button beside Rotate in the Crop section downloads the single
  edited photo as a PNG at full resolution, with the current crop,
  rotation, flip, background colour, and colour mode applied.
- Paper: A4, F4, A5, Letter, Legal, 4R, 5R, or Custom (mm), with margin
  and gap controls, optional thin cut guides, and optional cut lines
  offset by half the gap on all four sides of every photo (including
  the outer sheet edges) so each cut copy keeps that white padding.
- Editable photo sizes (cm) with counters (+/- and number input), plus
  one-click preset buttons (2x3, 3x4, 4x6, 3x5, 4x3) to add sizes back.
- One-click presets - *Passport* (3×4 ×4 + 4×6 ×4), *ID Mix*, *School* -
  plus your own presets saved in `localStorage`. Each saved preset shows
  its sizes in full with Apply, Save, and Delete buttons on the row
  below. Save writes the current photo sizes over that preset, and both
  Save and Delete first ask in a confirmation popup. Your own presets can be
  exported to a JSON file and imported back (for example on another
  device or browser). Importing replaces a saved preset with the same
  name instead of adding a copy.
- Live preview at true aspect ratio/multiple sizes, with a warning when
  copies don't fit the page. Copies pack tallest first, so different
  sizes share a row band, and shorter copies stack in a column inside
  the band when they fit its height, which keeps the stacked height as small as the
  rows allow. Untick "Pack different sizes together" in the Paper
  section for the original arrangement instead, where each size gets
  its own row group. A bracket just outside the left edge of the
  preview sheet spans the used strip height (top margin + stacked
  photos and gaps + bottom margin) with its cm label to the left of the
  line, so a scrap strip at least that tall can be picked and reused
  instead of a fresh sheet. The bracket is preview only and never
  prints.
- Print at exact millimetre size (`@page` = paper size, zero margins),
  download PDF (jsPDF, with a built-in fallback writer), or
  download PNG. The print and sheet raster resolution is chosen in
  the Other section (300 or 600 DPI), and browser printing renders
  its tiles at that resolution from the full photo. The single photo Export button in
  the Crop section always uses the full photo resolution.
- UI in 15 languages (English, Bahasa Indonesia, Bahasa Melayu, Español,
  Français, Deutsch, Português, Italiano, Nederlands, Tiếng Việt, 日本語,
  한국어, 简体中文, हिन्दी, and العربية with right-to-left layout).
  Settings persist in `localStorage`. On mobile the back button
  closes an open controls sheet instead of leaving the app, and the
  loaded photo is restored after a reload or an accidental exit.
- Installable as a PWA with offline support (service worker, app shell cached).

## Run locally

React + TypeScript + Vite app (all processing still client-side):

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # production build into dist/
npm run preview    # serve the build locally
```

## Deploy

### GitHub Pages

`.github/workflows/deploy.yml` builds the app (`npm ci && npm run build`)
and publishes `dist/` on every push to `main`. Just enable it once:
repo **Settings → Pages → Source: GitHub Actions** (not "Deploy from a
branch", which would serve the raw TypeScript source and fail with a
MIME type error on `src/main.tsx`). The site goes live at
`https://<user>.github.io/<repo>/` (`vite.config.ts` uses a relative
base so asset paths work under the project subpath). Note the repo name
is part of the URL path, so the bare `https://<user>.github.io/` root
will not load the app.

### Vercel

1. Push the repo to GitHub, then go to
   [vercel.com/new](https://vercel.com/new) and import it.
2. Framework preset: **Vite** (auto-detected, build `npm run build`,
   output `dist`).
3. Deploy. Every push to the default branch redeploys automatically.

Alternatively with the CLI: `npm i -g vercel && vercel --prod` in this folder.

## Install as an app (PWA)

The deployed site is installable on phones and desktops:

- **Android (Chrome):** open the site, then use the install prompt or the
  browser menu entry for installing the app.
- **iPhone (Safari):** open the site, tap Share, then "Add to Home Screen".

The installed version runs in standalone mode with no browser URL bar, so
the paper gets the full screen height. After a first successful load it
also works offline. Version updates arrive automatically because page
loads always check the network first. The exact `sw.js` is always
revalidated, long-open apps recheck hourly, and the page reloads once
when a new service worker takes control, so an installed app updates on
its next launch without reinstalling. The current version is shown in
the Other section of the sidebar (for example v1.30).

## Printing tips (exact sizes)

- In the print dialog choose the **same paper size** as selected here
  (e.g. A4), scale **100% / "Actual size"** (not "Fit to page"), and
  margins **None**. The app already emits `@page { size: <paper>; margin: 0 }`.
- Millimetre math is exact: CSS `mm` units, PDF `MediaBox` in points
  (mm × 72 / 25.4), and PNG at the chosen export resolution (at 300 DPI,
  mm × 300 / 25.4 px, A4 ⇒ 2480 × 3508 px). The PDF page size is unchanged
  at every resolution. Only the embedded raster resolution changes.
- Cut guides, when enabled, are drawn on the sheet (and in PDF/PNG exports).
- **Android:** the normal print prompt works, but select the **same paper
  size** in the Android print preview as the one chosen here (for example
  A4 or F4). The preview defaults to the printer tray size and shrinks the
  page to fit when they differ, which is what makes photo sizes come out
  wrong. Sizes are also converted to reference pixels at print time to
  avoid a known Android mm-unit miscalculation. Prefer a vendor app such
  as Epson iPrint? Use the **Via app** button, which hands the exact-size
  PDF to the Android share sheet so installed print apps can take it.

## Files

| File | Purpose |
|---|---|
| `index.html` | Vite entry page |
| `src/main.tsx` / `src/App.tsx` | React app (UI, state, crop, export) |
| `src/layout.ts` | Pure layout engine (shared by app and Node tests) |
| `src/i18n.ts` / `src/types.ts` | EN/ID strings and shared types |
| `src/exportUtils.ts` | Download + fallback PDF writer |
| `src/index.css` | UI + preview + print styles |
| `tests/layout.test.js` / `tests/pdf.test.mjs` | Unit tests (packing math, PDF fallback) |
| `tests/e2e.mjs` | Headless-browser end-to-end test |

## Tests

```sh
npm test            # unit tests + tsc/build + e2e
# or individually:
npm run test:unit
node tests/e2e.mjs  # needs a system Edge/Chrome (playwright-core is a devDependency)
```

The e2e test drives a real browser: upload (picker + drag & drop),
paper changes incl. Custom overflow warning, counters, presets
(save/apply/delete), crop zoom, language switch, print-media CSS,
PNG dimensions at 300 DPI, PDF page size (jsPDF *and* the offline
fallback), and mobile viewport - asserting zero console errors.

## Privacy

Photos never leave your device: there are no upload requests and no
network calls with photo data at all. Settings are stored only in your
browser's `localStorage`. The current photo is also saved only in
this browser, in IndexedDB, so a reload or an accidental exit
restores it instead of clearing it. Loading a new photo replaces
the saved one.
