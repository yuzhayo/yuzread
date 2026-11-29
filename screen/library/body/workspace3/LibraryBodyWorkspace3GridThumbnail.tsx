import { useId, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import Box from '@mui/material/Box';
import ActionButton from '@ui/ActionButton.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import { isNamedRecord } from '@logic/ConfigValidation.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { finite, isColor, isObject } from '@logic/VisualConfig.ts';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import ThumbnailGrid from '../../shared/components/ThumbnailGrid.tsx';
import type { GridCommand, GridPorts } from '../../shared/components/ThumbnailGridContract.ts';

const labelKeys = [
  'horizontal',
  'vertical',
  'increase',
  'decrease',
  'autoFill',
  'on',
  'off',
  'preview',
] as const;
export interface GridControlsConfig {
  labels: Record<(typeof labelKeys)[number], string>;
  buttonSizePx: number;
  gapPx: number;
  labelOutline?: { color: string; widthPx: number };
}
export const isGridControlsConfig = (v: unknown): v is GridControlsConfig =>
  isObject(v) &&
  finite(v.buttonSizePx, 24, 64) &&
  finite(v.gapPx, 0, 16) &&
  (v.labelOutline === undefined ||
    (isObject(v.labelOutline) &&
      isColor(v.labelOutline.color) &&
      finite(v.labelOutline.widthPx, 0, 4))) &&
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
  gridPreview: Pick<GridPorts['gridPreview'], 'subscribe' | 'getSnapshot'>;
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
  const preview = useSyncExternalStore(input.gridPreview.subscribe, input.gridPreview.getSnapshot);
  const autoLabelId = useId();
  const { labels, buttonSizePx, gapPx, labelOutline } = config;
  const labelStyle: CSSProperties = {
    display: 'grid',
    placeItems: 'center',
    textAlign: 'center',
    minWidth: 0,
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    border: labelOutline && `${labelOutline.widthPx}px solid ${labelOutline.color}`,
    borderRadius: parts.gridButton.visual.geometry.radius,
  };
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
          display: 'grid',
          gridColumn: '1 / -1',
          gridTemplateColumns: 'subgrid',
          minHeight: buttonSizePx,
          opacity: locked ? parts.gridButton.visual.states?.disabled?.geometry?.opacity : 1,
        }}
      >
        <span style={labelStyle}>{label}</span>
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
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gridAutoRows: '1fr',
          minWidth: 0,
          alignSelf: 'center',
          gap: gapPx,
        }}
      >
        {stepper(labels.horizontal, grid?.columns, grid?.maxColumns, 'removeColumn', 'addColumn')}
        {stepper(labels.vertical, grid?.rows, grid?.maxRows, 'removeRow', 'addRow')}
        <span id={autoLabelId} style={labelStyle}>
          {labels.autoFill}
        </span>
        <div style={{ display: 'grid', gridColumn: '2 / -1', minHeight: buttonSizePx }}>
          <LibraryButton
            part={parts.gridButton}
            label={grid?.autoFill ? labels.on : labels.off}
            labelledBy={autoLabelId}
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
            preview={preview}
          />
        )}
      </div>
    </div>
  );
}
