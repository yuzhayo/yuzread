import Box from '@mui/material/Box';
import ActionButton from '@ui/ActionButton.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import type { CSSProperties } from 'react';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';

// UI — the Settings workspace label cell: bordered, centered and wrapping like its neighbours.
export const libraryLabelStyle = (
  outline: { color: string; widthPx: number } | undefined,
  radius: number,
): CSSProperties => ({
  display: 'grid',
  placeItems: 'center',
  textAlign: 'center',
  minWidth: 0,
  whiteSpace: 'normal',
  overflowWrap: 'anywhere',
  border: outline && `${outline.widthPx}px solid ${outline.color}`,
  borderRadius: radius,
});
interface Props {
  label: string;
  value: number | string;
  minHeight: number;
  labelStyle: CSSProperties;
  parts: Record<'gridButton' | 'gridValue', ResolvedPart>;
  decrease: string;
  increase: string;
  atMin: boolean;
  atMax: boolean;
  disabled?: boolean;
  valueFirst?: boolean;
  current?: boolean;
  onStep(step: 1 | -1): void;
  onPreview?(): void;
}
export default function LibraryNumberRow({
  label,
  value,
  minHeight,
  labelStyle,
  parts,
  decrease,
  increase,
  atMin,
  atMax,
  disabled = false,
  valueFirst = false,
  current,
  onStep,
  onPreview,
}: Props) {
  const control = (step: 1 | -1) => (
    <div style={{ containerType: 'size' }}>
      <ActionButton
        icon={step < 0 ? 'remove' : 'add'}
        label={`${step < 0 ? decrease : increase} ${label}`}
        config={parts.gridButton}
        disabled={disabled || (step < 0 ? atMin : atMax)}
        onClick={() => onStep(step)}
      />
    </div>
  );
  const output = (
    <Box
      component="output"
      aria-label={label}
      tabIndex={onPreview ? 0 : undefined}
      sx={{ ...configuredSx(parts.gridValue), minWidth: 0 }}
    >
      {value}
    </Box>
  );
  return (
    <div
      role="group"
      aria-label={label}
      aria-disabled={disabled}
      data-edit-row={onPreview ? true : undefined}
      data-current={current}
      onFocus={onPreview}
      onClick={onPreview}
      style={{
        display: 'grid',
        gridColumn: '1 / -1',
        gridTemplateColumns: 'subgrid',
        minHeight,
        opacity: disabled ? parts.gridButton.visual.states?.disabled?.geometry?.opacity : 1,
      }}
    >
      <span data-step-label style={labelStyle}>
        {label}
      </span>
      {valueFirst && output}
      {control(-1)}
      {!valueFirst && output}
      {control(1)}
    </div>
  );
}
