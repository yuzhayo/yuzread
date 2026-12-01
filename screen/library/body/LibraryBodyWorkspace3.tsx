import { useSyncExternalStore } from 'react';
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
import SettingScreenSectionCard from '@ui/SettingScreenSectionCard.tsx';
import type { SettingScreenSectionCardParts } from '@ui/SettingScreenSectionCard.tsx';
import { boundsStyle } from '@logic/Appearance.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildRegistration, ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig } from '@logic/ConfigValidation.ts';
import { validBounds, finite, isObject } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';
import { hasAppearancePorts } from '@logic/LibraryAppearancePorts.ts';
import type { AppearancePorts } from '@logic/LibraryAppearancePorts.ts';
import { hasCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import { hasGridPorts } from '../shared/components/ThumbnailGridContract.ts';
import type { GridPorts } from '../shared/components/ThumbnailGridContract.ts';
import type { LibraryBodyPorts, LibrarySettingsContext } from './LibraryBodyContract.ts';
import { hasRequestPort } from '@logic/ParentConnections.ts';
import {
  discoverLibrarySettingsSections,
  bindLibrarySettingsSections,
} from './workspace3/LibraryBodyWorkspace3Sections.ts';
import type { BoundLibrarySettingsSection } from './workspace3/LibraryBodyWorkspace3Sections.ts';

interface Workspace3Config extends WorkspaceFrameConfig {
  cardArea?: Bounds;
  controlRow: LibrarySettingsContext['row'];
  parts: WorkspaceFrameConfig['parts'] & SettingScreenSectionCardParts;
}
const chromeParts = ['card', 'header', 'body'] as const;
type Ports = WorkspaceFramePorts &
  GridPorts &
  LibraryCollectionPorts &
  AppearancePorts &
  Pick<LibraryBodyPorts, 'clearCache'>;
type Input = WorkspaceFrameInput &
  Pick<
    Ports,
    | 'collection'
    | 'appearance'
    | 'gridState'
    | 'gridPreview'
    | 'gridCommand'
    | 'changeCollection'
    | 'changeAppearance'
    | 'frameColorPicker'
    | 'clearCache'
  >;
function validateWorkspace(
  config: ResolvedConfig,
  report: ConfigReport,
): config is Workspace3Config {
  const frame = validateWorkspaceFrame(config, report),
    area = config.cardArea === undefined || validBounds(config.cardArea),
    parts = hasParts(config, chromeParts);
  const row = config.controlRow;
  const metrics = isObject(row) && finite(row.heightPx, 24, 64) && finite(row.gapPx, 0, 16);
  if (!area) report('cardArea', 'bounds inside the workspace', config.cardArea);
  if (!parts) report('parts', chromeParts, config.parts);
  if (!metrics) report('controlRow', 'valid shared control row dimensions', row);
  return frame && area && parts && metrics;
}

// The workspace places bound children in declaration order and relays public capabilities.
function LibraryBodyWorkspace3({
  config,
  input,
  sections,
}: ChildProps<Workspace3Config, Input> & { sections: BoundLibrarySettingsSection[] }) {
  const collection = useSyncExternalStore(input.collection.subscribe, input.collection.getSnapshot);
  const appearance = useSyncExternalStore(input.appearance.subscribe, input.appearance.getSnapshot);
  const cardSpacing = {
    gap: config.controlRow.gapPx,
    '--yr-layout-gap': `${config.controlRow.gapPx}px`,
  };
  const context: LibrarySettingsContext = {
    row: config.controlRow,
    gridState: input.gridState,
    gridPreview: input.gridPreview,
    send: input.gridCommand.request,
    collection: collection?.ok ? collection.collection : null,
    changeCollection: input.changeCollection.request,
    appearance,
    changeAppearance: input.changeAppearance.request,
    frameColorPicker: () => input.frameColorPicker.request(null),
    clearCache: input.clearCache.request,
  };
  return (
    <WorkspaceFrame config={config} input={input}>
      <div
        style={{
          position: 'relative',
          ...(config.cardArea
            ? boundsStyle(config.cardArea)
            : { flex: 1, margin: config.controlRow.gapPx }),
          ...cardSpacing,
          display: 'flex',
          flexDirection: 'column',
          overflowY: 'auto',
          minHeight: 0,
        }}
      >
        {collection && !collection.ok && <div role="alert">{collection.error}</div>}
        {sections.map((section) => (
          <SettingScreenSectionCard
            key={section.card.id}
            config={section.card}
            parts={config.parts}
            insetPx={config.controlRow.gapPx}
          >
            {section.lazy ? () => section.render(context) : section.render(context)}
          </SettingScreenSectionCard>
        ))}
      </div>
    </WorkspaceFrame>
  );
}

export function createLibrarySettingsChild(modules: Record<string, unknown>): ChildRegistration {
  const definitions = discoverLibrarySettingsSections(modules);
  const optionalParts = new Set([...definitions.values()].flatMap((def) => def.partKeys));
  for (const part of chromeParts) optionalParts.delete(part);
  const metadata = {
    componentId: 'library.workspace3',
    configKeys: ['workspaceId', 'cardArea', 'controlRow', 'sections'],
    partKeys: chromeParts,
    optionalPartKeys: [...optionalParts],
  };
  return {
    parentName: 'LibraryBody',
    ...metadata,
    bind(config, report, issues) {
      const sections = bindLibrarySettingsSections(config, definitions, report);
      if (!sections) return null;
      // Bind once per resolved workspace, so rerenders cannot replace mounted card bodies.
      return defineChild<Workspace3Config, Input, Ports>(
        'LibraryBody',
        (props) => <LibraryBodyWorkspace3 {...props} sections={sections} />,
        validateWorkspace,
        metadata,
        (v): v is Ports =>
          acceptsWorkspaceFrame(v) &&
          hasGridPorts(v) &&
          hasCollectionPorts(v) &&
          hasAppearancePorts(v) &&
          hasRequestPort(v, 'clearCache', 'native.cache.clear.input', 'ui.result'),
        (ports, issue) => ({
          ...workspaceFrameInput(ports, issue),
          collection: ports.collection,
          changeCollection: ports.changeCollection,
          appearance: ports.appearance,
          changeAppearance: ports.changeAppearance,
          frameColorPicker: ports.frameColorPicker,
          clearCache: ports.clearCache,
          gridState: ports.gridState,
          gridPreview: ports.gridPreview,
          gridCommand: ports.gridCommand,
        }),
      ).bind(config, report, issues);
    },
  };
}
export const child = createLibrarySettingsChild(
  import.meta.env
    ? import.meta.glob('./workspace3/LibraryBodyWorkspace3*.tsx', { eager: true })
    : {},
);
