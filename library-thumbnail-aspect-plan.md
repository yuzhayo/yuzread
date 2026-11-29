# Library: change thumbnail shape from 3:4 to 2:3

**Status: plan only.** 2:3 means **width 2, height 3** (`ratio = 0.667`), following this project's existing `width × height` convention. Covers become narrower and taller. Only Library presentation changes; Reader stays untouched.

## Where the shape is owned

The aspect ratio is **not hard-coded in the drawing code**. `Thumbnail.tsx` derives `aspectRatio` from `part.size.width / part.size.height`, and `LibraryBodyWorkspace1Grid.ts` derives its fit ratio from the same guide size. So the Library's `screen/library/config.json` is the source of truth for browse and Settings covers; the title screen declares its own cover ratio in the same file.

| Surface | Owner | Current | New |
|---|---|---|---|
| Browse covers | `screen/library/config.json` → workspace1 `parts.thumbnail.size` | `30 × 40` | `30 × 45` |
| Settings miniature covers | `screen/library/config.json` → workspace3 `partKeys.gridCover.size` | `3 × 4` | `2 × 3` |
| Title screen cover panel | `screen/library/config.json` → `titleScreen` Section 1 `aspectRatio` | `0.75` | `0.6666666666666666` |
| Passive appearance sample | `screen/library/shared/components/LibraryAppearanceEditor.css` → `.sample-cover` | `aspect-ratio: 3/4` | `aspect-ratio: 2/3` |

Keeping `30` as the browse width and raising height to `45` preserves the existing seeding factor (`min(innerWidth × 0.3, innerHeight × 0.3)`), so the initial Manual counts and Auto Fill behavior do not shift. Only the shape narrows.

### Dependent limit

`gridSizing.maxRows` is derived from the shape. At the minimum native window (720 × 500) with a 420 px sidebar and a 91% body, the usable box is 300 × 455 px. With 12 px gaps and a 3 px minimum cover, `maxColumns` stays **19**, but `maxRows` must drop from **27** to **26**:

```text
maxRows(2:3) = floor((455 - 12) / (12 + 3 × 3/2)) = floor(443 / 16.5) = 26
```

At 27 rows a 2:3 cover would measure about 2.94 px wide — below the 3 px minimum the grid test protects. Changing this config value also changes the fresh-profile demo seed from `19 × 27 = 513` to `19 × 26 = 494`; the daily collection is unaffected because its record count is already arbitrary.

## Changes

1. Update the four values and `gridSizing.maxRows` above. Do not edit generated output, `Thumbnail.tsx`, `LibraryBodyWorkspace1Grid.ts`, or Reader configuration.
2. Update the tests that hard-code the old ratio. Each assertion must be checked, not merely renamed:
   - `tests/library-layout.test.mjs` — thumbnail ratio assertion and message; Section 1 `aspectRatio` assertion.
   - `tests/library-layout-smoke.mjs` — measured browse cover ratio in both places.
   - `tests/library-title-children.mjs` — visible title cover ratio.
   - `tests/library-thumbnail-grid-smoke.mjs` — measured browse cover ratio.
   - `tests/library-thumbnail-grid.test.mjs` — replace the `163` / `163 × 4 / 3` magic numbers with a ratio-based assertion; change the `maxRows` formula to `(minCover × 3) / 2`.
3. `tests/contract.test.mjs` line 169 (`bounds.x = 0.75`) is an unrelated setting-screen bound and must stay as-is.

## Ordering with the active grid plan

`library-grid-and-sort-plan.md` is still open. Its worked example uses 3:4 numbers (`192 × 256`, rows at `12 / 280 / 548`). Execute this shape change **first**, then recompute or express that example as geometry formulas before implementing continuous rows. With 2:3, a height-limited manual grid makes the next row begin exactly at the viewport edge; scrolling reveals it immediately, with no blank page. The two plans must not each rewrite the same test file independently — apply their assertions together.

## Verification

- `npm run check:code` (config validation, strict types, ownership contracts).
- Focused: `library-layout.test.mjs`, `library-thumbnail-grid.test.mjs`, and the isolated Library layout/collection smoke drivers that measure cover bounds.
- Rebuild the portable app and capture browse, Settings preview and title screen screenshots at the default and minimum window sizes. Confirm every measured cover is 2:3, artwork is still contained without cropping, the selection outline remains visible, and the grid steppers still reach 19 × 26 but no further.
- Preserve daily portable data, logs and crash dumps across build and QA with SHA-256 comparison. No catalog migration or archive change is involved.

## Finish

Transfer the new shape, the 19 × 26 limit and the fresh-seed change into `AGENTS.md`; append the outcome to `README.md`; remove this plan and its link (and coordinate removal with the grid plan if that one finishes first); review the owned diff, then commit and push per the repository rule. No release publication, dependency change, Reader change, grid-scrolling change or Auto Palette work is part of this task.

Implementation waits for `execute`.
