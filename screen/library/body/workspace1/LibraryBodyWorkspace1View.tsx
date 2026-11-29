import { useState } from 'react';
import TitleScreen from '@ui/screen/TitleScreen.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';

// STATE AND COORDINATION — each visit starts on the browse surface.
function LibraryBodyWorkspace1View({ titleScreen, renderBrowse }: LibraryBodyWorkspace1ViewProps) {
  const [titleOpen, setTitleOpen] = useState(false);
  return titleOpen ? <TitleScreen config={titleScreen} /> : renderBrowse(() => setTitleOpen(true));
}
export { LibraryBodyWorkspace1View as workspaceView };
