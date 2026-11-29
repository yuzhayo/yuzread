import WorkspaceFrame, {
  acceptsWorkspaceFrame,
  validateWorkspaceFrame,
  workspaceFrameInput,
} from '@ui/WorkspaceFrame.tsx';
import type { WorkspaceFrameConfig, WorkspaceFrameInput } from '@ui/WorkspaceFrame.tsx';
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
  parts: SettingScreenSectionCardParts;
}
const cardParts = ['card', 'header', 'body'] as const;
function validateConfig(config: ResolvedConfig, report: ConfigReport): config is Workspace3Config {
  const frame = validateWorkspaceFrame(config, report);
  const area = validBounds(config.cardArea);
  const parts = hasParts(config, cardParts);
  const section = isSettingScreenSectionCardConfig(config.settingSection);
  if (!parts) report('parts', 'card, header and body', config.parts);
  if (!area) report('cardArea', 'bounds inside the workspace', config.cardArea);
  if (!section)
    report(
      'settingSection',
      'card ID, nonempty label and initial expanded state',
      config.settingSection,
    );
  return frame && area && parts && section;
}

// UI — the workspace positions the whole card; expanding it changes only its height.
function LibraryBodyWorkspace3({
  config,
  input,
}: ChildProps<Workspace3Config, WorkspaceFrameInput>) {
  return (
    <WorkspaceFrame config={config} input={input}>
      <div style={{ position: 'relative', ...boundsStyle(config.cardArea) }}>
        <SettingScreenSectionCard config={config.settingSection} parts={config.parts} />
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
    configKeys: ['workspaceId', 'cardArea', 'settingSection'],
    partKeys: cardParts,
  },
  acceptsWorkspaceFrame,
  workspaceFrameInput,
);
