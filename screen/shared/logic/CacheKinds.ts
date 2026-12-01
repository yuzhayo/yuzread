import type { CacheKind } from '../../../ShellHost.js';
import { oneOf } from './VisualConfig.ts';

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
