import TitleScreen from '@ui/screen/TitleScreen.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';

// UI — this workspace maps its screen names to content; the frame handles returning home.
function LibraryBodyWorkspace1View({
  navigation,
  titleScreen,
  parts,
  renderBrowse,
}: LibraryBodyWorkspace1ViewProps) {
  return navigation.screenId === 'title' ? (
    <TitleScreen
      config={titleScreen}
      thumbnail={parts.thumbnail}
      onClose={navigation.closeScreen}
      headingPart={parts.titleHeading}
      renderButton={(label) => (
        <LibraryButton label={label ?? ''} part={parts.titleButton} disabled={label === null} />
      )}
    />
  ) : (
    renderBrowse(() => navigation.openScreen('title'))
  );
}
export { LibraryBodyWorkspace1View as workspaceView };
