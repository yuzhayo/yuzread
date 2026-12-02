import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
import { finite, isObject } from '@logic/VisualConfig.ts';
import { useSyncExternalStore, useLayoutEffect } from 'react';
import {
  hasCollectionPorts,
  hasOpenChapterPort,
  hasOpenTitleFolderPort,
} from '@logic/LibraryCollectionPorts.ts';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import { hasHistoryPorts } from '@logic/HistoryPorts.ts';
import type { HistoryPorts } from '@logic/HistoryPorts.ts';
import type { ComponentType } from 'react';
import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import { isTitleScreenConfig, titlePlaceholder } from '@ui/screen/TitleScreen.tsx';
import type { ResolvedConfig } from '@logic/ConfigValidation.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import WorkspaceFrame, {
  acceptsWorkspaceFrame,
  validateWorkspaceFrame,
  workspaceFrameInput,
} from '@ui/WorkspaceFrame.tsx';
import type { WorkspaceFrameInput, WorkspaceFramePorts } from '@ui/WorkspaceFrame.tsx';
import { hasGridPorts, isGridSizing } from '../shared/components/ThumbnailGridContract.ts';
import type { GridPorts } from '../shared/components/ThumbnailGridContract.ts';
import { useThumbnailGrid } from './workspace1/LibraryBodyWorkspace1Grid.ts';
import type { GridOwnerInput } from './workspace1/LibraryBodyWorkspace1Grid.ts';
import { discoverWorkspaceRegions } from './workspace1/LibraryBodyWorkspace1Regions.ts';
import { useWorkspaceBrowse, browsePreview } from './workspace1/LibraryBodyWorkspace1Browse.ts';
import type {
  LibraryBodyPorts,
  LibraryBodyWorkspace1Region,
  LibraryBodyWorkspace1RegionConfig,
  LibraryBodyWorkspace1Screen,
  LibraryBodyWorkspace1ViewProps,
} from './LibraryBodyContract.ts';

// CONFIG AND CONTRACT — Workspace 1 is a local parent: the two bands come from its own folder.
const regionModules = import.meta.env
  ? import.meta.glob<{ workspaceView?: ComponentType<LibraryBodyWorkspace1ViewProps> }>(
      './workspace1/*.tsx',
      { eager: true },
    )
  : {};
const regions = discoverWorkspaceRegions(regionModules);
const views = Object.values(regionModules).flatMap(({ workspaceView }) =>
  typeof workspaceView === 'function' ? [workspaceView] : [],
);
const [View] = views;
const bandNames: readonly LibraryBodyWorkspace1Region[] = ['action', 'body'];
export const configKeys = [
  'workspaceId',
  'openTitleLabel',
  'titleScreen',
  'gridSizing',
  'browseLabels',
  'actionRow',
] as const;
export const partKeys = ['action', 'body', 'thumbnail', 'titleHeading', 'titleButton'] as const;
export function validateConfig(
  config: ResolvedConfig,
  report: ConfigReport,
): config is LibraryBodyWorkspace1RegionConfig {
  const identity = validateWorkspaceFrame(config, report),
    parts = hasParts(config, partKeys);
  if (!parts) report('parts', partKeys, config.parts);
  let bands = true;
  if (import.meta.env)
    for (const name of bandNames)
      if (!regions.has(name)) {
        bands = false;
        report('regions', `discovered ${name} region`, [...regions.keys()]);
      }
  const view = !import.meta.env || views.length === 1;
  if (!view) report('view', 'one discovered workspace view', views.length);
  const title = isTitleScreenConfig(config.titleScreen);
  if (!title)
    report(
      'titleScreen',
      'named screen with uniquely registered nonoverlapping colored sections',
      config.titleScreen,
    );
  const label = typeof config.openTitleLabel === 'string' && Boolean(config.openTitleLabel.trim());
  if (!label) report('openTitleLabel', 'accessible thumbnail action name', config.openTitleLabel);
  const grid = isGridSizing(config.gridSizing);
  if (!grid)
    report(
      'gridSizing',
      'positive spacing and bounded whole-number grid limits',
      config.gridSizing,
    );
  const labels = isNamedRecord(
    config.browseLabels,
    [
      'selectedTitle',
      'filter',
      'scan',
      'sort',
      'all',
      'empty',
      'close',
      'newest',
      'oldest',
      'ascending',
      'descending',
      'chapter',
      'chapterUnknown',
    ],
    (v: unknown): v is string => typeof v === 'string' && !!v.trim(),
  );
  if (!labels) report('browseLabels', 'browse action and sort labels', config.browseLabels);
  const row = config.actionRow;
  const layout =
    isObject(row) &&
    finite(row.titleWeight, 1, 10) &&
    finite(row.gapPx, 0, 24) &&
    finite(row.minControlWidthPx, 32, 120);
  if (!layout) report('actionRow', 'title and action control sizing', row);
  return identity && parts && bands && view && title && label && grid && labels && layout;
}

// CHILD REGISTRATION — the Library body discovers this workspace like any other child.
export default function LibraryBodyWorkspace1({
  config,
  input,
}: ChildProps<
  LibraryBodyWorkspace1RegionConfig,
  WorkspaceFrameInput &
    GridOwnerInput &
    LibraryCollectionPorts &
    HistoryPorts &
    Pick<LibraryBodyPorts, 'openChapter' | 'openTitleFolder'> & {
      publishPreview: GridPorts['gridPreview']['publish'];
    }
>) {
  const { probe, grid } = useThumbnailGrid(config, input);
  const result = useSyncExternalStore(input.collection.subscribe, input.collection.getSnapshot);
  const history = useSyncExternalStore(input.history.subscribe, input.history.getSnapshot);
  const browse = useWorkspaceBrowse(
    result,
    titlePlaceholder(config.titleScreen),
    input.changeCollection.request,
    input.readTitle.request,
  );
  const { count, selectedIndex, scrollTop } = browsePreview(browse);
  useLayoutEffect(
    () => input.publishPreview({ count, selectedIndex, scrollTop }),
    [input.publishPreview, count, selectedIndex, scrollTop],
  );
  const { size } = config.parts.body;
  return (
    <>
      {/* This body-sized probe stays laid out while the workspace frame is hidden. */}
      <div
        ref={probe}
        aria-hidden="true"
        style={{
          position: 'absolute',
          width: `${size.width}%`,
          height: `calc(${size.height}% - ${config.actionRow.gapPx}px)`,
          visibility: 'hidden',
          pointerEvents: 'none',
        }}
      />
      <WorkspaceFrame<LibraryBodyWorkspace1Screen> config={config} input={input}>
        {(navigation) =>
          View && (
            <View
              key={navigation.screen?.titleId}
              navigation={navigation}
              history={history}
              changeHistory={input.changeHistory.request}
              titles={result?.ok ? result.collection.titles : []}
              labels={config.browseLabels}
              browse={browse}
              changeCollection={input.changeCollection.request}
              openChapter={input.openChapter.request}
              openTitleFolder={input.openTitleFolder.request}
              titleScreen={config.titleScreen}
              parts={config.parts}
              renderBrowse={(openTitle) => {
                const context = { config, openTitle, grid, browse };
                return (
                  <>
                    {regions.get('action')?.render(context)}
                    {regions.get('body')?.render(context)}
                  </>
                );
              }}
            />
          )
        }
      </WorkspaceFrame>
    </>
  );
}
export const child = defineChild(
  'LibraryBody',
  LibraryBodyWorkspace1,
  validateConfig,
  { componentId: 'library.workspace1', configKeys, partKeys },
  (
    value,
  ): value is WorkspaceFramePorts &
    GridPorts &
    LibraryCollectionPorts &
    HistoryPorts &
    Pick<LibraryBodyPorts, 'openChapter' | 'openTitleFolder' | 'libraryLayout' | 'saveLayout'> =>
    acceptsWorkspaceFrame(value) &&
    hasGridPorts(value) &&
    hasCollectionPorts(value) &&
    hasHistoryPorts(value) &&
    hasOpenChapterPort(value) &&
    hasOpenTitleFolderPort(value) &&
    hasStatePort(value, 'libraryLayout', 'native.library.layout') &&
    hasRequestPort(value, 'saveLayout', 'native.library.layout.save.input', 'ui.result'),
  (ports, report) => ({
    ...workspaceFrameInput(ports, report),
    gridState: ports.gridState,
    registerGridCommand: ports.gridCommand.register,
    libraryLayout: ports.libraryLayout,
    saveLayout: ports.saveLayout,
    collection: ports.collection,
    history: ports.history,
    changeHistory: ports.changeHistory,
    changeCollection: ports.changeCollection,
    readTitle: ports.readTitle,
    openChapter: ports.openChapter,
    openTitleFolder: ports.openTitleFolder,
    publishPreview: ports.gridPreview.publish,
  }),
);
