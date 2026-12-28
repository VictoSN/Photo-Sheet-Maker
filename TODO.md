# Photo Sheet Maker - TODO

## Core
- [x] Upload photo via file picker
- [x] Drag & drop upload
- [x] Camera capture input (mobile, `capture="environment"`)
- [x] Crop tool: per-size aspect-locked crop box, zoom (slider/wheel/pinch), pan (drag), reset, flip
- [x] Compose one printable page of the photo in multiple sizes, packed in rows
- [x] Sample photo generator (for users/tests without a file handy)

## Paper
- [x] Presets: A4 210×297, F4 215×330, A5 148×210, Letter 216×279, Legal 216×356, 4R 102×152, 5R 127×178 mm
- [x] Custom paper (w × h mm inputs)
- [x] Margin (mm) and gap (mm) inputs
- [x] Optional thin cut guides toggle (preview + exports)

## Photo sizes & layout engine
- [x] Presets 2×3, 3×4, 4×6, 3×5, 2×1 cm, all editable (cm inputs)
- [x] "Custom size" add button; remove-size button
- [x] Per-size counter (+/− buttons + number input, clamped 0-99)
- [x] Layout: tallest copies first, mixed sizes share one row band, wrap when the next copy exceeds the usable width (Phase 52)
- [x] Warning when items don't fit on the page (and when a single photo is wider than the usable width)

## Presets (localStorage)
- [x] Built-ins: "Passport" (3×4 ×4 + 4×6 ×4), "ID Mix" (2×3 ×6 + 3×4 ×4 + 4×6 ×2), "Mini" (2×1 ×8)
- [x] Applying a preset sets all counters (others to 0)
- [x] Save own preset (name + current sizes/counters) and delete own presets, persisted in localStorage

## Preview & output
- [x] Live preview at true aspect ratio (CSS mm units, scaled to fit container)
- [x] Print: print CSS with exact mm sizing, @page size = paper, no browser margins
- [x] Download PDF (jsPDF via CDN, exact mm page, with built-in fallback PDF writer if CDN unreachable)
- [x] Download PNG at 300 DPI
- [x] Optional white-background replacement toggle (transparent/auto-cropped areas composited on white)

## UX / platform
- [x] Mobile-responsive layout
- [x] All processing local; photos never uploaded (no network calls with photo data)
- [x] Persist last settings (paper, margin, gap, sizes, counters, guides, white bg, language, crop, user presets) in localStorage
- [x] Language support: English + Bahasa Indonesia (selector persisted)

## Deliverables
- [x] `index.html`, `style.css`, `app.js` (+ `layout.js` pure engine, loaded as classic script so it works from file:// and Node tests)
- [x] `README.md` with GitHub Pages + Vercel deploy steps
- [x] `NOTES.md` with autonomous decisions and status summary

## Testing
- [x] Unit test layout engine (Node): row wrapping, mixed sizes sharing rows, margins/gaps exact, no overflow past usable area, warning flags - for A4, F4, Custom, plus 4R/gap-0/margin-0 edge cases
- [x] Verify mm→px conversion exact at 300 DPI (25.4 mm/in ⇒ 11.811023622 px/mm)
- [x] Headless browser (Playwright if available): upload sample image, change paper, change counters, apply preset, save/delete user preset, switch language, crop zoom/pan, export PDF/PNG, print CSS present, zero console errors
- [x] Final full test pass; update README/TODO/NOTES

## Phase 1 - TypeScript + React migration
- [x] Rewrite as React + TypeScript + Vite (`src/*.tsx/ts`, typed layout engine, i18n, types)
- [x] jsPDF as npm dependency (fallback writer kept + unit-tested); GitHub Pages Actions deploy; Vercel Vite preset
- [x] Tests against the built React app (unit + e2e via vite preview), tsc clean

## Phase 2 - Retro warm redesign
- [x] Warm retro visual redesign (cream/terracotta/mustard, serif headings, hand-made photo-shop feel, not glossy/AI-like)
- [x] Visual check (desktop + mobile screenshots inspected)

## Phase 3 - Fixed paper workspace + scrolling sidebar
- [x] Sidebar scrolls independently; paper stays fixed in viewport (desktop app-like shell, cf. reference screenshot)
- [x] Mobile fallback keeps normal flow; print output unchanged
- [x] E2E asserts sidebar scrolls while page/paper position is unchanged (44 checks green)

## Phase 4 - Header removal, landscape paper, zoom, resizable sidebar
- [x] Remove the Photo Sheet Maker header; language selector moved to the bottom of the sidebar
- [x] Portrait/landscape paper orientation (custom sizes swap too, exports and print follow)
- [x] Preview zoom controls (− / % / + / Fit) in the toolbar
- [x] Draggable sidebar resize handle (keyboard arrows too, width persisted)
- [x] E2E covers header absence, landscape swap, sidebar drag, zoom (51 checks green)

## Phase 5 - Icons, solid rules, wording polish
- [x] Replace all emoji with inline SVG icons (`src/icons.tsx`)
- [x] Solid lines for borders between sections (headings and sidebar cards)
- [x] Shorten gap wording (drop "between photos" / "antar foto")
- [x] No em dashes or semicolons in UI copy and doc prose
- [x] E2E asserts SVG icons present, no emoji in toolbar, solid rule, short gap label (56 checks green)

## Phase 6 - Preset size add buttons
- [x] One-click preset buttons (2x3, 3x4, 4x6, 3x5, 2x1 cm) in the photo sizes section to restore removed sizes
- [x] Clicking a preset that already exists adds one copy instead of duplicating the row
- [x] E2E covers remove then re-add via preset button, and copy increment for existing sizes

## Phase 7 - Many languages
- [x] Add 13 more languages (15 total) with full translations of every UI string
- [x] Arabic switches the document to RTL layout
- [x] Unit test asserts every language covers every key with placeholders intact
- [x] E2E covers Arabic RTL and Japanese switching

## Phase 8 - Pinch zoom on the paper
- [x] Two-pointer touchscreen pinch zooms the paper preview around the pinch point
- [x] Trackpad pinch works through ctrl+wheel handling on the paper workspace
- [x] E2E covers ctrl+wheel zoom and a synthetic two-pointer pinch (64 checks green)

## Phase 9 - Mobile bottom navbar with controls sheet
- [x] Fixed bottom navbar on mobile (Photo, Crop, Paper, Sizes, Presets) with SVG icons
- [x] Tapping a nav item opens the controls as a bottom sheet scrolled to that section
- [x] Paper stays visible above the sheet while controls are open, backdrop tap closes it
- [x] E2E covers nav visibility, sheet open and section scroll, paper visible above sheet, backdrop close (68 checks green)

## Phase 10 - README screenshots
- [x] Capture desktop screenshot with a loaded photo
- [x] Capture mobile screenshots (closed sheet with bottom navbar, and sheet open)
- [x] Add the screenshots as the last section of the README

## Phase 11 - Copy and spacing polish
- [x] Section title underlines are only as wide as the title text
- [x] Save button now just says Save in every language
- [x] Photo sizes heading no longer mentions cm, and the custom size button has vertical gap above it
- [x] Mobile toolbar is more compact and the PNG button drops the 300 DPI wording on mobile
- [x] Smaller gap under the workspace so the paper area can be taller
- [x] E2E covers underline width, short labels, mobile PNG wording, and compact zoom buttons (73 checks green)

## Phase 12 - More presets
- [x] Add common-size presets (School 3x4 x6, Wallet 2x3 x8, 4R 4x6 x6) in all 15 languages
- [x] Add three full-page presets calculated for A4 (3x4 x36, 4x6 x16, mixed ID x36)
- [x] E2E covers Wallet and both full-page presets filling A4 with no warning (76 checks green)

## Phase 13 - Mobile sheet sections, Other section, GitHub link
- [x] Bottom navbar now has four items (Photo, Paper, Sizes, Other) and the sheet shows only the tapped group
- [x] Photo and Crop share the Photo section, Sizes and Presets share the Sizes section
- [x] Other section holds the language selector, the on-device note, and the GitHub link (page footer removed)
- [x] Sheet sits above the navbar so nothing is covered, button rows scroll horizontally on mobile, crop slider goes full width with buttons below it
- [x] E2E covers section filtering, language visibility, GitHub link, and flip button bounds (82 checks green)

## Phase 14 - Remove README screenshots
- [x] Remove the screenshots section from the README (back to ending at Privacy)
- [x] Delete the screenshot image files from the repo

## Phase 15 - Tab title and GitHub Pages hardening
- [x] Remove the em dash from the browser tab title (localized app name only)
- [x] Use a relative entry script path so asset resolution stays under the Pages subpath
- [x] Diagnose the reported Pages MIME error and document the correct Pages source and full repo URL in the README
- [x] E2E asserts the tab title contains no em dash
- [x] Live Pages build type switched from legacy branch to workflow via the API, redeployed, and verified asset MIME type

## Phase 16 - Mobile sheet header removal and navbar toggle
- [x] Remove the Controls header row from the mobile sheet
- [x] Close button is a small round button merged into the top corner of the first section card
- [x] Tapping the active navbar item again closes the sheet, tapping a different item switches section
- [x] E2E covers header absence, toggle close, and reopen (86 checks green)

## Phase 20 - Mobile toolbar details row plus buttons row
- [x] Mobile toolbar puts the summary details on their own first row
- [x] Zoom, Fit, Print, PDF, and PNG buttons share a second row below it that scrolls sideways when narrow
- [x] Zoom percentage wording stays visible at the start of the buttons row
- [x] E2E covers details above buttons, same-row buttons, and horizontal scroll (91 checks green)

## Phase 21 - Bigger mobile navbar
- [x] Navbar icons grow from 20 px to 24 px and labels from 0.68rem to 0.8rem
- [x] Labels cannot overflow their buttons (single line with ellipsis guard and zero min-width)
- [x] E2E covers computed font size, icon size, and no horizontal overflow (92 checks green)

## Phase 23 - Mobile URL bar minimize
- [x] Nudge the page down 1px shortly after load on mobile so the browser URL bar minimizes
- [x] Add viewport-fit cover so safe-area padding works with the minimized bar and notches
- [x] E2E covers the post-load scroll nudge and viewport-fit on a mobile reload (94 checks green)

## Phase 22 - Mobile toolbar full-width rows
- [x] Print, PDF, and PNG get their own row on mobile
- [x] Zoom row stretches full width (minus, percentage, plus, Fit as equal segments)
- [x] Print row stretches full width with three equal buttons
- [x] E2E covers row order and full-width edges for both button rows

## Phase 17 - One-row mobile toolbar and GitHub link style
- [x] Mobile toolbar is a single row (summary, zoom percentage wording kept visible, Fit, Print, PDF, PNG) that scrolls sideways instead of wrapping
- [x] GitHub link uses the surrounding text color with only an underline, and the icon gap is tightened
- [x] E2E covers one-row scrollable toolbar, visible zoom wording, and link color plus underline (89 checks green)

## Phase 18 - Mobile paper fills remaining height
- [x] Mobile layout is a full-height column so the paper workspace takes all remaining vertical space above the navbar
- [x] Whole sheet is fitted by width and height on mobile too, centred in the workspace
- [x] Screenshot checked: only a small gap sits between the workspace and the navbar, no major blank band
- [x] E2E covers workspace fill height, gap to navbar, and sheet fitted inside workspace (91 checks green)

## Phase 24 - PWA support
- [x] Add web app manifest (standalone display, warm theme colors, 192 and 512 icons)
- [x] Generate PNG icons (180, 192, 512) from the source SVG
- [x] Add service worker (network-first navigations, stale-while-revalidate assets, offline fallback) registered in production builds only
- [x] Document install steps for Android and iPhone in the README
- [x] E2E covers service worker registration and manifest contents (96 checks green)

## Phase 30 - PWA auto-update and version number
- [x] Explain and strengthen update flow (updateViaCache none, hourly registration.update, reload once on controller change when an older worker controlled the page)
- [x] Show the phase-based version (v1.30) in the Other section and bump package version to match
- [x] E2E covers the version label in Other

## Phase 31 - Print placement at the page corner
- [x] Force plain block flow inside print media so screen centering rules cannot offset the sheet
- [x] E2E covers sheet origin at mobile print widths (104 checks green)

## Phase 32 - Via app mobile only, shorter label
- [x] Hide the Via app button on desktop widths where file sharing to print apps is not useful
- [x] Shorten its label to just App (with per-language equivalents) in all 15 languages
- [x] E2E covers desktop hiding and the mobile share flow still working (105 checks green)

## Phase 33 - Mobile Photo simplification and crop controls on top
- [x] Mobile Photo section shows only Choose, Take, and Sample buttons with the drag hint and icon hidden
- [x] Mobile crop controls (zoom slider, Reset, Flip) move above the crop preview
- [x] E2E covers hidden drag hint and controls above preview positioning (106 checks green)

## Phase 34 - Global crop with edge cropping and rotate
- [x] Replace per-size crops with one shared crop (zoom, pan, flip, rotation, edge insets) so adjustments apply to every photo size
- [x] Add draggable edge handles on all four sides of the crop preview to trim left, right, top, and bottom
- [x] Add a Rotate button cycling 0, 90, 180, and 270 degrees, kept alongside Zoom, Reset, and Flip
- [x] E2E covers rotate changing every tile and edge drag changing the shared crop (108 checks green)

## Phase 35 - Desktop crop buttons below slider, dropzone semantics
- [x] Desktop crop controls stack with the zoom slider on its own full-width row and Reset, Flip, Rotate below it
- [x] Remove button role and click handling from the dropzone container so tapping a button no longer outlines the whole group
- [x] E2E covers buttons below slider positioning (109 checks green), version bumped to v1.35

## Phase 36 - In-app camera capture
- [x] Take Photo opens a real fullscreen camera view (rear camera preferred) with Cancel and Capture controls instead of delegating to the file picker
- [x] Captured frames load through the same image pipeline as uploads, with the capture file input kept only as a fallback when no camera is available
- [x] E2E covers live video opening and capture with the fake media device (111 checks green), version bumped to v1.36

## Phase 37 - Fixed crop frame with protruding handles, header stacking
- [x] Crop editor becomes a fixed 4:3 frame that never changes size while cropping, with protruding pill and corner handles to hold and drag
- [x] Handle drags measure against the displayed photo size inside the fixed frame
- [x] Sheet header stacks above crop handles on mobile (header z-index above handle z-index)
- [x] E2E covers fixed frame aspect during edge drag and header stacking (113 checks green), version bumped to v1.37

## Phase 39 - Exact modern crop box per size
- [x] Replace cover-fit output with an exact crop box per size whose content is precisely what prints for that size
- [x] Crop box moves by dragging its interior and resizes from protruding edge and corner handles, aspect locked to the selected size
- [x] Zoom slider and pinch scale every size box proportionally, with rotation and flip kept global
- [x] E2E covers rotate across sizes, edge drag, interior box drag, and fixed frame aspect (116 checks green), version bumped to v1.39

## Phase 38 - Camera switch and flash
- [x] Add a switch-camera button that restarts the feed on the front or rear camera
- [x] Add a flash toggle using the device torch when the camera track supports it, disabled otherwise
- [x] E2E covers switch restart and flash button state with the fake media device (115 checks green), version bumped to v1.38

## Phase 40 - Mobile Take Photo uses the system camera app
- [x] On mobile (narrow/coarse-pointer/Android-iOS) Take Photo opens the capture file input, delegating to the phone camera app with its own flash/HDR/focus controls instead of the in-app camera, whose torch constraint is unsupported on many phones (notably iOS Safari)
- [x] Desktop keeps the in-app camera; its flash button is now hidden entirely when the track has no torch instead of showing a dead disabled button
- [x] E2E covers mobile delegation and the native result loading as the photo (118 checks green), version bumped to v1.40

## Phase 41 - AGENTS.md session rules file
- [x] Add AGENTS.md at the repo root stating the phase workflow, the version bump rule, testing rules, i18n rules, PWA and Pages deployment rules, and the key product invariants
- [x] Version bumped to v1.41 in version.ts, package.json, and the e2e version assertion

## Phase 42 - Crop ratio modes 3:4, 4:3, and freeform
- [x] Add a crop ratio selector (Size, 3:4, 4:3, Free) stored per photo size, with the new strings in all 15 languages
- [x] Locked ratios resize with the locked aspect, freeform edges and corners move independently, and tiles letterbox a mismatched ratio instead of stretching the photo
- [x] Fix crop handle drags following the wrong pointer position when the crop card sits below the top of the window (client coordinates now offset by the viewport origin)
- [x] E2E covers the 4:3 and 3:4 box aspects, freeform top and left handle independence, and switching back to Size, version bumped to v1.42

## Phase 43 - Crop ratio as one dropdown, not a second button row
- [x] Replace the Phase 42 ratio chip row with a single labelled Crop ratio select (Size with the current size label, 3:4, 4:3, Free) so the size chips are the only button row and two buttons can never look selected at once
- [x] E2E covers the single select with no ratio buttons and the 4:3, 3:4, free, and size geometry through it, version bumped to v1.43

## Phase 44 - One crop ratio dropdown with every ratio, no size buttons
- [x] Remove the crop size chip buttons. The Crop ratio dropdown lists Free and Native first, then 3:4, 4:3, and each photo size ratio (2:3, 3:5, 2:1 from the default sizes)
- [x] Make the crop one shared box mirrored to every size on drag, pinch, zoom, and ratio change, so a single crop applies to the whole sheet. Ratios can be picked before a photo is loaded and they stick
- [x] Fix the dropdown being disabled until a photo was loaded, which made it look unclickable
- [x] E2E covers option order, no crop chips, the 2:3 size ratio, Native locking to the photo aspect, and freeform geometry, version bumped to v1.44

## Phase 45 - Native default ratio, reset keeps ratio, smoother crop dragging
- [x] Make Native the default crop ratio and list it above Free in the dropdown
- [x] Reset keeps the ratio chosen before the press instead of falling back to the first size ratio
- [x] Freeze tile preview regeneration during crop drags, pinch, and zoom slider drags so pointer moves stay smooth, refreshing once on release
- [x] E2E covers the Native default, the new option order, and reset preserving 4:3, version bumped to v1.45

## Phase 46 - Cover-fit tiles and a 4x3 preset size button
- [x] Tiles cover-fit the crop box centred instead of letterboxing, so printing a 3:5 crop in a 3x4 tile zooms the middle to fill the tile with no gaps and no distortion
- [x] Add a 4x3 button to the Add a preset size buttons in the Photo size section
- [x] E2E samples tile pixels to prove a mismatched ratio fills portrait tiles edge to edge, and covers the 4x3 preset button, version bumped to v1.46

## Phase 47 - Sizes added after cropping inherit the crop
- [x] Seed the shared crop box onto sizes created by preset buttons, custom size, and built-in or user presets, and fall back to any stored shared box when resolving a size with no box of its own
- [x] E2E crops first, adds a 4x3 size second, and asserts the new size stored the chosen ratio, version bumped to v1.47

## Phase 48 - Crop masks dim only the photo, not the frame margins
- [x] Clip the four dimming masks to the displayed photo rectangle so the checkerboard margins beside the photo stay undimmed, removing the leftover dark overlay seen after reset when the box covers the whole photo
- [x] E2E asserts every mask stays inside the photo rectangle after a reset, version bumped to v1.48

## Phase 49 - Crop with no sizes, free ratio readout, slim mobile handles
- [x] Allow cropping when every photo size has been removed by storing the shared box under a pseudo size and seeding real sizes from it when they are added back
- [x] Show the current width to height fraction below the dropdown while the ratio is Free, updating live during drags
- [x] Make crop handles thinner and translucent on mobile so they block less of the photo
- [x] E2E covers the free readout updating during a drag, cropping with zero sizes, and slim translucent mobile handles, version bumped to v1.49

## Phase 27 - Android print size fix
- [x] Route Android print through the exact-size PDF (opened in a new tab, download fallback if blocked) with an explanatory notice
- [x] Convert page and tile dimensions from mm to reference px on beforeprint for the HTML print path, restored on afterprint
- [x] Neutralize mobile full-height layout rules inside print media
- [x] E2E covers mm-to-px conversion and the Android PDF print path with a spoofed Android user agent (101 checks green)

## Phase 28 - Android print through hidden PDF frame
- [x] Replace the Android new-tab PDF open (bare viewer with no print button) with a hidden iframe that prints the exact-size PDF via the system print dialog
- [x] Keep download as the fallback when frame printing fails, and update the Android hint text in all 15 languages
- [x] E2E covers the hidden print frame holding a real PDF blob

## Phase 29 - Restore Android print prompt, add Via app share
- [x] Android Print uses the original browser print prompt again (hidden-frame PDF printing removed after it fell back to download on real devices)
- [x] Emit the @page size in reference px instead of mm to avoid Android mm miscalculation in the page box
- [x] Add a Via app button that shares the exact-size PDF through the system share sheet for vendor print apps such as Epson iPrint, with download fallback
- [x] E2E covers print prompt invocation on a spoofed Android agent and the shared PDF file contents (102 checks green)

## Phase 25 - Fixed mobile navbar height
- [x] Cap safe-area bottom padding on the navbar at 10 px so it cannot balloon when the URL bar is visible
- [x] Give the navbar a fixed height with buttons filling it, content centred
- [x] E2E covers navbar height staying bounded (97 checks green)

## Phase 26 - Color or greyscale photo option
- [x] Add a Color/Grayscale toggle in the Photo section, persisted in settings and translated in all 15 languages
- [x] Greyscale applies to the live preview, HTML printing, PNG export, and PDF export through the shared crop renderer
- [x] E2E samples tile pixels to prove desaturation and checks the pressed state (98 checks green)

## Phase 50 - Printed cut guides: no edge border, optional mid-gap line
- [x] Remove the dashed edge border from printed photos and from PNG/PDF exports (edge guides are now preview only)
- [x] Add a "Cut line in middle of gap" checkbox in the Paper section that prints a dashed line centred between neighbouring photos, so cutting keeps half the gap as white padding
- [x] Unit tests cover mid-gap positions for side by side and stacked photos, and e2e covers the toggle, mid-gap placement, and print visibility, version bumped to v1.50

## Phase 51 - Edge guides print again, gap lines ring every photo
- [x] Revert the Phase 50 print change so the dashed edge border prints and exports again as it did before Phase 50
- [x] Extend the mid-gap cut lines to all four sides of every photo at half the gap offset, including the outer sheet edges, merged into continuous lines with joined corners
- [x] Unit tests cover the outer lines, merged rows, and the 4mm gap offset, and e2e covers all-side lines plus edge guides printing again, version bumped to v1.51

## Phase 19 - Restore mobile sheet header, keep navbar toggle
- [x] Bring back the Controls header row at the top of the mobile sheet with the close button inside it
- [x] Keep tap-to-close on the active navbar item from Phase 16
- [x] E2E covers header presence and toggle close still working

## Phase 52 - Mixed sizes share rows, used strip height readout
- [x] Pack tallest copies first so mixed sizes fill the same row band and wrap only when the usable width is exceeded, shrinking the stacked height
- [x] Show the used strip height above the sheet as top margin plus photos and gaps plus bottom margin, with the leftover paper height, in all 15 languages
- [x] Unit tests cover shared rows and strip maths, and e2e covers a mixed row plus the readout text, version bumped to v1.52

## Phase 53 - Stack short copies in columns, used height readout reverted
- [x] Stack shorter copies below earlier copies inside the same row band when they fit the band height, so several 2x1 copies pile in one column beside a 3x4 instead of each forcing a new row
- [x] Remove the used strip height readout from the toolbar and all 15 languages, and drop the strip fields from the layout result
- [x] Unit tests cover three-high stacking, and e2e covers the stacked columns plus the restored mobile toolbar height bound, version bumped to v1.53

## Phase 54 - Used height bracket on the left of the sheet
- [x] Draw a bracket in the left margin spanning top margin plus stacked content plus bottom margin, labelled in cm, so a scrap strip of at least that height can be picked before printing
- [x] Keep the bracket preview only, hidden from print and from exports, and cap it at the paper edge when copies overflow
- [x] Unit tests cover the strip height value, and e2e covers the bracket span and label, version bumped to v1.54

## Phase 55 - Bracket outside the paper, packing mode checkbox
- [x] Move the used height bracket outside the left edge of the paper with its label left of the line, reserving a gutter in the fit calculation so it never covers photos
- [x] Add a persisted "Pack different sizes together" checkbox in the Paper section, where off restores the original one row per size group packing
- [x] Unit tests cover grouped mode, and e2e covers the outside bracket, the toggle effect, and persistence, version bumped to v1.55

## Phase 56 - Background colour dropdown, paper centred again
- [x] Add a Background colour dropdown in the Photo section with white, red, blue, and custom (colour control plus hex input), persisted in settings and translated in all 15 languages
- [x] The chosen colour fills transparent photo areas in the live preview, HTML printing, PNG export, and PDF export through the shared crop renderer, and picking a colour turns background replacement back on
- [x] Add a link under the dropdown to removebg.net for removing a photo background
- [x] Fix the paper sitting at the left of the workspace. The 48px scaler margin from Phase 55 made the centred grid item overflow so safe centering snapped it to the start. The margin is gone and the fit calculation reserves the gutter on both sides instead
- [x] E2E covers a transparent photo taking white, red, and custom hex fills, the removebg.net link, and the centred paper at fit zoom, version bumped to v1.56

## Phase 57 - Paste photo, crop editor background, photo export, solid background removal
- [x] Show the chosen background colour in the crop editor by serving the editor preview as PNG so transparency survives, with the colour behind the photo instead of the checkerboard while replacement is on
- [x] Load a pasted image with Ctrl+V anywhere outside text inputs, and add a Paste photo button beside Choose and Take for touch devices with a clipboard read fallback notice, translated in all 15 languages
- [x] Add an Export button beside Rotate in the Crop section that downloads the single edited photo as a PNG at full source resolution with rotation, flip, crop, background colour, and colour mode applied
- [x] Add an in-app Remove solid background button that flood fills plain backdrops to transparency on the device as an alternative to removebg.net for studio style photos, keeping the removebg.net link for complex scenes
- [x] E2E covers the crop editor background, the paste event and mobile paste button, the exported photo dimensions, and solid background removal, version bumped to v1.57

## Phase 58 - Crop background confined to the photo, remover renamed
- [x] Apply the chosen background colour in the crop editor only behind the photo rectangle, keeping the checkerboard in the frame margins so the original image bounds stay obvious
- [x] With background replacement off, show no colour fill in the crop editor at all, only the checkerboard behind transparent photo areas
- [x] Rename the in-app button to Remove background and the removebg.net link to Alternative remover in all 15 languages
- [x] E2E covers the photo sized crop background, its absence with replacement off, version bumped to v1.58

## Phase 59 - White paper toggle affects only the sheet, saved colour after reload fixed
- [x] Always fill transparent photo areas with the chosen background colour in the crop editor, the tiles, printing, and both exports, regardless of the white paper toggle
- [x] Limit the toggle to the surrounding paper, showing the checkerboard sheet in the preview when off and a white page fill in the PNG export, and rename its label to White paper background in all 15 languages
- [x] Fix a saved background colour not showing on a photo inserted after a reload when the toggle had been left off, which was the same gate persisting across sessions and only clearing when the colour was re-picked
- [x] E2E covers the photo background staying on with the toggle off and the reload with a saved red colour, version bumped to v1.59

## Phase 60 - Gradient aware background removal
- [x] Fit a smooth quadratic colour surface to border samples by least squares and flood fill against the modelled backdrop colour at each pixel, so gradient and falloff backdrops are removed where a single corner colour stopped
- [x] Derive the fill tolerance from the border residuals instead of a fixed threshold, and clean the mask with a majority pass for isolated speckles in both directions
- [x] Soften the cut with distance based alpha and unblend boundary pixels against the modelled backdrop colour to remove the pale fringe halo
- [x] E2E covers a noisy gradient backdrop being removed while the subject pixels survive, version bumped to v1.60

## Phase 61 - Browser AI remover prototype behind the Remove background button
- [x] Lazy load the imgly background removal library and its small quantized ISNet model on first button use, with download progress shown in the photo notice and translations in all 15 languages
- [x] Keep the Phase 60 backdrop flood fill as an automatic fallback when the model download or inference fails for any reason
- [x] Keep the photo on the device throughout. Only model files are downloaded, from the imgly CDN, and cached by the browser for later removals
- [x] E2E exercises the real button path with a long timeout for the first model download, version bumped to v1.61

## Phase 66 - Direct clipboard read on mobile paste, contained download button
- [x] Try `navigator.clipboard.read()` first on every device when Paste photo is tapped, so one tap loads the image with the browser's own permission prompt where needed and no keyboard opens
- [x] Keep a visible focused paste field as the fallback when the read is refused, unavailable, or cannot decode an advertised image, with a Close button, and read browser-inserted image nodes before clearing the field
- [x] Keep the mobile Download button content inside its box by letting Print and App size to their labels and Download take the leftover width, wrapping only when a narrow screen or long translation cannot fit all three
- [x] E2E covers the direct clipboard read path, the visible fallback field, loading a pasted image from it, and 360px download button containment without overlap, version bumped to v1.66

## Phase 65 - Keyboard paste into contenteditable sink, centred mobile dropdown
- [x] Replace the Phase 64 textarea sink and scripted paste with a hidden contenteditable sink. On touch devices the Paste photo button only focuses the sink and shows a hint, and the user pastes with their own keyboard. No scripted paste is attempted and the async clipboard read is not used on touch, because both can fail for other app images and can corrupt the clipboard for those apps
- [x] Read a pasted image back in both forms the browser offers: an image file on the paste event, or an image node inserted into the sink on Android, which is fetched and loaded
- [x] Centre the download dropdown under its button on mobile and cap its width to the screen minus margins, so it cannot run off the left or right edge
- [x] E2E covers the contenteditable sink, the browser inserted image path, and dropdown screen edge geometry on mobile, version bumped to v1.65

## Phase 64 - Mobile paste fix, processing lockout, photo viewer, download dropdown
- [x] Fix mobile Paste photo by trying a native paste into a hidden sink textarea on touch devices before the async clipboard read, so a failed async read cannot consume the clipboard, with the paste event handler accepting the sink while still ignoring other text fields
- [x] Retry each advertised image type in the async clipboard read instead of failing on the first type
- [x] Block the whole app with a grey processing overlay and spinner while background removal or a sheet download runs, and guard the download, print, share, export, and remover entry points against reentry
- [x] Add a View button beside Export in the crop section that opens the edited photo large in a page overlay (not the Fullscreen API) with a close button
- [x] Replace the separate PDF and PNG toolbar buttons with one Download button that opens a dropdown holding the PDF and PNG options, with the new strings in all 15 languages
- [x] E2E covers the sink paste path, the viewer open and close, the processing overlay, and the dropdown options, version bumped to v1.64

## Phase 63 - Cutout speckle cleanup after background removal
- [x] Clean disconnected alpha speckles from the remover result by connected component labelling on a coarse grid, keeping the largest component and any component covering at least 0.05 percent of the image so a second large subject survives
- [x] Collapse faint alpha haze at or below 32 to zero while keeping strong alpha in background sampled blocks so thin hair strands survive
- [x] Apply the cleanup to both the AI model result and the backdrop flood fill fallback before the cleaned PNG is loaded
- [x] Unit test covers a main subject, a second large subject, strong and faint speckles, and background haze, and e2e covers a speckle free corner grid, version bumped to v1.63

## Phase 62 - Combined privacy note in Other and clearer local remover labelling
- [x] Merge the upload card privacy note and the Other footer note into one combined sentence kept only in Other, and remove the privacyNote key from all 15 languages
- [x] Rename the remover button to Local background remover, show Processing on the button while removal runs, and add a one sentence warning under it pointing to the alternative remover for complex photos
- [x] E2E covers the combined note location, the new button label, the one sentence warning, and the Processing state, version bumped to v1.62

## Phase 67 - Paste field opens when the direct clipboard read finds no image
- [x] Open the paste field after any read that loads no image, including empty and text only results
- [x] Do not focus the field on touch screens, update the hint in all 15 languages, and add a Choose photo button
- [x] Add ?pastedebug diagnostics, E2E coverage, version bumped to v1.67
- [ ] Verify on a real Android phone in Firefox with a copied JPEG, and check whether WhatsApp can still paste it afterwards

## Phase 69 - Delete the paste panel entirely
- [x] Remove the paste panel, its editable sink, its styles, and the ?pastedebug diagnostics from the app
- [x] Paste photo now only tries the direct clipboard read and shows the no image notice when it finds nothing, and the global Ctrl+V paste event still loads an exposed image file
- [x] E2E asserts no paste panel or sink exists and empty or refused reads show the notice on desktop and touch, version bumped to v1.69

## Phase 68 - Remove the paste instruction hint
- [x] Remove the touch and hold paste hint text from the paste panel and remove the `pasteHint` key from all 15 languages
- [x] Keep the paste field, error notice, Choose photo, Close, direct clipboard read, and ?pastedebug diagnostics unchanged
- [x] E2E asserts the paste field opens on desktop and touch without instruction text, version bumped to v1.68

## Phase 70 - Colour switch, remove local remover, mobile crop and back button fixes
- [x] Replace the Color and Grayscale chips with one switch toggle whose knob sits on the active side and whose active label is filled
- [x] Delete the local background remover, its AI model path, its backdrop flood fill, its speckle cleanup, its strings in all 15 languages, its tests, and the imgly dependency, keeping only the Alternative remover link to removebg.net
- [x] Put the mobile crop controls (Zoom slider with its label, Reset, Flip, Rotate, Export, View) below the crop preview again, matching desktop
- [x] Make the mobile crop editor slightly narrower (80 percent of the card, centred) so the bare sides can be pressed to scroll the sheet
- [x] Opening a mobile sheet pushes a history entry so the back button closes the sheet instead of leaving the app, and closing through the UI consumes that entry
- [x] Save the loaded photo in IndexedDB on the device only and restore it on load, so a reload or accidental exit does not clear the images
- [x] E2E covers the switch knob and checked state, the absence of the local remover, controls below the preview with the Zoom label, the narrower editor, back button closing the sheet, and the photo surviving a reload, version bumped to v1.70

## Phase 71 - Crop preview shows the chosen colour mode
- [x] Apply the grayscale filter to the crop editor image when Grayscale is selected, so the crop preview matches the sheet tiles and the exports
- [x] E2E covers the crop preview filter in grayscale and its removal back in colour, version bumped to v1.71

## Phase 73 - Preset buttons below each preset, save over, confirmation popup
- [x] Move Apply and Delete below each saved preset so the preset name and sizes get the full card width and can wrap
- [x] Add a Save button between Apply and Delete that overwrites the preset with the current photo sizes
- [x] Ask before saving over or deleting a preset in a custom confirmation modal (cancel button, backdrop click, and Escape all cancel), never the browser prompt
- [x] E2E covers the button row position and order, save cancel and confirm flows, and delete cancel and confirm flows, version bumped to v1.73

## Phase 72 - Preset JSON import and export
- [x] Export all saved user presets to one JSON file (`photo-sheet-presets.json`) from the Presets card, disabled when none are saved
- [x] Import a preset JSON file (export format, bare array, `userPresets` object, or single preset), skipping invalid entries, clamping counts, and overwriting saved presets with the same name
- [x] Unit tests cover the round trip, accepted shapes, invalid input, and merge behaviour, and e2e covers the download contents, the disabled state, the invalid-file notice, and re-import overwrite, version bumped to v1.72

## Phase 74 - Export resolution choice in Other
- [x] Add an Export resolution select in Other with 150, 300, 600 DPI, and Native, persisted in settings with the 300 default for old saves
- [x] Sheet PNG, PDF, and App share all use the chosen resolution, with the PNG menu label, notice, and filename suffix following it, and strings in all 15 languages
- [x] Native fits the sheet long edge to the loaded photo long edge, and sheet exports now draw from the uncapped photo instead of the 2400 px preview canvas, while the crop Export button stays at full photo resolution
- [x] E2E covers the default 300 DPI sheet, a 600 DPI sheet at 4961 by 7016 px, and a Native sheet whose long edge equals the sample photo long edge, version bumped to v1.74

## Phase 75 - PNG menu label is just PNG
- [x] Remove the resolution wording from the Download menu PNG item so it just says PNG in all 15 languages, since the choice itself lives in Other
- [x] Remove the now unused mobile short and full PNG label spans and their CSS rules
- [x] E2E covers the plain PNG label at the 600 DPI and Native resolutions while the exported dimensions and filenames still follow the Other choice, version bumped to v1.75

## Phase 76 - Export resolution is 300 or 600 DPI only
- [x] Remove the 150 DPI and Native options from the Other export resolution select, leaving 300 and 600 DPI
- [x] Old saved settings with 150 DPI or Native fall back to 300 DPI on load, and the hint text no longer mentions Native in all 15 languages
- [x] Sheet exports keep drawing from the uncapped photo, and the crop Export button stays at full photo resolution as the true native export
- [x] E2E covers the two remaining options, the 600 DPI sheet, and version bumped to v1.76

## Phase 77 - Print follows the Resolution choice, label shortened to Resolution
- [x] Rename the Other Export resolution label to Resolution in all 15 languages, with the hint now covering print as well
- [x] Browser Print swaps in tiles rendered at the chosen 300 or 600 DPI from the uncapped photo and restores the preview tiles after printing, keeping the original print prompt and exact mm page box
- [x] E2E covers the Resolution label, a 4cm tile at 945px wide in the print tiles at 600 DPI, and preview tiles restored after, version bumped to v1.77

## Phase 78 - Fix blank second printed page and faint print guides
- [x] Remove the preview pane border, shadow, and background in print so the sheet starts at the very top of the page instead of 1px down spilling onto a blank second page
- [x] Strengthen the print guide borders to a darker .35mm dash, and the PNG and PDF export guide stroke to match, so cut guides survive on paper
- [x] E2E covers the sheet top position in print, the stronger print guide border, and single page browser print output, version bumped to v1.78

## Phase 79 - Remove Mini preset, 4R preset button, and 2x1 size
- [x] Remove the Mini and 4R built-in preset buttons, keeping 4R as a paper size in the Paper dropdown
- [x] Remove the 2x1 default size row and its preset size button, and drop saved 2x1 rows on load so existing profiles lose it too
- [x] Remove the builtinMini and builtin4R strings from all 15 languages
- [x] E2E covers the four default rows, the School preset in place of Mini, the missing buttons, and column stacking with a custom 2x1 size, version bumped to v1.79

## Phase 80 - Sample photo is a transparent close-up portrait
- [x] Remove the scenery from the generated sample photo and draw a close-up bust instead, with wide shoulders covering the lower half of the frame
- [x] Save the sample as a transparent PNG so the chosen background colour shows around him, with the sample name updated to .png in all 15 languages
- [x] E2E covers the transparent corner alpha, opaque head and shoulders, and the PNG sample name, version bumped to v1.80
