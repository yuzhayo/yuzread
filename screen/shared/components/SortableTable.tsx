import { useId, useRef, useState } from 'react';
import { finite, isColor, isObject } from '@logic/VisualConfig.ts';
import SortableTableScrollbar from './SortableTableScrollbar.tsx';

interface SortableColumn {
  label: string;
}
export interface TableRowActions {
  rows: { id: string; cells: string[] }[];
  selected: string | null;
  select(id: string): void;
  activate(id: string): void;
}
export interface SortableTableConfig {
  label: string;
  columns: SortableColumn[];
  rows: string[][];
  colors: { header: string; row: string; alternate: string; text: string };
  rowHeightPx: number;
  cellPaddingPx: number;
}
const hasText = (value: unknown): value is string =>
  typeof value === 'string' && Boolean(value.trim());
const isColumn = (value: unknown): value is SortableColumn =>
  isObject(value) && hasText(value.label);
export function isSortableTableConfig(value: unknown): value is SortableTableConfig {
  if (!isObject(value)) return false;
  const { columns, rows, colors } = value;
  return (
    hasText(value.label) &&
    Array.isArray(columns) &&
    columns.length > 0 &&
    columns.every(isColumn) &&
    new Set(columns.map((column) => column.label)).size === columns.length &&
    Array.isArray(rows) &&
    rows.every(
      (row: unknown) =>
        Array.isArray(row) &&
        row.length === columns.length &&
        row.every((cell) => typeof cell === 'string'),
    ) &&
    isObject(colors) &&
    [colors.header, colors.row, colors.alternate, colors.text].every(isColor) &&
    finite(value.rowHeightPx, 24, 120) &&
    finite(value.cellPaddingPx, 0, 48)
  );
}

// The view reorders its own rows; the source order is never modified or persisted.
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export default function SortableTable({
  config,
  actions,
}: {
  config: SortableTableConfig;
  actions?: TableRowActions | undefined;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const viewportId = useId();
  const [sort, setSort] = useState<{ column: number; descending: boolean } | null>(null);
  const rows = actions
    ? [...actions.rows]
    : config.rows.map((cells, index) => ({ cells, id: String(index) }));
  if (sort)
    rows.sort((a, b) => {
      const order = collator.compare(a.cells[sort.column] ?? '', b.cells[sort.column] ?? '');
      return sort.descending ? -order : order;
    });
  return (
    <div
      id={viewportId}
      ref={viewport}
      className="fill"
      data-table-scroll
      tabIndex={0}
      role="region"
      aria-label={config.label}
      style={{
        overflow: 'auto',
        scrollbarWidth: 'none',
        overscrollBehavior: 'contain',
        color: config.colors.text,
        background: config.colors.row,
      }}
    >
      <SortableTableScrollbar viewport={viewport} viewportId={viewportId} label={config.label} />
      <table
        aria-label={config.label}
        style={{
          width: '100%',
          tableLayout: 'fixed',
          borderSpacing: 0,
          textAlign: 'left',
          whiteSpace: 'normal',
          overflowWrap: 'anywhere',
        }}
      >
        <thead>
          <tr>
            {config.columns.map((column, index) => {
              const active = sort?.column === index;
              const direction = active ? (sort.descending ? 'descending' : 'ascending') : undefined;
              return (
                <th
                  key={column.label}
                  scope="col"
                  aria-sort={direction}
                  style={{
                    position: 'sticky',
                    top: 0,
                    zIndex: 1,
                    padding: 0,
                    background: config.colors.header,
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort((previous) => ({
                        column: index,
                        descending: previous?.column === index && !previous.descending,
                      }))
                    }
                    style={{
                      width: '100%',
                      minHeight: config.rowHeightPx,
                      paddingInline: config.cellPaddingPx,
                      border: 0,
                      background: 'transparent',
                      color: 'inherit',
                      font: 'inherit',
                      textAlign: 'inherit',
                      cursor: 'pointer',
                      outlineOffset: -2,
                    }}
                  >
                    {column.label}
                  </button>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ cells, id }, index) => (
            <tr
              key={id}
              tabIndex={actions ? 0 : undefined}
              aria-current={actions?.selected === id ? true : undefined}
              onClick={
                actions &&
                ((event) => {
                  event.currentTarget.focus({ preventScroll: true });
                  actions.select(id);
                })
              }
              onDoubleClick={actions && (() => actions.activate(id))}
              onKeyDown={
                actions &&
                ((event) => {
                  if (
                    event.key !== 'Enter' ||
                    event.altKey ||
                    event.ctrlKey ||
                    event.metaKey ||
                    event.shiftKey
                  )
                    return;
                  event.preventDefault();
                  if (!event.repeat) actions.activate(id);
                })
              }
              style={{
                height: config.rowHeightPx,
                background: index % 2 === 0 ? config.colors.row : config.colors.alternate,
                cursor: actions ? 'pointer' : undefined,
                boxShadow: actions?.selected === id ? 'inset 0 0 0 2px currentColor' : undefined,
              }}
            >
              {cells.map((cell, column) => (
                <td key={column} style={{ paddingInline: config.cellPaddingPx }}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
