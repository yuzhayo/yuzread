# Library: continuous thumbnail rows and browse sorting

**Status: plan only.** The grid setting defines thumbnail dimensions. The Library is one vertically scrolling list at every setting. This supersedes the previous rule that reserved a full screen of space for each block of rows.

## What it should look like

Keep the existing 3:4 sizing and 12 px gaps. Each row starts 12 px below the previous row, including where the old page would have ended. If another title exists and even part of its frame fits, show that part immediately. At the end of the collection, stop after the last real row and the normal bottom padding.

Example: in an **828 × 600 px browse body** set to **4 × 2**, the existing sizing gives **192 × 256 px** covers. Rows start at **12, 280 and 548 px**. With nine titles, the top **52 px of title 9** should already be visible before scrolling. With only eight titles, that same space should be empty. The window clips the row; the artwork still fits inside its own frame as before.

## Where the work belongs

Paths are relative to `C:\Apps\yuzread`.

| Owner | Job |
|---|---|
| `screen/library/body/workspace1/LibraryBodyWorkspace1Grid.ts` | Keep the existing thumbnail sizing, Manual controls and Auto Fill. |
| `screen/library/shared/components/ThumbnailGridContract.ts` and `ThumbnailGrid.tsx` | Calculate which rows intersect the viewport and draw them at their continuous positions. |
| `screen/library/body/workspace1/LibraryBodyWorkspace1Browse.ts` | Supply the complete filtered, sorted title list and track selection by ID. `LibraryBodyWorkspace1Body.tsx` uses the visible range to request artwork. |
| `screen/library/body/LibraryBodyWorkspace1.tsx` and `workspace3/LibraryBodyWorkspace3GridThumbnail.tsx` (under `screen/library/body/`) | Relay and display the same layout in the passive Settings miniature. |
| `screen/library/body/workspace1/LibraryBodyWorkspace1Action.tsx` | Own the existing SORT control and its visible mode label. |

## Execution order and checks

1. **Replace page placement with row placement.** Use the existing effective column count for wrapping. A row's top is `12 + rowIndex × (coverHeight + 12)`. The scrollable content ends at the last row's bottom plus 12 px; a short list simply fits in the viewport. Remove the full-viewport jumps in both `browseWindow` and the renderer. Remove the separate `rows × columns` slice on pre-scan records so available thumbnails follow the same rule. Keep the fixed action band and native wheel, touchpad and keyboard scrolling. Changing density or resizing only changes geometry; keep the pixel offset unless the new list is too short, then clamp it.
   - **Check:** extend `tests/library-thumbnail-grid.test.mjs` with the 4 × 2 example above, a scrolled viewport cutting through a row, an empty list, an incomplete last row and the existing 1,500-title case. Measure row-to-row gaps across the former page boundary. There should be no trailing blank page.

2. **Make the preview and artwork agree with what is visible.** Reuse the same visible-row calculation for drawing, cover requests and the Settings miniature. Count a partly visible row at either edge. Pass enough information to the miniature to preserve the clipped offset and selected outline; it needs no files, title list or artwork requests. Validate its updated port and defaults together. Keep rendering bounded to the visible area plus the existing small buffer. The configured maximum grid setting is not a limit on the number of titles.
   - **Check:** in `tests/library-thumbnail-grid-smoke.mjs`, compare actual visible cover bounds rather than assuming the number of elements equals `rows × columns`. Check Manual and Auto Fill, before the first browse visit and after scrolling/resizing. A partial cover must load, select and open the correct title. Capture the 4 × 2 case in browse and preview.

3. **Verify SORT through the actual control and show the active choice.** The earlier read-only comparison found that, across the 177 imported titles, Oldest added matched A–Z and Newest added matched Z–A. The scan assigned addition order alphabetically within that batch. Keep the established meanings: **added** uses saved import order; **A–Z/Z–A** uses natural title-name order. Show the chosen mode on the closed control (for example, `SORT: A–Z`) using the existing labels. Preserve the selected title ID and group filter. If choosing a genuinely different order fails, trace the control → sorted IDs → displayed covers and fix the first mismatch.
   - **Check:** use `tests/library-collection-smoke.mjs` with `Cedar` and `Pine` scanned first, then `Lake` in a later scan. Oldest must show `Cedar, Pine, Lake`; A–Z must show `Cedar, Lake, Pine`; Newest and Z–A must reverse their respective orders. Exercise the visible dropdown by mouse and keyboard, not solely by setting its value through automation. Repeat a sort while scrolled in a larger list; check the selected ID, displayed covers and active mode.

4. **Verify and finish.** Run `npm run check:code`, the focused checks above and an isolated portable Library smoke on the rebuilt app. Verify the 12 px gap and visible partial row from measured bounds and a screenshot. Preserve daily portable data, logs and crash dumps across rebuild/QA; use fixtures for scans. No catalog migration, date reinterpretation, artwork cropping change or Reader/Chapter-table change is needed. Clean task-owned scratch, transfer the verified behavior into `AGENTS.md`, append the outcome to `README.md`, remove this temporary plan and its link, and follow the repository's diff review, commit and push procedure.

Completion means the operator can change thumbnail size, scroll through every available title with uniform spacing, see the next partial row, and tell which browse sort is active. Implementation and verification wait for `execute`.
