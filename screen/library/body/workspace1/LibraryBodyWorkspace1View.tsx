import TitleScreen from '@ui/screen/TitleScreen.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import LibraryGroupPicker from '../../shared/components/LibraryGroupPicker.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';

// UI — this workspace maps its screen names to content; the frame handles returning home.
function LibraryBodyWorkspace1View({
  navigation,
  titles,
  labels,
  browse,
  changeCollection,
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
      renderButton={(label, actionId) =>
        actionId === 'group' && label ? (
          <LibraryGroupPicker
            label={label}
            part={parts.titleButton}
            groups={browse.groups}
            empty={labels.empty}
            closeLabel={labels.close}
            choice={{
              mode: 'membership',
              included: title.groupIds,
              set: (groupId, included) =>
                changeCollection({ action: 'membership', titleId: title.id, groupId, included }),
            }}
          />
        ) : (
          <LibraryButton
            label={label ?? ''}
            part={parts.titleButton}
            disabled={actionId === 'resume' || label === null}
          />
        )
      }
    />
  ) : (
    renderBrowse((titleId) => {
      browse.select(titleId);
      navigation.openScreen({ screenId: 'title', titleId });
    })
  );
}
export { LibraryBodyWorkspace1View as workspaceView };
