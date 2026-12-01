import type { CacheKind } from '../../../ShellHost.js';
import { isObject, oneOf } from './VisualConfig.ts';

// CONFIG AND CONTRACT — one validated vocabulary for both applications' cache rows.
export const cacheKinds = [
  'reader-pages',
  'reader-chromium',
  'reader-temp',
  'library-covers',
  'library-chromium',
  'library-temp',
] as const;
export const isCacheKind = (value: unknown): value is CacheKind => oneOf(value, cacheKinds);

// A row names one safe-to-delete folder of the running application only.
export interface CacheRow {
  id: string;
  label: string;
  description: string;
  kind: CacheKind;
}
const rowKeys = ['id', 'label', 'description', 'kind'] as const;
const text = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;
export function isCacheRows(value: unknown, role: 'reader' | 'library'): value is CacheRow[] {
  if (!Array.isArray(value) || value.length === 0) return false;
  const ids = new Set<string>(),
    kinds = new Set<string>();
  for (const row of value) {
    if (
      !isObject(row) ||
      Object.keys(row).some((key) => !rowKeys.some((name) => name === key)) ||
      typeof row.id !== 'string' ||
      !/^[a-z][a-zA-Z0-9]{0,31}$/.test(row.id) ||
      ids.has(row.id) ||
      !text(row.label) ||
      !text(row.description) ||
      !isCacheKind(row.kind) ||
      !row.kind.startsWith(`${role}-`) ||
      kinds.has(row.kind)
    )
      return false;
    ids.add(row.id);
    kinds.add(row.kind);
  }
  return true;
}

// Every row shows the same four configured actions.
export const cacheLabelKeys = ['info', 'clear', 'cleared', 'error'] as const;
export type CacheLabels = Record<(typeof cacheLabelKeys)[number], string>;
export function isCacheLabels(value: unknown): value is CacheLabels {
  return (
    isObject(value) &&
    Object.keys(value).length === cacheLabelKeys.length &&
    cacheLabelKeys.every((key) => {
      const label = value[key];
      return typeof label === 'string' && label.trim().length > 0;
    })
  );
}
