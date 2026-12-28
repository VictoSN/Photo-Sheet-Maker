# NOTES - autonomous build log

## Update - Phase 80: sample photo is a transparent close-up portrait

The generated sample photo no longer has the scenery background
of sky, sun, clouds, and hills. It is now a close-up bust on a
transparent background, saved as PNG instead of JPEG. The head
is large in the upper half and the wide shoulders cover the
lower half of the frame.

Transparency is the point. The old opaque scenery hid the
background colour feature completely, because the chosen colour
only fills transparent photo areas. With the new sample the
colour shows around the guy as soon as it changes, which makes
the feature discoverable without loading a cutout photo first.
The sample name strings now end in .png in all 15 languages.

Verified with a full test run. E2E samples the crop preview
pixels directly and confirms a transparent corner with opaque
head and shoulder centres, plus the PNG sample name in the
photo notice.

## Update - Phase 79: Mini preset, 4R preset button, and 2x1 size removed

The Mini preset button and the 2x1 photo size are removed, and
the 4R preset button is removed at the user request. Only the
preset button named 4R goes away. The 4R paper size stays in the
Paper dropdown, because it is a real paper option and removing
it was not asked for.

2x1 is removed from the default sizes and from the one-click
preset size buttons. Saved settings from older versions are
filtered on load so a saved 2x1 row disappears instead of
lingering in existing profiles. A user can still type a custom
2x1 size by hand through the custom size button if they ever
want it. The builtinMini and builtin4R strings are deleted from
all 15 languages.

The layout engine tests still use 2x1 inputs, which is fine
because the engine is size agnostic. The e2e column stacking
regression now adds 2x1 as a custom size through the UI, so it
keeps covering short-copy stacking without the default size.

Verified with a full test run. E2E covers four default size
rows, the School preset where Mini used to be applied, the
absence of the Mini, 4R, and 2x1 buttons, and stacking with the
custom size.

## Update - Phase 78: blank second printed page and faint print guides

Two print bugs reported together. The blank second page came
from the screen styling of the preview pane. Its 1.5px border
still applied in print, which pushed the sheet down by 1px.
The sheet is exactly one page tall, so that pixel spilled onto
a second, blank page in print engines that fragment strictly.
A headless probe confirmed the sheet top at 1.00px and the
document 1px taller than the page before the fix, and exactly
at the top after it. The print rules now remove the preview
pane border, shadow, and background.

The cut guides were present in print but effectively invisible.
The screen guide border is .22mm in light blue-grey, which
computes to 1px and vanishes on paper. Print now uses a .35mm
dashed border in a darker blue-grey, and the PNG and PDF export
guide stroke was widened and darkened to match. Screen guide
appearance is unchanged.

Verified with a full test run, plus a headless print probe that
measured the sheet position directly. E2E covers the sheet
starting at the page top in print, the stronger print guide
border, and browser print output holding exactly one page.

## Update - Phase 77: print follows the Resolution choice

The Other label is now just Resolution, and the browser Print
button follows the same 300 or 600 DPI choice as the PNG, PDF,
and App exports. Before this phase print used the preview tiles,
which are 600 px wide from the 2400 px capped preview photo.

At print time the app now renders one tile image per photo size
at the chosen DPI from the uncapped photo and swaps those images
into the sheet for the print prompt only. Preview tiles come
back on afterprint, and also shortly after the print call returns
as a fallback for engines that do not fire afterprint reliably.
The original browser print prompt, the Android mm conversion,
and the exact millimetre page box are unchanged. Routing print
through a generated PDF was not used, because earlier phases
found that path unreliable in some browsers.

Verified with a full test run. E2E stubs the print prompt and
confirms a 4 cm tile is 945 px wide at 600 DPI while printing,
and back to the 600 px preview width afterwards.

## Update - Phase 76: export resolution is 300 or 600 DPI only

The Other export resolution select now offers only 300 and 600
DPI. The 150 DPI and Native options from Phase 74 are removed at
the user request. A saved Native or 150 DPI setting falls back to
300 DPI on load. The hint under the select no longer mentions
Native in any language.

Native for a sheet was only an approximation. One sheet canvas
has one pixel per millimetre scale, so small tiles cannot each
keep their source crop pixels one to one without an enormous
canvas, and the extra pixels would not show in print at those
physical sizes. The crop Export button remains the true native
export, because it writes the single edited photo at its full
source resolution. Sheet exports still draw from the uncapped
photo, so 600 DPI gets real source detail.

Verified with a full test run. E2E covers the select holding only
the 300 and 600 options and the 600 DPI sheet export.

## Update - Phase 75: PNG menu label is just PNG

The Download menu PNG item no longer carries the resolution
wording. It just says PNG in all 15 languages. The resolution
choice itself stays in Other from Phase 74, and the exported
notice, the filename suffix, and the actual raster size still
follow that choice. The mobile full and short label spans and
their CSS rules are gone because both now rendered the same
short word.

Verified with a full test run. E2E covers the plain PNG label
while 600 DPI and Native exports still produce the chosen
dimensions and filenames.

## Update - Phase 74: export resolution choice in Other

The Other section gains an Export resolution select with 150, 300,
600 DPI, and Native. The sheet PNG, the PDF (which embeds the same
sheet canvas), and the App share all use it. The PDF page size in
millimetres and points does not change. Only the embedded raster
resolution changes. The choice persists in settings, defaults to
300 for old saves, and shows in the PNG menu label, the exported
notice, and the download filename suffix.

Native fits the sheet long edge to the loaded photo long edge in
pixels, so the canvas is never larger than the source photo. With
no photo loaded it falls back to 300 DPI. Per tile native sizing is
not possible on one sheet canvas because copies of different
physical sizes share one pixel per millimetre scale.

Sheet exports now draw from the uncapped full photo, like the crop
Export button already did. Before this phase they drew from the
2400 px capped preview canvas, so a 600 DPI choice would have
upscaled that capped source. The capped canvas stays for the
responsive preview only. The crop Export button is unchanged and
was already at full source resolution, limited only by the crop
box pixels.

Verified with a full test run. E2E covers the default 300 DPI A4
sheet at 2480 by 3508 px, a 600 DPI sheet at 4961 by 7016 px with
the 600dpi filename, and a Native sheet at 1131 by 1600 px for the
1200 by 1600 sample photo.

## Update - Phase 73: preset buttons below each preset, save over, confirmation popup

Each saved preset is now a column. The name and full size list take
the whole card width and wrap instead of truncating behind the
buttons, and an actions row sits below with Apply, Save, and Delete
sharing the width. Save snapshots the current photo sizes and sizes
counters and writes them over that preset by name, which is the same
update the named save box already did for an existing name.

Save over and Delete both open a custom confirmation dialog first.
The browser prompt is not used because it can be suppressed. The
dialog is a centred card over a dimmed backdrop with a heading, a
message naming the preset, and Cancel plus the action button. Cancel
is focused on open, backdrop click cancels, and Escape cancels through
a key handler that only exists while the dialog is open. Confirming
saves or deletes and shows the result in the existing photo notice.
The snapshot is taken when Save is clicked, so later changes cannot
leak into a pending confirmation. The dialog carries the no-print
class, so it never reaches paper.

Verified with a full test run. E2E covers the actions row sitting
below the preset name with the three labels in order, a cancelled
save leaving the preset unchanged, a confirmed save changing what
Apply produces, and the same cancel then confirm pair for delete.

## Update - Phase 72: preset JSON import and export

The Presets card gains Export JSON and Import JSON buttons under the
save row. Export downloads every saved user preset as one JSON file
named `photo-sheet-presets.json` and is disabled while no preset is
saved. The built in presets are code, not data, so they are not part
of the file.

Import reads the export format, a bare array of presets, a
`userPresets` object, or a single preset object. Parsing lives in the
pure `src/presetTransfer.ts` module so Node can unit test it. Invalid
entries are skipped, sizes must be positive centimetre values, counts
clamp to 0 to 99, and a repeated name in one file keeps the last entry.
Importing merges by name, so a preset with the same name replaces the
saved one in place, matching the existing save behaviour. A file with
no usable preset shows a notice and changes nothing. Success and
failure use the existing photo notice line, like the preset saved
message already did.

Verified with unit tests, typecheck, build and the e2e suite. E2E
covers the downloaded file contents, the disabled export button with
no saved presets, the invalid file notice, a valid import, and a
second import overwriting instead of duplicating.

One test fix came with it. The full suite failed its zero console
error check on the untouched v1.71 code too, in this local preview
environment. The cause is Vercel Analytics, which loads
/_vercel/insights/script.js. That path only exists on Vercel deploys,
so locally it 404s, and after a reload the service worker can serve
the cached page HTML for it, which fails to parse as a script. The
Analytics component is now skipped on localhost style hosts only, so
deployed behaviour is unchanged and local preview runs stay clean.

## Update - Phase 71: crop preview shows the chosen colour mode

Grayscale was applied to the sheet tiles and to the exports, but
the crop editor image stayed in colour, so cropping a grayscale
sheet was judged on a colour preview. The crop editor image now
gets the same grayscale(1) filter while Grayscale is selected and
no filter in Color mode. It is a CSS filter on the displayed image
only, so the underlying photo data and the baked exports are
unchanged.

Verified with a full test run. E2E asserts the crop preview filter
in grayscale and its removal after switching back to colour.

## Update - Phase 70: colour switch, local remover deleted, mobile back button and photo restore

The Color and Grayscale chips are replaced by one switch styled
toggle. The old chips used aria-pressed but the stylesheet only
styled aria-selected, so the active mode never looked active. The
toggle is a role switch button whose knob sits on the active side
and whose active label is filled in terracotta.

The local background remover is deleted entirely. That removes the
button and its warning sentence, the lazy imgly AI model path, the
backdrop flood fill fallback, the cutout speckle cleanup module and
its unit test, the wand icon, the five remover only strings in all
15 languages, and the @imgly/background-removal dependency. The
Alternative remover link to removebg.net stays as the only route
for removing a background, and the user loads the downloaded cutout
with Choose photo.

On mobile the crop controls move back below the crop preview in
normal document order, like desktop, and the Zoom label next to the
slider is shown again. The forced above preview ordering and the
hidden label from Phase 33 are gone. The crop editor is now 80
percent of the card width and centred on narrow screens, leaving
bare side strips that a thumb can press to scroll the sheet.

Opening a mobile sheet now pushes a history entry. The system back
button lands in a popstate handler that closes the sheet instead of
leaving the app. Closing through the navbar toggle, the close
button, or the backdrop consumes the pushed entry with
history.back(). Switching between sheet sections reuses the one
entry. To cover an exit that still happens anyway, every loaded
photo is saved as a blob in IndexedDB on the device only and
restored on the next load, replacing the saved copy each time a new
photo loads. The photo is still never uploaded. AGENTS.md and the
README privacy section are updated for this change.

Verified with unit tests, typecheck, build and the e2e suite. E2E
covers the switch knob position and checked state, the absence of
the remover button and warning, controls below the preview with
the Zoom label visible, the narrower centred editor, back closing
the sheet with the photo still loaded, and the photo surviving a
full reload.

## Update - Phase 69: delete the paste panel entirely

The paste panel, its editable sink, its styles, and the ?pastedebug
diagnostics are deleted. Phase 68 only removed the hint text, and the
panel itself was the unwanted part. The Paste photo button now only
tries the direct async clipboard read. When the read is unavailable,
refused, or finds no image, it shows the no image notice and opens
nothing. The global paste event still loads an image file exposed by
Ctrl+V on desktop, and pastes into text inputs keep their normal text
behaviour. Firefox for Android only exposes PNG through the async read,
so a copied JPEG still cannot be pasted there and the file picker is
the fallback.

Verified with a full test run. E2E asserts no paste panel or sink
exists in the page and that empty or refused reads show the notice on
desktop and touch. The mobile photo screenshot was inspected at 360px.

## Update - Phase 68: remove the paste instruction hint

The user reported that the touch and hold hint in the paste panel was
annoying and that touching and holding the box does not work in Firefox
for Android. The hint paragraph is no longer rendered when the panel
opens, and the pasteHint key is removed from all 15 languages. Error
feedback from a failed paste still appears in the panel and the photo
notice. The paste field, Choose photo, Close, direct clipboard read, and
?pastedebug diagnostics are unchanged.

Verified with a full test run. E2E asserts the paste field opens on
desktop and touch without instruction text, and the mobile paste panel
screenshot was inspected at 360px.

## Update - Phase 67: paste field opens whenever the direct read finds no image

Firefox's async clipboard read asks the system only for plain text, HTML and
PNG images (dom/events/Clipboard.cpp). A copied web photo is often a JPEG, so
the read can return nothing, and Phase 66 then showed the no image notice and
stopped before the paste field. The paste event exposes only PNG as a file too
(DataTransfer.cpp), but Firefox for Android offers Paste on HTML editable
content for JPEG, PNG and GIF (SelectionActionDelegateChild.sys.mjs), and the
editor inserts the image. That makes the visible field the route for JPEG.

The field now opens after any read that loads nothing. Touch screens no longer
focus it, so the keyboard does not cover the touch and hold step. It has a
Choose photo button for formats that cannot be pasted. Opening the page with
?pastedebug lists clipboard types and paste event contents inside the field.

Verified with unit tests, typecheck, build and 188 e2e checks, run with Linux
Chrome through a temporary copy of the e2e script. Not verified: anything on a
real phone. This diagnosis comes from reading current Firefox source, and the
user's Firefox version is unknown. The cause of the WhatsApp damaged file
message is still unknown.

## Update - Phase 66: direct clipboard read on mobile paste, contained download button

The mobile Paste photo button now tries the async clipboard read first on
every device, before any keyboard fallback. One tap therefore loads the
copied image directly when the browser allows it, with the browser's own
paste permission prompt where one is required. Reading the clipboard does
not write to it, unlike the scripted paste attempts removed in Phase 65.
The hidden offscreen sink is gone. When the read is unavailable, refused,
or cannot decode an advertised image type, a small visible paste panel
opens at the top of the screen with a focused editable field and a hint.
The user pastes there with their keyboard, the paste event loads a file
when offered or reads back an image node the browser inserts, and the
field is cleared only after the image has been read or captured to a
canvas. Known limits: the fallback still needs a keyboard paste, and a
cross-origin image node that cannot be fetched or drawn to canvas shows
the no image notice. Real Android Firefox clipboard behaviour could not
be simulated in the headless suite, which mocks the clipboard read and
the paste event.

The mobile Download button overflowed its own box at 360px because the
export row's flex rule stretched Print and App into equal thirds and left
Download only 89px for 132px of icon, label, and chevron. Print and App
now size to their labels, Download takes the leftover width, and the row
wraps only when a very narrow screen or a long translation cannot fit all
three on one line. Button content is clipped to its own box as a guard.

Verified with a full test run. E2E adds the direct clipboard read path,
the visible fallback field focus and close behaviour, loading an image
pasted into it, and the 360px containment and non-overlap check. Mobile
toolbar and paste panel screenshots were inspected at 360px.

## Update - Phase 4: header removal, landscape, zoom, resizable sidebar

The app header was removed (it only repeated the title/tagline) and the
language selector moved to a small card at the bottom of the sidebar.
Paper now has a portrait/landscape orientation toggle (custom mm values
swap with it, and print/PDF/PNG follow the effective dims). The preview
has −/%/+/Fit zoom controls in the toolbar (Fit is the default and fits
the whole sheet in the workspace on desktop). The sidebar width is
draggable via the handle between sidebar and workspace (260 to 560 px,
arrow keys work too, persisted in settings).

## Update - Phase 5: icons, solid rules, shorter wording

All emoji were replaced with inline SVG icons in `src/icons.tsx`
(upload, camera, image, print, download, lock, plus, minus, fit, flip,
reset). Section divider lines are now solid instead of dashed. The gap
field label is now just "Gap (mm)" in English and "Jarak (mm)" in
Indonesian. Copy and docs were scrubbed of em dashes and semicolons in
prose (code syntax is untouched).

## Update - Phase 6: preset size buttons

The photo sizes section now has one-click preset buttons for the standard
sizes (2x3, 3x4, 4x6, 3x5, 2x1 cm). A removed size comes back with a single
click and count 1. If the size already exists, the button adds one copy
instead of creating a duplicate row.

## Update - Phase 7: many languages

The UI now ships in 15 languages. English and Indonesian live in
`src/i18n.ts`. The other 13 live in `src/i18n-extra.ts` and merge into the
same dictionary. A unit test checks that every language covers every key
and keeps every placeholder. Arabic also flips the document to RTL layout,
and the sidebar resize drag accounts for the mirrored direction.

## Update - Phase 8: pinch zoom on the paper

The paper workspace supports pinch zoom in two ways. Two touchscreen
pointers zoom around the pinch midpoint. A trackpad pinch arrives as
ctrl+wheel in Chromium browsers and is handled the same way around the
cursor. Scroll position is adjusted by the zoom ratio so the focal point
stays steady. The workspace uses touch-action pan so single finger panning
still scrolls the workspace while two finger gestures reach the app.

## Update - Phase 9: mobile bottom navbar and controls sheet

On screens up to 900px the controls panel becomes a bottom sheet instead
of a section far below the paper. A fixed bottom navbar (Photo, Crop,
Paper, Sizes, Presets) opens the sheet scrolled to the chosen section.
The sheet takes at most 64 percent of the viewport height, so the top of
the paper and its tiles stay visible above it. Tapping the dimmed backdrop
or the close button dismisses it. The preview workspace itself is capped
at 40 percent of viewport height on mobile and scrolls internally. Desktop
layout is unchanged and print rules still force the full page.

## Update - Phase 11: copy and spacing polish

Section title underlines now hug the title text instead of spanning the
full card width (inline-block headings). The save preset button just says
Save and the sizes heading just says Photo size in all 15 languages. The
custom size button gained top margin. On mobile the toolbar is more compact
with smaller zoom buttons, and the PNG button drops its 300 DPI wording
(a short label span is shown instead). The note under the workspace has a
smaller margin and the mobile preview area is taller.

## Update - Phase 12: more presets

Common sizes gained one-click presets for School (3x4 x6), Wallet
(2x3 x8), and 4R (4x6 x6). Three presets fill a full A4 page at the
default 10 mm margins and 2 mm gaps. The 3x4 full preset packs
6 per row by 6 rows for 36 copies. The 4x6 full preset packs
4 by 4 for 16 copies. The mixed ID full preset stacks 4x6 x8,
3x4 x12, and 2x3 x16 for 36 copies in 270 mm of the 277 mm usable
height. On smaller papers these presets simply show the overflow
warning like any other counts.

## Update - Phase 13: mobile sheet sections and Other

The mobile bottom navbar now has four items (Photo, Paper, Sizes, Other)
and the sheet shows only the tapped group. Photo shows the upload card
and the crop card together. Sizes shows the photo size card and the
presets card together. Other holds the language selector, the on-device
note that used to be the page footer, and a GitHub link. The page footer
element was removed, which also closes the large gap under the preview
on mobile. The sheet now sits above the navbar instead of under it, so
the language selector is never covered. Button rows in the sizes and
presets sections scroll sideways on mobile, and the crop zoom slider
takes the full width with Reset and Flip below it so Flip cannot overflow.

## Update - Phase 14: screenshots removed from README

Per request the screenshots section was removed from the README and the
image files under `docs/screenshots/` were deleted from the repo. The
README ends at the Privacy section again.

## Update - Phase 15: tab title and GitHub Pages MIME error

The browser tab title no longer appends an em dash suffix. It is just the
localized app name. For the reported Pages error about loading
`src/main.tsx` with a text/html MIME type, the live deployment was checked
and the built site at the repo subpath serves correct relative assets with
a JavaScript MIME type, and the Actions workflow run succeeded. The error
matches serving the raw source or hitting the bare user root URL instead of
the repo path. Hardening applied anyway: the entry script path in
`index.html` is now relative, and the README spells out that Pages source
must be GitHub Actions and that the repo name belongs in the URL path.
A later check found the live Pages configuration had actually been set to
legacy branch deployment of main, which served the raw source and
reproduced the MIME error. The Pages build type was switched to workflow
through the GitHub API and a fresh workflow run deployed the built assets,
verified live with a JavaScript MIME type.

## Update - Phase 16: mobile sheet header and navbar toggle

The Controls header row was removed from the mobile sheet. The close
button is now a small round button merged into the top corner of the
first section card, positioned against the sheet edge so it does not
stick out. Tapping the navbar item for the already open section closes
the sheet, while tapping a different item switches the visible section
group as before. Backdrop tap still closes it too.

## Update - Phase 17: one-row mobile toolbar

On mobile the toolbar is now a single horizontally scrollable row. The
summary block is capped in width, the zoom percentage wording stays
visible without scrolling, and the Fit, Print, PDF, and PNG buttons sit
in the same row to the right, reachable by sideways scrolling. This cuts
the stacked toolbar height down to one row. The GitHub link in the Other
section now uses the surrounding text color with an underline as the only
affordance, with a tighter gap to its icon.

## Update - Phase 18: mobile paper fills remaining height

The mobile shell is now a full-height block layout. The preview pane is
100 percent of the padded layout height and the workspace scroll area
flexes to fill what the toolbar leaves, ending about 11 px above the
bottom navbar. The print tip line is hidden on mobile since the footer
note now lives in the Other section. Fit scaling on mobile now derives
available space from the viewport and toolbar height instead of the
scroll container size, because the container could grow with the scaler
and feed back into its own measurement. The preview scale also starts at
zero until measured, so the unscaled 210 mm page width cannot blow out
the mobile layout viewport on first paint.

## Update - Phase 19: sheet header restored, toggle kept

Phase 16 removed the mobile sheet header row at the users request in that
round, but it has now been reverted because the header row was preferred.
The sticky Controls header with its close button is back at the top of
the sheet. The Phase 16 behaviour that tapping the active navbar item
closes the sheet is kept unchanged.

## Update - Phase 20: mobile toolbar two rows

The mobile toolbar no longer puts everything in one line. The summary
details (photo and row count, paper size) take a full first row. Below
them, the zoom controls, Fit, Print, PDF, and PNG buttons share a second
row. That row is wider than a small phone screen, so it scrolls sideways
instead of wrapping. A toolbar-buttons wrapper keeps the zoom and export
groups on the same line on mobile while remaining display contents on
desktop, so the desktop toolbar layout is unchanged.

## Update - Phase 21: bigger mobile navbar

Mobile navbar icons grew from 20 px to 24 px and labels from 0.68rem to
0.8rem with a taller hit area. Buttons get zero min-width and labels are
single line with an ellipsis guard, so longer translations such as Photo
size in other languages cannot overflow their quarter of the bar. The
taller bar still clears the sheet bottom offset and leaves only a small
gap below the paper workspace.

## Update - Phase 22: mobile toolbar full-width rows

The mobile toolbar is now three stacked full-width rows. The details row
stays on top. The zoom row stretches edge to edge with minus, percentage,
plus, and Fit as equal flex segments. Print, PDF, and PNG then share their
own row below, also stretched edge to edge with three equal buttons. No
horizontal scrolling is needed for the toolbar anymore. Desktop keeps its
single-row toolbar with natural button widths.

## Update - Phase 23: mobile URL bar minimize

The app shell is fixed height, so on mobile browsers the page cannot
scroll and the URL bar has no reason to hide. A 1px body padding rule
creates exactly 1px of scroll room, and the app nudges scroll to 1px
shortly after load on narrow screens. Browsers that collapse their URL
bar on scroll then keep it minimized, and the dvh-based shell reclaims
the freed space. Viewport-fit cover was added so safe-area insets keep
working in that state and on notched devices.

## Update - Phase 24: PWA support

The site is now an installable PWA. A web app manifest (standalone
display, warm retro colors, 192 and 512 PNG icons generated from the
source SVG in `public/icon.svg`) plus apple touch icon and theme color
meta tags were added. A service worker in `public/sw.js` is registered
by production builds only. Navigations are network-first with a cached
app shell as offline fallback, so deployments still land immediately.
Static assets use stale-while-revalidate. Installed or home-screen
launches have no browser URL bar at all, which also solves the mobile
chrome space problem from Phase 23 in browser mode.

## Update - Phase 25: fixed mobile navbar height

The bottom navbar used the full safe-area-inset-bottom value as padding.
On Android Chrome that inset can balloon while the URL bar is visible,
which stretched the bar with an empty brown strip under the buttons.
The bar now has a fixed height of 4.3rem and the safe-area padding is
capped at 10 px with min(). Buttons fill the fixed height with content
centred, so the bar looks identical in both URL bar states. The sheet
bottom offset already matched the old bar height, so nothing else moved.

## Update - Phase 26: color or greyscale option

The Photo section gained a Color/Grayscale toggle backed by a persisted
colorMode setting. Greyscale is applied inside the shared crop canvas
renderer, so the preview crops, PNG export, and PDF export all bake the
same desaturation, with a CSS grayscale filter on preview tiles as a belt
and braces layer for HTML printing. Canvas filter is used when available
with a per-pixel luminance fallback for engines without it.

## Update - Phase 27: Android print size fix

Android Chrome print preview can shrink HTML content to the printer
printable area, ignore the CSS page size for physical printers, and in
some versions miscalculate CSS millimetres. Two mitigations were added.
First, the Print button on Android now builds the exact-size PDF (the
same blob as the PDF download) and opens it in a new tab, since browsers
print a PDF whose page matches the selected paper at actual size instead
of shrinking it. A notice explains this, and the download is the fallback
if the popup is blocked. Second, the HTML print path converts page and
tile dimensions from mm to reference pixels on beforeprint and restores
them on afterprint, which sidesteps the mm miscalculation while staying
physically identical at 96 px per inch. Print media rules also neutralize
the mobile full-height layout so the sheet starts at the page corner.

## Update - Phase 28: Android print via hidden PDF frame

Phase 27 opened the exact-size PDF in a new tab on Android. In practice
that lands on the Android PDF viewer which shows only the document with
no print button in reach, so the user had no actual way to print. The
Android path now loads the same PDF blob into a hidden offscreen iframe
and calls print on that frame, which opens the system print dialog for
the PDF itself with its exact page size preserved. The new-tab path was removed.
If frame printing throws or fails to load, the PDF downloads instead.

## Update - Phase 29: Android print prompt restored, Via app sharing

The hidden-frame PDF printing from Phase 28 did not work on the real
Android device. It fell back to downloading the PDF instead of opening a
print dialog. The original browser print prompt actually works on Android,
so Android uses window.print again on every platform. The size problem is
addressed at the source instead. The @page size is now emitted in
reference pixels rather than millimetres, complementing the Phase 27
beforeprint conversion of element dimensions, and the README now spells
out that the paper size selected in the Android print preview must match
the app selection, since Android defaults to the printer tray size and
shrinks content when they differ. A new Via app button hands the
exact-size PDF to the system share sheet through the Web Share file API,
which lists installed printer vendor apps such as Epson iPrint on Android.
Where file sharing is unavailable it downloads the PDF instead.

## Update - Phase 30: PWA auto-update and version display

Installed PWAs do update without reinstalling, but the timing depended on
browser service worker update checks, which can lag by up to a day when
`sw.js` itself is HTTP cached. Registration now uses updateViaCache none,
rechecks for updates hourly while the app stays open, and reloads the page
once when a new service worker takes control of a page that an older
worker controlled. Navigation requests were already network-first, so new
deploys normally appeared on the next launch regardless. The Other section
now shows the phase-based version label (v1.30 for Phase 30), sourced from
`src/version.ts` and mirrored in the package version.

## Update - Phase 31: printed sheet starts at the page corner

Printed output had the sheet starting in the middle of the page with the
lower half cut off. The cause was the preview centering grid. Print
viewport width equals the paper width in CSS pixels (about 794 px for
A4), which falls inside the mobile media query whose preview scroll area
uses centered grid placement. In print the scaler has zero height
because the page inside it is absolutely positioned, so centering pushed
the sheet down by half the printed page height. The PDF path was never
affected because it draws from canvas coordinates directly, which matches
the report that printing through the share sheet looked correct. Print
media now forces plain block flow with no centering or placement for the
scroll area, scaler, and page, with important flags so screen rules
cannot leak in. Verified by a mobile-width print emulation measurement
showing a 1 px origin offset and an exact 210 by 297 mm page box.

## Update - Phase 32: Via app is mobile only

The Via app share button does nothing useful on desktop browsers, where
there are no installed vendor print apps in the share sheet. It is now
hidden above the 901 px breakpoint and only appears in the mobile
toolbar. Its label was shortened to just App with per-language equivalents.

## Update - Phase 33: mobile Photo simplification and crop controls on top

On mobile the Photo card drops the drag and drop hint and icon because
touch devices do not drag files anyway. What remains is a plain row with
Choose photo, Take photo, and the sample photo button, plus the color
mode toggle below. The crop controls block (zoom slider with Reset and
Flip under it on mobile) now renders above the crop preview in the card
flex order, so pan and zoom adjustments happen right next to the image
being adjusted.

## Update - Phase 34: global crop with edge handles and rotate

Crops used to be stored per photo size, so zooming one size left the
others untouched, which read as a bug. There is now one shared crop for
the whole photo. A base canvas is built from the original by applying
rotation, horizontal flip, and the four edge insets, capped at 2400 px.
Shared zoom and pan then cover-fit that base into each tile aspect, so
every adjustment visibly affects all sizes at once while each size keeps
its own aspect ratio. The editor lost its per-size chips. It shows the
base image with four draggable edge handles that trim sides gallery
style, plus Zoom, Reset, Flip, and a new Rotate button cycling every
90 degrees. Old per-size crop settings in localStorage are ignored and
replaced by the normalized global crop on load.

## Update - Phase 35: desktop crop buttons below slider

On desktop the crop controls were one crowded row with the slider squeezed
between the Zoom label and the buttons. The slider now takes a full-width
row of its own and Reset, Flip, and Rotate sit below it, matching the
mobile arrangement. The dropzone container also lost its button role,
tabindex, and click handler. It held three real buttons inside a
button-role div, so tapping any of them focused or outlined the whole
group as one big rectangle on mobile. It is now a plain drag and drop
region and only its buttons act as buttons.

## Update - Phase 36: in-app camera capture

Take Photo used to trigger a file input with a capture attribute, which on
many Android browsers just opens the regular chooser with a camera entry.
It now opens a fullscreen in-app camera using getUserMedia with the rear
camera preferred. Capture draws the current video frame to a canvas and
loads it through the normal image pipeline. Camera tracks stop on capture
or cancel. If the camera is unavailable or permission is denied, it falls
back to the capture file input so older browsers still work.

## Update - Phase 37: fixed crop frame with protruding handles

The crop editor used to resize its viewport to the cropped image aspect,
so trimming a photo into a thin slice made the editor extremely tall and
forced long scrolling to reach the other handles. The editor is now a
fixed 4:3 frame like gallery crop tools. The cropped photo cover-fits
inside a clipped window within that frame, so the frame and the displayed
photo size never change while cropping, only the image content does.
Handles are protruding pills at the four edge midpoints plus circles at
the four corners, matching the Android gallery pattern. Drag deltas are
measured against the displayed base image size inside the frame. The
mobile sheet header z-index was also raised above the handle z-index,
fixing handles painting over the Controls header while scrolling the sheet.

## Update - Phase 38: camera switch and flash

The in-app camera gained a switch button that stops the current stream
and restarts it on the opposite facing camera, plus a flash toggle that
drives the track torch constraint where the hardware supports it. Torch
support is read from track capabilities after each stream starts. Where
torch is unavailable the flash button is disabled instead of failing
silently, since most front cameras and some Android devices have no torch.

## Update - Phase 39: exact crop box per size

Phase 34 made crops global, but its cover-fit output could still cut past
the edges the user trimmed, so the trim was not really the final image.
The crop now follows the modern gallery model exactly. Each photo size
has its own crop box with that sizes aspect ratio, stored as a centre and
width fraction over the rotated and flipped photo. Dragging inside the
box moves it over the photo in any direction. Protruding pill handles on
the edge midpoints and corner handles resize it with aspect preserved.
Tiles draw precisely the box rectangle with no additional cover-fit
cropping, so the box seen in the editor is the image that prints. The
zoom slider and pinch scale every size box by the same ratio so zoom
still carries across sizes, and rotation and flip stay global. The editor
frame stays fixed at 4:3 while the box moves inside it.

## Update - Phase 65: keyboard paste into a contenteditable sink, centred mobile dropdown

Phase 64 paste still failed on a real phone and made things worse,
because the sink was a textarea and the paste was scripted. Plain
text fields cannot receive a pasted image as anything usable, and
scripted paste through the clipboard API can rewrite the clipboard
in a form other apps then reject, which matches the report of
WhatsApp calling the file wrong afterwards. Both the scripted
paste and the touch side async clipboard read are removed.

The touch path is now the same gesture that works in chat apps.
The Paste photo button focuses a hidden contenteditable sink and
shows a hint telling the user to tap Paste in their keyboard. The
browser then inserts the copied image into the sink itself. The
paste handler accepts the image in either form a browser may
offer. Desktop style browsers put an image file on the paste
event, which is loaded directly. Android Chrome often exposes no
file to web content and instead inserts an image node into the
editable element, so the handler lets that default insertion
happen and polls the sink for an image element, fetches its source
as a blob, and loads it. The sink is cleared and blurred after
every attempt, success or failure. The async clipboard read stays
only as the desktop path, with the sink focus as its fallback.
Known limit: this needs one extra tap on the keyboard Paste
button, and an inserted image whose source the page cannot fetch
falls back to the no image found notice.

The mobile download dropdown also broke at the screen edges. It
was right aligned to the Download button with a width based on its
content, so on narrow screens it extended past the left edge. On
mobile it is now centred under the button and capped to the
viewport width minus margins, and its buttons may shrink. Desktop
keeps the right aligned anchoring. The mobile toolbar overflow
stays visible from Phase 64 so the popover is not clipped.

Verified with a full test run. E2E now asserts the sink is
contenteditable, loads an image the browser inserts into the sink
with no file on the paste event, and checks the open dropdown
stays inside both screen edges at mobile width, plus the previous
paste, geometry, and pixel checks.

## Update - Phase 64: mobile paste fix, processing lockout, photo viewer, download dropdown

Mobile paste was broken by path choice, not by the clipboard. The
Paste photo button only tried the async clipboard read. On Android
Chrome that read rejects for images copied by other apps such as
WhatsApp, and the failed attempt can also leave the clipboard
empty, which matched the report of the image vanishing after a tap.
Touch devices now try a native paste first. A hidden textarea sink
is focused and select all then paste is requested there, so the
system paste popup appears in a real editable field and the paste
event fires with the image. The window paste handler accepts that
sink as the one exception to its rule of ignoring pastes into text
fields, and clears and blurs the sink afterwards. Only if the
native path is unavailable does the button fall back to the async
read, and that read now tries every advertised image type instead
of giving up on the first failure. Desktop order is unchanged
because the async read works there and Ctrl+V still works through
the same handler. Limitation: a browser that blocks scripted paste
into the sink returns false from the paste command, and the button
then falls back to the async read and the usual notice.

While a background removal or a sheet PDF or PNG download runs, a
fixed grey overlay with a spinner and the Processing word now
covers the whole app and blocks every pointer interaction, so
repeated taps cannot stack jobs. The download, print, share,
export, view, and remover entry points also guard against reentry
while busy. The overlay is a plain div with a spinner span, so it
adds no new dependency. Synchronous preview rendering is not
covered because the main thread is blocked during it and no
overlay could paint in time anyway.

The crop section gained a View button beside Export. It builds the
same edited photo canvas as Export (rotation, flip, crop box,
background colour, colour mode at full source resolution) and
shows it in a fixed dark overlay that fits the whole image to the
screen with a Close button. The Fullscreen API was deliberately
not used, per the request, so the viewer is just a page overlay.

The toolbar PDF and PNG buttons are replaced by one Download
button with a chevron. Tapping it opens a dropdown under the button
holding the PDF and PNG options with their original labels and
behaviour. The menu is absolutely positioned inside the toolbar,
so the mobile toolbar overflow was changed from hidden to visible
to stop the popover being clipped, and the download menu wrapper
takes an equal share of the mobile exports row. New keys download
and viewPhoto were added to all 15 languages.

Verified with a full test run. E2E now asserts the hidden sink
paste path loads an image, the viewer opens at full source width
and closes, the processing overlay appears during removal, and the
Download dropdown starts closed and shows both options, plus the
previous export, geometry, and pixel checks through the dropdown.

## Update - Phase 63: cutout speckle cleanup after background removal

The local AI remover often leaves small islands of partial alpha
floating in the removed background. They are nearly invisible on a
white fill but show up as pale dots and mottled patches on a strong
fill colour such as red, which is how this was reported. The model
result was previously loaded exactly as returned, with no cleanup.

Both remover paths now pass through the cleanup in
`src/cutoutClean.ts` before the result is loaded. The alpha channel
is labelled into connected components on a coarse grid sampled at
block centres with the long side capped at 1200 px, so the label
arrays stay small on large photos. The largest component always
survives, and any component covering at least 0.05 percent of the
sampled image also survives, so a second person or a large held
object is kept while dots and mottled patches are deleted. Pixels
in blocks that sampled as background lose weak alpha but keep
strong alpha, so hair strands narrower than a block are not eaten.
Surviving alpha is remapped so faint haze at or below 32 collapses
to zero. Edge alpha near the middle stays near its original value.

Known limitation. A speckle web that touches the subject at the
coarse sampling step is part of the kept component and is only
dimmed by the alpha remap, not deleted. A genuinely separate small
accessory under the size threshold can also be removed. Both are
accepted trade offs against dots across the whole background.

Verified with a new unit test for the cleanup (main subject, second
large subject, strong and faint speckles, background haze) and an
e2e corner grid assertion that no non white pixels remain in the
removed background. Full test result recorded in the commit.

## Update - Phase 62: combined privacy note in Other, clearer local remover labelling

The two privacy sentences that repeated each other, one under the upload
controls and one in the Other section, are now a single combined note
that lives only in Other. It reads "Everything runs locally in your
browser. Your photo is never uploaded anywhere and settings are saved in
this browser only." The old privacyNote key was removed from all 15
languages and the Photo section no longer shows a privacy row, so the
upload card is shorter and the statement is not repeated on screen.

The remover button was renamed from Remove background to Local
background remover in all 15 languages, and while a removal runs its
label changes to Processing and it stays disabled. A single hint sentence
under the button warns that the local remover may take a while and be
less accurate, and points to the alternative remover link below it for
complex photos. New keys processing and localRemoverWarning were added
to every language with placeholders intact.

Verified with a full npm test run. E2E now asserts the combined note is
present in Other and absent from the upload card, the new button label,
the one sentence warning, and the Processing label while removal runs,
plus the previous removal pixel checks.

## Update - Phase 61: browser AI remover prototype behind the Remove background button

The user approved prototyping a real model behind the existing button
before deciding whether it earns its download size. The integration
uses the imgly background removal library with the small quantized
ISNet model (isnet_quint8, about 40 MB), imported dynamically so the
initial page download is unchanged. A first use in headless Edge took
about 85 seconds in this environment, almost all of it downloading
model and runtime files from the imgly CDN at backup connection
speeds, with the notice showing download progress once fetching
starts. Inference itself on the small test image completed in a few
seconds single threaded, since the preview host is not cross origin
isolated and WebAssembly threads stay off. On broadband the download
should take seconds rather than a minute, and the browser caches the
files so later removals in the same browser skip it. The photo never
leaves the device. Only model files are fetched.

Any failure in that path, offline, CDN blocked, or a low memory
device, falls back silently to the Phase 60 backdrop flood fill, so
the button always produces a cutout. The trade-off to judge in use is
quality on real portraits, especially hair and busy backgrounds,
against that first download and the extra runtime chunks the build
now emits but only fetches on demand. E2E exercises the real button
with a long timeout for the first download and asserts the same
corner and subject pixels as the flood fill tests. If the model
download is unavailable in a test environment, the fallback path
satisfies the same assertions, which is deliberate.

## Update - Phase 60: gradient aware background removal

The first remover measured every pixel against the average of the
four corner colours with one fixed tolerance. Real backdrops failed
it in predictable ways. A left to right lighting gradient put the far
corners further from the average than the tolerance allowed, so the
fill stopped partway and left a backdrop slab behind. Noise on an
otherwise clean backdrop needed the tolerance loosened, which then
ate pale subjects. Hard binary edges left a pale halo of blended
pixels around hair and shoulders.

The remover now works in three steps. First it fits a smooth colour
surface with constant, linear, and quadratic terms in x and y to
border samples by least squares, so the expected backdrop colour is
known at every pixel including gradient falloff towards the corners.
Second it flood fills from border pixels matching that surface,
spreading to neighbours that match the surface or walk gradually from
a similar parent, with the tolerance derived from the border
residuals themselves instead of a magic constant, followed by a
majority pass that flips isolated speckles in both directions.
Third, boundary pixels get alpha from their distance to the surface
and their colour is unblended against the modelled backdrop colour,
which removes most of the fringe. A subject touching the border in a
different colour is still never seeded. This is still a backdrop
remover, not a general matting tool. Busy scenes and hair against
clutter remain the Alternative remover link territory, and processing
stays local at the 2400px cap. E2E adds a noisy red gradient backdrop
with a blue centre subject and asserts the corners clear to the white
fill while the subject pixels survive.

## Update - Phase 59: white paper toggle affects only the sheet, saved colour after reload fixed

Phase 58 took the correction the wrong way on the toggle. The user
clarified that switching the replacement toggle off must keep the
background colour on the cropped image itself, and that the checkbox
should only affect the surrounding paper. The tile renderer therefore
no longer takes the toggle at all and always fills transparent photo
areas with the chosen colour, in the crop editor, the live tiles,
HTML printing, the sheet PNG and PDF, and the single photo export.
The toggle now controls only the sheet around the photos. On it shows
the plain white page, and off shows the checkerboard sheet in the
preview and leaves the exported PNG margins transparent. Printed
output still forces a plain white page because physical paper has no
transparency. The label changed from Replace background with white to
White paper background in all 15 languages so the control no longer
promises to change the photos.

This was also the root cause of the saved colour bug. Choosing a
colour used to force the toggle back on, but unticking it later
persisted off across a reload, so a photo inserted after refreshing
got no fill even though the dropdown still showed the saved colour.
Re-picking the colour forced the toggle on again, which is why that
seemed to fix it. With the fill no longer gated on the toggle at all,
the persisted colour applies to the next inserted photo immediately.
E2E now asserts the crop editor keeps its red backing with the toggle
off while the sheet goes checkerboard, and replays the reported
sequence of choosing red, unticking, reloading, and inserting a
transparent photo that must come up red with no dropdown interaction.

## Update - Phase 58: crop background confined to the photo, remover renamed

Phase 57 filled the whole crop editor frame with the chosen colour,
which hid where the photo itself started and ended inside the fixed
4 to 3 frame. The colour now sits on a backing rectangle sized exactly
to the displayed photo, the same rectangle the dimming masks already
clip to, so the checkerboard margins frame the image and its true
bounds stay obvious. With replacement off, no colour rectangle is
rendered at all and the checkerboard shows behind transparent photo
areas as it did before Phase 57. The in-app button is now labelled
Remove background and the removebg.net link Alternative remover in all
15 languages, which separates the on-device flood fill from the
external AI service at a glance. E2E asserts the backing rectangle
matches the editor image rectangle, the frame keeps its checkerboard,
and the rectangle disappears when replacement is unticked.

## Update - Phase 57: paste photo, crop editor background, photo export, solid background removal

The crop editor still showed transparent cutouts on black because its
preview image was encoded as JPEG, which has no alpha channel. The
editor preview is now PNG and the editor window background is the
chosen background colour while replacement is on, falling back to the
checkerboard when it is off, so what is framed is what the tiles print.

Pasting now works two ways. A window paste listener loads an image
from Ctrl+V anywhere outside a text input, where text pasting keeps
its normal behaviour. Touch devices have no Ctrl+V, so the Photo
section gained a Paste photo button beside Choose and Take that reads
the clipboard with the async clipboard API and shows a translated
notice when no image is available or permission is denied.

The Crop section has an Export button beside Rotate. It rebuilds the
transformed photo at full source resolution instead of the 2400px
preview cap, applies the crop box through the same tile renderer the
sheet uses, and downloads a PNG named after the source photo. Rotation,
flip, background colour, and grayscale all carry over, and with
replacement off the PNG keeps its transparency.

On the in-app remover question, a real AI cutout in the browser is
possible with a model library, but it means downloading tens of
megabytes of model weights on first use and noticeably slower results
on phones, which fights the small static site this app is. An API
service would upload the photo, which breaks the on-device promise.
The button shipped here is the honest middle ground. It flood fills
solid studio backdrops from the borders using the four corner colours
as references, with a soft alpha falloff on the boundary, and replaces
the loaded photo with the transparent result so every later control
applies to the cutout. Passport style photos against a plain backdrop
are exactly the case it handles. Hair, busy rooms, and gradual
backdrops still belong to removebg.net, so the link stays under the
button. Processing is local, capped at 2400px like the preview canvas,
and a subject touching the border in a different colour is not seeded
or eaten. E2E covers the flood fill on a red backdrop with a centre
square, the paste event, the mobile paste button, the exported PNG
dimensions, and the crop editor showing the red background.

## Update - Phase 56: background colour dropdown, paper centred again

The paper had drifted to the left of the workspace. Phase 55 put a 48px
margin-left on the preview scaler while the workspace centres its grid
item with safe centering. The margin box then overflowed the grid area
by a few pixels once padding and the scrollbar were counted, and safe
centering falls back to start alignment on overflow, so the sheet
snapped to the left edge. The margin is removed. The desktop fit
calculation now reserves 96px instead of 48px, which centering splits
to both sides, so the paper is centred and the left half still leaves
room for the bracket and its label. Mobile keeps the single 48px
reserve because its fit maths already subtracts 48px of general slack,
and doubling it shrank the sheet until its top fell below the open
controls sheet in e2e. E2E asserts the page centre matches the
workspace centre at fit zoom.

Transparent photos (for example cutouts from a background remover)
showed the checkerboard through to the exported tiles because the tile
renderer only ever filled white. The Photo section now has a Background
colour dropdown with white, red, and blue presets plus a custom entry
that reveals a colour control and a hex text input. The setting stores
the mode and the hex value, defaults to white for old saved settings,
and choosing any entry also turns the Paper section replacement toggle
back on so the colour visibly applies. All five new strings are in all
15 languages. The shared tile renderer fills the chosen colour before
drawing the photo, so the live preview, HTML printing, PNG, and PDF all
show it behind transparent pixels, and a link under the dropdown points
to removebg.net. E2E drops a transparent PNG with only a centre square
and samples a tile corner through the white, red, and custom green
fills.

## Update - Phase 55: bracket outside the paper, packing mode checkbox

The in-paper bracket and label could cover the edge of the first photo
column. The bracket now sits outside the left edge of the sheet in a
48px gutter that the fit calculation reserves whenever copies exist,
and its cm label sits left of the line so nothing overlays the paper at
all. Because the bracket lives beside the scaled page instead of inside
it, its height is computed in screen pixels from the same preview scale
the page uses. A new persisted checkbox in the Paper section, "Pack
different sizes together" in all 15 languages, switches the engine
between the optimized packing and the original grouped packing where
each size starts a fresh row and wraps only within its group. The
setting defaults to optimized for existing users because old saved
settings have no field and the normalizer keeps the new default. The
stacked layout and the grouped layout were both verified in e2e at
the same counts, including the strip label changing from 6 cm to
10.4 cm for that arrangement. Desktop and mobile screenshots confirmed
the outside bracket clears the paper on both layouts.

## Update - Phase 54: used height bracket on the left of the sheet

The user asked for the used height back, but as a bracket drawn on the
left side of the paper like a dimension line, instead of the toolbar
readout reverted in Phase 53. The layout result again reports the strip
height in mm (top margin plus stacked content plus bottom margin). The
preview draws a terracotta bracket with end ticks in the left margin,
spanning exactly that strip and capped at the paper edge when copies
overflow, with a rotated label in cm such as "12.2 cm" so a scrap strip
of at least that height can be found before printing. The label font is
counter scaled by the preview scale so it stays readable at fit zoom.
The bracket is a preview aid only. Print CSS hides it and the canvas
exports never drew it, so printed sheets stay clean.

## Update - Phase 53: short copies stack in columns, readout reverted

The Phase 52 shelf put only one short copy in the width beside a tall
photo per row band. The rest of that column stayed empty and the next
short copy forced a new row below the tall photo, which the user showed
in a screenshot with 2x1 copies. Packing now tracks columns inside each
row band. A copy that is no wider than a column and fits under its
existing copies within the band height stacks there, preferring an
exact width match and then the tightest height fit. Otherwise it opens
a new column in the band, or a new band when the usable width is full.
The reported 3x4 plus two 2x3 plus six 2x1 case now fits one 40mm band
with the 2x1 copies in two columns of three, instead of spilling to a
second row. Row bands are still the unit for the row count and for
straight cuts between bands. Inside a band, stacked copies cut along
their own guide lines. The used strip height readout from Phase 52 is
reverted in full at the user request, including its toolbar line, its
strings in all 15 languages, and the strip fields on the layout result.
The mobile toolbar height bound is back at 155px. Desktop and mobile
screenshots confirmed the stacked columns and the compact toolbar.

## Update - Phase 52: mixed sizes share rows, used strip height readout

Packing used to start a fresh row for every size group, so the width left
beside a short row stayed empty and the sheet stacked taller than needed.
Copies are now queued tallest first (ties by width, then input order) and
fill each row across size boundaries, wrapping only when the next copy
would exceed the usable width. Tallest first matters. Plain input order
can make the stack taller, because a tall copy placed beside a short row
extends that row while its own size still needs a full row below. With
the tallest copies setting each row height, shorter sizes only reuse
leftover width. Rows stay aligned bands, so straight cuts between rows
still work and a cut strip keeps every copy whole. The ID Mix preset now
stacks in 102mm instead of 134mm. The single size full page presets are
unchanged. The layout result also reports the strip height, meaning top
margin plus photos and gaps plus bottom margin, and the leftover paper
height clamped at zero. The toolbar above the sheet shows both next to
the paper size, so a scrap strip of exactly the used height can be
measured, loaded again, and reused for more prints. The readout is
hidden when there are no copies, and all 15 languages carry the new
string with the same placeholders. The mobile toolbar height bound in
e2e rose from 155 to 185px to cover the extra readout line, and desktop
and mobile screenshots confirmed the mixed rows and the wrapped readout
look right.

## Update - Phase 51: edge guides print again, gap lines ring every photo

Phase 50 hid the dashed edge guides from print and exports at the
request in that report. The user then corrected that the border should
stay, so Phase 51 reverts it. The print stylesheet no longer hides the
tile guide border and the export canvas strokes it again, exactly as
before Phase 50. The Phase 50 reasoning about a dashed frame on the
printed photo no longer applies. The gap cut lines also changed shape.
They used to run only between neighbouring photos. Each photo now
contributes four edges offset outward by half the gap, so a 4mm gap
puts lines 2mm from the photo on the left, right, top and bottom,
including the outer edges of the sheet where the offset lands in the
margin. Neighbouring offsets coincide at the centre of the shared gap,
collinear pieces merge into continuous lines, and corners join up.
Lines that would fall off the page because the margin is smaller than
half the gap are skipped. The checkbox label is now "Cut lines around
photos" in all 15 languages.

## Update - Phase 50: no dashed border on prints, optional mid-gap cut line

The thin cut guides toggle drew a dashed border on the edge of every
photo, and that border also printed and exported, leaving a dashed frame
on the printed photo itself. Edge guides are now a preview aid only, so
the print stylesheet hides them and the export canvas no longer strokes
them. A new Paper checkbox, "Cut line in middle of gap", draws a dashed
line centred in the white space between neighbouring photos instead of
on the photo edge. It shows in the preview and does print and export,
because its job is to guide the cutter. Cutting along it keeps half the
gap as white padding on each photo, which is what some customers want.
Segments come from a pure helper in the layout engine that pairs photos
separated by exactly the gap setting and draws only over their overlap.
The white background toggle is unchanged. It fills transparent areas of
a PNG photo with white and makes the exported sheet background white
instead of transparent. Opaque photos like JPG files look the same
either way.

## Update - Phase 49: crop with no sizes, free ratio readout, slim mobile handles

With every photo size removed there was no editing target, so the crop box
and handles never rendered and the ratio dropdown and zoom slider stayed
disabled. The crop now falls back to a pseudo size that holds the shared
box, and every crop edit mirrors onto the pseudo size when the size list
is empty. Sizes added later seed from that shared box through the Phase 47
paths, so cropping first and adding sizes later keeps working in both
orders. In Free mode a readout under the dropdown shows the current box
width to height as the best simple fraction and updates live while
dragging. On mobile the crop handles shrink to slimmer pills and corner
dots at reduced opacity so they cover less of the photo.

## Update - Phase 48: crop masks dim only the photo, not the frame margins

After a reset the crop box covers the whole photo again, yet darkened
bands remained beside the photo. The four mask elements were sized from
the frame edges, so they also dimmed the checkerboard margins where the
photo does not fill the fixed 4:3 editor frame. That made a reset photo
look inset inside a dark overlay, as if it were still cropped. The masks
are now clipped to the displayed photo rectangle. They dim only photo
area outside the crop box. A kept non-Native ratio still dims the photo
outside that ratio framing by design, since reset preserves the chosen
ratio. Reproduced headlessly by cropping with a real mouse drag, pressing
Reset, and comparing mask rectangles against the photo rectangle before
and after the fix.

## Update - Phase 47: sizes added after cropping inherit the crop

Cropping mirrored the shared box onto every size that existed at crop
time, keyed by size id. A size added afterwards by a preset button, a
custom size, or a preset with fresh ids had no stored box, so it resolved
to a full framing of the original photo and the crop appeared lost when
the user picked a size after cropping. New sizes are now seeded with a
copy of the shared stored box at creation time in all four creation
paths. resolveBox also falls back to any stored shared box when a size
has none of its own, which covers user preset application and any future
creation path. Sizes created before any crop still seed nothing and show
the uncropped photo, which is correct.

## Update - Phase 46: cover-fit tiles and a 4x3 preset size button

Tiles used to letterbox the shared crop box when the crop ratio differed
from the tile size, leaving white or empty bars. The user expects the
cropped photo to fill every tile like a normal print. drawBoxToCanvas now
cover-fits the box centred on the tile. It takes the centred sub-rectangle
of the box matching the tile aspect and scales that to fill the tile, so
overflow is cropped equally from both sides with no gaps and no
distortion. A crop made at 3:5 printed in a 3x4 tile therefore zooms the
middle until the sides match the 3x4 format. Matching ratios are
unchanged and still fill the tile exactly. This supersedes the letterbox
choice from Phase 42. The Add a preset size row also gained a 4x3 button,
which adds a landscape 4 by 3 cm size or one copy of it. The crop ratio
dropdown picks it up automatically as the already listed 4:3 ratio.

## Update - Phase 45: Native default ratio, reset keeps ratio, smoother crop dragging

Native is now the default ratio mode when a box has no stored ratio, and
the dropdown lists Native above Free. Reset used to clear all stored boxes,
so the ratio fell back to the first photo size aspect and the dropdown
showed that size ratio after a reset. Reset now writes a full framing box
carrying the ratio and custom aspect that were chosen before the press,
converting the legacy size mode to a custom aspect so the shown value
survives. Crop dragging felt laggy because every pointer move recomputed
tile previews for all sizes, including a canvas JPEG encode per size per
move. Tile previews now stay frozen while a handle drag, pinch, or zoom
slider drag is active and refresh once on release. The crop box and masks
are plain styles, so they still follow the pointer every move.

## Update - Phase 44: one crop ratio dropdown with every ratio, no size buttons

The Phase 43 dropdown was still disabled until a photo was loaded and sat
under a row of photo size chips that selected which size box was being
edited. The user could not click the dropdown without a photo and asked
for the size buttons to go away with all ratios in the dropdown, Free and
Native first. The Crop card now has one Crop ratio select. Its options are
Free, Native (the original photo aspect, a new ratio mode), 3:4, 4:3, and
then each photo size ratio reduced to its simplest fraction with
duplicates removed, so the defaults read Free, Native, 3:4, 4:3, 2:3,
3:5, 2:1. Size ratios are stored as a custom aspect on the box. With no
per-size editing target the crop becomes one shared box. The stored
record stays per size for rendering, but drags, pinch, zoom, and ratio
changes mirror the same fractions and mode to every size, and tiles still
letterbox a mismatched ratio instead of stretching. The select is enabled
whenever at least one size exists and a ratio picked before loading a
photo is stored on every size and applied once the photo arrives. This
supersedes the per-size editing target from Phase 39 while keeping its
exact box rendering rule.

## Update - Phase 43: crop ratio as one dropdown, not a second button row

Phase 42 rendered the ratio modes as a second row of chips directly under
the photo size chips. With both rows using the same chip style, selecting
a size and a ratio highlighted one button in each row, which read as two
buttons selected in a single group. The ratio row is now a single labelled
select named Crop ratio. The size chips stay as the only button row. The
first option shows the current value as Size with the selected size label
in brackets so its relation to the row above is clear. The ratio data
model, drag behaviour, and tile rendering are unchanged from Phase 42.

## Update - Phase 42: crop ratio modes 3:4, 4:3, and freeform

The crop box aspect was locked to the selected photo size, so a portrait
size could only ever produce a portrait crop. Each size box now carries a
ratio mode. Size keeps the previous behaviour and follows the size aspect.
The 3:4 and 4:3 modes lock the box to that aspect instead. Freeform stores
an independent box height fraction, and its edge and corner handles move
only their own edges while the zoom slider and pinch scale both axes
together. Old saved settings load unchanged because the new fields are
optional and normalizeCrop tolerates their absence. When the crop ratio
differs from the tile size, drawBoxToCanvas fits the box inside the tile
preserving aspect with clear or white bars rather than stretching the
photo, which keeps the Phase 39 rule that tiles show exactly the box
content. Matching ratios fill the tile exactly as before. Writing geometry
assertions for the freeform handles exposed a pre-existing drag bug. The
handle math subtracted the viewport relative photo offset from window
client coordinates, so edge drags landed at the wrong photo position
whenever the crop card was not at the top of the window. The drag start
now shifts the photo rect by the viewport origin into client coordinates.
The move drag used deltas only and was unaffected. E2E covers the 4:3 and
3:4 box aspects, freeform top and left handle independence, and switching
back to Size, with 124 checks green.

## Update - Phase 41: AGENTS.md session rules file

New sessions were losing the working rules established in chat, so they are
now written down in a root `AGENTS.md` that coding agents pick up
automatically. It records the phase workflow (one phase per commit, push after
every phase, phase number is the next integer after the highest in git log),
the version bump rule (sub-version equals phase number, updated in
`src/version.ts`, `package.json`, and the e2e assertion in the same commit),
the TODO and NOTES update duties, the no em dash or semicolon style rule, and
the standing invariants for layout math, print sizing, the crop model, camera
delegation, i18n coverage, PWA updates, and GitHub Pages deployment. The
AGENTS.md file itself ships as Phase 41 with the version bumped to v1.41.

## Update - Phase 40: mobile Take Photo delegates to the system camera app

The Phase 38 flash toggle drives the `torch` MediaTrackConstraint, which
many phones never expose to web pages (iOS Safari has no torch support at
all, and several Android devices report no torch capability), so the flash
button was a dead end on mobile. There is no web API to fire a photo flash
or control the native camera UI. Take Photo therefore delegates on mobile
devices—a narrow viewport, a coarse primary pointer, or an Android/iOS
user agent—to the hidden capture file input (`accept="image/*"
capture="environment"`). The browser launches the phone's own camera app,
which brings its working flash, HDR, and focus controls, and the captured
photo returns to the page as the selected file through the normal upload
pipeline. Desktop keeps the Phase 36 in-app camera, and there the flash
button is now hidden entirely when the track reports no torch instead of
rendering disabled.

## Update - Phase 1: TypeScript + React migration (supersedes decision 1 below)

Decision 1 was reversed on user correction ("the task was in typescript +
react"): the vanilla build was rewritten as a proper **React 19 +
TypeScript + Vite** app (`src/App.tsx`, `src/layout.ts`, `src/i18n.ts`,
`src/types.ts`, `src/exportUtils.ts`, `src/main.tsx`). jsPDF is now an npm
dependency instead of a CDN script (the built-in fallback PDF writer is
kept and unit-tested in `tests/pdf.test.mjs`). Deployment: GitHub Pages via
`.github/workflows/deploy.yml` (builds `dist/` in CI. Enable once under
Settings → Pages → GitHub Actions), Vercel via its Vite preset. Unit tests
import the TS engine directly (Node type-stripping). E2e serves
`vite preview`. All feature behaviour and test coverage carried over.

## Update - Phase 2: warm retro redesign

UI restyled to a warm, retro photo-shop look (cream paper, brown ink,
terracotta/mustard accents, serif headings, dashed coupon-style cards and
buttons) - deliberately plain/hand-made feeling rather than glossy "AI"
styling. CSS-only change in `src/index.css`. Print styles deliberately
unchanged (forced white page, no textured backgrounds printed).

## Update - Phase 3: fixed paper workspace, scrolling sidebar

Layout now behaves like a desktop app (cf. PhotoSheet screenshot): the
left control sidebar scrolls independently (`overflow-y:auto` within the
viewport height) while the paper/preview pane stays put. The preview area
has its own scroll region for very tall sheets. On mobile the layout
falls back to normal page flow (preview first, controls below).

## Decisions made without asking (user was asleep)

1. **No React/TypeScript runtime. Vanilla ES2020 in `app.js`.**
   The spec asked for "TypeScript + React, no build step" *and* listed
   deliverables `index.html / style.css / app.js`. A no-build React app
   needs an in-browser transpiler or CDN imports, which makes the page
   depend on a third-party CDN just to boot (and breaks `file://` use).
   I chose dependency-free classic scripts that work from GitHub Pages,
   Vercel, a static server, or by double-clicking the file. Type shapes
   are documented with JSDoc, and the logic is split into small render
   functions so it can be ported to TS/React later without algorithmic
   changes. The pure layout engine (`layout.js`) is framework-free either way.
2. **Extra file `layout.js`** beyond the listed deliverables: the packing
   engine is isolated so Node can unit-test it exactly as the browser runs it.
3. **"White-background replacement"** is interpreted as compositing:
   transparent areas of the (cropped) photo are filled white when the
   toggle is on. When off, PNG keeps transparency and the preview shows a
   checkerboard. Page background outside photos behaves the same way.
4. **Cut guides** are drawn in the preview *and* in PDF/PNG exports
   (thin dashed border per photo) - turn the toggle off for clean prints.
5. **Overflow copies** are shown in the preview with a red dashed outline
   and excluded from print/PDF/PNG, with a warning banner. A single photo
   wider/taller than the usable area is flagged separately.
6. **Counters clamp to 0-99** per size (the spec's "0-N" needed a number).
7. **PDF export**: jsPDF via CDN is primary. If the CDN is unreachable a
   small built-in PDF writer embeds the same JPEG at the exact page size,
   so export never hard-fails offline. Both paths are tested.
8. **Sample photo** is generated on a canvas (no binary asset to license).
9. **Camera capture** is a separate button/input (`capture="environment"`)
   so the main picker still offers the gallery on mobile.
10. **Defaults**: A4, margin 10 mm, gap 2 mm, guides on, white on,
    counters pre-set to the Passport preset (3×4 ×4 + 4×6 ×4).

## Testing performed

- **Unit (`node tests/layout.test.js`, 9 tests):** 300 DPI mm→px exactness;
  A4/F4/Custom packing, grouping (new row per size), wrapping within a
  group, margin/gap arithmetic, exact-fit boundary, oversized warning,
  zero margin/gap, zero counts, no overlaps between any tiles.
- **E2E (`node tests/e2e.mjs`, 40 checks, Playwright + Edge headless):**
  sample upload, file-picker upload, drag & drop, paper switch A4→F4→Custom,
  overflow warning, Mini/Passport presets, counter editing, user
  preset save/apply/delete, custom size add/remove, crop zoom + reset,
  EN↔ID switch, camera input attribute, print-media emulation
  (controls hidden, scale removed, mm preserved, tiles visible),
  PNG = 2480×3508 px for A4 @300 DPI, PDF MediaBox = 595.28×841.89 pt,
  PDF with CDN blocked (fallback writer), landscape PDF MediaBox
  = 566.93×283.46 pt for 200×100 mm, mobile viewport. Zero console errors.
- **Visual check:** desktop + mobile screenshots inspected.

## Bugs found & fixed during testing

- CSS class mismatch (`.tile:not(.fits)` vs the `.not-fit` class actually
  applied) made *every* tile show the red overflow outline and - worse -
  would have hidden all tiles in print. Fixed to `.tile.not-fit` and
  locked in with print-emulation assertions in the e2e test.
- Cut-guide `::after` was offset outside the tile but clipped by
  `overflow:hidden`; changed to a dashed border on the tile edge.

## What works

Everything in `TODO.md`: upload (picker / drag & drop / camera / sample),
per-size crop (pan, zoom via slider/wheel/pinch, flip, reset), all paper
presets + custom mm, margin/gap, guides, editable sizes with counters,
grouped row packing with overflow warning, built-in + user presets in
localStorage, live true-aspect preview, exact-mm printing, PDF (jsPDF +
fallback), 300 DPI PNG, white-background toggle, EN/ID, persistence of
settings (photo itself is intentionally not persisted), mobile layout.

## Known limitations

- **Single photo only** (per spec): one image is tiled at all sizes.
  Different crops per photo are not supported.
- Print exactness still depends on the printer/driver honouring
  100% scale and zero margins - the README documents the required dialog
  settings. PDF/PNG exports are exact regardless.
- EXIF orientation is left to the browser's image decoder (Chrome/Edge
  handle phone photos correctly in tests via `drawImage`). Not verified
  against a real camera file with rotation metadata.
- Pinch zoom is implemented but was only exercised via the zoom
  slider/wheel in automated tests (no touch device available).
- The built-in PDF fallback embeds one full-page JPEG, so fallback PDFs
  are larger than jsPDF's compressed output (same dimensions/quality).
