import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import LibraryChooseFolderButton from '../../shared/components/LibraryChooseFolderButton.tsx';
import type {
  LibraryCollectionSettingsProps,
  LibrarySettingsSectionDefinition,
} from '../LibraryBodyContract.ts';
import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
type PathLabels = Record<'folder' | 'browse', string>;

export default function LibraryBodyWorkspace3Path({
  collection,
  change,
  labels,
  parts,
}: LibraryCollectionSettingsProps<PathLabels>) {
  return (
    <div
      style={{
        display: 'grid',
        width: '100%',
        gridTemplateColumns: 'minmax(0,1fr) minmax(82px,auto)',
        gap: 'var(--yr-layout-gap)',
        minHeight: 46,
      }}
    >
      <Box
        component="input"
        aria-label={labels.folder}
        readOnly
        value={collection?.folder ?? ''}
        title={collection?.folder}
        sx={{
          ...configuredSx(parts.gridValue),
          minWidth: 0,
          paddingInline: '8px',
          textAlign: 'left',
        }}
      />
      <LibraryChooseFolderButton
        part={parts.gridButton}
        label={labels.browse}
        disabled={!collection}
        change={change}
      />
    </div>
  );
}
const partKeys = ['gridButton', 'gridValue'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'path',
  partKeys,
  bind(options, host) {
    if (
      !hasParts(host, partKeys) ||
      !isNamedRecord(
        options,
        ['folder', 'browse'] as const,
        (v: unknown): v is string => typeof v === 'string' && !!v.trim(),
      )
    )
      return null;
    return (ctx) => (
      <LibraryBodyWorkspace3Path
        collection={ctx.collection}
        change={ctx.changeCollection}
        labels={options}
        parts={host.parts}
      />
    );
  },
};
