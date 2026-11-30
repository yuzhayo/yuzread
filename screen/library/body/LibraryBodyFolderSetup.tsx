import { useId, useSyncExternalStore } from 'react';
import { finite } from '@logic/VisualConfig.ts';
import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts, type ResolvedConfig, type ResolvedPart } from '@logic/ConfigValidation.ts';
import { hasFolderPorts, type LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import LibraryChooseFolderButton from '../shared/components/LibraryChooseFolderButton.tsx';
import type { LibraryCollectionSource } from '../shared/components/LibraryFolderLock.tsx';

interface SetupConfig extends ResolvedConfig {
  spacingPx: number;
  instructions: string;
  chooseLabel: string;
  parts: Record<'choose', ResolvedPart>;
}
type Ports = Pick<LibraryCollectionPorts, 'collection' | 'changeCollection'>;
interface SetupInput {
  collection: LibraryCollectionSource;
  change: Ports['changeCollection']['request'];
}
function validate(config: ResolvedConfig, report: ConfigReport): config is SetupConfig {
  const valid =
    config.duringFolderSetup === true &&
    finite(config.spacingPx, 1, 16) &&
    typeof config.instructions === 'string' &&
    !!config.instructions.trim() &&
    typeof config.chooseLabel === 'string' &&
    !!config.chooseLabel.trim() &&
    hasParts(config, ['choose']);
  if (!valid) report('folderSetup', 'setup slot, instructions and choose button', config.id);
  return valid;
}
function LibraryBodyFolderSetup({ config, input }: ChildProps<SetupConfig, SetupInput>) {
  const result = useSyncExternalStore(input.collection.subscribe, input.collection.getSnapshot);
  const heading = useId(),
    description = useId();
  if (!result || (result.ok && result.collection.folder)) return null;
  return (
    <div className="fill" style={{ display: 'grid', placeItems: 'center' }}>
      <Box
        role="dialog"
        aria-labelledby={heading}
        aria-describedby={description}
        sx={{
          ...configuredSx(config),
          pointerEvents: 'auto',
          flexDirection: 'column',
          gap: `${config.spacingPx}px`,
          padding: `${config.spacingPx}px`,
          maxWidth: 'min(420px, 92%)',
          maxHeight: '90%',
          overflowY: 'auto',
          whiteSpace: 'normal',
          '& > button': { alignSelf: 'stretch', minHeight: 44 },
        }}
      >
        <strong id={heading}>{config.label}</strong>
        <span id={description} role={result.ok ? undefined : 'alert'}>
          {result.ok ? config.instructions : result.error}
        </span>
        {result.ok && (
          <LibraryChooseFolderButton
            part={config.parts.choose}
            label={config.chooseLabel}
            change={input.change}
            focusOnReady
          />
        )}
      </Box>
    </div>
  );
}
export const child = defineChild(
  'LibraryBody',
  LibraryBodyFolderSetup,
  validate,
  {
    componentId: 'library.folderSetup',
    configKeys: ['duringFolderSetup', 'instructions', 'chooseLabel', 'spacingPx'],
    partKeys: ['choose'],
  },
  hasFolderPorts,
  (ports) => ({ collection: ports.collection, change: ports.changeCollection.request }),
);
