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
import { useSyncExternalStore } from 'react';
import { hasCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import type { LibraryCollectionSettingsProps } from './LibraryBodyContract.ts';
import LibraryBodyWorkspace3Path from './workspace3/LibraryBodyWorkspace3Path.tsx';
import LibraryBodyWorkspace3Groups from './workspace3/LibraryBodyWorkspace3Groups.tsx';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig } from '@logic/ConfigValidation.ts';
import { finite, validBounds } from '@logic/VisualConfig.ts';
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
  pathSection: SettingScreenSectionCardConfig;
  groupSection: SettingScreenSectionCardConfig;
  groupEditorButtonWidthPx: number;
  collectionLabels: LibraryCollectionSettingsProps['labels'];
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
  const sections = [config.settingSection, config.pathSection, config.groupSection];
  const section =
    sections.every(isSettingScreenSectionCardConfig) &&
    new Set(sections.map((s) => s.id)).size === sections.length;
  const labels = isNamedRecord(
    config.collectionLabels,
    ['folder', 'browse', 'add', 'remove', 'name', 'save', 'cancel', 'empty'],
    (v: unknown): v is string => typeof v === 'string' && !!v.trim(),
  );
  if (!labels)
    report('collectionLabels', 'text for folder and group controls', config.collectionLabels);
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
  const editorWidth = finite(config.groupEditorButtonWidthPx, 48, 240);
  if (!editorWidth)
    report(
      'groupEditorButtonWidthPx',
      'group form button width in pixels',
      config.groupEditorButtonWidthPx,
    );
  return frame && area && parts && section && controls && labels && editorWidth;
}

// UI — this workspace places the settings card; grid state comes from the browse owner.
function LibraryBodyWorkspace3({
  config,
  input,
}: ChildProps<Workspace3Config, WorkspaceFrameInput & GridControlsInput & LibraryCollectionPorts>) {
  const result = useSyncExternalStore(input.collection.subscribe, input.collection.getSnapshot);
  const settings = {
    collection: result?.ok ? result.collection : null,
    change: input.changeCollection.request,
    parts: config.parts,
    labels: config.collectionLabels,
  };
  return (
    <WorkspaceFrame config={config} input={input}>
      <div
        style={{
          position: 'relative',
          ...boundsStyle(config.cardArea),
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          overflowY: 'auto',
          minHeight: 0,
        }}
      >
        {result && !result.ok && <div role="alert">{result.error}</div>}
        <SettingScreenSectionCard config={config.settingSection} parts={config.parts}>
          <LibraryBodyWorkspace3GridThumbnail
            config={config.gridControls}
            parts={config.parts}
            input={input}
          />
        </SettingScreenSectionCard>
        <SettingScreenSectionCard config={config.pathSection} parts={config.parts}>
          <LibraryBodyWorkspace3Path {...settings} />
        </SettingScreenSectionCard>
        <SettingScreenSectionCard config={config.groupSection} parts={config.parts}>
          <LibraryBodyWorkspace3Groups
            {...settings}
            buttonWidthPx={config.groupEditorButtonWidthPx}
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
    configKeys: [
      'workspaceId',
      'cardArea',
      'settingSection',
      'gridControls',
      'pathSection',
      'groupSection',
      'groupEditorButtonWidthPx',
      'collectionLabels',
    ],
    partKeys: cardParts,
  },
  (value): value is WorkspaceFramePorts & GridPorts & LibraryCollectionPorts =>
    acceptsWorkspaceFrame(value) && hasGridPorts(value) && hasCollectionPorts(value),
  (ports, report) => ({
    ...workspaceFrameInput(ports, report),
    gridState: ports.gridState,
    collection: ports.collection,
    changeCollection: ports.changeCollection,
    gridPreview: ports.gridPreview,
    send: ports.gridCommand.request,
  }),
);
