import TitleScreen from '@ui/screen/TitleScreen.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import LibraryGroupPicker from '../../shared/components/LibraryGroupPicker.tsx';
import type { LibraryBodyWorkspace1ViewProps } from '../LibraryBodyContract.ts';
import type { HistoryResult, Result } from '../../../../ShellHost.js';
import { useState, useEffect, useRef } from 'react';

// A bookmark belongs to the displayed title, independently of the selected chapter row.
export function titleResumeAction(
  titleId: string | undefined,
  history: HistoryResult,
  changeHistory: LibraryBodyWorkspace1ViewProps['changeHistory'],
) {
  if (!titleId || !history.ok || !history.titles.some((item) => item.id === titleId)) return;
  return () => changeHistory({ action: 'open', titleId });
}

// UI — this workspace maps its screen names to content; the frame handles returning home.
function LibraryBodyWorkspace1View({
  navigation,
  titles,
  labels,
  browse,
  changeCollection,
  openChapter,
  openTitleFolder,
  history,
  changeHistory,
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
    listId: string;
    rows: { id: string; cells: string[] }[];
    selected: string | null;
    status: string;
  } | null>(null);
  const pendingOpen = useRef(false);
  const [opening, setOpening] = useState(false);
  const [openError, setOpenError] = useState('');
  const resume = titleResumeAction(id, history, changeHistory);
  const openFolder =
    id && revision !== undefined ? () => openTitleFolder({ titleId: id, revision }) : undefined;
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
    const listId = crypto.randomUUID();
    const unavailable = () => {
      if (active)
        setDetail({
          id,
          revision,
          listId,
          selected: null,
          rows: [],
          status: 'Chapters unavailable. Refresh the Library.',
        });
    };
    void readTitle({ kind: 'chapters', titleId: id, revision, listId }).then((reply) => {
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
        listId,
        selected: null,
        rows: reply.chapters.map((chapter) => ({ id: chapter.id, cells: [chapter.name] })),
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
      void readTitle({ kind: 'releaseChapters', titleId: id, revision, listId }).catch(() => {});
    };
  }, [id, revision, readTitle]);
  const current = detail && detail.id === id && detail.revision === revision ? detail : null;
  function selectChapter(chapterId: string) {
    setOpenError('');
    setDetail((previous) =>
      previous && previous.listId === current?.listId
        ? { ...previous, selected: chapterId, status: '' }
        : previous,
    );
  }
  async function runOpenAction(
    request: () => Promise<Result>,
    failure = 'Could not open the chapter in Yuzread Reader. Try again.',
  ) {
    if (pendingOpen.current) return;
    pendingOpen.current = true;
    setOpening(true);
    setOpenError('');
    try {
      const result = await request();
      if (!result.ok) setOpenError(result.error);
    } catch {
      setOpenError(failure);
    } finally {
      pendingOpen.current = false;
      setOpening(false);
    }
  }
  function activateChapter(chapterId: string) {
    if (!current) return;
    void runOpenAction(() => {
      selectChapter(chapterId);
      return openChapter({ titleId: current.id, revision: current.revision, chapterId });
    });
  }
  const chapterStatus =
    revision === undefined ? undefined : (current?.status ?? 'Loading chapters…');
  const historyStatus = history.ok
    ? history.noticeTitleId === id
      ? history.notice
      : undefined
    : history.error;
  return title ? (
    <TitleScreen
      key={title.id}
      title={title}
      image={
        cover && cover.id === id && cover.revision === revision
          ? (cover.image ?? undefined)
          : undefined
      }
      tableActions={
        revision === undefined
          ? undefined
          : {
              rows: current?.rows ?? [],
              selected: current?.selected ?? null,
              select: selectChapter,
              activate: activateChapter,
            }
      }
      tableStatus={openError || historyStatus || chapterStatus}
      config={titleScreen}
      thumbnail={parts.thumbnail}
      onClose={navigation.closeScreen}
      headingPart={parts.titleHeading}
      renderButton={(label, actionId) => {
        if (actionId === 'group' && label)
          return (
            <LibraryGroupPicker
              gapPx={titleScreen.spacingPx ?? 0}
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
          );
        if (label && (actionId === 'openFolder' || actionId === 'resume')) {
          const folder = actionId === 'openFolder';
          const request = folder ? openFolder : resume;
          return (
            <LibraryButton
              label={label}
              part={parts.titleButton}
              disabled={!request || opening}
              onClick={() =>
                request &&
                void runOpenAction(
                  request,
                  folder
                    ? 'Could not open the title folder in File Explorer. Try again.'
                    : undefined,
                )
              }
            />
          );
        }
        return (
          <LibraryButton label={label ?? ''} part={parts.titleButton} disabled={label === null} />
        );
      }}
    />
  ) : (
    renderBrowse((titleId) => {
      browse.select(titleId);
      navigation.openScreen({ screenId: 'title', titleId });
    })
  );
}
export { LibraryBodyWorkspace1View as workspaceView };
