import TitleScreen from '@ui/screen/TitleScreen.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';

// UI — this workspace maps its screen names to content; the frame handles returning home.
function LibraryBodyWorkspace1View({
  navigation,
  titles,
  titleScreen,
  parts,
  renderBrowse,
}: LibraryBodyWorkspace1ViewProps) {
  const screen = navigation.screen;
  const title = screen && titles.find((item) => item.id === screen.titleId);
  return title ? (
    <TitleScreen
      key={title.id}
      title={title}
      config={titleScreen}
      thumbnail={parts.thumbnail}
      onClose={navigation.closeScreen}
      headingPart={parts.titleHeading}
      renderButton={(label) => (
        <LibraryButton label={label ?? ''} part={parts.titleButton} disabled={label === null} />
      )}
    />
  ) : (
    renderBrowse((titleId) => navigation.openScreen({ screenId: 'title', titleId }))
  );
}
export { LibraryBodyWorkspace1View as workspaceView };
