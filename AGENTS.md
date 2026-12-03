# Yuzread workspace agent contract

This file is the permanent onboarding and operating contract for
`C:\Apps\yuzread`. Read it before inspecting implementation files. The operator
must not have to retell the project history to each agent.

## Workspace checkpoint

- **Last documentation update:** 2026-12-03 06:50 +07:00
- **Documented implementation HEAD:** `9ae187d3160189576403edccf16c878ad1c0cd57`
- **Commit time:** `2026-12-03T06:46:01+07:00`
- **Commit subject:** `feat: draw thumbnail title and chapter plates in Library and History`
- **Branch/upstream:** `main` → `origin/main`
- **Previous baseline:** `178b945` (vertical stitch verification documented)
- **Relationship:** Dev, the daily portable and the ZIP now include the thumbnail plates and the scanned chapter count. The rebuild preserved all eleven persistent files and verified 140 built/config files. ZIP SHA-256: `1e24b672d5c42e706e60c1d755a9dab542e8702bfc53e5a65e20c5ef9fa68066`.

Required preflight:

```text
git log -1 --date=iso-strict --format="%H %ad %s"
git status --short
```

If Git disagrees with this checkpoint, Git is the source of truth. Update this
section as part of the next completed task.

## Operator's five rules

These are permanent and take precedence over convenience.

1. Do exactly what the operator asks. Nothing extra.
2. Never say done until the app has been relaunched and actually looked at.
3. If the operator's screenshot is not in context, say so. Never guess its geometry
   and call the guess a match.
4. No side quests. Read the file needed, change it, build, relaunch, report.
5. Short answers.

## Who am I?

You are the operator's implementation partner for Yuzread. The operator owns the
product and decides intended behavior. The operator understands the system through
folders, filenames, visible behavior and plain-language explanations; the agent
owns syntax, integration, focused verification and accurate reporting.

Work as follows:

- Show ownership through the file tree before discussing implementation detail.
- Explain why a piece exists before explaining syntax.
- Use direct language and concrete Yuzread examples.
- Preserve operator data and unrelated changes.
- Do not substitute a different product goal or architecture.
- Do not claim a result that was not actually verified.

When the operator says **explain**, only explain the current request. Read only
what is needed. Do not edit files, install dependencies, build, test, launch,
commit or push until the operator explicitly authorizes implementation.

## What is this project's goal?

Yuzread is one portable Windows suite containing three independent sibling apps:

| Application | Executable               | App ID                   | Job                                                   |
| ----------- | ------------------------ | ------------------------ | ----------------------------------------------------- |
| Reader      | `yuzread-reader.exe`     | `com.yuzread.desktop`    | Open and read CBZ archives.                           |
| Library     | `yuzread-library.exe`    | `com.yuzread.library`    | Browse local manga and open a selected CBZ chapter in Reader. |
| Downloader  | `yuzread-downloader.exe` | `com.yuzread.downloader` | Future acquisition and completed-file delivery owner. |

The suite launcher `Yuzread.exe` opens Library by default and exits. The three
apps remain separate processes, screens, identities, locks, state and user data.
Sharing one Electron runtime must never turn one app into another app's feature.

Application connections:

```text
Library ----selected Section 3 chapter-------> Reader (implemented)
Library ----History bookmark by title ID-----> Reader (History cover or title-screen Resume)
Downloader --completed filesystem delivery--> Library (future)
Library ----configured fallback---------------> Windows CBZ opener (future)
```

Reader opens CBZs independently. Library has three workspaces and scans its chosen
root on request. Workspace 1 opens a folder-backed title screen and can send a
chapter to Reader. Downloader has its own base window; acquisition is unfinished.

The actual-use product is the isolated portable suite at:

```text
C:\Apps\yuzread\portable\Yuzread
```

The repository root is development. Portable production must run without source,
Node or npm and keep persistent data, cache, logs, crashes and temporary files under
its own folder.

## Why was this structure chosen?

The operator navigates by ownership, like labeled rooms in a building:

- `electron/` is the native room: Windows, Electron, filesystem and archive work.
- `screen/` is the visible room: presentation, interaction and feature state.
- `reader/`, `library/` and `downloader/` are sibling application owners.
- Named area parents are power strips: they discover, place and connect children.
- Prefixed children are self-contained appliances: they own their behavior and state.
- `shared/` contains reusable mechanics only, never hidden application control.
- `tests/` verifies behavior but is not application runtime code.
- Generated folders are outputs, never alternative source trees.

This shape lets the operator find a feature from its path and lets an agent repair
the real owner instead of spreading compensating patches through unrelated files.

## Mandatory agent contract

### Authority and precedence

The global OpenCode instructions always apply. This workspace contract strengthens
and narrows them for Yuzread; it never weakens them. When rules overlap, follow the
strictest compatible rule. If a workspace statement appears to conflict with a
global safety or preservation rule, stop and explain the concrete conflict.

### Scope

- Change only what the operator requested and the normal implementation steps
  required to complete it.
- Preserve unrelated modifications and data. Never reset, discard or overwrite
  work merely to obtain a clean tree.
- Do not add dependencies, change pinned framework versions, alter machine-wide
  settings, modify Chrome profiles, create an installer, publish a release or add
  unrelated features without authorization.
- Do not edit `C:\Apps\Template\electron`; it is a separate snapshot.
- Do not edit generated output directly. Change its source and rebuild it.
- No `any`, suppression directives, unchecked casts, fake declarations, weakened
  validators or compiler exclusions to make checks pass.

### Ownership

Ownership chain:

```text
suite → application → native/screen boundary → area parent → child feature
```

Parents may discover, validate, place, connect, forward and clean up. Parents must
not perform child calculations, own child business state, import child
implementations or maintain handwritten child lists.

Children declare stable parent-local registration and own their feature rules,
state, UI, events, validation and cleanup. Child filenames begin with the parent's
name. Children do not import siblings or another application's implementation.

Use these responsibility sections where they apply:

- `CONFIG AND CONTRACT`
- `CHILD REGISTRATION`
- `LOGIC AND CALCULATIONS`
- `STATE AND COORDINATION`
- `UI AND LOCAL EVENTS`
- `LIFECYCLE AND CLEANUP`

Do not create empty headings or one file per method. Keep related behavior in its
real owning file. Split only for a distinct responsibility or runtime boundary.

### Shared code

`screen/shared/components/` contains reused visual mechanics.
`screen/shared/logic/` contains reused non-UI mechanics. Shared modules must not
import app features, inspect app internals or become a global controller/event bus.
Reuse must be real; do not move one-use feature behavior into `shared/` preemptively.
`screen/library/shared/components/` holds Library-owned visual components. Library features
can import them; sibling apps cannot, and these components cannot import feature internals.
They are outside area discovery.

### Configuration and discovery

`screen/config.json` owns Reader layout, appearance, area/child declarations and
connections. `screen/library/config.json` and `screen/downloader/config.json` own
their local layouts. `electron/*/config.json` owns native window settings.

A local screen plan may declare a root `layoutGapPx` and use the `$layoutGapPx`
token. That token is resolved, and the root key removed, by the owning app's native
presentation module before screen validation (`library/LibraryPresentation.cts`,
`downloader/DownloaderPresentation.cts`). A plan that uses the token without its
resolver fails child validation silently at runtime: the affected children render
nothing and only a diagnostic log records why.

Areas may opt into `layout` with a named parent state port, synchronized group,
default mode and parent-relative bounds variants. Group members must share mode
names, a default and one connected state source. Every mode is checked for valid
bounds and unintended overlaps. An unknown runtime mode reports a diagnostic and
retains valid geometry. Areas without `layout` retain their original static bounds.

Parents and children are discovered from explicit declarations. Reject duplicates,
cycles, incompatible ports and invalid identities. Do not silently choose the first
registration. Adding a compatible child changes its file and JSON declaration, not
its parent, central assembler or siblings.

### Native and security boundary

All Electron, Node, filesystem, archive, registry and Windows work belongs under
`electron/`. Screen code never imports native implementations.

Keep:

- Node integration off.
- Context isolation and sandbox on.
- Trusted sender and top-frame validation on every IPC route.
- Named, runtime-validated capabilities instead of raw IPC/filesystem access.
- CBZ paths native-only; the screen receives opaque identities or pending revisions.
- No external navigation or child windows.
- No forged Windows `UserChoice` hashes.

`ShellHost.d.ts` is the neutral type-only wire contract. Preload and native handlers
must implement and runtime-validate the same contract.

### Preserve current Reader behavior

Do not change these unless the operator requests that exact behavior:

- PixiJS 8.23.0/WebGL2 draws all loaded pages in one OffscreenCanvas worker.
- `maxFPS: 0` means no application FPS ceiling; browser/display VSync still applies.
- Lossless 1024-pixel tiles use a nominal 128 MiB bitmap/texture pool.
- Reader repairs thin dark midpoint stitches in opaque portrait pages during preparation, before scaling or tiling. A horizontal row still requires a tall page, a light side margin and continuing art. A vertical column requires a continuous light area along the join and stronger agreement in the neighboring artwork. Intersecting repairs also fill their crossing pixel. Prepared page size and reading coordinates are preserved, and uncertain joins keep the source pixels.
- Visible pixels are protected; budget limits are estimates, not RSS/VRAM guarantees.
- Same-direction mouse-wheel ticks join within 150 ms; the first tick is immediate.
- Scroll speed remains 1×–10× and Smooth Scroll remains 100–2000 ms, default 250 ms.
- Momentum duration is 100–2000 ms, default 200 ms, independent of smooth scroll.
- Wheel momentum finishes its remaining travel with a short terminal brake and lands
  exactly; it never reports stopped while still carrying motion or discards residual
  distance.
- Scroll Anywhere is a session-only latch, default OFF every launch, never stored in
  preferences; minimize/hide pauses capture without unlatching it.
- Scroll Anywhere captures only ordinary vertical wheel input while the pointer is
  outside the whole Reader window; Ctrl/Shift/Alt/Win-modified wheel, horizontal
  input and injected events keep their normal meaning.
- Scroll Anywhere wheel direction uses the browser convention (positive delta scrolls
  down); the Windows-to-browser sign conversion happens inside the mouse hook helper,
  so every consumer downstream shares one convention.
- Settings persist as validated overrides; Reset removes the override.
- Ctrl+wheel zooms and Ctrl+0 returns exactly to 100%.
- Opening geometry/DPI remains fixed for accepted pages; resize changes the viewport,
  not accepted page dimensions or decode width.
- First configured pages appear before sequential completion.
- Current and speculative next chapter are retained; backward history reloads on demand.
- Previous/List/Next remain a bottom hover overlay and preserve zoom/speed.
- Drag/drop accepts one real CBZ and reuses the normal Reader workflow.
- Explorer cold-start and second-instance CBZ requests reuse the same workflow.
- Failed/cancelled replacement preserves readable content.
- If a replacement finds the Pixi renderer already closed, Reader recreates it and continues
  loading instead of reporting `Reader renderer closed` and leaving a blank window.
- Diagnostics remain opt-in and disabled by default.
- No permanent header, right scrollbar gutter, idle draw loop or React scroll-frame loop.

### Current CACHE settings (Reader and Library)

- Reader's gear popup and Library's `SETTING` workspace each end with a collapsed `CACHE`
  card. Each application renders its own rows with the primitives already beside it:
  Reader uses one `ConfiguredRow` per cache with the Smooth Scroll `speedControl`/`speedValue`
  presets, Library uses its 4-column Settings row whose bordered label cell spans two
  columns, then the `gridButton` info cell and `gridButton` Delete cell. A row is always:
  cache name, an `i` toggle that reveals what the cache is, and a `Delete` button.
- Each app lists only its own caches. Reader: Decoded pages, Chromium cache, Temp scratch.
  Library: Cover thumbnails, Chromium cache, Temp scratch. Native rejects a kind that does
  not start with the running app's role, so one app can never delete the other's cache.
- `Delete` removes the application-owned directory immediately where Windows allows it.
  Chromium rows always queue `cache-cleanup-pending.json` in userData and are cleared by
  `applyPendingCacheCleanup` before the next window opens, because Chromium keeps those
  files locked. The temp directory belongs to the running process, so it is emptied rather
  than removed; any file still open is queued the same way and reported as deleted.
- Only disposable caches are eligible. `data\` (preferences, catalog, colors, History),
  logs, crash dumps and `.cbz` sources are never removed by this action.
- In portable production `preparePortablePrimaryRuntime` clears Chromium session data and
  temp at each launch and keeps Library's `library-covers` thumbnails, while Reader's page
  cache is cleared at each launch. The CACHE card therefore still works, and its rows
  describe what each folder holds.
- Verification: dev suite `.runtime/cache-cards-1796142641017/` and portable
  `.runtime/cache-portable-1796142844410/` proved both cards, the shared row geometry,
  the info toggle, the `Cache deleted` status, role-scoped deletion and preserved
  settings/catalog. The earlier `.runtime/cache-card-1796138276972/` and
  `.runtime/cache-portable-1796138477813/` runs proved the deferred Chromium marker and
  the preserved folders of the first layout.

### Temporary planning documents

A `*-plan.md` file is optional temporary working material, not project truth.

- Do not create a plan for a small, clear task.
- If a complex task needs one, use it only while that task is active.
- Before completion, transfer lasting current rules/status into this file.
- Delete the temporary plan when the task completes.
- Never mention a temporary plan in the README work log; future agents must not be
  directed toward a file that is intended to disappear.

No temporary plan is active.
Current unfinished work is recorded in the **Current unfinished work** section below.

### Documentation roles

- `AGENTS.md` is current truth: identity, goals, ownership, rules, complete file map,
  current behavior, unfinished work and completion procedure.
- `README.md` is an append-only completed-work log for the operator. Entries are
  oldest-to-newest and contain Summary, Done, Why and Result. Add new entries only
  at the bottom. Never reorder, rewrite or delete an old entry; append a correction
  entry if an old fact later proves wrong.
- Temporary plans are private working checklists and disappear at completion.
- `.runtime/` is generated evidence/backups. Evidence proves only the named check at
  its recorded time; it is not automatically current truth.

## Current workspace situation

### Delivered

- Strict TypeScript modular Reader with automatic area/child discovery.
- GPU all-page CBZ rendering, bounded tile residency and joined wheel momentum.
- Zoom, chapter continuation/navigation, drag/drop and persistent speed/smooth/momentum.
- Session-only Scroll Anywhere latch that scrolls manga from wheel input outside the
  Reader window through a bundled Windows low-level hook helper.
- Independent Library dashboard and Downloader frameless base window.
- Library expand/collapse sidebar, three navigation entries and three distinct
  workspaces, with configuration-owned relative placement.
- Downloader mirrors that shell: the same windows bar, resizable sidebar and layout
  engine, with `COMIX`, `DOWNLOAD` and `SETTING` entries paired to three workspaces
  that each carry a configured action band above an empty body.
- Library folder catalog, covers, chapter list, font sizing and staged color editing.
- Actionable CACHE settings in Reader's gear popup and Library's Settings workspace, with
  role-scoped native deletion and deferred Chromium cleanup.
- Library AUTO PALETTE previews a different readable theme on each Generate click and saves the selected preview as one validated batch.
- Distinct process names, icons, app IDs, userData and single-instance locks.
- Thin Library-default suite launcher and direct role launchers.
- Isolated portable production and versioned ZIP/SHA-256 release artifact.
- Per-user Yuzread Reader CBZ registration.
- Cold-start and already-running Explorer CBZ opening.
- Stale Calibre associations removed while preserving Yuzread's protected default;
  machine-maintenance evidence is under
  `.runtime/calibre-cleanup-20261124-230402/`.

### Current Library layout

- `LIBRARY`, `HISTORY` and `SETTING` open the three workspaces in the same window.
  The default label size is 18 px. Books, history clock and gear badges appear to their left and
  stay centered in the collapsed rail. Badges use 80% of their container height, capped at 32 px,
  in navigation and the live preview. The artwork is bundled, not loaded from Downloads; legacy
  text-marker declarations are still accepted. The buttons retain their accessible names.
  `screen/library/config.json` owns `layoutGapPx` (8). References to `$layoutGapPx` are
  resolved to pixels before screen validation. Workspace 1's toolbar controls take 5.4% of
  workspace height plus one gap above them; the scrollable cover grid supplies the gap below.
  Its 2:3 covers use the same outer, column and row spacing. Browse artwork fills the tile at its original proportions;
  any excess is cropped equally from opposite edges. The title screen uses the same artwork fit.
  Each row starts one gap below the previous row, a
  partly visible next row is drawn immediately, and the content ends one gap after the last row
  without a reserved blank page. Every full row reaches the right inset; a short final row
  stays left-aligned at the same cover size. Every browse cover
  opens the title screen for its record; the miniature in `Setting` is passive.
- In dev, `HISTORY` (Workspace 2) uses the same grid sizing, ordinary catalog covers and artwork fit.
  One click or Space selects; double-click or Enter opens the saved chapter directly in Reader.
  **Pin / Unpin** acts on the selection: the newest pin moves to the top-left slot and receives an inset double outline, without an icon. Other pins follow, then unpinned titles by last open. **Delete** removes only the selected History record, including a pin. **Clear All** keeps all pins and saved positions. Neither action removes catalog entries or CBZ files.
- History starts empty and records a title once Reader accepts a chapter opened from Library.
  The Library profile owns `library-history.json`. Both native processes resolve the same profile-local `history-exchange/` for individual open requests and progress replies. Reader records a manifest page ID, zoom and a point on the page relative to the viewport. History activation restores these before displaying the chapter. Bookmarks are not cover previews; unrelated Explorer opens and speculative chapter loads do not add History entries. Missing or changed archives are reported instead of opening a different chapter.
- Reader checkpoints motion every 1.5 seconds and flushes on blur, chapter replacement and close. It serializes each session’s atomic writes and briefly retries Windows sharing errors. A persistent bookmark error uses the existing Reader overlay with bookmark wording and clears on successful save. The native save → close → Resume handoff was verified; the operator’s visual check is separate.
- The draggable Library window bar always occupies the top 5% of the window.
  The right-aligned minimize, maximize/restore and close buttons each use a 1.5:1
  width-to-height ratio (`libraryWindowControls.partAspectRatio`); unused space remains draggable.
  The sidebar and workspace share the remaining 95% in both expanded and collapsed modes.
  The hamburger toggles the sidebar; the middle
  window button maximizes or restores the previous size and position. Its icon,
  tooltip and accessible name follow native window state.
- `screen/library/config.json` owns entries, labels, pair IDs, visuals, connections,
  the row declaration and sidebar width limits. The sidebar is a fixed-pixel pane
  in one flex row (`flow`): it starts at 200px, can be dragged between 200px and
  420px, and collapses to a 56px rail. The workspace pane fills the remaining
  width, so native window resizing never stretches the sidebar. Each navigation entry occupies
  4% of navigation content height by default; rows can grow to fit a larger sidebar font.
  Navigation lays out its entries in order with the shared gap around and between them.
  Its first entry starts level with the browse controls, title cover and first Settings card.
- Each Library launch selects `LIBRARY` (`startupWorkspaceId: workspace1`) with the sidebar
  expanded at 200 px. Interactive changes are still written to Library's `library-layout.json`,
  but saved workspace/sidebar geometry does not replace this startup layout. The body receives
  the saved snapshot only to restore its thumbnail preferences. Downloader retains its own
  independent startup choice.
- On first use, **Choose library folder** is the only available Library action. The sidebar,
  its caption toggle and workspace sections remain visible, grayed and inert to pointer and
  keyboard input. Native window controls remain usable. Cancel keeps setup open; a save
  failure displays the error and permits retry. Saving a folder unlocks the workspaces;
  REFRESH/SCAN is still explicit. An empty or temporarily offline configured library does
  not trigger setup again. A damaged catalog is preserved and its load error is shown.
- `electron/library/config.json` sets the normal Electron window to 1550 × 1103 at (499, 53).
  On the captured 96-DPI monitor this yields a Windows outer frame of 1566 × 1111 at (491, 53).
  The normal window fits the matching display's work area if the captured placement no longer fits.
- Fresh and repeat portable launches showed the same geometry, workspace, sidebar and card,
  including after closing on Item 2 with a 420 px collapsed sidebar and a resized window.
  Screenshot, measurements and preservation checks: `.runtime/library-fixed-start-20261129-131813/`.
- `LibrarySidebarNavigation` owns mode, selection and available workspace IDs.
  `LibrarySidebarResizeHandle` owns the draggable separator, pointer capture and
  keyboard width steps. `LibrarySidebar` merges the three values into one atomic
  native write. Workspace children register their identity and clean it up on
  retirement. Missing pairs are disabled and diagnosed; duplicate/unavailable
  selection is rejected. Inactive surfaces neither paint nor intercept input.
- Area parents only discover, connect and place. All three workspace registrations
  share `WorkspaceFrame` (identity lifetime plus visible/hidden shell) and the
  `WorkspacePorts` codecs; `WorkspaceSurface` adds a heading and accepts workspace content
  below it. Dev History uses `WorkspaceFrame` directly for its toolbar and cover grid. Shared code has no Library route list.
- `Setting` uses `WorkspaceFrame` directly. `Workspace 3` is its accessible region name only.
  Its initially collapsed `GRID THUMBNAIL` card starts one shared gap from the top and sides.
  The left half contains the horizontal count control and the Auto Fill
  toggle. The horizontal control uses four equal columns: plain label, minus, value, plus. The gaps
  are 8 px, without divider lines. `HORIZONTAL` and `AUTO FILL` are plain text
  centered inside transparent, non-interactive cells with a 1 px border and rounded corners.
  The grid section's `options.labelOutline` configures the cell border. Only the separate `ON`/`OFF` button
  toggles Auto Fill; it spans the last three columns. Rows are at least 46 px tall and
  allow labels to wrap when space is tight. The right
  half scales the whole browse body, including padding and unused space,
  from the same layout snapshot, with the current filtered cover count and selection outline. The preview is available before first visiting Library.
  `screen/library/config.json` owns the labels, limits and visual parts.
- `workspace3.sections` declares ordered card instances. Each local `workspace3/LibraryBodyWorkspace3*.tsx`
  section exports `settingSection` with a component ID, visual part keys and an options binder. The registry
  rejects malformed, duplicate or unknown registrations/declarations and missing required parts. FONT SIZE
  and COLORS are separate instances of the same appearance editor. Add a compatible section through its
  module and JSON without changing the workspace parent. The shared card keeps normal bodies mounted and
  creates lazy editor bodies only while expanded.
- FONT SIZE and COLORS follow GROUP; all six cards start collapsed. `screen/library/appearance.json`
  declares 24 text sizes and 132 color settings, including interaction states. A focused row previews
  that part at actual size, beside the list or below it at narrow widths. FONT SIZE steps apply
  immediately. In COLORS, a swatch directly opens the original browser color input’s palette.
  On Windows, a nonactivating grip owned by the original popup moves the live palette
  throughout the drag. Release ends capture; Alt+arrows nudge the open palette.
  `screen/library/shared/components/LibraryColorPicker.tsx` owns the color input and requests the same native grip for COLORS and AUTO PALETTE. The appearance section owns the preview and staged edits. Color changes keep their
  existing opacity; **Cancel color edit** restores the previous draft for that swatch. **Save**
  applies every staged color in one validated batch. **Use default** stages clearing
  only the selected color override until that Save. Collapsing a card hides its body without
  discarding staged edits. RGB and opacity edits preserve one another. The opaque native window
  background does not have an opacity slider. Raster artwork and OS dialogs keep their colors.
- AUTO PALETTE is the sixth card. Moving its top picker changes only the pending color, leaving the swatch list and generated preview intact. The adjacent **Add color** button appends that color once. Existing swatches use the same picker and are edited in place or removed individually. The list has no swatch limit.
  The first swatch stays the exact accent; the second and third supply secondary and tertiary accents. Each **Generate** click advances the numbered preview, alternating light and dark surfaces, varying tint strength and drawing the surface tint from each added swatch in turn. Changing the swatch list starts the sequence over. Generate derives the
  remaining surface, border, text, focus and interaction tones and shows them in a passive
  miniature Library whose `--yr-*` variables are scoped to that subtree, so nothing changes in the
  live screen. Save theme sends all 132 colors of the current preview as one validated batch; FONT SIZE is never part of
  the generated theme. Every text pair must reach 4.5:1 and every meaningful non-text cue 3:1
  against its adjacent surface; a generation that cannot satisfy a gate reports the failing pair
  and refuses to save. Saved colors persist like any COLORS edit and remain individually tunable
  afterwards. Swatch names (`Color 1`, `Color 1 value`) are configured labels like the rest of the
  card, so changing them needs no code change. Portable verification:
  `.runtime/appearance-1795989403069-portable/`; ten
  persistent data/log/crash files kept their SHA-256 hashes across the rebuild and isolated
  QA (`.runtime/palette-preserve-*.txt`).
- `LibraryAppearanceState.cts` stores versioned overrides in Library userData's `library-appearance.json`,
  separately from layout and collection state. `LibraryAppearanceSheet.tsx` binds validated values to
  Library's real controls and passive preview scenes without reconfiguring or remounting the screen.
  Its defaults come from app-level presets and window settings; removing the Settings workspace does not
  prevent Library startup or application of saved overrides. Reader and Downloader receive no appearance
  snapshot and reject appearance writes.
- Dev Library Settings card headers and bodies use the configured pixel inset. Hover changes
  the header fill and keyboard focus shows an outline; neither shifts the label. Interaction
  styles apply only the properties declared for that state. The previous
  percentage-based header is recorded in `.runtime/library-setting-header-20261129-131116/`.
- In the older 1350 × 1103 portable workspace, verification measured 20.25 px on each side and
  a 132.36 px top offset, unchanged when the card expanded. Each sidebar row was 43.23 px
  high. Screenshots and preservation evidence: `.runtime/library-setting-spacing-20261129-135333/`.
- A single click or Space selects one cover and fills the action-row title. Double-click or Enter
  opens that title by its ID. Hover/focus alone does not select. Returning to browse keeps a visible
  selection; removing it from the visible results clears it. Clicking `LIBRARY` returns home.
- `LibraryBodyWorkspace1Browse.ts` filters and sorts the scanned collection before the grid
  draws its scrollable viewport. The action band stays fixed. Selection survives scrolling,
  sorting and resizing until its ID leaves the filtered results. Filter shows All titles or
  one group. Newest added (default) and Oldest added use the title folder's creation time,
  with displayed title A–Z for equal dates in either direction. Undated titles come last
  in legacy discovery order for the chosen direction. A–Z/Z–A use the displayed title.
  The closed SORT control shows the
  active mode from the configured labels (for example `SORT: A–Z`); the fixed action band
  scrolls horizontally when the full label and controls do not fit the minimum width.
  REFRESH/SCAN uses the path chosen in Settings. Choosing a new root does not scan or swap
  the current catalog.
- `ThumbnailGridContract.ts` computes the continuous row window and the chapter caption rule;
  `ThumbnailGrid.tsx` draws the intersecting rows plus one browse buffer row on either side and
  the two cover plates. The preview receives
  the filtered title count, selection index and scroll offset. It uses the same row calculation
  to show the same partial row and selection without a title list or artwork requests, and it
  draws no plates.
- Below GRID THUMBNAIL, the initially collapsed PATH and GROUP cards share the scrollable settings
  area. PATH chooses a directory through the Windows picker. GROUP adds named rows and toggles
  row trash buttons. Save and Cancel are 88 px each (`options.buttonWidthPx` on the groups section) and wrap as a pair
  below the input when narrow. Deleting a group removes only its memberships and definition.
- `electron/library/LibraryCollectionState.cts` owns `library-collection.json` in Library userData.
  The first successful scan writes a verified byte-for-byte `library-collection.v1-<revision>.json`
  backup before migration to v2. A fresh profile has zero titles; no collection file is
  written until a folder is saved. On load, unused legacy seed rows (only a generated v4
  UUID, ordinal and empty memberships) are omitted and dropped on the next normal save.
  Named, grouped, extended and folder-bound records are preserved; old memberships are
  never assigned by grid slot. Matched titles retain IDs, groups and their first known folder creation
  time across scans. Older v2 bindings can supply that time on load without a scan or a disk
  rewrite. `addedUtcNs` carries exact Unix nanoseconds as an optional signed decimal string;
  folder identities stay native. Adding a chapter does not change a title's date.
  A unique filesystem directory identity can follow a rename within one root; an ambiguous new
  folder never borrows memberships. Missing titles are retained privately. A failed or canceled
  scan preserves the last catalog; a successful empty scan really is empty. Startup restores
  the saved index without enumerating the drive. Screens receive display data, not CBZ paths.
- `WorkspaceFrame` tracks one typed nested screen selection and clears it as a unit. Each
  workspace owns its screen names and arguments; Library opens `{ screenId: 'title', titleId }`.
  Only the visible frame handles `openWorkspaceHome` from the sidebar. It clears
  the nested screen on reselection or departure. Reselecting an already-open main
  view keeps it mounted; the saved workspace ID and sidebar geometry are unchanged.
- `screen/shared/components/screen/TitleScreen.tsx` discovers its local section
  children. `screen/library/config.json` declares their IDs, colors and placement.
  The left column uses up to 50% of workspace width; the 2:3 visible cover plus its
  padding can use up to 80% of workspace height. Section 2 fills the rest, with a 20% minimum. At a
  fixed height, further widening grows only Section 3. Library declares these
  percentages in `columnSplit` and has no fixed pixel cap.
- Title `spacingPx` uses the shared gap on both axes: one gap at each outside edge
  and half a gap per side at the horizontal and vertical joins. The visible Section 1 cover
  fits its frame inside the section (`fit="contain"`) and fills that frame with centered artwork (`imageFit="cover"`). A transparent, keyboard-accessible button covers only its top half;
  activation closes the nested screen and focuses the Library workspace. The bottom half has no action.
- Section 2 displays the selected record's name, falling back to `Manga title` for unnamed
  titles. `TitleScreenSection2.tsx` owns the two-column grid, content-sized minimum rows and scrolling for enlarged fonts.
  The heading sits above two rows of equal-sized `LibraryButton` controls. **Open folder** asks Windows File Explorer to open the displayed title's scanned directory. The screen sends only the title ID and catalog revision. Native Library resolves the direct child under its catalog root and checks its recorded filesystem identity (or creation time where no file ID was available). A stale, missing or replaced directory reports an error on the title. Chapter selection and History are independent of this action. `Check updates` is still UI-only.
  The lower Group button edits memberships for the open title. **Resume** uses the same History open command as a History cover, with the displayed title's ID regardless of the highlighted chapter row. It is enabled only when that title has a bookmark, pinned or unpinned. Library reads saved History at startup and on focus and subscribes to changes; visiting History first is unnecessary. Missing or changed chapters leave the bookmark intact and report an error on the title. Action IDs, placeholder text,
  labels, visuals and the shared layout gap are declared in `screen/library/config.json`.
  Default- and minimum-size portable checks and screenshot: `.runtime/library-title-actions-20261129-151733/`.
- Section 3 lists the opened title's direct supported `.cbz` chapters without filename extensions.
  The initial order is natural (`Chapter 2` before `Chapter 10`). Legacy placeholders may
  still show the configured sample rows; scanned titles never do. The pinned `Chapter name`
  header toggles sort order. One click selects a real chapter; double-click or Enter
  opens that exact archive in the same installation’s Reader. An existing minimized Reader
  restores and loads it. Library stays on the title with the row selected, including after
  sorting. Sample rows are passive. The screen sends a title ID, catalog revision and
  opaque chapter ID through `libraryBody.openChapter → native.openChapter`. Native Library
  verifies the listed file before launching. Leaving the title releases its chapter IDs.
  Missing files or a missing Reader show a message in Section 3. A thin
  draggable scrollbar overlays the rows and fades when idle, without reserving width.
  Portable sorting, header bounds, idle fade and drag: `.runtime/library-one-column-20261129-150033/`.
- Workspace 1 measures a body-sized element outside its hidden frame so Settings has a preview
  before visiting Library. A fresh Library profile starts at four manual columns (maximum 19). Width after gaps and
  padding determines cover width; the thumbnail part supplies the aspect ratio. Height only
  determines which rows are visible. Auto Fill captures cover width once, disables manual
  stepping, and chooses the nearest column count on width changes. Switching it off restores
  the manual count. The manual count, Auto Fill toggle and captured reference width persist under
  optional `thumbnailGrid` in the profile's `library-layout.json`. Grid-only validated updates
  merge with sidebar writes, so startup/navigation cannot erase the saved density and grid changes
  cannot overwrite sidebar state. Old four-field layout files remain valid. Restoration does not
  write defaults and can receive its snapshot after the first measurement. Dev and portable profiles
  remain independent. The previous six-column choice was never stored by the old build; choose it
  once in the updated build. Isolated native-store, grid-lifetime and actual port-connection checks
  passed; no desktop UI automation was run for this change.
- Every browse and History cover carries two foreground plates drawn by `ThumbnailGrid.tsx`:
  the title along the bottom and the chapter number in the top-right. The title plate spans the
  cover width minus a 4% inset on each side, is left-aligned, sits 2% above the bottom edge and
  keeps its original `clamp(9px, 6.5cqw, 16px)`; the chapter plate is inset 4% from the top and
  right and uses a bold `clamp(14px, 9.5cqw, 24px)`. Both plates are transparent boxes with a 55%
  black backing
  and a 4 px backdrop blur behind sharp white text with a shadow. A long name wraps onto a second
  row and is then clipped with an ellipsis; the plate declares `white-space: normal` itself because
  the cover's visual preset inherits `nowrap`, which silently prevented all wrapping. `overflow-wrap:
  anywhere` keeps a single long word wrapping too. Unnamed titles draw no title plate. The chapter
  plate shows only the scanned number, and the configured `chapterUnknown` mark (`—`) when the
  catalog has no count. The plates are `aria-hidden`, `pointer-events: none`, drawn outside the
  cover button, and the pin outline still paints above them. `chapterUnknown` is a configured label
  for Workspace 1 (`browseLabels`) and History (`labels`). Cover geometry, selection ring,
  single-click select, double-click open and the 2:3 ratio are unchanged.
  Verified on a relaunched window: six columns, tiles 216 px wide, title text rendered at 14 px,
  11 of 24 visible covers on two rows with the third clipped, chapter numbers at 20.5 px bold.
- Earlier portable evidence for the previous two-axis layout:
  `.runtime/grid-preview-1795942688345-portable/`. Seven persistent files matched before and
  after rebuilding and QA: `.runtime/library-thumbnail-grid-20261129-155024/`.
- Scans qualify immediate child folders by a ZIP-based CBZ with a supported image entry.
  Visible covers and title detail prefer a readable exact `cover.png`, then other `cover.*`
  images, then the first natural page of the first supported chapter. Thumbnail failure leaves
  the title usable. Only generated JPEGs enter the Library's disposable cover cache.
  Latest packaged scan/cover/Section 3 proof: `.runtime/collection-1795979096122-portable/`;
  catalog restore without Settings: `.runtime/ownership-1795979102428/`. Eight persistent
  portable file hashes matched across the build and isolated QA (`.runtime/library-folder-catalog-20261130/`).
- A scan now also stores optional `chapterCount` on each title: every `.cbz` in the folder is
  qualified as a real chapter, so the number equals what Section 3 will list and the cover plate
  never overstates it. Because that validates all archives rather than only the first, a first
  scan of a large library is slower than before. The count is written only by a scan; group,
  membership and folder writes keep it, opening the catalog never rewrites the file, and a
  catalog saved before this field stays valid and shows `CH —` until the next REFRESH/SCAN.
- Fixed-spacing portable check: child bounds at 1350 × 1103 and 650 × 760, table sorting,
  sticky scroll and seven matching persistent-file hashes: `.runtime/library-title-child-gaps-20261129-144255/`.
- Sidebar home navigation: `check:code` and a focused packaged Library check passed.
  It covered reselection from TitleScreen, preserving the already-open browse view,
  and direct navigation to Workspace 2 and back. Evidence and the seven matching
  portable state hashes: `.runtime/library-workspace-home-20261129-112139/`.
- Before the fixed child spacing, the 20% floor passed its check. At 916 × 760 in that portable
  Library, Section 1 measured 456 × 608 and Section 2 was 152 px high. All seven
  persistent portable files kept their SHA-256 hashes.
- Previous dashboard baseline (`755b183`): `check:code` passed (94 production files), 93/93 unit tests,
  three-window isolation proof and 4/4 post-build portable-package checks passed.
  Development and portable Library proofs cover the caption and restored bounds,
  first-row clicks, sidebar memory/resize, browse padding/ratio, and title activation,
  focus, colors and dimensions at default/minimum/maximized sizes.
- Evidence: `.runtime/library-layout-1795920757445-development/`,
  `.runtime/library-layout-1795920764331-portable/`, `.runtime/suite-windows-1795920566498/`
  and `.runtime/library-title-preservation-20261129-095030/`. All seven persistent
  files under `data`, `logs` and `crash-dumps` matched by name and SHA-256 after
  both rebuilding and running isolated portable QA.

### Current production identity

- Suite/version: Yuzread `0.1.0` from `package.json`.
- Suite default: Library from `electron/suite.json`.
- Portable root: `portable/Yuzread/`.
- Release: `releases/Yuzread-0.1.0-win-x64.zip` plus `.sha256`.
- CBZ ProgID: `Yuzread.Reader.CBZ.1`.
- Reader default currently selected in Windows `UserChoice`; never forge or rewrite
  that protected selection.

### Verified Windows file-association state

Verified on 2026-11-28 by direct registry inspection, not from memory:

```text
HKCU\Software\Classes\Yuzread.Reader.CBZ.1            present
  shell\open\command  "…\portable\Yuzread\yuzread-reader.exe" "%1"
  DefaultIcon         "…\portable\Yuzread\yuzread-reader.exe",0
  AppUserModelID      com.yuzread.desktop
HKCU\Software\Yuzread\Reader\Capabilities             present
HKCU\Software\RegisteredApplications\Yuzread Reader  present
HKCU\…\Explorer\FileExts\.cbz\UserChoice
  ProgId = Yuzread.Reader.CBZ.1   Hash = gN3KQ9os0tY=
```

No Calibre registration survives in `HKCU`/`HKLM`: `Calibre2`, `Calibre2` classes,
`calibre*.exe`/`ebook-viewer.exe`/`ebook-edit.exe` application keys, App Paths
entries and RegisteredApplications values are all absent. Residual `FileExts\.cbz`
Open With history still lists other installed readers (`Manga Reader.exe`,
`readest.exe`, `Acrobat.exe`, `CDisplayEx.exe`) — that list is Explorer's per-user
history, not Yuzread ownership, and it is not edited by Yuzread.

`HKCU\Software\Classes\.cbz` still holds two legacy values, `Content Type`
(`image/cbz`) and an empty `cbz_backup`, plus an `OpenWithProgIDs` entry naming
only `Yuzread.Reader.CBZ.1`. They are harmless and are not owned by this workspace.

### Development state location

Development launchers do not use portable storage. `electron/main.cts` places their
Electron `userData` under
`C:\Apps\yuzread\.runtime\dev-userdata\<application.userDataFolder>` instead of
`%APPDATA%\<application.userDataFolder>`. Reader state therefore lives at
`.runtime/dev-userdata/Yuzread/load-folder.json` and
`.runtime/dev-userdata/Yuzread/reader-preferences.json`; `reader-cache` and Electron
generated files stay in that same directory. The former `%APPDATA%\Yuzread` profile
was moved into the repository, so no Yuzread application JSON remains outside this
workspace. QA profiles still use `.runtime/qa-profile-*`; daily-use portable data
still uses `portable/Yuzread/data/reader/`.

For Library, compare `.runtime/dev-userdata/YuzreadLibrary/` with
`portable/Yuzread/data/library/`. Each copy owns its own selected folder, catalog
and saved colors. On 2026-11-30 the dev catalog had scanned a single title folder
and indexed zero titles; the portable catalog used its parent and had 177. Dev
also had no saved color overrides; portable had two. Dev's collection and
appearance files were restored from portable as a one-time copy. The prior dev
collection is backed up at `.runtime/library-dev-restore-20261130-0738/library-collection.json`.
The later daily portable rebuild kept all ten files under `data`, `logs` and
`crash-dumps` byte-for-byte, including the 177-title catalog and the two saved
color overrides. It did not require a rescan. Both builds include the appearance
value and swatch-label change (`0eb469e`) and verified Section 3 chapter opening (`61ab00e`).

The dev Library now also owns `library-history.json`. A 2026-12-01 01:46 check read one
real record for `The Reborn Young Lord Is an Assassin` with a checkpointed page-relative
viewpoint (zoom 1, `pageY` ≈ 0.711) plus one pending chapter request; the native file was
written at 01:29, after the History commit, and dev `library-layout.json` at 01:31. No
captured screen evidence accompanies that state, so it shows the checkpoint path ran but
does not prove exact restore. No Yuzread or Electron process was running at the check.

On 2026-12-01 02:33 the portable suite was rebuilt from source with
`npm run build:portable`. All eight copied config files matched their source SHA-256,
all ten persistent files under `data`, `logs` and `crash-dumps` kept their hashes, and the
ZIP checksum matched. The dev `library-appearance.json` (28 color overrides) was then copied
into `portable/Yuzread/data/library/`; the previous two-override portable file is backed up
at `.runtime/portable-appearance-backup-20261201-023313/`. No portable History file was
copied, no app was launched, and the clean ZIP does not contain the copied colors.

On 2026-12-01 03:30 the portable was rebuilt with the closed-renderer recovery fix, and a
focused packaged replay of the exact failure passed. The first CBZ rendered, an Explorer-style
second launch replaced it with `second-from-explorer.cbz · 2/2 · Ready`, no renderer-closed
error appeared, and one GPU canvas remained. Screenshots and `result.json` are in
`.runtime/cbz-recovery-1796070741093/`. A final rebuild at 03:33 used the same source; its ZIP
SHA-256 is `b667b4ce8637649273a6854927b4a01021456117948fa7ff6844e903c265ac6b`, and the
copied dev colors stayed byte-identical. The four running `electron.exe` processes belong to
the operator's dev Reader, not to the replay.

### Current unfinished work

- The thumbnail plates are verified by rendered markup and native-store checks, not by a live
  window. Their exact look, blur strength and text size at the operator's chosen column count are
  still the operator's visual check; no position, colour or size was tuned against a screenshot.
- The chapter number is only as fresh as the last scan. Adding chapters to a folder does not
  change any cover plate until REFRESH/SCAN runs.
- The broader `library-layout.test.mjs` run has an existing Downloader static-shell test failure
  against the newly rebuilt Downloader shell. The Library cases passed, including the new native
  thumbnail-settings connection. The obsolete Downloader test was not changed by the Library fix.
- Operator feel comparison for uncapped Reader pacing remains subjective and unverified.
- Presented FPS, universal real-book performance and GPU-loss recovery are not certified.
- In a deeply nested extracted QA profile, Reader’s image library could not write
  `vips-properties.xml` in its generated tile cache, including on direct Reader launch.
  The normal dev and daily portable paths and a shorter extracted QA profile rendered the same chapter.
- Scroll Anywhere is single-window per Windows session: the helper mutex lets only one
  Reader window capture wheel input at a time; a second window reports unavailable.
- A physical outside-window wheel gesture in the portable product is still the
  operator's confirmation step; the automated check covers the helper-to-reader
  direction contract, not the physical mouse.
- Closed-renderer recovery passed `check:code` and a packaged Explorer-style replay, then
  shipped in the rebuilt portable; no UI verification gap remains for that scenario.
- The lower cover action, Check updates, search and extended manga
  metadata are unfinished. Section 3 supports explicit chapter opening only.
  The sidebar provides the return to the workspace. A focused dev check verified that the title action passes the saved chapter, page, zoom and page/viewport coordinates into Reader's handoff after restarting the History store. The actual button click and on-screen bottom-panel restore were not exercised. UI automation remains stopped at the operator's request.
- Downloader acquisition/business behavior is not implemented. `COMIX`, `DOWNLOAD` and
  `SETTING` render the shared action-band/body shell only; no embedded browser, download
  queue or settings cards exist yet.
- Downloader-to-Library completed-file layout still requires explicit design.
- GitHub Release publication and automatic update behavior are not implemented.
- No installer is planned unless the operator changes direction.
- The CACHE cards delete only their own folders. A cache size or progress indicator is not
  shown, and deleting a Chromium row during a session leaves the current session's own
  Chromium files in place until the next launch by design.

## Complete workspace file map

Labels distinguish editable source from generated output. Every project-owned source,
configuration, launcher, documentation and test file is listed. Generated/vendor
trees are represented by their owning directory because their contents are produced
or installed, not individually maintained.

```text
C:\Apps\yuzread\
├── AGENTS.md                              [documentation/current contract] This file.
├── README.md                              [documentation/append-only log] Completed outcomes.
├── ShellHost.d.ts                         [contract/source] Native ↔ screen wire types.
├── package.json                           [tooling/source] Version, dependencies and commands.
├── package-lock.json                      [tooling/lock] Exact npm dependency graph.
├── tsconfig.json                          [tooling/source] Shared TypeScript settings.
├── tsconfig.electron.json                 [tooling/source] Native .cts compilation.
├── tsconfig.screen.json                   [tooling/source] Browser/UI strict checking.
├── tsconfig.tools.json                    [tooling/source] Build/tool script checking.
├── vite.config.mts                        [tooling/source] Screen build and worker bundling.
├── .prettierrc.json                       [tooling/source] Formatting policy.
├── .prettierignore                        [tooling/source] Formatter exclusions.
├── .gitignore                             [tooling/source] Generated/private output exclusions.
├── start.cmd                              [launcher/source] Suite launcher; Library default.
├── start-reader.cmd                       [launcher/source] Direct Reader development entry.
├── start-library.cmd                      [launcher/source] Direct Library development entry.
├── start-downloader.cmd                   [launcher/source] Direct Downloader development entry.
├── desktop.ini                            [Windows/ignored] Explorer metadata; do not edit.
│
├── electron\                              [native/source] Electron, Windows and filesystem owners.
│   ├── main.cts                           App lifecycle, role selection, IPC and composition.
│   ├── preload.cts                        Sandboxed validated screen capability bridge.
│   ├── AppWindow.cts                      Native window creation, geometry and commands.
│   ├── WindowConfig.cts                   Native window configuration validation.
│   ├── SectionHover.cts                   Native hover/drag-region observation.
│   ├── DiagnosticLog.cts                  Bounded native diagnostic file writing.
│   ├── CacheCleanup.cts                   Role-scoped disposable cache removal and deferred Chromium/temp cleanup.
│   ├── PortableRuntime.cts                Portable paths, cleanup and retention policy.
│   ├── SuiteApplications.cts              Discovers and validates sibling app declarations.
│   ├── SuiteLauncher.cts                  Resolves and launches a selected dev or portable sibling; also the dev suite entry.
│   ├── ArchiveFileIdentity.cts            Same disk-file identity for Library listing and Reader handoff.
│   ├── HistoryExchange.cts                Native History request directory, validated bookmark format and atomic JSON exchange.
│   ├── SuiteRuntime.cts                   Builds shared development runtime and branded EXEs.
│   ├── SuiteRuntimeIcons.cts              Produces role-specific icon artwork/resources.
│   ├── SuiteRuntimeBrandExecutable.ps1    Updates staged Windows EXE metadata/resources.
│   ├── SuitePortable.cts                  Assembles portable product, ZIP and checksum.
│   ├── SuitePortableLauncher.cs           Thin suite launcher and CBZ registry commands.
│   ├── install-electron.cts               Installs/verifies the pinned Electron runtime.
│   ├── prepare-types.cts                  Exact-version MUI/Pixi declaration repairs.
│   ├── build-icon.py                      Source icon conversion helper.
│   ├── electron-runtime.json              Pinned Electron archive/runtime identity.
│   ├── suite.json                         Suite-level default application declaration.
│   ├── config.json                        Reader native title/window/startup configuration.
│   ├── assets\                            [native/source assets]
│   │   ├── app-icon.png                   Preserved original suite PNG artwork.
│   │   ├── app-icon.ico                   Preserved original suite Windows icon.
│   │   ├── yuzread-reader.png             Reader standalone PNG icon.
│   │   ├── yuzread-reader.ico             Reader Windows icon.
│   │   ├── yuzread-library.png            Library PNG icon.
│   │   ├── yuzread-library.ico            Library Windows icon.
│   │   ├── yuzread-downloader.png         Downloader PNG icon.
│   │   └── yuzread-downloader.ico         Downloader Windows icon.
│   ├── reader\                            [native/source Reader owner]
│   │   ├── application.json               Reader identity/process/config declaration.
│   │   ├── CbzArchive.cts                 Archive catalog, decode, cache, budget and page protocol.
│   │   ├── CbzArchiveSeam.cts             Verified midpoint scanline detection and pixel repair before resize.
│   │   ├── ReaderExternalOpen.cts          Validated cold/second-instance CBZ FIFO.
│   │   ├── ReaderHistoryExchange.cts       Claim a Library launch and checkpoint its accepted Reader chapter.
│   │   ├── ReaderGlobalWheel.cts           Scroll Anywhere helper lifetime, readiness and delivery.
│   │   ├── ReaderGlobalWheelBuild.cts      Build-time compilation of the wheel hook helper.
│   │   ├── ReaderGlobalWheelHost.cs        Windows low-level wheel hook helper source.
│   │   └── ReaderPreferences.cts           Validated atomic Reader override persistence.
│   ├── library\                           [native/source Library owner]
│   │   ├── .gitkeep                       Repository marker; no runtime behavior.
│   │   ├── application.json               Library identity/process/config declaration.
│   │   ├── config.json                    Library native window configuration.
│   │   ├── LibraryAppearanceCatalog.cts   Resolve the Library appearance inventory against configured defaults.
│   │   ├── LibraryAppearanceState.cts     Validate changes and atomically save per-part overrides.
│   │   ├── LibraryColorPickerFrame.cts     Library-only adapter for the open color popup.
│   │   ├── LibraryColorPickerFrame.cpp     Windows grip, mouse capture, keyboard nudging and lifetime.
│   │   ├── LibraryColorPickerFrame.node.d.ts Type contract for the compiled Node-API export.
│   │   ├── LibraryColorPickerBuild.ps1     Build the x64 native binding into electron-built/library.
│   │   ├── LibraryPresentation.cts        Load the app-level catalog and resolve named palette references in Library layouts.
│   │   ├── LibraryCollectionState.cts     Durable catalog/groups, scanned chapter counts, current chapter IDs and verified title-folder opening.
│   │   ├── LibraryHistoryState.cts        Persist recent titles and pins, reconcile Reader progress and revoke deleted records.
│   │   ├── collection/LibraryCollectionTitleFiles.cts Qualified CBZ discovery, folder identity, listed archive validation and the scanned chapter count.
│   │   ├── collection/LibraryCollectionCover.cts      Bounded thumbnail decoding, caching and resource lifetime.
│   │   ├── LibraryFolderPicker.cts        Parented Windows directory chooser.
│   │   └── LibraryLayoutState.cts         Atomic Library layout persistence; merge validated thumbnail patches with sidebar writes.
│   └── downloader\                        [native/source Downloader owner]
│       ├── .gitkeep                       Repository marker; no runtime behavior.
│       ├── application.json               Downloader identity/process/config declaration.
│       ├── config.json                    Downloader native window configuration.
│       ├── DownloaderLayoutState.cts      Validated atomic Downloader layout persistence.
│       └── DownloaderPresentation.cts     Resolve Downloader spacing references before screen validation.
│
├── electron-built\                        [native/auto-generated] Compiled .cjs; never edit.
│
├── screen\                                [screen/source] Browser/UI applications and mechanics.
│   ├── main.tsx                           Bootstrap, native adapters and root ports.
│   ├── Screen.tsx                         Generic discovered-area composition parent.
│   ├── config.json                        Shared presets plus complete Reader screen plan.
│   ├── environment.d.ts                   Browser bridge and QA declarations.
│   ├── index.html                         Vite document and security policy shell.
│   ├── styles.css                         Reset, full-window and native drag mechanics.
│   ├── shared\                            [screen/source shared mechanics]
│   │   ├── components\
│   │   │   ├── ActionButton.tsx           Reusable configured icon button.
│   │   │   ├── AreaLayout.tsx             Area/slot placement and failure isolation.
│   │   │   ├── ConfiguredRow.tsx          Config-driven row order and sizing.
│   │   │   ├── ConfiguredValueSlider.tsx  Shared accessible controlled slider.
│   │   │   ├── LayoutInspector.tsx        Development-only layout inspection UI.
│   │   │   ├── SettingScreenSectionCard.tsx Reader/Library collapsible card, accessible linkage and retained eager/lazy body lifetime.
│   │   │   ├── SortableTable.tsx          Sticky sortable headers with optional keyed row selection and activation.
│   │   │   ├── SortableTableScrollbar.tsx Auto-hiding vertical overlay below the table header.
│   │   │   ├── screen\
│   │   │   │   ├── TitleScreen.tsx        Discover, validate and place the configured sections.
│   │   │   │   └── title-screen\
│   │   │   │       ├── TitleScreenSection1.tsx Center the cover and place its invisible upper-half return control.
│   │   │   │       ├── TitleScreenSection2.tsx Place the full-width title above two rows of buttons.
│   │   │   │       └── TitleScreenSection3.tsx Show the table, row actions and status inside the right section's insets.
│   │   │   ├── Thumbnail.tsx              Fixed-shape cover, optionally an accessible button.
│   │   │   ├── WindowControlButtons.tsx   Render caption buttons using the owner's state/actions.
│   │   │   ├── WorkspaceFrame.tsx         Workspace identity, visibility and nested-screen navigation.
│   │   │   └── WorkspaceSurface.tsx       WorkspaceFrame plus the heading and optional content.
│   │   └── logic\
│   │       ├── Appearance.ts              Converts validated appearance into styles.
│   │       ├── AreaDiscovery.ts           Discovers area roots and parent-local children.
│   │       ├── AreaLayoutState.ts         Named layout modes and horizontal flow bindings.
│   │       ├── CacheKinds.ts              Validated cache kinds, rows and action labels shared by both apps.
│   │       ├── ConfigValidation.ts        Validates hierarchy, layout, flow and connections.
│   │       ├── Diagnostics.ts             Structured issue collection and deduplication.
│   │       ├── LibraryCollectionPorts.ts  Validated collection snapshot and command ports.
│   │       ├── HistoryPorts.ts            Validated History shelf, action, reading-position and close-flush ports.
│   │       ├── LibraryAppearancePorts.ts  Typed, validated Library appearance snapshot and change ports.
│   │       ├── NumberPreference.ts        Reusable numeric preference validation mechanics.
│   │       ├── ParentConnections.ts       Parent-scoped typed ports and cleanup.
│   │       ├── SidebarSizePorts.ts        Width clamping and validated layout snapshot codecs.
│   │       ├── VisualConfig.ts            Visual/preset codecs and shared types.
│   │       ├── WindowControlPorts.ts      Shared native-window command codecs.
│   │       └── WorkspacePorts.ts          Registration, selection, workspace home and sidebar toggle codecs.
│   ├── reader\                            [screen/source complete Reader app]
│   │   ├── action-bar\
│   │   │   └── ActionBar.tsx              Retained disabled Reader area parent.
│   │   ├── windows-area\
│   │   │   ├── WindowsArea.tsx            Top-overlay parent: discovery/placement/relay.
│   │   │   ├── WindowsAreaContract.ts     Top-overlay ports and codecs.
│   │   │   ├── WindowsAreaBtnClose.tsx    Close feature child.
│   │   │   ├── WindowsAreaBtnDefaultSize.tsx Default-square feature child.
│   │   │   ├── WindowsAreaBtnLoad.tsx     Native CBZ picker feature child.
│   │   │   ├── WindowsAreaBtnScrollAnywhere.tsx Session-only outside-window wheel latch child.
│   │   │   ├── WindowsAreaBtnScrollSpeed.tsx Speed popup, value and persistence child.
│   │   │   ├── WindowsAreaBtnSettingScreen.tsx Settings popup shell/drag/focus child.
│   │   │   ├── WindowsAreaTitle.tsx       Retained disabled title child.
│   │   │   └── setting-screen\
│   │   │       ├── WindowsAreaBtnSettingScreenSections.ts Discovers local settings sections.
│   │   │       ├── WindowsAreaBtnSettingScreenSectionCache.tsx Reader cache list, info toggle and Delete.
│   │   │       ├── WindowsAreaBtnSettingScreenSectionSmoothScroll.tsx Smooth-scroll setting.
│   │   │       └── WindowsAreaBtnSettingScreenSectionMomentumDuration.tsx Momentum duration setting.
│   │   ├── body\
│   │   │   ├── Body.tsx                   Reader-body parent: placement and relay only.
│   │   │   ├── BodyContract.ts            Reader-body request/state contracts.
│   │   │   └── reader\
│   │   │       ├── BodyReader.tsx         Reader workflow, chapters, zoom, UI and coordination.
│   │   │       ├── BodyReaderPixi.ts      Canvas, input and worker bridge lifetime.
│   │   │       ├── BodyReaderHistory.ts   Capture and restore a page-relative viewpoint; coalesce position saves.
│   │   │       ├── BodyReaderPixiWorker.ts GPU tiles, drawing, camera and momentum.
│   │   │       ├── BodyReaderPixiWorkerContract.d.ts Local worker message contract.
│   │   │       └── BodyReaderPixiWorkerPolicy.ts Pure momentum/geometry calculations.
│   │   └── bottom-bar\
│   │       ├── BottomBar.tsx               Bottom-overlay parent: placement and relay.
│   │       ├── BottomBarContract.ts        Chapter-navigation ports and codecs.
│   │       ├── BottomBarChapterNavigation.tsx Previous/List/Next feature child.
│   │       └── BottomBarStatus.tsx         Retained disabled status child.
│   ├── library\                           [screen/source Library dashboard app]
│   │   ├── .gitkeep                       Repository marker; no runtime behavior.
│   │   ├── config.json                    Library local screen plan.
│   │   ├── appearance.json                App-owned appearance role declarations, independent of installed workspaces.
│   │   ├── shared/components/
│   │   │   ├── LibraryButton.tsx          Configured Library text button with optional pressed state.
│   │   │   ├── LibraryChooseFolderButton.tsx Shared native folder choice, pending state and retry for setup and Settings.
│   │   │   ├── LibraryFolderLock.tsx      Dim and disable a Library surface until its collection has a saved folder.
│   │   │   ├── LibrarySidebarBadge.tsx    Load the three local transparent badges for sidebar and preview.
│   │   │   ├── LibraryAppearanceSheet.tsx Bind Library-only visual properties to actual elements and previews.
│   │   │   ├── LibraryAppearancePreview.tsx Passive sample of the selected part and interaction state.
│   │   │   ├── LibraryAppearanceValues.ts  One saved-override-or-default rule and variable mapping for appearance values.
│   │   │   ├── LibraryColorPicker.tsx     Shared COLORS and AUTO PALETTE swatch input, opacity preservation and native drag-grip request.
│   │   │   ├── LibraryPalettePreview.tsx  Miniature Library drawn from scoped generated theme variables.
│   │   │   ├── LibraryAppearanceEditor.css Appearance editor and palette layout, narrow-window presentation.
│   │   │   ├── LibraryNumberRow.tsx       Shared numeric row and Settings label-cell style for thumbnail counts and font sizes.
│   │   │   ├── LibraryGroupPicker.tsx     In-window group filter or multi-membership picker.
│   │   │   ├── ThumbnailGrid.tsx          Render the continuous browse plane, cover plates at real or preview scale.
│   │   │   ├── LibraryCoverImages.ts      Load visible catalog covers for Library browse and History.
│   │   │   └── ThumbnailGridContract.ts   Continuous row window, grid state, count commands and preview payload.
│   │   ├── body\
│   │   │   ├── LibraryBody.tsx            Workspace parent: discovery, subscriptions and relay.
│   │   │   ├── LibraryBodyContract.ts     Workspace identity/layout ports and local region contract.
│   │   │   ├── LibraryBodyFolderSetup.tsx Required folder prompt and collection-load error surface.
│   │   │   ├── LibraryBodyWorkspace1.tsx  Local parent: connect the view and browse bands.
│   │   │   ├── LibraryBodyWorkspace2.tsx  History toolbar, selection, pinning, deletion and cover activation.
│   │   │   ├── LibraryBodyWorkspace3.tsx  Discover, place and connect configured Settings sections.
│   │   │   ├── workspace1\                [screen/source Workspace 1 local features]
│   │   │   │   ├── LibraryBodyWorkspace1Regions.ts Local region discovery registry.
│   │   │   │   ├── LibraryBodyWorkspace1Action.tsx Configured top action band and visible SORT mode.
│   │   │   │   ├── LibraryBodyWorkspace1Body.tsx  Render the browse grid and forward activation.
│   │   │   │   ├── LibraryBodyWorkspace1Grid.ts  Measure covers; restore and persist manual density and Auto Fill.
│   │   │   │   ├── LibraryBodyWorkspace1Browse.ts Filter/sort records and supply preview count, selection and scroll offset.
│   │   │   │   └── LibraryBodyWorkspace1View.tsx Open the title folder, open a chapter or resume the displayed title.
│   │   │   └── workspace3\
│   │   │       ├── LibraryBodyWorkspace3Sections.ts Validate and bind parent-local registrations in declaration order.
│   │   │       ├── LibraryBodyWorkspace3Appearance.tsx FONT SIZE and COLORS controls, current row, staged color Save and reset.
│   │   │       ├── LibraryBodyWorkspace3Cache.tsx Library cache list, info toggle and Delete.
│   │   │       ├── LibraryBodyWorkspace3GridThumbnail.tsx Grid controls and live preview.
│   │   │       ├── LibraryBodyWorkspace3Palette.tsx AUTO PALETTE swatches, Generate and Save theme.
│   │   │       ├── LibraryBodyWorkspace3PaletteGenerate.ts Derive each light/dark variation from the chosen swatches; check contrast across color roles.
│   │   │       ├── LibraryBodyWorkspace3Path.tsx Show the saved folder and request the native picker.
│   │   │       └── LibraryBodyWorkspace3Groups.tsx Group list, add form and remove mode.
│   │   ├── sidebar\
│   │   │   ├── assets/{library,history,setting}.png Local transparent sidebar artwork.
│   │   │   ├── LibrarySidebar.tsx         Sidebar parent: discovery and one layout writer.
│   │   │   ├── LibrarySidebarContract.ts  Narrow navigation and layout relay ports.
│   │   │   ├── LibrarySidebarNavigation.tsx Entries, selection and availability owner.
│   │   │   └── LibrarySidebarResizeHandle.tsx Draggable divider and keyboard resizer.
│   │   └── windows-area\
│   │       ├── LibraryWindowsArea.tsx      Library top-overlay parent.
│   │       ├── LibraryWindowsAreaContract.ts Window and sidebar relay contracts.
│   │       ├── LibraryWindowsAreaBtnToggleSidebar.tsx Persistent header collapse/expand control.
│   │       ├── LibraryWindowsAreaControls.tsx Library window-control child.
│   │       └── LibraryWindowsAreaTitle.tsx Hidden Library title child.
│   └── downloader\                        [screen/source Downloader app]
│       ├── .gitkeep                       Repository marker; no runtime behavior.
│       ├── config.json                    Downloader local screen plan.
│       ├── body\
│       │   ├── DownloaderBody.tsx          Downloader workspace parent: placement and relay only.
│       │   ├── DownloaderBodyContract.ts   Workspace identity/layout relay contracts.
│       │   ├── DownloaderBodyWorkspace1.tsx COMIX workspace shell (action band + body).
│       │   ├── DownloaderBodyWorkspace2.tsx DOWNLOAD workspace shell (action band + body).
│       │   └── DownloaderBodyWorkspace3.tsx SETTING workspace shell (action band + body).
│       ├── sidebar\
│       │   ├── assets/{comix,download,setting}.png Local transparent sidebar artwork.
│       │   ├── DownloaderSidebar.tsx       Sidebar parent: discovery and one layout writer.
│       │   ├── DownloaderSidebarContract.ts Narrow navigation and layout relay ports.
│       │   ├── DownloaderSidebarNavigation.tsx Entries, selection and availability owner.
│       │   └── DownloaderSidebarResizeHandle.tsx Draggable divider and keyboard resizer.
│       └── windows-area\
│           ├── DownloaderWindowsArea.tsx   Downloader top-overlay parent.
│           ├── DownloaderWindowsAreaBtnToggleSidebar.tsx Header collapse/expand control.
│           ├── DownloaderWindowsAreaContract.ts Window and sidebar relay contracts.
│           ├── DownloaderWindowsAreaControls.tsx Downloader window-control child.
│           └── DownloaderWindowsAreaTitle.tsx Hidden Downloader title child.
│
├── screen-built\                          [screen/auto-generated] Vite output; never edit.
│
├── tests\                                 [verification/source] Focused checks and QA drivers.
│   ├── code-contract-check.mjs            Static source coverage/ownership guard.
│   ├── contract.test.mjs                  Screen schema, discovery and contract tests.
│   ├── library-layout.test.mjs            Layout, navigation, chapter, title folder and Resume connection checks.
│   ├── library-layout-state.test.mjs      Native Library layout store round-trip and validation.
│   ├── library-collection-state.test.mjs  Durable catalog/groups, title-folder identity, restart and picker checks.
│   ├── library-catalog-fixture.mjs        Isolated title folders, colored pages and genuine CBZ archives for Library QA.
│   ├── library-appearance-state.test.mjs   Appearance defaults, concurrent edits, atomic batches, reset and storage failure preservation.
│   ├── library-ownership-smoke.mjs        Isolated startup without Settings and packaged Library/Reader card behavior.
│   ├── library-appearance-smoke.mjs        Sidebar icons, staged color Save, Auto Palette, preview/live styles, restart, narrow layout and sibling isolation.
│   ├── library-picker-drag.ps1            Verify capture, popup identity, pixels and placement during a held drag on the QA window only.
│   ├── library-collection-smoke.mjs       Folder picker, scan, scroll, cover, Section 3, group and restart workflow; --editor-only checks Save/Cancel.
│   ├── library-folder-picker.ps1         Drive the native directory dialog of the identified QA Library process.
│   ├── library-layout-smoke.mjs           Real development/portable Library layout, drag and restart proof.
│   ├── library-setting-card.mjs           Focused Setting selection, placement and card toggle assertions.
│   ├── library-startup.mjs                Checks the native launch bounds and initial Library view.
│   ├── library-palette.test.mjs           Palette coverage, visible variation, accent retention and contrast checks.
│   ├── cache-cleanup.test.mjs             Role-scoped cache removal, deferred Chromium/temp cleanup and preset preservation.
│   ├── reader-history-save.test.mjs       Windows bookmark lock recovery, native Resume handoff and checkpoint cadence/status.
│   ├── reader-image-seams.test.mjs        Pixel-exact scanline repair and intentional-border preservation.
│   ├── library-thumbnail-grid.test.mjs    Cover geometry, limits, saved density and Auto Fill restoration.
│   ├── library-thumbnail-overlay.test.mjs Rendered cover plates: two-line title, chapter caption, click-through.
│   ├── library-thumbnail-grid-smoke.mjs   Preview parity, controls, resizing and per-cover title navigation.
│   ├── library-title-children.mjs         Fixed child-edge spacing, header sort and scroll assertions.
│   ├── modular-area-proof.mjs             Runtime proof of automatic area/child discovery.
│   ├── shell-proof.mjs                    Main Reader shell UI integration proof.
│   ├── chapter-navigation-smoke.mjs       Bottom chapter navigation integration proof.
│   ├── persistent-settings-smoke.mjs      Reader preference persistence integration proof.
│   ├── scroll-anywhere-smoke.mjs          Live latch/outside-window wheel integration proof.
│   ├── scroll-speed-smoke.mjs             Live speed panel/worker integration proof.
│   ├── setting-screen-smoke.mjs           Settings popup interaction proof.
│   ├── reader-proof.mjs                   General Reader archive workflow proof.
│   ├── reader-preparation-proof.mjs       Native decode/cache/integrity proof.
│   ├── reader-geometry-proof.mjs          Page sizing/geometry proof.
│   ├── reader-zoom-proof.mjs              Zoom anchor/input regression proof.
│   ├── reader-chapters-proof.mjs          Continuation/residency/backward-load proof.
│   ├── reader-scheduling-proof.mjs        Priority and shared-budget proof.
│   ├── reader-diagnostics-proof.mjs       Opt-in diagnostics and cleanup proof.
│   ├── reader-drop-smoke.mjs              Explorer drag/drop integration proof.
│   ├── reader-pixi-smoke.mjs              GPU pages, movement, resize and cleanup proof.
│   ├── reader-resource-proof.mjs          Tile/resource/reuse performance evidence driver.
│   ├── cbz-native-open-smoke.mjs          Cold/running packaged Explorer-open proof.
│   ├── external-open.test.mjs             Native argv parser/FIFO unit tests.
│   ├── suite-applications.test.mjs         Role identity/discovery/isolation tests.
│   ├── suite-launcher.test.mjs             Suite selection and failure unit tests.
│   ├── suite-launcher-smoke.mjs            Real branded launcher/process proof.
│   ├── suite-windows-smoke.mjs             Three independent native windows proof.
│   ├── portable-runtime.test.mjs           Portable paths/cleanup/dependency tests.
│   ├── portable-package.test.mjs           Portable contents/manifest/checksum tests.
│   ├── portable-smoke.mjs                  Packaged three-app runtime proof.
│   ├── move-pointer.ps1                    Controlled native pointer movement helper.
│   └── native-drag.ps1                     Controlled native window drag helper.
│
├── node_modules\                          [dependencies/auto-generated] npm-managed; never edit.
├── .runtime\                              [evidence/auto-generated] QA results/backups/runtime.
│   ├── dev-userdata\                      [dev/runtime state] In-repository userData for launchers.
│   └── qa-profile-*                       [dev/runtime state] Isolated QA userData profiles.
├── .agents-temp\                          [temporary/auto-generated] Task scratch; remove own leftovers.
├── portable\Yuzread\                      [product/auto-generated] Actual-use portable suite.
│   ├── data\                              [product/persistent] User settings; preserve on rebuild.
│   ├── cache\                             [product/disposable] Role caches/temp/session data.
│   ├── logs\                              [product/bounded] Role diagnostics.
│   ├── crash-dumps\                       [product/bounded] Role crash reports.
│   └── resources\app\                    [product/auto-generated] Packaged compiled app.
├── releases\                              [release/auto-generated] ZIP and checksum deliverables.
└── .git\                                  [version-control] Git metadata; never edit manually.
```

## Launch, build and verification

Development launchers:

```text
start.cmd                 Library by default
start-reader.cmd          Reader
start-library.cmd         Library
start-downloader.cmd      Downloader
```

Important commands:

```text
npm run check:code        Strict types, format check and ownership/contracts
node tests/library-layout-smoke.mjs            Focused development Library layout proof
node tests/library-layout-smoke.mjs --portable Focused portable Library layout proof
node --test tests/library-layout-state.test.mjs  Native Library layout persistence proof
npm run build:electron    Compile native TypeScript and build the native helpers
npm run build:helper      Build the Reader wheel helper and Library picker binding
npm run build:screen      Build browser/UI output
npm run build             Validate and build both boundaries
npm run build:portable    Rebuild portable product and release artifacts
npm run check             Historical broad test/UI suite; do not run routinely
```

Building the picker binding requires Visual C++ x64 build tools, the Windows SDK and Node-API
headers. Set `YUZREAD_NODE_INCLUDE` to the SDK’s `include/node` directory if headers are
not already installed with Node or in the node-gyp cache. The compiled binding travels
with `electron-built/library/`; end users do not need the build tools.

Use the narrowest focused test that can detect the requested behavior. Do not repeat
historical proofs or broad benchmarks by habit. UI/visual claims require current UI
evidence. Performance counters are observations, not universal guarantees.

Generated source rules:

- Never edit `electron-built/` or `screen-built/`.
- Never edit packages under `node_modules/`.
- Rebuilding portable production must preserve `portable/Yuzread/data`, logs and
  crash dumps according to `SuitePortable.cts`; cache is disposable.
- Keep scratch under repository `.agents-temp/` and remove only this task's leftovers.
- Do not treat `.runtime/` evidence as editable implementation.

## Hard completion rule: document, commit and push

No authorized workspace change is complete until all applicable steps below succeed:

1. Implement only the requested scope.
2. Run focused validation and `npm run check:code` when source/config/contracts changed.
3. Update this file's timestamp, implementation checkpoint, current behavior,
   unfinished work and file map when affected.
4. Append one concise entry to the bottom of `README.md` with:
   - **Summary**
   - **Done**
   - **Why**
   - **Result**
5. Delete any completed temporary plan after transferring durable current truth here.
6. Review `git diff`, `git diff --check` and `git status`; preserve unrelated work.
7. Commit the authorized changes with a descriptive message.
8. Push the current branch to its configured upstream.
9. Report the pushed commit SHA, validation actually run and any remaining limitation.

Hard prohibitions:

- Never force-push.
- Never rewrite published history.
- Never silently include unrelated modifications.
- Never claim completion when commit or push failed.
- If no upstream, authentication or network access blocks pushing, commit what is
  safely owned, report the exact blocker and mark the task blocked/partial.
- Documentation-only changes follow the same commit-and-push rule.

The final response leads with the outcome, not a narration of routine steps.
