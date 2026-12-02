import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import { configuredSx } from '@logic/Appearance.ts';
import { errorText, finite } from '@logic/VisualConfig.ts';
import { hasHistoryPorts } from '@logic/HistoryPorts.ts';
import type { HistoryPorts } from '@logic/HistoryPorts.ts';
import { hasCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import WorkspaceFrame, {
  acceptsWorkspaceFrame,
  validateWorkspaceFrame,
  workspaceFrameInput,
} from '@ui/WorkspaceFrame.tsx';
import type { WorkspaceFrameInput, WorkspaceFramePorts } from '@ui/WorkspaceFrame.tsx';
import type { HistoryCommand, HistoryTitle } from '../../../ShellHost.js';
import LibraryButton from '../shared/components/LibraryButton.tsx';
import ThumbnailGrid from '../shared/components/ThumbnailGrid.tsx';
import { hasGridPorts } from '../shared/components/ThumbnailGridContract.ts';
import type { GridPorts } from '../shared/components/ThumbnailGridContract.ts';
import { useLibraryCoverImages } from '../shared/components/LibraryCoverImages.ts';

const labels = ['clear', 'pin', 'unpin', 'delete', 'open', 'chapter', 'chapterUnknown'] as const;
const parts = ['action', 'body', 'thumbnail', 'button'] as const;
interface HistoryConfig extends ResolvedConfig {
  workspaceId: string;
  gapPx: number;
  labels: Record<(typeof labels)[number], string>;
  parts: Record<(typeof parts)[number], ResolvedPart>;
}
function validate(config: ResolvedConfig, report: ConfigReport): config is HistoryConfig {
  const valid =
    hasParts(config, parts) &&
    finite(config.gapPx, 0, 64) &&
    isNamedRecord(
      config.labels,
      labels,
      (v: unknown): v is string => typeof v === 'string' && !!v.trim(),
    );
  if (!valid) report('history', 'toolbar labels, spacing and cover parts', config.labels);
  return validateWorkspaceFrame(config, report) && valid;
}
type HistoryInput = WorkspaceFrameInput &
  Pick<GridPorts, 'gridState'> &
  Pick<LibraryCollectionPorts, 'collection' | 'readTitle'> &
  HistoryPorts;
const empty: readonly HistoryTitle[] = [];
function HistoryWorkspace({ config, input }: ChildProps<HistoryConfig, HistoryInput>) {
  const history = useSyncExternalStore(input.history.subscribe, input.history.getSnapshot);
  const collection = useSyncExternalStore(input.collection.subscribe, input.collection.getSnapshot);
  const grid = useSyncExternalStore(input.gridState.subscribe, input.gridState.getSnapshot);
  const [selection, select] = useState<string | null>(null),
    [scrollTop, setScrollTop] = useState(0),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const visible = input.activeWorkspace === config.workspaceId;
  const titles = history.ok ? history.titles : empty;
  const pinned = useMemo(() => new Set(titles.filter((t) => t.pinned).map((t) => t.id)), [titles]);
  // History stores no chapter count, so take the number the catalog last scanned for that id.
  const gridTitles = useMemo(() => {
    const counts = new Map(
      (collection?.ok ? collection.collection.titles : []).map((t) => [t.id, t.chapterCount]),
    );
    return titles.map((t) => {
      const chapterCount = counts.get(t.id);
      return { id: t.id, name: t.name, ...(chapterCount !== undefined && { chapterCount }) };
    });
  }, [titles, collection]);
  const selected = titles.find((t) => t.id === selection);
  const message = error || (history.ok ? history.notice : history.error);
  const images = useLibraryCoverImages(
    visible ? grid : null,
    titles,
    scrollTop,
    collection?.ok ? collection.collection.catalog?.revision : undefined,
    input.readTitle.request,
  );
  const change = input.changeHistory.request;
  useEffect(() => {
    if (history.ok && selection && !selected) select(null);
  }, [history.ok, selection, selected]);
  async function act(command: HistoryCommand) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await change(command);
      if (!result.ok) setError(result.error);
      else if (command.action === 'pin') setScrollTop(0);
    } catch (e) {
      setError(errorText(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <WorkspaceFrame config={config} input={input}>
      {() => (
        <>
          <Box
            data-workspace-region="action"
            sx={{
              ...configuredSx(config.parts.action),
              display: 'grid',
              alignItems: 'stretch',
              gridTemplateColumns: 'repeat(3,minmax(max-content,1fr))',
              overflowX: 'auto',
              flexShrink: 0,
              gap: `${config.gapPx}px`,
              padding: `${config.gapPx}px ${config.gapPx}px 0`,
              height: `calc(${config.parts.action.size.height}% + ${config.gapPx}px)`,
            }}
          >
            <LibraryButton
              part={config.parts.button}
              label={config.labels.clear}
              disabled={busy || !titles.some((t) => !t.pinned)}
              onClick={() => void act({ action: 'clear' })}
            />
            <LibraryButton
              part={config.parts.button}
              label={selected?.pinned ? config.labels.unpin : config.labels.pin}
              pressed={!!selected?.pinned}
              disabled={busy || !selected}
              onClick={() =>
                selected &&
                void act({ action: selected.pinned ? 'unpin' : 'pin', titleId: selected.id })
              }
            />
            <LibraryButton
              part={config.parts.button}
              label={config.labels.delete}
              disabled={busy || !selected}
              onClick={() => selected && void act({ action: 'delete', titleId: selected.id })}
            />
          </Box>
          <Box
            data-workspace-region="body"
            sx={{
              ...configuredSx(config.parts.body),
              minHeight: 0,
              position: 'relative',
              flex: '1 1 0',
              alignItems: 'stretch',
              justifyContent: 'flex-start',
            }}
          >
            {grid && (
              <ThumbnailGrid
                grid={grid}
                part={config.parts.thumbnail}
                background={config.parts.body.visual.colors.background}
                browse={{
                  titles: gridTitles,
                  selectedId: selected?.id ?? null,
                  select,
                  label: config.labels.open,
                  openTitle: (id) => void act({ action: 'open', titleId: id }),
                  images,
                  pinned,
                  chapterLabel: config.labels.chapter,
                  chapterUnknown: config.labels.chapterUnknown,
                  scrollTop,
                  setScrollTop,
                }}
              />
            )}
            {message && (
              <span role="alert" style={{ position: 'absolute', bottom: 0, background: 'inherit' }}>
                {message}
              </span>
            )}
          </Box>
        </>
      )}
    </WorkspaceFrame>
  );
}
export const child = defineChild(
  'LibraryBody',
  HistoryWorkspace,
  validate,
  {
    componentId: 'library.workspace2',
    configKeys: ['workspaceId', 'gapPx', 'labels'],
    partKeys: parts,
  },
  (v): v is WorkspaceFramePorts & GridPorts & LibraryCollectionPorts & HistoryPorts =>
    acceptsWorkspaceFrame(v) && hasGridPorts(v) && hasCollectionPorts(v) && hasHistoryPorts(v),
  (ports, report) => ({
    ...workspaceFrameInput(ports, report),
    history: ports.history,
    changeHistory: ports.changeHistory,
    gridState: ports.gridState,
    collection: ports.collection,
    readTitle: ports.readTitle,
  }),
);
