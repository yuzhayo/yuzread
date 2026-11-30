import fs from 'node:fs';
import path from 'node:path';
import { isRecord } from '../WindowConfig.cjs';
import { libraryAppearanceCatalog } from './LibraryAppearanceCatalog.cjs';

// Resolve Library-owned spacing and palette references before shared screen validation.
function resolveLayoutValue(
  value: unknown,
  presets: Record<string, unknown>,
  gap: unknown,
): unknown {
  if (value === '$layoutGapPx') {
    if (typeof gap !== 'number' || !Number.isInteger(gap) || gap < 1 || gap > 16)
      throw new Error('Library layoutGapPx must be a whole number from 1 to 16');
    return gap;
  }
  if (Array.isArray(value))
    return value.map((item: unknown) => resolveLayoutValue(item, presets, gap));
  if (!isRecord(value)) return value;
  if (Object.hasOwn(value, 'libraryColor')) {
    const reference = value.libraryColor;
    if (
      Object.keys(value).length !== 1 ||
      typeof reference !== 'string' ||
      !/^[A-Za-z][\w-]*\.colors\.(background|foreground|border|outline)$/.test(reference)
    )
      throw new Error('Invalid Library palette reference');
    let resolved: unknown = presets;
    for (const key of reference.split('.'))
      resolved = isRecord(resolved) && Object.hasOwn(resolved, key) ? resolved[key] : undefined;
    if (typeof resolved !== 'string' || !/^#[\da-f]{6}$/i.test(resolved))
      throw new Error(`Missing Library palette color: ${reference}`);
    return resolved;
  }
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, resolveLayoutValue(item, presets, gap)]),
  );
}

export function resolveLibraryScreenLayout(
  config: Record<string, unknown>,
): Record<string, unknown> {
  if (!isRecord(config.presets)) throw new Error('Missing Library visual presets');
  const { layoutGapPx, ...screen } = config;
  return { ...screen, areas: resolveLayoutValue(config.areas, config.presets, layoutGapPx) };
}
export function loadLibraryAppearanceCatalog(root: string, config: Record<string, unknown>) {
  const definitions: unknown = JSON.parse(
    fs.readFileSync(path.join(root, 'screen/library/appearance.json'), 'utf8'),
  );
  return libraryAppearanceCatalog({ presets: config.presets, window: config.window }, definitions);
}
