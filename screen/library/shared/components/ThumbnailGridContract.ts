import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '@logic/ParentConnections.ts';
import { finite, isObject, oneOf } from '@logic/VisualConfig.ts';

export interface GridSizing {
  spacingPx: number;
  initialColumns: number;
  maxColumns: number;
}
export interface GridSnapshot extends GridSizing {
  width: number;
  height: number;
  columns: number;
  coverWidth: number;
  coverHeight: number;
  autoFill: boolean;
}
export type GridCommand = 'addColumn' | 'removeColumn' | 'toggleAuto';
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
// A cover caption never invents a number: an unscanned title shows the configured unknown mark.
export function chapterCaption(label: string, count: number | undefined, unknown: string) {
  return `${label} ${count === undefined ? unknown : count}`;
}
const count = (v: unknown, max: number): v is number => Number.isInteger(v) && finite(v, 1, max);
export const isGridSizing = (v: unknown): v is GridSizing =>
  isObject(v) &&
  finite(v.spacingPx, 1, 64) &&
  count(v.maxColumns, 128) &&
  count(v.initialColumns, v.maxColumns);
export const gridStateContract = {
  id: 'library.thumbnail-grid.state',
  accept(v: unknown): v is GridSnapshot | null {
    return (
      v === null ||
      (isObject(v) &&
        isGridSizing(v) &&
        count(v.columns, v.maxColumns) &&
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
    oneOf(v, ['addColumn', 'removeColumn', 'toggleAuto'] as const),
};
export const gridResultContract = {
  id: 'library.thumbnail-grid.accepted',
  accept: (v: unknown): v is boolean => typeof v === 'boolean',
};
export interface GridPreview {
  /** Total filtered titles. The preview renders only the rows intersecting its viewport. */
  count: number;
  selectedIndex: number;
  scrollTop: number;
}
export const previewContract = {
  id: 'library.thumbnail-grid.preview',
  accept(v: unknown): v is GridPreview {
    return (
      isObject(v) &&
      Number.isInteger(v.count) &&
      finite(v.count, 0, 0xffffffff) &&
      Number.isInteger(v.selectedIndex) &&
      finite(v.selectedIndex, -1, v.count - 1) &&
      finite(v.scrollTop, 0, Number.MAX_SAFE_INTEGER)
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
