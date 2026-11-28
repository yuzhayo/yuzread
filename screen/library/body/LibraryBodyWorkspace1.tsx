import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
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
} from './LibraryBodyContract.ts';

// CONFIG AND CONTRACT — Workspace 1 is a local parent: the two bands come from its own folder.
const regionModules = import.meta.env
  ? import.meta.glob('./workspace1/*.tsx', { eager: true })
  : {};
const regions = discoverWorkspaceRegions(regionModules);
const bandNames: readonly LibraryBodyWorkspace1Region[] = ['action', 'body'];
export const configKeys = ['workspaceId'] as const;
export const partKeys = ['action', 'divider', 'body', 'thumbnail'] as const;
export function validateConfig(
  config: ResolvedConfig,
  report: ConfigReport,
): config is LibraryBodyWorkspace1RegionConfig {
  const identity = validateWorkspaceFrame(config, report),
    parts = hasParts(config, partKeys);
  if (!parts) report('parts', 'action, divider, body and thumbnail parts', config.parts);
  let bands = true;
  if (regions.size)
    for (const name of bandNames)
      if (!regions.has(name)) {
        bands = false;
        report('regions', `discovered ${name} region`, [...regions.keys()]);
      }
  return identity && parts && bands;
}

// CHILD REGISTRATION — the Library body discovers this workspace like any other child.
export default function LibraryBodyWorkspace1({
  config,
  input,
}: ChildProps<LibraryBodyWorkspace1RegionConfig, WorkspaceFrameInput>) {
  const context = { config };
  return (
    <WorkspaceFrame config={config} input={input}>
      {regions.get('action')?.render(context)}
      <Box
        data-workspace-region="divider"
        sx={{
          ...configuredSx(config.parts.divider),
          width: `${config.parts.divider.size.width}%`,
          height: `${config.parts.divider.size.height}%`,
          flexShrink: 0,
        }}
      />
      {regions.get('body')?.render(context)}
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
