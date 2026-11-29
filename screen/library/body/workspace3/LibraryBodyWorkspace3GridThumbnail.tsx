import { useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import ActionButton from '@ui/ActionButton.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import { isNamedRecord } from '@logic/ConfigValidation.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { finite, isObject } from '@logic/VisualConfig.ts';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import ThumbnailGrid from '../../shared/components/ThumbnailGrid.tsx';
import type { GridCommand, GridPorts } from '../../shared/components/ThumbnailGridContract.ts';

const labelKeys = [
  'horizontal',
  'vertical',
  'increase',
  'decrease',
  'autoFill',
  'preview',
] as const;
export interface GridControlsConfig {
  labels: Record<(typeof labelKeys)[number], string>;
  buttonSizePx: number;
  gapPx: number;
}
export const isGridControlsConfig = (v: unknown): v is GridControlsConfig =>
  isObject(v) &&
  finite(v.buttonSizePx, 24, 64) &&
  finite(v.gapPx, 0, 16) &&
  isNamedRecord(
    v.labels,
    labelKeys,
    (text: unknown): text is string => typeof text === 'string' && Boolean(text.trim()),
  );
export type GridControlParts = Record<
  'gridButton' | 'gridValue' | 'gridCover' | 'gridSurface',
  ResolvedPart
>;
export interface GridControlsInput {
  gridState: Pick<GridPorts['gridState'], 'subscribe' | 'getSnapshot'>;
  send: GridPorts['gridCommand']['request'];
}
export default function LibraryBodyWorkspace3GridThumbnail({
  config,
  parts,
  input,
}: {
  config: GridControlsConfig;
  parts: GridControlParts;
  input: GridControlsInput;
}) {
  const grid = useSyncExternalStore(input.gridState.subscribe, input.gridState.getSnapshot);
  const { labels, buttonSizePx, gapPx } = config;
  const locked = !grid || grid.autoFill;
  function stepper(
    label: string,
    value: number | undefined,
    maximum: number | undefined,
    down: GridCommand,
    up: GridCommand,
  ) {
    return (
      <div
        role="group"
        aria-label={label}
        aria-disabled={locked}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: gapPx,
          opacity: locked ? parts.gridButton.visual.states?.disabled?.geometry?.opacity : 1,
        }}
      >
        <span>{label}</span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3,minmax(0,1fr))',
            width: `min(100%, ${3 * buttonSizePx + 2 * gapPx}px)`,
            height: buttonSizePx,
            gap: gapPx,
          }}
        >
          <div style={{ containerType: 'size' }}>
            <ActionButton
              icon="remove"
              config={parts.gridButton}
              label={`${labels.decrease} ${label}`}
              disabled={locked || value === 1}
              onClick={() => void input.send(down)}
            />
          </div>
          <Box
            component="output"
            aria-label={label}
            sx={{ ...configuredSx(parts.gridValue), minWidth: 0 }}
          >
            {value ?? '–'}
          </Box>
          <div style={{ containerType: 'size' }}>
            <ActionButton
              icon="add"
              config={parts.gridButton}
              label={`${labels.increase} ${label}`}
              disabled={locked || value === maximum}
              onClick={() => void input.send(up)}
            />
          </div>
        </div>
      </div>
    );
  }
  return (
    <div
      data-grid-settings
      style={{
        width: '100%',
        display: 'grid',
        gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
        gap: gapPx,
      }}
    >
      <div style={{ display: 'grid', minWidth: 0, alignContent: 'center', gap: gapPx }}>
        {stepper(labels.horizontal, grid?.columns, grid?.maxColumns, 'removeColumn', 'addColumn')}
        {stepper(labels.vertical, grid?.rows, grid?.maxRows, 'removeRow', 'addRow')}
        <div style={{ display: 'grid', minHeight: buttonSizePx }}>
          <LibraryButton
            part={parts.gridButton}
            label={labels.autoFill}
            pressed={grid?.autoFill ?? false}
            disabled={!grid}
            onClick={() => void input.send('toggleAuto')}
          />
        </div>
      </div>
      <div
        style={{
          position: 'relative',
          minWidth: 0,
          minHeight: 3 * buttonSizePx + 2 * gapPx,
          height: 'min(32cqh, 100cqw)',
        }}
      >
        {grid && (
          <ThumbnailGrid
            grid={grid}
            part={parts.gridCover}
            background={parts.gridSurface.visual.colors.background}
            previewLabel={labels.preview}
          />
        )}
      </div>
    </div>
  );
}
