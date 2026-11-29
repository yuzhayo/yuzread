import TitleScreen from '@ui/screen/TitleScreen.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import LibraryGroupPicker from '../../shared/components/LibraryGroupPicker.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';
import { useState, useEffect } from 'react';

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
  const id = title?.id,
    revision = browse.catalogRevision,
    readTitle = browse.readTitle;
  const [detail, setDetail] = useState<{
    id: string;
    revision: number;
    rows: string[][];
    status: string;
  } | null>(null);
  const [cover, setCover] = useState<{ id: string; revision: number; image: string | null } | null>(
    null,
  );
  useEffect(() => {
    if (!id || revision === undefined) {
      setDetail(null);
      setCover(null);
      return;
    }
    let active = true;
    const unavailable = () => {
      if (active)
        setDetail({ id, revision, rows: [], status: 'Chapters unavailable. Refresh the Library.' });
    };
    void readTitle({ kind: 'chapters', titleId: id, revision }).then((reply) => {
      if (!active) return;
      if (
        !reply.ok ||
        reply.kind !== 'chapters' ||
        reply.titleId !== id ||
        reply.revision !== revision
      ) {
        unavailable();
        return;
      }
      setDetail({
        id,
        revision,
        rows: reply.chapters.map((name) => [name]),
        status: reply.chapters.length ? '' : 'No chapters found.',
      });
    }, unavailable);
    void readTitle({ kind: 'cover', titleId: id, revision })
      .then((reply) => {
        if (
          active &&
          reply.ok &&
          reply.kind === 'cover' &&
          reply.titleId === id &&
          reply.revision === revision
        )
          setCover({ id, revision, image: reply.image });
      })
      .catch(() => {});
    return () => {
      active = false;
      void readTitle({ kind: 'releaseChapters', titleId: id, revision }).catch(() => {});
    };
  }, [id, revision, readTitle]);
  const current = detail && detail.id === id && detail.revision === revision ? detail : null;
  return title ? (
    <TitleScreen
      key={title.id}
      title={title}
      image={
        cover && cover.id === id && cover.revision === revision
          ? (cover.image ?? undefined)
          : undefined
      }
      tableRows={revision === undefined ? undefined : (current?.rows ?? [])}
      tableStatus={revision === undefined ? undefined : (current?.status ?? 'Loading chapters…')}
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
