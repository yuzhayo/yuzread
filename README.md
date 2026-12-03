# Yuzread completed-work log

This is the operator's append-only record of completed outcomes. Entries stay in
time order, oldest to newest. Add new entries only at the bottom. Do not reorder,
rewrite or delete earlier entries; append a correction when an earlier result later
proves incomplete or wrong.

Current operating rules, architecture, file ownership, launch commands and unfinished
work live in `AGENTS.md`.

## 2026-11-22 — Strict modular Reader foundation

**Summary:** Yuzread's Reader was converted into a strict TypeScript application with
folder-visible ownership.

**Done:** Established generic area discovery, parent-local child registration, typed
connections, runtime validation, strict source checks and separate native/screen
boundaries.

**Why:** The operator navigates by folder and filename. Feature ownership needed to be
visible without reading implementation syntax or maintaining central child lists.

**Result:** Reader areas and children became independently owned modules. Invalid
duplicates, incompatible connections and cross-owner imports are rejected by focused
checks.

## 2026-11-23 — Complete GPU Reader workflow

**Summary:** Reader moved all loaded page drawing and smooth movement to the Pixi GPU
worker while retaining the existing archive workflow.

**Done:** Added all-page GPU rendering, bounded lossless tiles, joined mouse-wheel
momentum, zoom, same-folder chapter continuation, backward reload, bottom chapter
navigation, drag/drop, resource reuse and opt-in diagnostics.

**Why:** Scrolling needed to remain smooth while decoding continues without duplicating
full page pixels in DOM images or abandoning Reader's established geometry, cache and
failure behavior.

**Result:** Focused page, pixel, chapter, zoom, resize, reversal, cache and cleanup
checks passed. The application ceiling is currently disabled with `maxFPS: 0` for
operator comparison. Presented FPS and universal real-book performance remain
uncertified.

## 2026-11-24 18:39:52 +07:00 — Persistent Reader settings

**Summary:** Scroll speed and smooth-scroll duration became persistent Reader settings.

**Done:** Added shared setting-card and slider mechanics, validated numeric preference
schemas, atomic override storage, live worker updates and Reset behavior that removes
the saved override.

**Why:** User preferences needed to survive restarts without writing packaged defaults
or turning shared UI controls into Reader feature controllers.

**Result:** Saved values load before worker creation, update live and return to
configured defaults after Reset. Static, build and focused persistence checks passed.
Source checkpoint: `8dc6dba240c7000c5294da9ada325d26a527957f`.

## 2026-11-24 23:04:02 +07:00 — Stale Calibre association cleanup

**Summary:** Removed obsolete Calibre registry ownership without disturbing Yuzread's
selected CBZ default.

**Done:** Backed up and removed the absent Calibre capability tree, 78 ProgID roots,
78 extension references, three RegisteredApplications values, 20 association-toast
values and six Explorer Open With values.

**Why:** Windows still exposed paths to Calibre executables that were no longer
installed.

**Result:** Yuzread remained the protected `.cbz` default with the same UserChoice
hash. Cleanup evidence is stored under
`.runtime/calibre-cleanup-20261124-230402/`.

## 2026-11-24 23:43:08 +07:00 — Portable three-application suite and native CBZ opening

**Summary:** Yuzread became an isolated portable suite with independent Reader,
Library and Downloader apps, and Reader became the native CBZ opener.

**Done:** Added role declarations, three branded executables, independent base windows,
a Library-default thin launcher, portable-local data/cache/log/crash ownership,
portable ZIP/checksum assembly, per-user CBZ registration and cold/running Explorer
file delivery through the existing Reader workflow.

**Why:** Each application needs a clear identity and ownership boundary while sharing
one runtime. Native opening must not expose filesystem paths to screen code or create a
second Reader workflow.

**Result:** Fresh static checks and 23 focused identity, launcher, portable, schema and
external-open tests passed. Real packaged CBZ checks previously passed cold and
already-running opening through Pixi Reader. Source checkpoint:
`df341362dca3e870632cc74c2f12e7cf20255ffd`.

## 2026-11-24 23:46:08 +07:00 — Permanent workspace onboarding contract

**Summary:** Workspace knowledge was consolidated so a new agent can continue without
the operator retelling the project history.

**Done:** Rebuilt `AGENTS.md` around identity, project goal, architectural reasons,
strict operating rules, current state, unfinished work and a complete explained file
tree. Defined this file as the append-only completed-work log.

**Why:** The previous documents mixed current rules, superseded statements, historical
measurements and temporary task details, making it difficult to identify the current
truth.

**Result:** Current operating knowledge now has one permanent owner, generated folders
are visibly classified, and every completed workspace change must be documented,
validated, committed and pushed before it can be reported complete.

## 2026-11-27 20:24:44 +07:00 — Development state moved into the repository

**Summary:** Development-launcher userData now stays inside `C:\Apps\yuzread`; the
legacy `%APPDATA%\Yuzread` profile was moved, and the workspace documentation now
records where each launch mode keeps its state.

**Done:** Changed the non-portable userData fallback in `electron/main.cts` to
`.runtime\dev-userdata\<application.userDataFolder>`. Moved the existing development
profile, including `load-folder.json` and `reader-preferences.json`, into
`.runtime\dev-userdata\Yuzread` and removed the old `%APPDATA%` directory. Added the
development-state section, file-map entries and an updated checkpoint to `AGENTS.md`.

**Why:** Daily use is the portable suite, but development launchers were still writing
Reader JSON outside the project folder. Keeping both launch modes inside their own
owned folders makes the storage boundary visible and prevents stale external state
from being mistaken for the portable product's data.

**Result:** `npm run check:code` passed and both `build:electron` and
`build:suite-runtime` succeeded. A short development Reader launch stayed responsive
while writing fresh Electron state (`lockfile`, `blob_storage`, `DIPS-wal`) into
`.runtime\dev-userdata\Yuzread`; the old `%APPDATA%\Yuzread` path was not recreated
and both Reader JSON files retained their values. The test process was closed
gracefully. Portable daily-use state at `portable\Yuzread\data\reader\` was untouched.

## 2026-11-28 — Separate Momentum duration setting

**Summary:** Reader gained an independent Momentum duration card in Setting Screen that
controls how long wheel movement continues after the last input, separately from Smooth
scroll.

**Done:** Added a `momentumDurationMs` validated preference (100–2000 ms, step 10, default
200 ms) with its own Setting Screen section card, live apply, persistence and Reset.
Threaded the value through the body contract, Windows Area ports, Reader body effect,
Pixi surface and worker policy. The worker now spreads the remaining wheel credit across
the configured momentum window, so a shorter setting stops sooner without changing the
total distance one wheel notch scrolls.

**Why:** The operator wanted stopping feel to be tunable on its own; Smooth scroll already
controls how softly input is absorbed, so coupling both behaviours in one slider left no
way to shorten or lengthen the tail without also changing the smoothness.

**Result:** `npm run check:code` passed (66 production files, strict types, formatting and
contract checks) and `tests/contract.test.mjs` passed all 49 cases, including wheel travel,
reversal, smooth-duration pacing and section discovery. Measured travel stays at 3600 px
for twenty 100 ms-spaced notches at 200 ms momentum and above; a single notch still stops
inside its configured window. Scroll Anywhere outside-window capture was not delivered in
this entry and remains unfinished work.

## 2026-11-28 - Scroll Anywhere outside-window wheel capture

**Summary:** Reader gained a latched Scroll Anywhere toggle immediately left of Scroll
Speed. While it is on, ordinary vertical wheel input scrolls the manga even when the
pointer is outside the whole Reader window and another application has focus.

**Done:** Added a bundled Windows low-level wheel-hook helper
(`electron/reader/ReaderGlobalWheelHost.cs`) compiled at build time into
`electron-built/reader/ReaderGlobalWheelHost.exe`, plus the native lifetime adapter
`ReaderGlobalWheel.cts`, trusted IPC routes and runtime-validated preload capabilities.
The helper consumes wheel input only while armed, only outside the Reader window, only
without Ctrl/Shift/Alt/Win and only for vertical deltas; everything else passes through
untouched, injected events are skipped and the Reader never takes focus. The screen side
adds `WindowsAreaBtnScrollAnywhere.tsx` (component `reader.scrollAnywhere`), Windows Area
state relay, Body wheel/readiness ports and `injectExternalWheel` in `BodyReaderPixi.ts`,
which reuses the shared wheel advance path and configured scroll speed. The latch is
session-only, defaults to OFF every launch, is never written to preferences, and
minimize/hide pauses capture without unlatching.

**Why:** Reading long pages meant moving the pointer back over the Reader between every
few notches, and focus-following capture would have broken normal use of other windows.
A single bundled helper keeps the outside-window path exclusive and cheap, while the
latch makes the state explicit and reversible.

**Result:** `npm run check:code` passed (69 production files, 23 type proofs) and
`tests/contract.test.mjs` passed all 50 cases, including the new latch-label and
connection checks. A focused `tests/scroll-anywhere-smoke.mjs` run passed: the helper
process count stayed at 0 before latching and 1 while latched, a single native wheel
event advanced the reader by 81 px, malformed external wheel input was rejected, the
toggle sat immediately left of Scroll Speed with matching row geometry, the latch
survived minimize/restore without changing window focus, and no Scroll Anywhere
preference appeared in `reader-preferences.json`. `npm run build:portable` rebuilt the
portable product with the helper at
`portable/Yuzread/resources/app/electron-built/reader/ReaderGlobalWheelHost.exe`; the
portable Reader started with capture OFF (0 helper processes) and preserved
`data/reader/reader-preferences.json`, logs and crash dumps.

## 2026-11-28 - Scroll Anywhere wheel direction corrected

**Summary:** Scroll Anywhere outside-window scrolling now moves the manga in the same
direction as the wheel. Wheel-down scrolls down and wheel-up scrolls up, matching the
in-window reader.

**Done:** Converted the Windows `WM_MOUSEWHEEL` sign to the browser wheel convention
inside the mouse hook helper (`electron/reader/ReaderGlobalWheelHost.cs`), where the raw
OS delta is negated before it is emitted, and documented the convention on
`ReaderExternalWheel.delta` in `ShellHost.d.ts`. No screen-side or adapter-side
compensation was added, so the helper's stdout protocol, the native adapter, preload and
Reader wheel path all keep one convention. `tests/scroll-anywhere-smoke.mjs` now asserts
both directions (positive delta advances, negative delta reverses) and counts only the
helper processes started by its own launched Reader, so an unrelated open Reader window
no longer makes the check fail.

**Why:** Windows reports wheel-away-from-user as positive while the reader's wheel path
uses the browser convention where wheel-toward-user is positive. The helper previously
forwarded the raw Windows value, so an outside-window wheel-down gesture scrolled the
page up. The original smoke test sent `delta: 120` and asserted downward movement, which
encoded the inverted convention and hid the defect.

**Result:** `npm run check:code` passed (69 production files, 23 type proofs) and
`tests/contract.test.mjs` passed all 50 cases. The helper was recompiled by
`npm run build:helper` (the previous binary was published aside first because a running
Reader held it open) and `tests/scroll-anywhere-smoke.mjs` passed: one positive notch
advanced the reader 81 px, one negative notch reversed it, malformed input was rejected,
the latch survived minimize/restore without changing focus, and nothing was written to
`reader-preferences.json`. A real outside-window wheel gesture in the portable product is
still the operator's confirmation step; the automated check covers the helper-to-reader
direction contract, not the physical mouse.

## 2026-11-28 12:15:30 +07:00 - Windows file-association state verified and checkpoint refreshed

**Summary:** The machine's CBZ file-association state was re-verified by direct registry
inspection, and the workspace checkpoint was refreshed to the current implementation
commit.

**Done:** Confirmed `Yuzread.Reader.CBZ.1` still owns the `.cbz` ProgID, icon, open
command and `com.yuzread.desktop` identity, that `HKCU\Software\Yuzread\Reader\Capabilities`
and the `Yuzread Reader` RegisteredApplications value are present, and that the protected
`FileExts\.cbz\UserChoice` still reads `Yuzread.Reader.CBZ.1` with hash `gN3KQ9os0tY=`.
Confirmed no Calibre registration survives in `HKCU` or `HKLM` (Calibre2 capability tree,
Calibre ProgID roots, `calibre.exe`/`ebook-viewer.exe`/`ebook-edit.exe` application keys,
App Paths entries, RegisteredApplications values). Recorded the verified state and the
residual Explorer's own Open With history in `AGENTS.md`, and updated its checkpoint from
`225f279` to `d4ae8cd`.

**Why:** The 2026-11-24 cleanup entry recorded what was removed, but nothing in the
workspace re-confirmed the live machine state afterwards, and the checkpoint still named
a superseded implementation commit. Both facts matter to a new agent deciding whether
association work is outstanding.

**Result:** `AGENTS.md` now states the verified association layout, confirms the absence
of Calibre ownership, and records that the leftover `FileExts\.cbz` Open With history
(`Manga Reader.exe`, `readest.exe`, `Acrobat.exe`, `CDisplayEx.exe`) belongs to Explorer's
per-user history rather than to Yuzread and is not edited by this workspace. No registry
value was written or deleted during this check. `git status` was clean before the
documentation edit and the worktree is committed and pushed afterwards. The portable
wheel-hook helper binary matches its source build
(`electron-built/reader/ReaderGlobalWheelHost.exe` and the portable copy both SHA-256
`07D6E850382DEA3B6B0751150CDD15513D4C3D0262046CE5C7F58B01CAD056A1`, written
2026-11-28 11:59:48 after the 11:58:16 source change).

## 2026-11-28 14:25:00 +07:00 - Wheel momentum lands exactly instead of stopping mid-tail

**Summary:** The intermittent small ticks at the end of a wheel scroll were traced
frame by frame and fixed in the pure motion policy. The camera no longer stops while
it is still carrying velocity.

**Done:** Instrumented `tests/reader-pixi-smoke.mjs` to record worker `position`
messages with timestamps and main-thread rAF frames, then replayed one wheel notch.
The trace showed `blockedFrames = 0` and smoothly decreasing Pixi camera positions, so
tile loading and rendering were not the cause. The defect was in `advanceWheelGesture`:
it reported `moving: false` once `remaining < speed` and `velocity < 5 × speed`,
discarding the rest of the travel. Added a `settling` state to `WheelGesture` that
continues the residual with constant deceleration to exactly zero and keeps `moving`
true until the landing. Updated `tests/contract.test.mjs` from approximate travel
bounds to exact-travel assertions. The smoke fixture now copies the suite
`application.json` declarations and can replay operator-style preferences with
`--trace-user-settings`.

**Why:** At 42% speed the old policy stopped around `y = 751.81` with
`velocity ≈ 17.6 px/s` against an expected `756.0`. The last frames were real motion
being cut off, which reads as small ticks followed by an abrupt stop.

**Result:** `npm run check:code` passed (69 production files, 23 type proofs).
`tests/contract.test.mjs` passed 50/50, including exact travel at 60/120/165 Hz.
`tests/reader-pixi-smoke.mjs` passed normally and with the settings replay (42% speed,
650 ms smooth, 300 ms momentum), which landed at `756.0000` with zero velocity. Real
WebGL rendering, tiles, chapter handoff, reversal, zoom, resize and cleanup still
passed. The automated trace proves the exact landing and the removal of the early stop;
it does not prove the physical gesture feel, which remains the operator's confirmation
step. `portable\Yuzread` was rebuilt afterwards: the worker bundle now contains the
terminal brake, and the operator's `data` files kept identical SHA-256 hashes with logs
and crash dumps unchanged.

## 2026-11-28 20:38:24 +07:00 - Collapsible Library sidebar and three empty workspaces

**Summary:** Library now has a working dashboard layout before catalog content is
added: one collapsible sidebar and three entries paired with three empty workspaces.

**Done:** Added the persistent header toggle, Item 1/2/3 navigation, selected-entry
state and independently discovered Workspace 1/2/3 children. Collapsing keeps the
numbered controls usable, preserves selection and widens the workspace. Layout,
appearance and pair declarations live in Library JSON with parent-relative bounds.
Added validated optional area layout profiles and identity-only workspace relays;
parents continue to discover, place and connect features. Missing pairs are disabled
and diagnosed. Source implementation: `6bb9e1aa8b27e997d0eb78a391519cba7e1b95aa`.

**Why:** The operator wanted to see the Library layout and workspace switching work
without introducing catalog features. Citadel's main-shell sidebar supplied the
expand/collapse behavior reference.

**Result:** `npm run check:code` passed (81 production files); focused Library tests
passed 13/13 and existing contract tests passed 50/50. Real development and portable
Library checks passed for all three pairs, pointer/keyboard input, collapse,
inactive-workspace input isolation, native drag/window controls, default/minimum/
maximized window sizes and a deliberately missing pair. Three-app process/state
isolation passed. The portable suite and ZIP were rebuilt, and package/checksum
checks passed 4/4. All six original files under portable `data`, `logs` and
`crash-dumps` retained identical SHA-256 hashes through rebuild and isolated QA.
Workspaces contain only their labels; catalog behavior remains unimplemented.

## 2026-11-29 00:10:00 +07:00 - Fixed Library sidebar width and remembered layout

**Summary:** The sidebar no longer stretches with the window. It has its own fixed pixel width, changed only by dragging the divider, and Library now remembers its chosen workspace, collapse state and sidebar width across restarts.

**Done:** Sidebar and workspace are one configuration-declared flex row; the sidebar owns a fixed basis (284px initial, 200–420px drag range, 56px collapsed rail) and the workspace fills the remaining width. Added a draggable/keyboard-accessible separator owned by the sidebar, and a Library-only `library-layout.json` store reached through a validated `library:layout` capability. Startup restores the last layout; every change is merged into one atomic native write. Reader and Downloader are untouched.

**Why:** The operator rejected percentage-based sidebar sizing and asked for the two panes to be built side by side with their own stretch rules, plus remembered display state.

**Result:** `npm run check:code` passed (84 production files), 90 unit tests passed, and three-app isolation plus portable package checks (4/4) passed. Development and portable Library proofs passed divider drag, fixed width at default/minimum/maximized sizes, collapse width restoration, close/relaunch restore, keyboard selection and the missing-pair diagnostic without renderer errors. Rebuild and isolated QA preserved all six original portable `data`, `logs` and `crash-dumps` files with identical SHA-256 hashes; evidence is `.runtime/library-memory-preservation-20261129/`.

## 2026-11-29 00:47:00 +07:00 - Library header hamburger follows hover reveal

**Summary:** The hamburger no longer stays permanently visible; it now hides and reveals with the native Minimize/Restore/Close controls when the pointer enters or leaves the Library title bar.

**Done:** Removed the toggle's visibility override so it inherits the caption's hover visibility. Updated the real Library proof to verify the button is hidden off-hover, visible on hover, and still works by pointer and keyboard.

**Why:** The earlier exception existed because the collapsed rail had no other way to expand. The operator wanted one consistent hover-only header rather than a single permanent control.

**Result:** `npm run check:code` passed (84 production files), and the focused development and portable Library proofs passed with no renderer errors. Portable rebuild and isolated QA preserved all seven existing `data`, `logs` and `crash-dumps` files with identical SHA-256 hashes; evidence is `.runtime/header-hover-preservation-20261129/`.

## 2026-11-29 01:05:00 +07:00 - Library divider grip hidden and taller title bar

**Summary:** The visible white divider grip is hidden, and the Library title-bar hover band grows from 4% to 8% of window height.

**Done:** Set the configured separator grip opacity to zero while keeping its drag hit area. Raised `libraryWindowsBar` to 8% and shifted sidebar/workspace bands to y=8/height=92 in `screen/library/config.json`. Adjusted the focused proofs to the new band.

**Why:** The operator asked for the white line to disappear and for a taller windows area.

**Result:** `npm run check:code` and 90 unit tests passed; portable rebuilt with all seven persistent files unchanged.

## 2026-11-29 03:05:00 +07:00 - Workspace 1 split into action and body bands

**Summary:** The sidebar's first entry now reads `Library`, and Workspace 1 is a real content surface: an action band on top, a thin dividing line, and a body band holding one neutral thumbnail. The old `Workspace 1` heading is gone; Workspaces 2 and 3 are unchanged.

**Done:** Added the shared `Thumbnail` placeholder (empty box, no data) and extracted `WorkspaceFrame` from `WorkspaceSurface` so all three workspaces share one identity/visibility shell while only 2 and 3 keep the heading. `LibraryBodyWorkspace1` is now a local parent that discovers its `action` and `body` bands from its own `body/workspace1/` folder through an eager `import.meta.glob` registry, like the Reader settings screen discovers its section cards, and renders the configured divider between them in fixed order. New `workspaceAction`, `workspaceDivider`, `workspaceBody` and `thumbnail` presets plus the four `workspace1` part sizes live in `screen/library/config.json`. Tests gained a region-discovery/duplicate-rejection case, `Library` label and workspace1 part assertions, and the smoke proof now waits on `[data-workspace]` visibility and checks the action/body regions, absent heading and thumbnail.

**Why:** The operator asked for a reusable thumbnail component, a `Library` sidebar label, and a Workspace 1 whose action area sits above a divided body area, built with the parent/children contract instead of hardcoded layout.

**Result:** `npm run check:code` PASS (89 production files), 91/91 unit tests, development and portable Library proofs PASS with the new assertions, portable rebuilt with all seven persistent files under `data`/`logs`/`crash-dumps` keeping identical SHA-256 hashes. Local-child discovery uses the Reader's glob pattern rather than the earlier `AreaDiscovery` composite-child plan; nested children under a normal child are still unsupported. Catalog behavior remains unimplemented.

## 2026-11-29 02:56:00 +07:00 - Workspace 1 thumbnail fixed to a 3:4 shape

**Summary:** The Workspace 1 thumbnail now always renders as a 3:4 box and keeps that shape at every window size instead of stretching with the body band.

**Done:** `Thumbnail` now derives its shape from its own declared part pair: it renders `width: min(<width>cqw, <height x shape>cqh)`, `aspectRatio: <width> / <height>` and `height: auto`, so the declared width and height both cap the box and the ratio comes from configuration rather than a constant in shared code. The `thumbnail` part became `{ "width": 30, "height": 40 }`, the body band became a size container so `cqw`/`cqh` measure the body band, and the unit suite asserts the declared pair is 3:4. The smoke proof now measures the rendered thumbnail at default, minimum and maximized window sizes and requires 0.75 each time, with new `minimum-workspace1` and `maximized-workspace1` screenshots.

**Why:** The operator asked for a fixed 3:4 scale that stays stable across window sizes, with layout numbers still owned by `screen/library/config.json`.

**Result:** `npm run check:code` PASS (89 production files), 91/91 unit tests, development and portable Library proofs PASS with thumbnail boxes of 175x234, 109x146 and 314x418 (all 0.750). Portable rebuilt with all seven persistent files under `data`/`logs`/`crash-dumps` keeping identical SHA-256 hashes; evidence is `.runtime/library-layout-1795895565138-development/` and `.runtime/library-layout-1795895714054-portable/`.

## 2026-11-29 09:53 +07:00 - Library edge overlay and three-section title screen

**Summary:** Library uses the full window height. Hovering at the top reveals its controls without moving the dashboard. Clicking the thumbnail opens a three-color title screen in Workspace 1.

**Done:** The middle caption button maximizes/restores the previous bounds. The action and body bands meet directly at 9%/91%; the body has a 1.5 inset on all sides around the 3:4 thumbnail. TitleScreen is split into two equal columns: 65%/35% on the left and a single full-height section on the right. Mouse, Enter and Space open it; the sidebar remains usable.

**Why:** The permanent title-bar gap and horizontal divider took space from browsing. The separate section children give future title content a place of its own without coupling the thumbnail to Library navigation.

**Result:** Code checks passed for 94 production files, 93/93 unit tests passed, and development, portable and three-app window proofs passed. Four post-build package checks passed. All seven persistent files retained their names and SHA-256 hashes. Portable screenshots and measured rectangles are under `.runtime/library-layout-1795920764331-portable/`.

## 2026-11-29 10:29 +07:00 - Title Section 1 scales from its width

**Summary:** Section 1 stays half the title screen's width and keeps a 3:4 portrait shape.

**Done:** Replaced the fixed 65%/35% heights with a left column that gives Section 1 its calculated height and Section 2 the remainder. Section 3 retains the full right half.

**Why:** The cover's width should determine its height when the workspace changes size.

**Result:** Code checks passed. In one 716 × 760 portable workspace, the left sections measured 358 × 477.33 and 358 × 282.67. All seven persistent files kept their hashes. Evidence: `.runtime/library-title-ratio-preservation-20261129-102616/`.

## 2026-11-29 11:00 +07:00 - Clamp the title screen's left column

**Summary:** Widening Library from its normal size gives the added width to Section 3. The 3:4 cover and the section beneath it stay in place.

**Done:** Set a 358 px preferred width in Library config. On narrow or short windows the left stack shrinks to keep both neighboring sections visible. Section 2 receives the height below the cover.

**Why:** The previous live 50/50 split made the cover grow taller during a horizontal resize and could squeeze Section 2 out of view.

**Result:** Code checks passed. A single portable resize check measured the full 200 px increase in Section 3; Section 2 stayed 282.67 px high and retained 50 px when the window was shortened to 500 px. All seven persistent files kept their hashes. Evidence: `.runtime/library-title-clamp-20261129-105419/`.

## 2026-11-29 11:13 +07:00 - Give Section 2 a 25% height floor

**Summary:** Section 1 grows with the workspace until Section 2 reaches its minimum height. After that only Section 3 gets wider.

**Done:** Removed Library's fixed width cap. Its 3:4 cover uses half the available width up to a maximum of 75% of the workspace height.

**Why:** The fixed cap stopped the cover growing before the lower section had reached its intended 25% floor.

**Result:** Code checks passed. In the portable app at 916 × 760, Section 1 measured 427.5 × 570 and Section 2 measured 190 px high. Widening by another 100 px gave all 100 px to Section 3. All seven persistent files kept their hashes.

## 2026-11-29 11:23 +07:00 - Sidebar entries return to their workspace home

**Summary:** Clicking the highlighted `Library` entry from TitleScreen immediately brings back the action bar and thumbnail. Clicking a different entry opens its workspace directly.

**Done:** Connected sidebar reselection to the visible workspace frame. The frame manages the nested screen name; each workspace supplies its own screen content.

**Why:** The selected workspace ID stays the same while viewing a title. Setting that ID again did not express the user's intent to go home.

**Result:** Code checks and a focused portable navigation check passed, including keeping the thumbnail mounted when already home. All seven persistent files retained their hashes.

## 2026-11-29 11:26 +07:00 - Lower Section 2's minimum height to 20%

**Summary:** Library now reserves at least 20% of the title screen's height for Section 2.

**Done:** Changed the configured minimum from 25 to 20 and updated the layout assertion.

**Why:** This lets the 3:4 cover grow to 80% of the height before only Section 3 gets wider.

**Result:** Code checks passed. In a 760 px-high portable workspace, Section 2 measured 152 px at its minimum.

## 2026-11-29 11:53 +07:00 - Inset cover in Library title Section 1

**Summary:** Section 1 displays the shared 3:4 thumbnail, centered with a narrow purple margin.

**Done:** The title view supplies the same thumbnail part as browse. Section 1 fits it inside a 1.5% inset on all four sides and supplies no click action.

**Why:** The cover should occupy the marked area without changing the outer section layout.

**Result:** Code checks passed. A focused portable check measured a 347.25 × 463 cover in a 358 × 477.33 section and confirmed all four gaps. Screenshot: `.runtime/library-title-cover-20261129-114943/title.png`.

## 2026-11-29 13:04 +07:00 - Library Setting workspace

**Summary:** The third sidebar entry is now `Setting`. It opens Workspace 3 with one empty, collapsible `Section 1` below the existing heading.

**Done:** Copied the section card into `screen/library/shared/components/` and configured it in `screen/library/config.json`. The saved workspace ID is still `workspace3`.

**Why:** Library has its own card to fill when its settings are defined. Reader keeps its separate controls.

**Result:** Code and configuration checks passed. The portable window check verified selection, placement, an empty body, click-to-collapse and Enter-to-expand. All seven persistent files kept their hashes. Screenshot: `.runtime/library-setting-card-20261129-130253/setting.png`.

## 2026-11-29 13:12 +07:00 - Shorter Library section card header

**Summary:** The `Section 1` header in Library's `Setting` workspace is shorter.

**Done:** Reduced top and bottom padding from 5% to 1% of workspace height in the Library configuration.

**Why:** The header needed less space around its label.

**Result:** Code checks passed. At a 760 px window height the packaged header measured 33.375 px, with mouse collapse and keyboard expansion verified. The portable Library was reopened. Screenshot: `.runtime/library-setting-header-20261129-131116/setting.png`.

## 2026-11-29 13:22 +07:00 - Fixed Library launch layout

**Summary:** Library opens on `Setting` with a 200 px expanded sidebar and `Section 1` collapsed on every launch.

**Done:** Set the captured normal window geometry in the Library native config and the starting workspace, width and card state in its screen config. Last-session layout no longer overrides these values.

**Why:** The operator wants the same starting view after moving the window, opening the card or navigating elsewhere during a session.

**Result:** Code checks and six focused tests passed. Two packaged launches on the same QA profile matched, even after closing on Item 2 with a collapsed 420 px sidebar. Windows reported 1566 × 1111 at (491, 53) on the captured monitor. Seven persistent files kept their hashes during rebuilding and QA. Screenshot: `.runtime/library-fixed-start-20261129-131813/launch.png`.

## 2026-11-29 13:55 +07:00 - Inset Setting card and shorter Library sidebar items

**Summary:** Removed the visible `Workspace 3` heading, inset the whole Setting card and shortened all three sidebar items.

**Done:** Kept the card 12% down the workspace, with 1.5% side insets in both states. Sidebar rows now use 4% of navigation height with 1% gaps.

**Why:** Keep the card at its existing vertical position, give it space at both edges and bring the sidebar labels closer together.

**Result:** Code and configuration checks passed. At the saved launch size the packaged card had 20.25 px on each side and the sidebar rows measured 43.23 px. The portable Library was reopened. Evidence: `.runtime/library-setting-spacing-20261129-135333/`.

## 2026-11-29 14:46 +07:00 - Fixed spacing and chapter preview on the Library title screen

**Summary:** Workspace 1's title screen uses 12 px on the perimeter and 6 px on each side of an internal join, horizontally and vertically.

**Done:** Kept the visible cover at 3:4 and reserved the lower section's 20% minimum. Added the sticky-header chapter table with alternating row fills, local sorting and sample data, plus an unplaced reusable Library text button.

**Why:** The gaps between child edges should stay the same when the window changes size; the preview demonstrates table interaction before catalog work.

**Result:** Code checks and two focused configuration tests passed. The portable check measured the fixed gaps at two workspace sizes and verified scrolling, sticky headers and mouse/keyboard sorting. Screenshot and measurements: `.runtime/library-title-child-gaps-20261129-144255/`.

## 2026-11-29 15:03 +07:00 - One-column chapter preview

**Summary:** The Library title table shows only `Chapter name`.

**Done:** Removed the chapter-number cells and visible sort-direction text. Sorting keeps the header the same width. A thin draggable scrollbar overlays the rows below the header and fades when idle.

**Why:** Keep the preview simple and give the rows the full table width.

**Result:** Code and configuration checks passed. Portable verification confirmed the single column, mouse and keyboard sorting, pinned header, idle fade and dragging without a gutter. Screenshot: `.runtime/library-one-column-20261129-150033/title.png`.

## 2026-11-29 15:20 +07:00 - Title cover return and Section 2 controls

**Summary:** Clicking the upper half of the title cover returns to Library browse. Section 2 has a full-width title and four button slots.

**Done:** Placed a transparent return button over the cover's top half. Put the `Manga title` placeholder above `Open folder` and `Check updates`, with two blank disabled buttons beneath them.

**Why:** The cover provides a direct way back. The title and buttons establish the layout before folder, update or catalog behavior is defined.

**Result:** Code checks and two focused configuration tests passed. A packaged check verified both cover halves, pointer and keyboard return, four-button geometry and fixed spacing at default and minimum window sizes. All seven persistent files kept their hashes. Screenshot: `.runtime/library-title-actions-20261129-151733/title.png`.

## 2026-11-29 15:58 +07:00 - Grid Thumbnail controls and live preview

**Summary:** Setting's Grid Thumbnail card has row/column controls and a latched Auto Fill button on the left, with a live miniature of Workspace 1 on the right.

**Done:** Browse and preview share one session layout. Covers fit at 3:4 with fixed 12 px padding and gaps. Auto Fill uses the cover size at activation as its guide and restores the prior manual counts when turned off.

**Why:** The operator can see the actual grid while adjusting it, including on first launch before visiting Library.

**Result:** Code checks, geometry and configuration tests, and focused portable verification passed. At the captured launch size the grid seeded at 4 × 2; the 5 × 3 manual preview matched browse. After a resize and sidebar drag Auto Fill showed 2 × 2; turning it off restored 5 × 3. Screenshots: `.runtime/grid-preview-1795942688345-portable/`.

## 2026-11-29 16:04 +07:00 - Full-width thumbnail grid controls

**Summary:** The Horizontal and Vertical controls each span the same width as Auto Fill.

**Done:** Placed each label above a row with equal-width minus, value and plus cells.

**Why:** Use the available settings width and align both rows to the button below.

**Result:** Code checks passed. Portable verification confirmed equal cell widths and gaps and matching outer edges at launch and minimum window sizes. Screenshot: `.runtime/grid-preview-1795943062314-portable/setting.png`.

## 2026-11-29 16:13 +07:00 - Inline Grid Thumbnail labels

**Summary:** Horizontal and Vertical each sit on the same row as their minus, value and plus controls.

**Done:** Both rows share a label column and divide the remaining width equally among the three controls. Auto Fill spans all four columns.

**Why:** Keep the axis name beside its controls while retaining full-width alignment.

**Result:** Code checks and portable verification passed at the launch and minimum window sizes. Screenshot: `.runtime/grid-preview-1795943606117-portable/setting.png`.

## 2026-11-29 16:25 +07:00 - Equal Grid Thumbnail columns and Auto Fill state button

**Summary:** Horizontal, Vertical and Auto Fill are plain labels in the first of four equal columns.

**Done:** The Auto Fill state button reads `Off` or `On` and spans the three control columns. All three rows have a 38 px minimum height and retain the 8 px gaps without dividers.

**Why:** Make the state clear and keep all labels and controls aligned.

**Result:** Code checks passed. The portable check verified the equal columns, gaps, heights, toggle span and On/Off behavior at launch and minimum window sizes. Screenshot: `.runtime/grid-preview-1795944283373-portable/setting.png`.

## 2026-11-29 16:34 +07:00 - Taller uppercase Grid Thumbnail controls

**Summary:** `GRID THUMBNAIL` uses uppercase labels and `ON`/`OFF` text, with a 46 px minimum height for all three control rows.

**Done:** Added a 2 px blue-gray stroke behind the letters of the three row labels, raised the configured row minimum from 38 px, and capitalized the card's text in Library configuration.

**Why:** Make the labels stand out and give the controls more height while keeping the 8 px gaps and divider-free layout.

**Result:** Code and configuration checks passed. The portable grid check confirmed the taller equal-height rows and uppercase toggle states at launch and minimum window sizes. Screenshot: `.runtime/grid-preview-1795944853889-portable/setting.png`.

## 2026-11-29 17:03 +07:00 - Borders around the Grid Thumbnail labels

**Summary:** Each of the three row labels has a thin border around its full cell.

**Done:** Removed the letter stroke and centered the plain text inside a transparent, rounded 1 px border. The labels remain non-clickable spans.

**Why:** The requested outline encloses the whole label without styling the letters or turning the label into a button.

**Result:** Code checks and portable verification passed. All three label clicks left the grid unchanged, and the cells aligned with their controls at normal and minimum sizes. Screenshot: `.runtime/grid-preview-1795946604506-portable/setting.png`.

## 2026-11-29 17:18 +07:00 - Every Library cover opens its own title

**Summary:** Every generated cover in Workspace 1 opens the title screen by click, Enter or Space. The Settings miniature stays passive.

**Done:** Each demo record has a session ID. The grid passes that ID to the workspace, which finds the record and supplies it to the title screen. A supplied name replaces the `Manga title` placeholder.

**Why:** A title stays attached to its cover when it moves, and a future catalog can supply real records through the same navigation.

**Result:** Development and portable checks opened all 15 covers of a 5 × 3 grid and verified their individual IDs. Auto Fill moved a cover to another row without changing its destination; restoring manual sizing brought back the original 15 IDs. Two named test records rendered the correct headings in both source orders. Code checks passed and seven portable data, log and crash files matched before and after packaging and QA. Screenshot: `.runtime/grid-preview-1795947484762-portable/selected-title.png`.

## 2026-11-29 19:18 +07:00 - Library selection, groups and folder settings

**Summary:** One click selects a manga and displays its name; a Windows double-click opens it. The browse row filters by group and sorts in four orders. The shorter 5% caption still reveals from the top 1%, and the first sidebar entry aligns with the title cover at 12 px.

**Done:** PATH uses a real Windows folder picker. GROUP creates and removes groups, and the title screen can assign a manga to several. Folder choice, title IDs and memberships survive restart. The Group editor's Save and Cancel buttons are 88 px wide each and wrap together on narrow windows. Refresh/Scan and Resume remain visible placeholders.

**Why:** Keep navigation tied to the selected manga as the grid changes, and let the operator organize titles before a scanner or reading history is connected.

**Result:** Code checks, 24 focused Library tests and four package checks passed. Packaged UI checks verified selection, sorts, folder confirmation/cancellation, group assignment, deletion and restart (`.runtime/collection-1795954489533-portable/`). The final width adjustment used the editor-only check at normal and minimum sizes; eight existing portable files kept their hashes. Screenshot: `.runtime/collection-1795954721564-portable/group-editor.png`.

## 2026-11-29 19:38 +07:00 - Larger uppercase Library sidebar labels

**Summary:** The sidebar reads `LIBRARY`, `HISTORY` and `SETTING`.

**Done:** Renamed the second entry and increased the navigation labels and number markers from 13 px to 18 px.

**Why:** Make the workspace names easier to read and give Workspace 2 its intended sidebar name.

**Result:** Code checks passed. The portable sidebar check verified the rendered font, fit at normal and minimum sizes, collapsed markers and navigation to Workspace 2. Screenshot: `.runtime/sidebar-history-1795955892682/sidebar.png`.

## 2026-11-29 21:01 +07:00 - Library sidebar artwork and appearance settings

**Summary:** The books, history clock and gear replace the numeric sidebar markers. SETTING now includes FONT SIZE and COLORS.

**Done:** Packaged three transparent badges from the supplied artwork. Added 24 font sizes and 132 colors with contextual previews, 1 px font steps, color and opacity controls, and per-setting reset. Overrides are saved in Library's own appearance file.

**Why:** Let the operator adjust individual parts of Library and see each change without leaving the settings workspace.

**Result:** Code and storage checks passed. Portable QA checked icon transparency, all font previews, color preview subjects, actual sidebar, cover, chapter and popup styles, persistence, reset and the collapsed rail. Reader and Downloader both rejected Library appearance writes. Screenshots: `.runtime/appearance-1795960772852-portable/fonts.png` and `.runtime/appearance-1795960772852-portable/colors.png`.

## 2026-11-29 21:11 +07:00 - Smaller sidebar icons

**Summary:** Reduced the Library, History and Setting icons slightly.

**Done:** Changed the shared badge height from 90% to 80% and its size cap from 36 px to 32 px.

**Why:** Leave a little more space around the artwork within each navigation row.

**Result:** Code checks passed. The portable sidebar measured 32 px at launch, with smaller centered icons in the minimum-size rail and a matching live preview. Screenshot: `.runtime/badge-size-1795961457916/sidebar.png`.

## 2026-11-29 21:57 +07:00 - Repair Library appearance and settings ownership

**Summary:** Library can start and apply its saved theme without the Settings workspace. Settings sections register themselves, Reader and Library use one collapsible card, and the title screen owns its responsive row layout.

**Done:** Moved appearance declarations to `screen/library/appearance.json`, replaced private workspace default paths with app-level presets, and bound Settings sections from ordered JSON and their own local modules. Consolidated card accessibility and body lifetime in the suite-shared component. Moved title-grid sizing, toolbar rules and sidebar hover treatment to their respective owners.

**Why:** Removing an editor or adding a compatible card should not break startup or require repeated changes to its parent. Fixes to common card behavior and title layout now have one place to go.

**Result:** All 48 appearance roles and their 156 settings matched the pre-change baseline. An isolated Library launched with Settings removed and honored saved larger fonts at minimum window size. Section discovery, rejection and order checks passed, as did code checks and packaged checks of all five Library cards and the Reader card. The eight existing portable data/log/crash files retained their SHA-256 hashes. Screenshot: `.runtime/ownership-1795963962037/title-without-settings.png`.

## 2026-11-30 02:05 +07:00 - Connect manga folders to Library titles and chapters

**Summary:** REFRESH/SCAN imports manga from the root selected in PATH. Double-clicking a cover opens that title, and Section 3 lists its real CBZ chapters.

**Done:** Bound titles to folders by stable ID, preserved legacy state on first import, made the whole catalog scrollable, and loaded covers and naturally sorted chapters on demand. Titles without standalone artwork use the first page of their first supported chapter.

**Why:** A manga keeps its groups and addition order when it moves to another grid slot. An offline drive or failed scan cannot empty the saved catalog.

**Result:** Code checks, six focused native/grid tests, startup without Settings and a 36-title portable workflow passed. All eight daily portable data/log/crash file hashes matched. A read-only inspection of the configured root found 177 qualifying title folders out of 179. Screenshots: `.runtime/collection-1795979096122-portable/`.

## 2026-11-30 03:49 +07:00 - Stage and save Library color edits

**Summary:** COLORS previews color changes and applies them only when Save is pressed; FONT SIZE still applies each step immediately.

**Done:** Added an explicit Save button and an Unsaved changes note. Color, opacity and Use default edits stage locally, and Save sends every pending change in one validated native batch that persists atomically. The live sample uses the staged values, and collapsing the card keeps pending edits. The native batch path also updates the opaque window background when it is included.

**Why:** Color editing should be deliberate: preview first, then apply the whole set once instead of rewriting the theme file on every picker movement.

**Result:** Code checks, the appearance state test including atomic batch rejection, and the focused appearance smoke passed. The smoke verified staged preview without a live change, collapse/expand retention, Save, Use default staging, opacity, restart persistence and sibling isolation. Portable packaging was skipped because the daily Library was running; the development runtime carries this commit. Screenshot: `.runtime/appearance-1795985280799-dev/colors.png`.

## 2026-11-30 04:25 +07:00 - Library thumbnails use a 2:3 shape

**Summary:** Library browse covers, Settings miniatures, the title cover and the appearance sample now use a 2:3 portrait shape instead of 3:4.

**Done:** Changed the Library configuration to 30 × 45 browse covers, 2 × 3 Settings covers, a 2/3 title ratio and a 2/3 sample. The minimum-window grid limit became 19 × 26 so a 2:3 cover stays at least 3 px wide; a fresh profile now seeds 494 demo records.

**Why:** The operator chose a narrower, taller manga cover shape. Keeping the browse width preserved the existing seeding and Auto Fill behavior.

**Result:** `check:code`, the focused layout/grid tests, the Library layout smoke and the grid smoke passed. Every measured cover was 2:3, and the grid steppers stopped at 19 × 26. Portable packaging remains pending because the daily Library is running. Evidence: `.runtime/grid-preview-1795986684121-development/` and `.runtime/library-layout-1795986690373-development/`.

## 2026-11-30 04:25 +07:00 - Continuous Library rows and visible sort mode

**Summary:** Library browse is one continuous scrolling list with uniform 12 px row gaps, a partly visible next row and no blank page. The SORT control now shows the active choice.

**Done:** Replaced page-aligned placement with row placement in the shared grid contract and renderer. The preview carries the visible first index, cover count, clipped offset and selected index, so Settings matches browse. Pre-scan demo records use the same window instead of a one-page slice. The action band displays `SORT: <mode>` and scrolls horizontally at minimum width.

**Why:** Page jumps hid the next row and made the grid feel like separate screens. The active sort was only visible after opening the dropdown.

**Result:** `check:code`, 24 focused layout/grid tests, the grid smoke and the collection smoke passed. The grid smoke selected and opened a partly clipped cover, checked the clipped Settings miniature, scrolled to the last row with only the normal 12 px bottom gap, and verified manual/Auto Fill resizing. The collection smoke exercised the SORT dropdown by keyboard and mouse, checked all four orders and active labels, and preserved the selected ID through sorting, resizing and restart. Portable packaging remains pending because the daily Library is running. Evidence: `.runtime/grid-preview-1795987506276-development/` and `.runtime/collection-1795987517356-development/`.

## 2026-11-30 04:53 +07:00 - Generate a complete Library theme from chosen colors

**Summary:** Library Settings gains an AUTO PALETTE card. The operator adds a few colors, presses Generate to preview a complete theme, and presses Save theme to apply every Library color at once.

**Done:** Added a pure palette generator, the swatch/Generate/Save card and a scoped miniature Library preview. The first swatch stays exactly as chosen as the accent; later swatches become secondary and tertiary accents; surfaces, borders, text, focus and interaction tones are derived from them. Generation checks every real foreground/background pair (4.5:1 for text, 3:1 for meaningful non-text cues) and reports failing pairs instead of producing an unreadable theme. Save theme sends all 132 colors as one validated appearance batch and leaves font sizes untouched. Declared the sixth Settings section in `screen/library/config.json`.

**Why:** Picking 132 colors by hand is slow and easy to make unreadable. A generated theme gives a coherent starting point that can still be fine-tuned in COLORS afterwards.

**Result:** `check:code` passed (123 production files). All 107 unit tests passed, including the new palette generator tests and the existing batch-atomicity test. The focused appearance smoke passed: Add color, Generate left the live Library unchanged, the preview carried the generated values, Save theme applied all 132 colors, font sizes stayed as set, and the theme survived restart. Portable packaging remains pending because the daily Library was running; the development runtime carries this commit. Screenshots: `.runtime/appearance-1795989153556-dev/palette-preview.png` and `palette-saved.png`.

## 2026-11-30 04:57 +07:00 - Ship Auto Palette in the portable suite

**Summary:** Rebuilt the portable product with the AUTO PALETTE card and verified it there.

**Done:** Ran `npm run build:portable` after the daily Library closed, then ran the focused appearance smoke against the packaged executable, including its Reader/Downloader sibling-isolation checks.

**Why:** The earlier feature commit could only be verified in the development runtime while the daily Library was running.

**Result:** The portable smoke passed. All ten persistent data/log/crash files kept their SHA-256 hashes across the rebuild and isolated QA. Evidence: `.runtime/appearance-1795989403069-portable/`.

## 2026-11-30 05:56 +07:00 - One appearance value rule and configured swatch names

**Summary:** Library appearance values now resolve through one shared rule, and the AUTO PALETTE swatch names come from the configured labels instead of hardcoded text.

**Done:** Added `screen/library/shared/components/LibraryAppearanceValues.ts` with `resolveAppearanceValue`, `appearanceVariable` and `appearanceCssValue`. The live sheet, the FONT SIZE/COLORS editor and AUTO PALETTE now read saved overrides through it instead of each rebuilding `--yr-*` variables and saved-or-default lookups. Added `swatch` and `swatchValue` to the `autoPalette` labels in `screen/library/config.json`, so the swatch name and its value name are configuration, matching the rest of the card. Extended the appearance smoke to compare the rendered swatch name with the configured label.

**Why:** The audit found the same resolution logic copied in three files, and swatch names hardcoded next to configured labels for the same card. Both were consistency gaps against the configuration and shared-code rules, not behavior bugs.

**Result:** `check:code` PASS (124 production files), all 107 unit tests PASS, and the focused appearance smoke PASS with the new configured-label assertion. That assertion was proven to have teeth: hardcoding the name again while the label said `Swatch` failed with `actual 'Color 1', expected 'Swatch 1'`, and the run passed again after restoring it. Visible behavior is unchanged — the swatch still reads `Color 1` and `Color 1 value`. Evidence: `.runtime/appearance-1795992952428-dev/`. Portable rebuild not repeated; this change touches screen code and configuration only.

## 2026-11-30 07:39 +07:00 - Restore the development Library from the daily portable reference

**Summary:** Returned dev to the committed pre-chapter-opening code and restored its real Library grid.

**Done:** Removed the uncommitted chapter-opening changes. Backed up the prior dev catalog, copied the portable catalog and its two saved colors into the separate dev profile, rebuilt dev, and reopened its Library tab. The layout files already matched.

**Why:** Dev had scanned one title folder instead of the parent library, leaving it with zero active titles. Dev also had no saved appearance overrides. The daily portable still had 177 titles and two overrides. The committed appearance-value and swatch-label change is newer than the portable build and was retained.

**Result:** Dev and portable catalog and appearance files matched byte-for-byte. The reopened dev grid had 12 visible title buttons and no empty-library message. `check:code` and both dev builds passed. No scan, automated UI suite, or portable rebuild was run. Prior dev catalog: `.runtime/library-dev-restore-20261130-0738/library-collection.json`.

## 2026-11-30 17:02 +07:00 - Sort Library titles by folder creation date

**Summary:** Newest added and Oldest added now use each title folder's creation date, matching Citadel. Equal dates break by title A–Z in both directions.

**Done:** Library reads the date from the same directory stat used during a scan, keeps it for matched titles, and recovers it from older saved folder identities without rescanning. Alphabetical sorting and the four existing menu choices are unchanged.

**Why:** The previous date sorts used the order in which folders were discovered. On the existing 177-title catalog, 176 positions differed from newest-by-creation-date.

**Result:** In the normal dev Library, all 177 displayed title IDs matched the expected order in each of the four modes and the selected title stayed selected. `check:code`, both dev builds and all eight focused collection/grid tests passed. Catalog, layout, appearance and migration backup files in both profiles kept their original hashes. The development build contains the fix; portable was not rebuilt.

## 2026-11-30 18:35 +07:00 - Fill browse thumbnails with centered cover art

**Summary:** The Library grid center-crops each image to fill its existing 2:3 tile without stretching. Opening the title shows the complete cover.

**Done:** The shared thumbnail accepts an image-fit option. Only the Library browse grid requests cropping; the native cover files and cache format are unchanged.

**Why:** Showing the whole image in the grid left strips of empty background when its proportions differed from the tile.

**Result:** In the normal dev Library, a 193 × 278 cover filled a 322.5 × 483.75 tile, retained its selection ring, and appeared uncropped on the title screen. `check:code` and the screen build passed. Portable was not rebuilt.

## 2026-11-30 18:51 +07:00 - Fill the Library width and scroll rows automatically

**Summary:** Removed the manual VERTICAL control. Full rows fill the browse pane at the selected HORIZONTAL count; covers keep their 2:3 shape and 12 px gaps.

**Done:** Dev starts with four columns. Auto Fill adjusts only the column count around the captured cover width; turning it off restores the manual count. Settings uses the same row calculation as the browse grid. The fresh-profile demo count remains 494.

**Why:** Fitting a fixed number of rows vertically limited cover width and left a large empty strip on wide windows.

**Result:** The focused dev UI check measured full-width rows and preview agreement at 1800 × 500. Increasing height to 1050 showed more covers without changing their width. `check:code`, both dev builds and 28 focused grid, layout and collection checks passed. Portable was not rebuilt.

## 2026-11-30 19:24 +07:00 - Require a Library folder on first use

**Summary:** A new Library starts empty and asks for the folder containing the user's manga title folders. It no longer generates demo titles.

**Done:** The sidebar and workspace sections are grayed and unavailable until the native picker selection is saved. Setup and Settings → Path share the same picker button. Cancel and save errors leave setup available for retry; window controls stay usable.

**Why:** Placeholder titles made an unconfigured Library look populated and left unused records in saved catalogs. Existing untouched seed records are omitted on load and removed by the next normal save; named, grouped and folder-bound records are preserved.

**Result:** Checked the fresh dev UI, native picker cancel and confirm, failed-save retry, restart, an empty scan and a saved offline folder. The configured Library also loaded without the Settings workspace. `check:code`, both dev builds and 24 collection/layout tests passed. Portable was not rebuilt.

## 2026-11-30 19:55 +07:00 - Rebuild the daily Windows portable suite

**Summary:** Rebuilt `portable/Yuzread/` and `releases/Yuzread-0.1.0-win-x64.zip` from `b4c49e0`.

**Done:** The daily Library now includes first-use folder selection, folder-date sorting, edge-to-edge browse covers and the width-driven grid.

**Why:** These changes were available in development while the daily portable copy still ran the earlier Library.

**Result:** All ten persistent files matched their pre-build SHA-256 hashes, including the 177-title catalog and saved colors. All four package checks passed; Reader, Library and Downloader started from a clean extraction, and `Yuzread.exe` opened Library. ZIP SHA-256: `4d4420dfc102389815fea631a2df0b28fa2aa9bf262b0b106526b5897bf7ab82`.

## 2026-11-30 20:37 +07:00 - Open a Library chapter in Yuzread Reader

**Summary:** In title screen Section 3, one click selects a chapter. Double-click or Enter opens it directly in the Reader belonging to that copy of Yuzread.

**Done:** Connected each real chapter row to its validated CBZ. Sorting keeps the selection; a running Reader restores and loads the new chapter. Resume stays disabled.

**Why:** Opening a chapter from the list used to require finding the same archive again outside Library.

**Result:** Verified two real chapters in dev and daily portable: the first opened a new Reader and the second loaded pages in the same minimized-then-restored window. A clean extraction showed the missing-Reader message and retried successfully after restoring the executable. All ten daily persistent files matched their prior hashes. `check:code` and 36 focused checks passed. Rebuilt ZIP SHA-256: `a6157e9a2c777bdc0111d43fb2a1f54cc773afda7813181617ffde3b1635dd30`.

## 2026-11-30 20:55 +07:00 - Rebuild the daily portable and ZIP

**Summary:** Rebuilt Yuzread 0.1.0 for Windows x64 from `ad197da`.

**Done:** Replaced the daily program files in `portable/Yuzread/` and regenerated `releases/Yuzread-0.1.0-win-x64.zip` and its checksum.

**Why:** Refresh the daily copy and archive from the current branch with Section 3 chapter opening included.

**Result:** All four package checks passed. All three apps launched from a clean extraction, and the suite launcher opened Library. All ten daily persistent files, including the 177-title catalog and settings, matched their pre-build hashes. ZIP SHA-256: `493d897e693cbeb1290b986baa58733ef16bfe72c2430ce0b44bfcc30893eb92`.

## 2026-11-30 21:15 +07:00 - Keep the Library window bar visible

**Summary:** The dev Library now always shows its window controls and sidebar toggle.

**Done:** The draggable bar keeps its 5% height. The sidebar and workspace start directly below it.

**Why:** The controls should be available without hovering at the top edge or covering the first row.

**Result:** Relaunched the normal dev Library and verified the close button, sidebar toggle and first navigation row were visible. `check:code` and three focused layout checks passed.

## 2026-11-30 21:29 +07:00 - Align the Library sidebar and toolbar

**Summary:** One 8 px layout setting controls the insets and gaps in Library navigation, browse controls, the cover grid, title sections and Settings cards.

**Done:** The first sidebar button and the toolbar start on the same horizontal line. The first row of covers supplies the space below the toolbar, avoiding a double gap.

**Why:** Centering controls inside a percentage-height strip left extra space that changed with the window size.

**Result:** At 1550 × 1103 and 960 × 760, the workspace measured 8 px above and below the toolbar and between cover columns and sidebar rows. `check:code` and 26 layout/grid tests passed. The normal dev app reopened on Library; portable was not rebuilt.

## 2026-11-30 22:02 +07:00 - Narrow the Library window buttons

**Summary:** Set the three top-right caption buttons to a 1:1.5 width-to-height ratio.

**Done:** The buttons stay right-aligned as the window resizes, leaving the spare bar space available for dragging.

**Why:** Their previous widths stretched with the window instead of following their height.

**Result:** Verified all three button sizes at two window sizes and exercised maximize and restore. `check:code` passed. The relaunched dev Library showed a 30 × 45 device-pixel close button.

## 2026-11-30 22:05 +07:00 - Correct Library caption button proportions

**Summary:** The minimize, maximize/restore and close buttons are 1.5 times as wide as they are tall.

**Done:** Set `partAspectRatio` to width `1.5`, height `1` in Library’s screen config.

**Why:** The previous setting had width and height reversed.

**Result:** All three measured 67 × 45 device pixels in the relaunched dev Library. `check:code` passed.

## 2026-11-30 22:12 +07:00 - Keep Settings labels in place on hover

**Summary:** Hovering a Library Settings header highlights it without moving its label or changing the row height.

**Done:** Interaction styles now apply only the properties declared for that state. Added a hover regression check for PATH.

**Why:** A background-only hover was reapplying percentage padding over the card’s fixed 8 px inset.

**Result:** Verified all six headers at 1550 px and 960 px window widths, including hover feedback, the fixed inset and keyboard focus on PATH. The dev Library reopened on Settings; `check:code` passed.

## 2026-11-30 22:23 +07:00 - Match title artwork to the Library grid

**Summary:** The title screen now fills its thumbnail with the same centered crop as the browse grid.

**Done:** Set `imageFit="cover"` on the Section 1 artwork.

**Why:** Fitting the whole image left inner bars on covers with different proportions.

**Result:** Verified identical artwork fit and position for FlashLight in both dev views. `check:code` and the screen build passed.

## 2026-11-30 22:45 +07:00 - Move the Library Colors picker

**Summary:** Clicking a swatch in Settings → Colors opens a picker that can be dragged by its header.

**Done:** The picker stays inside the Library window as it moves or resizes. Color changes preview immediately; Done stages them, Cancel or Escape discards the current picker edit, and Save applies the staged colors.

**Why:** The picker can be moved away from the part of the preview the operator is comparing.

**Result:** Verified mouse and keyboard movement, color-field dragging, hue and hex editing, resize bounds, focus return, opacity preservation and Save using an isolated dev profile. `check:code` and the screen build passed. The normal dev Library reopened on Colors.

## 2026-11-30 23:12 +07:00 - Restore the original picker in the draggable Colors screen

**Summary:** Clicking a Colors swatch directly opens the original browser palette again.

**Done:** Removed the custom color field, hue and hex controls. The appearance section supplies its `input[type=color]`; the surrounding screen handles placement and opens the palette after a drop.

**Why:** The requested change was to move the existing picker, not to replace color selection.

**Result:** A real mouse drag moved the screen 56 px left and 32 px up. The original 234 × 252 px palette reopened at exactly that offset. Verified that Cancel preserves the prior draft, opacity survives color changes and only Save writes the change. `check:code` and the dev screen build passed.

## 2026-12-01 00:29 +07:00 - Move the open color palette throughout a drag

**Summary:** Dragging the header now carries the original Colors palette continuously. Releasing the header ends the drag.

**Done:** Replaced the HTML move-and-reopen screen with a Windows grip owned by the open Chromium picker. RGB edits retain opacity and remain staged until Save.

**Why:** The old implementation moved the frame and reopened the palette at the destination, leaving it absent during the gesture.

**Result:** On an isolated Windows desktop, the same 234 × 252 palette and its sampled gradient pixels stayed visible at ten held positions at both window sizes. Color selection after the drag, cancellation, keyboard movement and Save passed. Development build and code checks passed; portable was not rebuilt.

## 2026-12-01 01:26 +07:00 - Library History and Reader viewpoint resume

**Summary:** Dev History shows the real covers of titles opened from Library. One click selects; double-click or Enter reopens the saved chapter at the reading position.

**Done:** Added Clear All, Pin / Unpin and Delete. Pinned titles move to the front with an outline. Delete affects only the selected History record; Clear All preserves pins. Reader saves the actual page, position within it, and zoom. The thumbnail stays the title's cover.

**Why:** A chapter or page number alone cannot return the reader to the bottom panel of a tall manga page.

**Result:** `npm run check:code` passed; the development Electron and screen builds succeeded. Live shelf interactions and exact viewpoint restoration were not tested. No running app was restarted, no manga files were changed, and the daily portable was not rebuilt.

## 2026-12-01 01:46 +07:00 - Refresh the workspace situation record

**Summary:** Checked the current repository, portable build and runtime state and updated the agent contract with what was verified.

**Done:** Confirmed `main` and `origin/main` at `a946aa2` with implementation `89d65ff3` and a clean tree. Recorded that dev `library-history.json` now holds one real record with a checkpointed page-relative viewpoint written after the History commit, that the daily portable still has no History file and remains the `ad197da` build, and that no Yuzread or Electron process was running.

**Why:** The commit-time notes could not know about dev state written afterwards; a future agent needs the current shape of the workspace, not the state at commit time.

**Result:** Documentation-only change. No source, settings, manga files or running app were touched; portable and ZIP were not rebuilt. Exact History shelf interaction and viewpoint restore still have no captured UI evidence.

## 2026-12-01 02:33 +07:00 - Rebuild portable and copy dev Library colors

**Summary:** Rebuilt the portable Reader, Library and Downloader from current source, then placed the dev Library's saved colors into the portable Library profile.

**Done:** `npm run build:portable` passed typecheck, contract guard, native and helper builds, the screen build and suite runtime assembly. All eight copied config files matched source SHA-256 and all ten persistent data/log/crash files kept their hashes. Copied `.runtime/dev-userdata/YuzreadLibrary/library-appearance.json` (28 overrides) into `portable/Yuzread/data/library/`; the old two-override file was backed up under `.runtime/portable-appearance-backup-20261201-023313/`.

**Why:** The daily portable was still the older build and its Library had only two saved colors, while dev had the newer layout code and the chosen palette.

**Result:** Portable and ZIP now come from `89d65ff3`; ZIP SHA-256 `580b013294b48a5bb738da69a5f41068fd18994e21310767e496af3252727245`. The portable appearance file is byte-identical to dev. The ZIP is a clean build and does not contain user data, so a fresh extraction still starts with default colors. No app was launched and no UI interaction was tested.

## 2026-12-01 03:30 +07:00 - Recover a closed renderer when replacing a chapter

**Summary:** Opening a second title from Explorer while a chapter was loaded could show `Cannot load CBZ: Reader renderer closed` and a blank window. Reader now rebuilds the renderer and continues.

**Done:** `BodyReaderPixi` exposes whether its renderer is closed. `BodyReader` detects that state before preparing a page, recreates the renderer once through its effect, and retries the page preparation. The portable suite was rebuilt with the fix; the dev color JSON remained byte-identical in portable data.

**Why:** Normal behavior is open → load → render, and a second open must replace the current render. A retired renderer must not abort that replacement.

**Result:** `npm run check:code` passed and the portable build, ZIP and checksum regenerated (ZIP SHA-256 `b9eee97aac79cb12d13f0aaad1db9736223436d89b0b1f2c27c7942d19695775`). UI automation remains stopped, so the exact Explorer-while-reading failure was not replayed after the fix.

## 2026-12-01 03:33 +07:00 - Replay the Explorer replacement and rebuild portable

**Summary:** Replayed the exact failure that produced `Cannot load CBZ: Reader renderer closed` and confirmed the fix works; then rebuilt portable one final time.

**Done:** Launched the portable Reader with one CBZ, then spawned an Explorer-style second Reader with another CBZ. The second instance handed off and exited, the first status became `second-from-explorer.cbz · 2/2 · Ready`, no error text appeared and one GPU canvas remained. Screenshots and `result.json` are in `.runtime/cbz-recovery-1796070741093/`. Rebuilt portable again; the copied Library colors stayed byte-identical.

**Why:** The earlier entry could not claim UI verification. The operator then authorized running the scenario.

**Result:** Focused replay PASS. Final ZIP SHA-256 `b667b4ce8637649273a6854927b4a01021456117948fa7ff6844e903c265ac6b`, checksum verified. The operator's dev Reader processes were left running; the QA profile and scratch fixtures were removed.

## 2026-12-01 04:04 +07:00 - Resume from the manga title screen

**Summary:** The dev Library's title-screen Resume button opens the displayed manga using the same bookmark as its History cover.

**Done:** Connected the button to live History by title ID. An unread title or deleted bookmark disables Resume. A missing or changed chapter reports an error and keeps the bookmark. Double-clicking a chapter row still opens that row directly.

**Why:** A reader can return to a saved panel directly from the manga's title screen, even when another chapter row is highlighted.

**Result:** Code checks, dev Electron and screen builds, and three focused connection/layout checks passed. An isolated CBZ fixture verified the saved page, zoom and within-page coordinates reached Reader after the History store reopened. No live desktop click or on-screen position was tested. Portable was not rebuilt.

## 2026-12-01 04:07 +07:00 - Rebuild portable with title-screen Resume

**Summary:** The daily portable and clean Windows x64 ZIP now include the title-screen Resume button wired to Library History.

**Done:** Rebuilt `portable/Yuzread/` and `releases/Yuzread-0.1.0-win-x64.zip` from `91a9ca5` using `npm run build:portable`.

**Why:** Bring the saved-position shortcut into the daily-use copy while preserving its catalog, settings and other persistent files.

**Result:** All four package checks passed. The 119 compiled files and 11 configuration files matched the build in both the portable folder and ZIP. All ten files under portable `data`, `logs` and `crash-dumps` kept their names and SHA-256 hashes. ZIP SHA-256: `7c3109ff5be8660ba13a492227496cd8b59c0739a82f5259574e8655faa717cb`. No apps were launched during this rebuild.

## 2026-12-01 04:28 +07:00 - Open a manga's title folder from Library

**Summary:** Open folder on a scanned title sends its verified directory to Windows File Explorer. It works independently of chapter selection and reading history.

**Done:** Added the title-folder button action and native catalog lookup. Library reports missing, replaced or stale folders on the title screen. Closed the previous portable Library, rebuilt the daily portable and ZIP from `392aa0e`, and confirmed the updated dev Library and Reader windows opened.

**Why:** The title ID identifies the correct folder even if a different Library root has been chosen in Settings but not yet scanned.

**Result:** `npm run check:code`, five focused connection/catalog checks and four package checks passed. All eleven persistent portable files retained their names and SHA-256 hashes; 130 application/config files matched the build in both outputs. ZIP SHA-256: `f841339b7a5567c64a1dd5d8d0808adcd46708f390155fca897cca85426333a7`. Tests checked the directory handed to the opener; a live Explorer window was not tested.

## 2026-12-01 06:51 +07:00 - Share the color picker and add only the chosen swatch

**Summary:** COLORS and AUTO PALETTE now use the same draggable color picker. Choose a color, then press **Add color** once. Opening an existing swatch edits just that swatch.

**Done:** Moved the COLORS input and drag-grip request into `LibraryColorPicker.tsx`. The palette keeps its pending color separate from its list and generated preview. Rebuilt the daily portable and ZIP from `0513364`.

**Why:** The previous Add control appended a swatch on every picker change, including intermediate shades sent while dragging.

**Result:** An in-memory component replay reproduced the original defect, then verified that five picker changes added zero swatches and one Add click appended the final color. It also checked in-place edits, opacity and COLORS cancellation. Code checks, six palette/appearance tests and four package checks passed. All 84 built screen files matched both packaged outputs, and all eleven persistent files retained their hashes. No desktop UI automation was run.

## 2026-12-01 06:58 +07:00 - Generate another theme from the same swatches

**Summary:** Each Generate click now shows a different numbered Library theme preview, even with only one color. Save theme applies the preview currently shown.

**Done:** Added alternating light and dark surfaces, variable shading and rotation through the chosen swatches for the background tint. The first swatch stays the exact main accent. Rebuilt the dev screen, daily portable and ZIP from `11100cb`.

**Why:** The previous handler gave the generator identical inputs on every click, so it always returned the same theme.

**Result:** An in-memory check with one purple swatch produced six distinct backgrounds without writes; Save persisted the sixth preview and all 132 colors matched after reopening the isolated profile. A sweep of 3,872 variations passed the configured contrast checks. Code checks, seven palette/appearance tests and four package checks passed. All 84 screen files matched both packaged outputs and all eleven persistent portable files kept their hashes. No desktop UI automation was run.

## 2026-12-01 22:22 +07:00 - Delete caches from Reader and Library

**Summary:** Reader's gear popup and Library's `SETTING` workspace now end with a collapsed `CACHE` card. Each row shows one cache, an **i** button explaining it, and a **Delete** button that really removes it.

**Done:** Added `electron/CacheCleanup.cts` as the one native owner of disposable cache removal, plus the `cache:clear` wire capability, the preload bridge and a role check that rejects the other app's caches. Reader lists Decoded pages, Chromium cache and Temp scratch; Library lists Cover thumbnails, Chromium cache and Temp scratch. Both cards share `screen/shared/components/CacheList.tsx` and `screen/shared/logic/CacheKinds.ts`. Portable pruning now keeps Library's cover thumbnails and clears only session data, temp and Reader page tiles. Rebuilt the dev screen, suite runtime, daily portable and ZIP.

**Why:** Reading a manga once leaves a large amount of disposable data behind. Only cover thumbnails are worth keeping, so every other cache needed a plain, visible way to be deleted without touching settings, catalog, colors, History or the original `.cbz` files.

**Result:** `npm run check:code` passed (142 production files, 23 type proofs, 25 boundary proofs) and `npm test` passed 118/118, including the new `tests/cache-cleanup.test.mjs`. Dev evidence in `.runtime/cache-card-1796138276972/` and portable evidence in `.runtime/cache-portable-1796138477813/` confirmed both cards, the info toggle, the `Cache deleted` status, removed pages/covers/temp and untouched preferences and catalog. The Chromium row wrote `cache-cleanup-pending.json` and the next launch removed the stale files. All eleven persistent portable files kept their SHA-256 hashes and the ZIP contains only the four README placeholders. ZIP SHA-256: `d7baff8c0c82045fe4a2bc7a475d46046feef9d91f3a7b19bfd3b3e9f7a483c4`.

## 2026-12-01 23:45 +07:00 - Cache rows now use each screen's own settings components

**Summary:** The CACHE card no longer has a look of its own. In Library it sits beside GRID THUMBNAIL and GROUP and uses the same bordered label cell, same button and same 46 px row. In Reader it sits beside Smooth Scroll and uses the same row height, gap, name field and Delete button.

**Done:** Deleted `screen/shared/components/CacheList.tsx` and rebuilt both cards from the parts already on screen. Library draws a 4-column row with the label cell spanning two columns, then the info button and Delete; `LibraryNumberRow.tsx` now exports the shared bordered label style that GRID THUMBNAIL also uses. Reader draws one `ConfiguredRow` per cache with the existing `speedValue`/`speedControl` presets, so the row order, gap and 38 px height are configuration like Smooth Scroll. `CacheKinds.ts` now also validates the row list and action labels for both apps. Removed the leftover `cacheRow` part from both config files. Rebuilt the dev screen, suite runtime, daily portable and ZIP.

**Why:** The first version invented its own row, which made CACHE look like a separate widget instead of part of Settings. Reusing the existing pieces keeps one visual language and lets both cards be tuned from the same JSON as their neighbours.

**Result:** `npm run check:code` passed and `npm test` passed 118/118. Dev evidence in `.runtime/cache-cards-1796142641017/` and portable evidence in `.runtime/cache-portable-1796142844410/` showed Library label cells at 46 px with the 1 px outline and Reader rows at 38 px matching Smooth Scroll, plus the info toggle, the `Cache deleted` status and role-scoped deletion. All eleven persistent portable files kept their SHA-256 hashes. ZIP SHA-256: `6a7bcfd519f3858c54c51f9c0313a51f6ec07979efab2faca26611cc4834a5bd`.

## 2026-12-03 - Recover Reader bookmarks from brief Windows file locks

**Summary:** Reader retries temporary bookmark file locks. A persistently failed bookmark save displays its own warning, which clears after a successful save.

**Done:** Kept atomic History writes, ordered them per session, and drained the final checkpoint on close. Reader now uses the existing 1.5-second schedule during motion. Rebuilt the daily portable and ZIP.

**Why:** A brief Windows file lock could interrupt a bookmark save, and frame-by-frame scroll updates could send one save per frame. Reader reported the bookmark problem as a CBZ load failure even with the chapter visible.

**Result:** `npm run check:code`, 123 tests and four portable package checks passed. An isolated Windows file lock reproduced the old failure and passed with the fix, including exact saved coordinates through the native Resume handoff. All eleven persistent portable files kept their hashes. ZIP SHA-256: `31f830a702583ba30ccb6db55990ecbdfebd4b607350fb01aeecb9ba1f9d7bcb`.

## 2026-12-03 - Close dark stitch lines in Reader

**Summary:** Development Reader repairs isolated one-pixel black stitch lines in tall page images when the artwork and a light side margin continue across the row.

**Done:** Added the check to native page preparation before resizing and tiling. The correction blends the neighboring rows into the damaged row at the original page size.

**Why:** Both reported screenshot lines were already present at row 2285 of the 732 × 4572 source images. Removing a row would shift the page geometry used for scrolling and Resume.

**Result:** Code checks and all 125 tests passed. The native archive worker repaired both affected images at 732 and 480 pixels wide, and left a cut between different panels unchanged. The original archive was unchanged. This change was prepared in the development build for visual inspection.

## 2026-12-03 - Rebuild the Downloader shell from Library

**Summary:** Downloader now uses Library's proven windows-bar, sidebar and workspace shell instead of a parallel implementation, with only the features it needs.

**Done:** Replaced the Downloader screen with a copy of Library's windows area, sidebar, navigation, resize handle and body composition, renamed to Downloader ownership and stripped of catalog, History, appearance, folder-setup and cache behavior. `COMIX`, `DOWNLOAD` and `SETTING` each pair with a workspace carrying an action band above an empty body. Added `electron/downloader/DownloaderPresentation.cts` and routed the Downloader plan through it so root `layoutGapPx` and `$layoutGapPx` resolve exactly as they do for Library. Matched the native window background to Library's and left the saved layout snapshot disconnected at startup, so Downloader opens `SETTING` like Library.

**Why:** The earlier hand-written Downloader shell never resolved `$layoutGapPx`, so the navigation child failed validation and the sidebar and every workspace rendered empty with no visible error. Copying working code and removing features is more reliable than rebuilding the same mechanics from scratch.

**Result:** `npm run check:code` passed (154 production files). Dev launch shows the windows bar, a 200 px sidebar with the three icon entries, and the `SETTING` workspace open by default. Driving the real window confirmed workspace switching across all three entries and sidebar collapse to 56 px and back to 200 px, with no diagnostics written for the running build.

## 2026-12-03 04:15 +07:00 - Remember thumbnail density and open Library first

**Summary:** Library now opens LIBRARY instead of SETTING. The chosen number of covers per row and Auto Fill preference survive relaunch. The requested future title overlay must wrap long names onto two lines.

**Done:** Added optional validated thumbnail preferences to Library's existing layout file, with grid-only writes that preserve sidebar state and sidebar writes that preserve the grid. Restored the manual count and Auto Fill reference width in the grid owner. Updated the startup declaration and regression checks. Rebuilt dev, daily portable and ZIP from `0a74352`.

**Why:** Thumbnail settings were session-only, so every new grid model started at four columns. Startup separately selected Settings in the navigation declaration.

**Result:** Code checks passed. The initial focused run passed 32 cases and exposed one unrelated existing Downloader static-shell failure; the subsequently added native port-connection test passed separately. Grid-lifetime and isolated packaged-store checks restored six columns, retained Auto Fill density and preserved preferences across sidebar startup writes. Four package checks passed. All eleven persistent portable files kept their hashes, and all 140 checked built/config files matched both packaged outputs. ZIP SHA-256: `4eb5e4bb38100bf9835f8a94706b4b164b4a5302b02f755d2c0f790473a96f20`. No UI automation was run; the thumbnail overlays remain a recorded design.

## 2026-12-03 06:09 +07:00 - Repair vertical stitches in Reader

**Summary:** Reader now repairs vertical center stitches as well as horizontal ones during page preparation.

**Done:** Reused the scanline check and neighbor blend in both directions, including the pixel where the repairs cross. The CBZ and page dimensions stay intact.

**Why:** The screenshot’s vertical line was already present as a one-pixel column in the original image.

**Result:** Code checks and 54 focused tests passed. The archive worker repaired the screenshot page at 742 and 480 pixels wide, preserved neighboring non-matches and retained the horizontal repair. The dev build includes the fix.

## 2026-12-03 06:50 +07:00 - Thumbnail covers show their title and chapter count

**Summary:** Every cover in Library and History now draws its name along the bottom and its chapter count in the top-right corner. Long names stop at two lines. Both labels are transparent plates with a blurred dark backing, so the text stays readable over any artwork without hiding the cover.

**Done:** `ThumbnailGrid.tsx` draws the two plates inside each cover tile, above the artwork and below the pin outline. They are `aria-hidden`, `pointer-events: none`, and the cover's own button still handles single-click select and double-click open. A scan now stores a `chapterCount` on each catalog title: it qualifies every `.cbz` in the folder, so the number matches what Section 3 lists. The field is optional in `ShellHost.d.ts`, validated in the screen ports, kept by group/membership/folder writes, and never written just by opening the catalog. `chapter` and `chapterUnknown` are configured labels. Rebuilt dev, daily portable and ZIP.

**Why:** Browse covers carried no foreground information, and the browse snapshot had no chapter data at all, so a real number could not be shown without storing it.

**Result:** `npm run check:code` passed (154 production files). A new rendered-markup test proved the two-line clamp, both plates per cover, `CH 12` / `CH 0` / `CH —`, and that the plates add no button, link or tab stop. The native store test proved a scan writes 2 and 1 chapters, a later group write keeps them, restart restores them without enumerating folders, and only a new scan changes them. The packaged build loaded the operator's real 177-title catalog unchanged and did not rewrite it. Four package checks passed; all eleven persistent portable files kept their hashes and 140 built/config files matched the daily portable and ZIP. New ZIP SHA-256: `1e24b672d5c42e706e60c1d755a9dab542e8702bfc53e5a65e20c5ef9fa68066`. No desktop UI automation was run, so the exact look at the chosen column count is still the operator's visual check.

## 2026-12-03 07:20 +07:00 - Chapter plate shows only its number; title plate left-aligned and lower

**Summary:** The top-right badge on every cover is now just the chapter number, with no `CH` prefix. The title strip fills the cover width, aligns its text left, and sits 2% above the bottom instead of 4%.

**Done:** `chapterCaption()` in `ThumbnailGridContract.ts` takes only the count and the unknown mark. The title plate in `ThumbnailGrid.tsx` uses `justify-content: flex-start`, a 100%-wide backing box and `text-align: left`, with `bottom: 2%`. Removed the now-unused `chapter` label from `config.json` and both workspace validators. Rebuilt dev, daily portable and ZIP, then relaunched the portable and captured the renderer.

**Why:** The operator asked for the number without text, a left-aligned title, and the strip closer to the bottom edge.

**Result:** `npm run check:code` passed (154 production files) and 12 focused overlay/grid tests passed. The relaunched portable reported 12/12 blurred plates, 12/12 two-line clamps, 12/12 click-through tiles and numbers `154, 63, 143`. Renderer capture confirms the visual result. All 9 portable data files kept their hashes; 140 built/config files matched the portable and ZIP. New ZIP SHA-256: `f4da09ba2900472522be8cfbb15a3ada965634740754764d4149a3869b74113e`.

## 2026-12-03 07:33 +07:00 - Two-row thumbnail titles and a larger chapter number

**Summary:** Long cover titles now wrap onto a second row instead of staying on one, and the chapter number is much larger and bold.

**Done:** The title plate declares `white-space: normal` itself; the cover's visual preset inherits `nowrap`, which had silently blocked every wrap. Title font rose to `clamp(11px, 8.5cqw, 20px)` and the chapter plate to a bold `clamp(14px, 9.5cqw, 24px)`. The existing two-line clamp clips the third row with an ellipsis. Rebuilt dev, daily portable and ZIP, then closed and relaunched the Library from its real executable and measured the live DOM.

**Why:** The relayed titles were all one row because of inherited `nowrap`, not because of the clamp, and the chapter badge was small at a 13 px cap.

**Result:** `npm run check:code` passed (154 production files) and six focused overlay tests passed, including the new wrap and font-scale assertions. The relaunched window at six columns reported 216 px tiles, titles measured at two rendered rows (`The Skeleton Soldier ...` clipped at two of its three rows), and chapter numbers at 20.5 px bold weight 700. Four package checks passed. Screenshot: renderer capture of the live window.

## 2026-12-03 08:10 +07:00 - Correction: title font kept at its original size

**Summary:** The previous entry for 07:33 says the title font was raised. That was not requested and has been reverted.

**Done:** Restored the title plate to `clamp(9px, 6.5cqw, 16px)`. The two-row wrapping fix stays: the plate itself declares `white-space: normal`, so long names still use a second row and the third is clipped with an ellipsis. Rebuilt and relaunched.

**Why:** The operator asked only for overflowing titles to wrap to two rows and for a larger chapter number. Changing the title size was extra scope the operator did not ask for.

**Result:** The relaunched window at six columns renders title text at 14 px with 11 of 24 covers on two rows, and chapter numbers at 20.5 px bold. `check:code` and six focused overlay tests passed.

## 2026-12-03 08:16 +07:00 - Shorter Library window bar

**Summary:** The Library window bar is shorter, so the sidebar and cover area start higher.

**Done:** `libraryWindowsBar` dropped from 5% to 3.5% of window height; the sidebar and workspace areas moved to `y: 3.5` with `height: 96.5` in both base bounds and both layout variants.

**Why:** The operator asked for less bar height.

**Result:** Relaunched at 1103 px viewport: bar 39 px (was 55), sidebar and body start at y 39 and end exactly at 1103, window controls 31 px tall. `npm run check:code` and the package build passed.
