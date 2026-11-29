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
// Rows are continuous: each row starts one gap below the previous one. The last row's bottom
// gets the same gap as padding, so a short list fits and a longer list has no trailing blank page.
export function browseWindow(grid: GridSnapshot, count: number, offset: number) {
  const { columns, coverHeight, spacingPx: gap, height } = grid,
    stride = coverHeight + gap,
    rowCount = Math.ceil(count / columns),
    totalHeight = rowCount ? rowCount * stride + gap : 0,
    top = Math.min(Math.max(0, offset), Math.max(0, totalHeight - height));
  const firstRow = Math.max(0, Math.floor((top - gap - coverHeight) / stride) + 1),
    endRow = Math.min(rowCount, Math.max(firstRow, Math.ceil((top + height - gap) / stride)));
  const first = Math.min(count, firstRow * columns),
    end = Math.min(count, endRow * columns);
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
  first: number;
  scrollTop: number;
}
export const previewContract = {
  id: 'library.thumbnail-grid.preview',
  accept(v: unknown): v is GridPreview {
    return (
      isObject(v) &&
      Number.isInteger(v.count) &&
      finite(v.count, 0, 1024) &&
      Number.isInteger(v.selectedIndex) &&
      finite(v.selectedIndex, -1, v.count - 1) &&
      Number.isInteger(v.first) &&
      finite(v.first, 0, 1_000_000) &&
      finite(v.scrollTop, 0, 1_000_000)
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
