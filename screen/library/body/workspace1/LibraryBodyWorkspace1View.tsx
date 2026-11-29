import TitleScreen from '@ui/screen/TitleScreen.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';

// UI — this workspace maps its screen names to content; the frame handles returning home.
function LibraryBodyWorkspace1View({
  navigation,
  titleScreen,
  renderBrowse,
}: LibraryBodyWorkspace1ViewProps) {
  return navigation.screenId === 'title' ? (
    <TitleScreen config={titleScreen} />
  ) : (
    renderBrowse(() => navigation.openScreen('title'))
  );
}
export { LibraryBodyWorkspace1View as workspaceView };
