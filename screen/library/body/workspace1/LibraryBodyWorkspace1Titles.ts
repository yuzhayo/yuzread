import { useState } from 'react';
import type { TitleScreenItem } from '@ui/screen/TitleScreen.tsx';
import type { GridSizing } from '../../shared/components/ThumbnailGridContract.ts';

// The demo collection lasts for the workspace session, including time spent on other screens.
// Grid density selects how many records are visible; it never assigns or changes their IDs.
export function useWorkspaceTitles({
  maxColumns,
  maxRows,
}: GridSizing): readonly TitleScreenItem[] {
  const [titles] = useState(() =>
    Array.from({ length: maxColumns * maxRows }, () => ({ id: crypto.randomUUID() })),
  );
  return titles;
}
