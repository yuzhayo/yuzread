import WorkspaceSurface, {
  acceptsWorkspaceSurface,
  validateWorkspaceSurface,
  workspaceSurfaceInput,
} from '@ui/WorkspaceSurface.tsx';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig } from '@logic/ConfigValidation.ts';
import type { WorkspaceSurfaceConfig, WorkspaceSurfaceInput } from '@ui/WorkspaceSurface.tsx';
import SettingScreenSectionCard, {
  isSettingScreenSectionCardConfig,
} from '../shared/components/SettingScreenSectionCard.tsx';
import type {
  SettingScreenSectionCardConfig,
  SettingScreenSectionCardParts,
} from '../shared/components/SettingScreenSectionCard.tsx';

// CONFIG AND CONTRACT — the workspace owns the card declaration; navigation uses its existing ID.
interface Workspace3Config extends WorkspaceSurfaceConfig {
  settingSection: SettingScreenSectionCardConfig;
  parts: WorkspaceSurfaceConfig['parts'] & SettingScreenSectionCardParts;
}
const cardParts = ['card', 'header', 'body'] as const;
function validateConfig(config: ResolvedConfig, report: ConfigReport): config is Workspace3Config {
  const surface = validateWorkspaceSurface(config, report);
  const parts = hasParts(config, cardParts);
  const section = isSettingScreenSectionCardConfig(config.settingSection);
  if (!parts) report('parts', 'card, header and body', config.parts);
  if (!section)
    report(
      'settingSection',
      'card ID, nonempty label and initial expanded state',
      config.settingSection,
    );
  return surface && parts && section;
}

// UI — the workspace provides an empty card below its heading until settings are defined.
function LibraryBodyWorkspace3({
  config,
  input,
}: ChildProps<Workspace3Config, WorkspaceSurfaceInput>) {
  return (
    <WorkspaceSurface config={config} input={input}>
      <SettingScreenSectionCard config={config.settingSection} parts={config.parts} />
    </WorkspaceSurface>
  );
}

export const child = defineChild(
  'LibraryBody',
  LibraryBodyWorkspace3,
  validateConfig,
  {
    componentId: 'library.workspace3',
    configKeys: ['workspaceId', 'settingSection'],
    partKeys: ['heading', ...cardParts],
  },
  acceptsWorkspaceSurface,
  workspaceSurfaceInput,
);
