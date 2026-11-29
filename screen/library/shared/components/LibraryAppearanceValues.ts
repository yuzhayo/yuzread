import type { LibraryAppearanceData } from '../../../../ShellHost.js';

// LOGIC AND CALCULATIONS — one resolution rule for Library appearance values. Roles declare
// defaults; the snapshot holds saved overrides. The live sheet, the FONT SIZE/COLORS rows and
// AUTO PALETTE all read a value through here so an override never resolves differently in one
// place than another. Pure data in, data out: no React and no native access.

/** Saved override for one `role.field` ID, or the declared default when none is saved. */
export function resolveAppearanceValue(
  data: LibraryAppearanceData,
  id: string,
  fallback: string | number,
): string | number {
  const saved = data.snapshot.values[id];
  return saved ?? fallback;
}

/** The CSS custom property a `role.field` ID maps to, for example `nav.activeFill`. */
export const appearanceVariable = (id: string) => `--yr-${id.replace(/\./g, '-')}`;

/** CSS text for a value: sizes carry pixels, colors are already valid CSS colors. */
export const appearanceCssValue = (value: string | number) =>
  typeof value === 'number' ? `${value}px` : value;
