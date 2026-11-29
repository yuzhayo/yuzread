import { useId, useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';
import LibraryNumberRow from '../../shared/components/LibraryNumberRow.tsx';
import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
import type {
  LibrarySettingsSectionDefinition,
  LibrarySettingsContext,
} from '../LibraryBodyContract.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { finite, isColor, isObject } from '@logic/VisualConfig.ts';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import ThumbnailGrid from '../../shared/components/ThumbnailGrid.tsx';
import type { GridCommand } from '../../shared/components/ThumbnailGridContract.ts';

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
interface GridControlsConfig {
  labels: Record<(typeof labelKeys)[number], string>;
  labelOutline?: { color: string; widthPx: number };
}
const isGridControlsConfig = (v: unknown): v is GridControlsConfig =>
  isObject(v) &&
  Object.keys(v).every((key) => key === 'labels' || key === 'labelOutline') &&
  (v.labelOutline === undefined ||
    (isObject(v.labelOutline) &&
      isColor(v.labelOutline.color) &&
      finite(v.labelOutline.widthPx, 0, 4))) &&
  isNamedRecord(
    v.labels,
    labelKeys,
    (text: unknown): text is string => typeof text === 'string' && Boolean(text.trim()),
  );
type GridControlParts = Record<
  'gridButton' | 'gridValue' | 'gridCover' | 'gridSurface',
  ResolvedPart
>;
export default function LibraryBodyWorkspace3GridThumbnail({
  config,
  parts,
  input,
  row,
}: {
  config: GridControlsConfig;
  parts: GridControlParts;
  input: Pick<LibrarySettingsContext, 'gridPreview' | 'gridState' | 'send'>;
  row: LibrarySettingsContext['row'];
}) {
  const grid = useSyncExternalStore(input.gridState.subscribe, input.gridState.getSnapshot);
  const preview = useSyncExternalStore(input.gridPreview.subscribe, input.gridPreview.getSnapshot);
  const autoLabelId = useId();
  const { labels, labelOutline } = config;
  const { heightPx: buttonSizePx, gapPx } = row;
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
      <LibraryNumberRow
        label={label}
        value={value ?? '–'}
        labelStyle={labelStyle}
        parts={parts}
        minHeight={buttonSizePx}
        decrease={labels.decrease}
        increase={labels.increase}
        disabled={locked}
        atMin={value === 1}
        atMax={value === maximum}
        onStep={(step) => void input.send(step < 0 ? down : up)}
      />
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
        <span data-step-label id={autoLabelId} style={labelStyle}>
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
const partKeys = ['gridButton', 'gridValue', 'gridCover', 'gridSurface'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'gridThumbnail',
  partKeys,
  bind(options, host) {
    if (!isGridControlsConfig(options) || !hasParts(host, partKeys)) return null;
    return (input) => (
      <LibraryBodyWorkspace3GridThumbnail
        config={options}
        parts={host.parts}
        input={input}
        row={input.row}
      />
    );
  },
};
