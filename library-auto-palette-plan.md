# Library AUTO PALETTE generator

**Status: plan only.** This records the design agreed on 2026-11-29. It is parked behind
[continuous Library rows and sorting](library-grid-and-sort-plan.md) and
[thumbnail shape 3:4 → 2:3](library-thumbnail-aspect-plan.md). The COLORS Save button and
validated batch appearance write have landed; the generator and card are not implemented.

## Goal

Add an **AUTO PALETTE** card under **Library → SETTING**. The operator chooses a few colors;
Library derives a complete, readable Library theme and previews it. Nothing changes in the real
Library until **Save theme** is pressed.

This is a Library-only appearance feature. Reader, Downloader, fonts, sidebar artwork and the
folder catalog stay unchanged.

## Card layout

```text
AUTO PALETTE
┌───────────────────────────────┬───────────────────────────────┐
│ Add color                     │ LIVE THEME PREVIEW            │
│ [swatch] [swatch] [swatch]    │ miniature Library:            │
│                               │ sidebar, selected cover,      │
│ Generate                      │ toolbar buttons, chapter rows │
│ Save theme                    │                               │
└───────────────────────────────┴───────────────────────────────┘
```

### Left: palette controls

- **Add color** opens the Windows/Chromium color picker. Confirming adds a swatch; canceling
  adds nothing.
- There is no fixed limit on swatches. Each swatch can be selected, edited or removed.
- **Generate** becomes available after the first swatch. Pressing it again regenerates from the
  same swatches without touching the saved theme.
- **Save theme** applies the generated result. It is disabled until a generated result exists.

### Right: theme preview

A miniature Library scene showing the sidebar, one selected cover, toolbar buttons and chapter
rows together. The purpose is to judge readability and selection visibility as a whole, not one
property at a time.

The preview uses the same CSS variables as the real Library, scoped to the preview subtree, so
staged colors never leak into the running app.

## Generation rules

Use the approach described in
[Material Color Utilities scheme generation](https://github.com/material-foundation/material-color-utilities/blob/main/concepts/scheme_generation.md):

1. Treat the first chosen color as the main accent.
2. Use additional chosen colors as highlights and secondary accents.
3. Derive lighter, darker and muted tonal shades for large surfaces, borders, rows and text.
4. Assign shades by purpose, not by position in the swatch list.
5. Keep every generated value within the existing `screen/library/appearance.json` color shape:
   `#rrggbb` or `#rrggbbaa`.

### Contrast gates

Check the actual foreground/background pairs that the Library uses, including hover, active,
selected and disabled states:

- Normal text: **4.5:1** minimum, per
  [WCAG 2.2 contrast minimum](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html).
- Meaningful non-text cues such as the selected-cover outline: **3:1** against the adjacent
  color, per
  [WCAG 2.2 non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html),
  accounting for transparency.

Worked example from the discussion: teal `#22C7B8` with white text is **2.11:1**; dark teal
`#102524` on the same teal is **7.57:1**. The chosen teal stays; the label changes to a readable
shade.

If a generated pair cannot meet the target, the generator must adjust the text or surface shade
rather than silently accept an unreadable result. A generation that cannot satisfy a gate must
report a clear error instead of saving.

## Save behavior

- **Generate** updates only the preview. It never changes the live Library or the saved file.
- **Save theme** applies the generated colors for **all 132 Library color settings together**,
  replacing values previously set by hand.
- `COLORS` remains available for fine-tuning after saving. For example: save the generated theme,
  then change only `COLORS → Thumbnail → Selection outline`.
- Font sizes are not part of the generated theme and stay as set in `FONT SIZE`.
- Saved values persist after restart.

This reuses the validated batch appearance write already used by the COLORS **Save** button:
`{ values: Record<settingId, color | null> }` goes through the existing appearance port and native
store once.

## Ownership

| Owner | Job |
|---|---|
| `screen/library/body/workspace3/LibraryBodyWorkspace3Palette.tsx` | New settings section: swatch list, Add color, Generate, Save theme, error reporting. Registers `settingSection` like the other workspace3 children. |
| `screen/library/body/workspace3/LibraryBodyWorkspace3PaletteGenerate.ts` | Pure generator owned by the palette section: chosen colors → tonal roles → full validated color map; contrast checks and deterministic ordering. No React, no native access. |
| `screen/library/shared/components/LibraryPalettePreview.tsx` | Composite miniature Library preview using scoped appearance variables. |
| `screen/library/config.json` | Declares the `AUTO PALETTE` card, its labels/limits and any new visual parts. |
| `electron/library/LibraryAppearanceState.cts` | Already owns validated batch apply and atomic persistence; no palette-specific logic belongs here. |
| `tests/library-palette.test.mjs` | Generator, contrast-gate and determinism tests. |
| `tests/library-appearance-smoke.mjs` | End-to-end Add color → Generate → preview-only → Save → COLORS → restart flow. |

The workspace3 parent stays composition-only: it discovers the new section from its module and
declaration. It must not own the swatches, generator or save workflow.

## Data flow

```text
Add color ──► swatch list (section-local state)
                  │
Generate ─────────┘
   │
   ▼
LibraryBodyWorkspace3PaletteGenerate.generate(swatches, roles)
   │  returns { values, errors }
   ▼
preview variables ──► LibraryPalettePreview (staged only)
   │
Save theme
   ▼
changeAppearance({ values })
   ▼
LibraryAppearanceState validates all entries, writes once, bumps revision
   ▼
LibraryAppearanceSheet applies the saved values to the real Library
```

## Scope boundaries

- Library only. No Reader or Downloader theme work.
- No font generation; `FONT SIZE` remains independent.
- No new catalog, cover or chapter behavior.
- No new dependency unless the existing toolchain cannot express the tonal math; prefer a small
  local implementation with tests over adding a package.
- No change to the 132-setting inventory unless a missing role is proven necessary.

## Verification

1. `npm run check:code`.
2. `node --test tests/library-palette.test.mjs` — every generated value is a valid color; text
   pairs meet 4.5:1; non-text cues meet 3:1; generation is deterministic; invalid input is
   rejected.
3. `node --test tests/library-appearance-state.test.mjs` — batch apply stays atomic.
4. Focused Library appearance smoke: Add color, Generate, confirm the real Library is unchanged,
   Save theme, confirm all 132 values, fine-tune one COLORS value, restart and confirm
   persistence. Confirm font sizes are unchanged and Reader/Downloader still reject appearance
   writes.
5. Portable screenshots at the default and minimum window sizes for the card, preview and saved
   theme. Preserve daily portable data, logs and crash dumps with SHA-256 comparison.

## Open decisions

- Exact tonal algorithm and parameter values (chroma, tone stops, surface assignment).
- Whether the chosen swatches are retained as a recipe after Save and across restart.
- Whether Add color supports alpha directly or relies on the existing COLORS opacity control.
- Whether Generate should avoid changing settings the operator has explicitly locked; the agreed
  discussion says Save replaces all 132, so locking is not part of the first version.

## Sequencing and finish

1. Land the COLORS **Save** button and validated batch write (done).
2. Finish the continuous-row and thumbnail-shape plans.
3. Implement this plan in the order: generator + tests → card + preview → Save integration →
   smoke/docs.
4. Transfer durable behavior into `AGENTS.md`, append the outcome to `README.md`, remove this
   plan and its link, then commit and push.

Implementation waits for `execute`.
