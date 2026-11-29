import WorkspaceFrame, {
  acceptsWorkspaceFrame,
  validateWorkspaceFrame,
  workspaceFrameInput,
} from '@ui/WorkspaceFrame.tsx';
import type {
  WorkspaceFrameConfig,
  WorkspaceFrameInput,
  WorkspaceFramePorts,
} from '@ui/WorkspaceFrame.tsx';
import { hasGridPorts } from '../shared/components/ThumbnailGridContract.ts';
import type { GridPorts } from '../shared/components/ThumbnailGridContract.ts';
import LibraryBodyWorkspace3GridThumbnail, {
  isGridControlsConfig,
} from './workspace3/LibraryBodyWorkspace3GridThumbnail.tsx';
import type {
  GridControlsConfig,
  GridControlParts,
  GridControlsInput,
} from './workspace3/LibraryBodyWorkspace3GridThumbnail.tsx';
import { boundsStyle } from '@logic/Appearance.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig } from '@logic/ConfigValidation.ts';
import { validBounds } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';
import SettingScreenSectionCard, {
  isSettingScreenSectionCardConfig,
} from '../shared/components/SettingScreenSectionCard.tsx';
import type {
  SettingScreenSectionCardConfig,
  SettingScreenSectionCardParts,
} from '../shared/components/SettingScreenSectionCard.tsx';

// CONFIG AND CONTRACT — the workspace owns the card declaration; navigation uses its existing ID.
interface Workspace3Config extends WorkspaceFrameConfig {
  cardArea: Bounds;
  settingSection: SettingScreenSectionCardConfig;
  gridControls: GridControlsConfig;
  parts: SettingScreenSectionCardParts & GridControlParts;
}
const cardParts = [
  'card',
  'header',
  'body',
  'gridButton',
  'gridValue',
  'gridCover',
  'gridSurface',
] as const;
function validateConfig(config: ResolvedConfig, report: ConfigReport): config is Workspace3Config {
  const frame = validateWorkspaceFrame(config, report);
  const area = validBounds(config.cardArea);
  const parts = hasParts(config, cardParts);
  const section = isSettingScreenSectionCardConfig(config.settingSection);
  if (!parts) report('parts', cardParts, config.parts);
  const controls = isGridControlsConfig(config.gridControls);
  if (!controls)
    report('gridControls', 'labeled grid controls and valid dimensions', config.gridControls);
  if (!area) report('cardArea', 'bounds inside the workspace', config.cardArea);
  if (!section)
    report(
      'settingSection',
      'card ID, nonempty label and initial expanded state',
      config.settingSection,
    );
  return frame && area && parts && section && controls;
}

// UI — this workspace places the settings card; grid state comes from the browse owner.
function LibraryBodyWorkspace3({
  config,
  input,
}: ChildProps<Workspace3Config, WorkspaceFrameInput & GridControlsInput>) {
  return (
    <WorkspaceFrame config={config} input={input}>
      <div style={{ position: 'relative', ...boundsStyle(config.cardArea) }}>
        <SettingScreenSectionCard config={config.settingSection} parts={config.parts}>
          <LibraryBodyWorkspace3GridThumbnail
            config={config.gridControls}
            parts={config.parts}
            input={input}
          />
        </SettingScreenSectionCard>
      </div>
    </WorkspaceFrame>
  );
}

export const child = defineChild(
  'LibraryBody',
  LibraryBodyWorkspace3,
  validateConfig,
  {
    componentId: 'library.workspace3',
    configKeys: ['workspaceId', 'cardArea', 'settingSection', 'gridControls'],
    partKeys: cardParts,
  },
  (value): value is WorkspaceFramePorts & GridPorts =>
    acceptsWorkspaceFrame(value) && hasGridPorts(value),
  (ports, report) => ({
    ...workspaceFrameInput(ports, report),
    gridState: ports.gridState,
    send: ports.gridCommand.request,
  }),
);
