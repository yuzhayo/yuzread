import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '@logic/ParentConnections.ts';
import { finite, isObject, oneOf } from '@logic/VisualConfig.ts';

export interface GridSizing {
  spacingPx: number;
  maxColumns: number;
  maxRows: number;
}
export interface GridSnapshot extends GridSizing {
  width: number;
  height: number;
  columns: number;
  rows: number;
  coverWidth: number;
  coverHeight: number;
  manualColumns: number;
  manualRows: number;
  autoFill: boolean;
}
export type GridCommand = 'addColumn' | 'removeColumn' | 'addRow' | 'removeRow' | 'toggleAuto';
// Keep the unused space of a width-limited manual grid at the end of each viewport.
export function browseWindow(grid: GridSnapshot, count: number, offset: number) {
  const capacity = grid.columns * grid.rows,
    stride = grid.coverHeight + grid.spacingPx;
  const totalHeight = Math.max(1, Math.ceil(count / capacity)) * grid.height;
  const top = Math.min(Math.max(0, offset), totalHeight - grid.height);
  const page = Math.floor(top / grid.height),
    local = top - page * grid.height;
  const row = Math.min(grid.rows, Math.floor(local / stride));
  const nextRows = Math.min(grid.rows, Math.max(0, Math.ceil((local - grid.spacingPx) / stride)));
  const first = Math.min(count, page * capacity + row * grid.columns);
  const end = Math.min(count, (page + 1) * capacity + nextRows * grid.columns);
  return { first, end, top, totalHeight };
}
const count = (v: unknown, max: number): v is number => Number.isInteger(v) && finite(v, 1, max);
export const isGridSizing = (v: unknown): v is GridSizing =>
  isObject(v) &&
  finite(v.spacingPx, 1, 64) &&
  count(v.maxColumns, 128) &&
  count(v.maxRows, 128) &&
  v.maxColumns * v.maxRows <= 1024;
export const gridStateContract = {
  id: 'library.thumbnail-grid.state',
  accept(v: unknown): v is GridSnapshot | null {
    return (
      v === null ||
      (isObject(v) &&
        isGridSizing(v) &&
        count(v.columns, v.maxColumns) &&
        count(v.manualColumns, v.maxColumns) &&
        count(v.rows, v.maxRows) &&
        count(v.manualRows, v.maxRows) &&
        [v.width, v.height, v.coverWidth, v.coverHeight].every(
          (n) => typeof n === 'number' && Number.isFinite(n) && n > 0,
        ) &&
        typeof v.autoFill === 'boolean')
    );
  },
};
export const gridCommandContract = {
  id: 'library.thumbnail-grid.command',
  accept: (v: unknown): v is GridCommand =>
    oneOf(v, ['addColumn', 'removeColumn', 'addRow', 'removeRow', 'toggleAuto'] as const),
};
export const gridResultContract = {
  id: 'library.thumbnail-grid.accepted',
  accept: (v: unknown): v is boolean => typeof v === 'boolean',
};
export interface GridPreview {
  count: number;
  selectedIndex: number;
}
export const previewContract = {
  id: 'library.thumbnail-grid.preview',
  accept(v: unknown): v is GridPreview {
    return (
      isObject(v) &&
      Number.isInteger(v.count) &&
      finite(v.count, 0, 1024) &&
      Number.isInteger(v.selectedIndex) &&
      finite(v.selectedIndex, -1, v.count - 1)
    );
  },
};
export interface GridPorts {
  gridPreview: StatePort<GridPreview>;
  gridState: StatePort<GridSnapshot | null>;
  gridCommand: RequestPort<GridCommand, boolean>;
}
export const hasGridPorts = (v: unknown): v is GridPorts =>
  hasStatePort(v, 'gridPreview', 'library.thumbnail-grid.preview') &&
  hasStatePort(v, 'gridState', gridStateContract.id) &&
  hasRequestPort(v, 'gridCommand', gridCommandContract.id, gridResultContract.id);
