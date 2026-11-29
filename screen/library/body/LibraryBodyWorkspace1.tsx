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
import type { WorkspaceFrameInput } from '@ui/WorkspaceFrame.tsx';
import { discoverWorkspaceRegions } from './workspace1/LibraryBodyWorkspace1Regions.ts';
import type {
  LibraryBodyWorkspace1Region,
  LibraryBodyWorkspace1RegionConfig,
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
export const configKeys = ['workspaceId', 'openTitleLabel', 'titleScreen'] as const;
export const partKeys = ['action', 'body', 'thumbnail'] as const;
export function validateConfig(
  config: ResolvedConfig,
  report: ConfigReport,
): config is LibraryBodyWorkspace1RegionConfig {
  const identity = validateWorkspaceFrame(config, report),
    parts = hasParts(config, partKeys);
  if (!parts) report('parts', 'action, body and thumbnail parts', config.parts);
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
  return identity && parts && bands && view && title && label;
}

// CHILD REGISTRATION — the Library body discovers this workspace like any other child.
export default function LibraryBodyWorkspace1({
  config,
  input,
}: ChildProps<LibraryBodyWorkspace1RegionConfig, WorkspaceFrameInput>) {
  return (
    <WorkspaceFrame config={config} input={input}>
      {(navigation) =>
        View && (
          <View
            navigation={navigation}
            titleScreen={config.titleScreen}
            thumbnail={config.parts.thumbnail}
            renderBrowse={(openTitle) => {
              const context = { config, openTitle };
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
  );
}
export const child = defineChild(
  'LibraryBody',
  LibraryBodyWorkspace1,
  validateConfig,
  { componentId: 'library.workspace1', configKeys, partKeys },
  acceptsWorkspaceFrame,
  workspaceFrameInput,
);
