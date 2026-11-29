import { hasParts } from '@logic/ConfigValidation.ts';
import type { ComponentType } from 'react';
import { isTitleScreenConfig } from '@ui/screen/TitleScreen.tsx';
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
import { useWorkspaceTitles } from './workspace1/LibraryBodyWorkspace1Titles.ts';
import type {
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
export const configKeys = ['workspaceId', 'openTitleLabel', 'titleScreen', 'gridSizing'] as const;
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
  return identity && parts && bands && view && title && label && grid;
}

// CHILD REGISTRATION — the Library body discovers this workspace like any other child.
export default function LibraryBodyWorkspace1({
  config,
  input,
}: ChildProps<LibraryBodyWorkspace1RegionConfig, WorkspaceFrameInput & GridOwnerInput>) {
  const { probe, grid } = useThumbnailGrid(config, input);
  const titles = useWorkspaceTitles(config.gridSizing);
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
          height: `${size.height}%`,
          visibility: 'hidden',
          pointerEvents: 'none',
        }}
      />
      <WorkspaceFrame<LibraryBodyWorkspace1Screen> config={config} input={input}>
        {(navigation) =>
          View && (
            <View
              navigation={navigation}
              titles={titles}
              titleScreen={config.titleScreen}
              parts={config.parts}
              renderBrowse={(openTitle) => {
                const context = { config, openTitle, grid, titles };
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
  (value): value is WorkspaceFramePorts & GridPorts =>
    acceptsWorkspaceFrame(value) && hasGridPorts(value),
  (ports, report) => ({
    ...workspaceFrameInput(ports, report),
    gridState: ports.gridState,
    registerGridCommand: ports.gridCommand.register,
  }),
);
