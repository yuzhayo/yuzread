import fs from 'node:fs';
import path from 'node:path';
import { isRecord } from '../WindowConfig.cjs';
import { libraryAppearanceCatalog } from './LibraryAppearanceCatalog.cjs';

// Only Library's shipped layout may reference named app palette colors. Shared screen
// validation continues to receive concrete values, just as it does for the sibling apps.
function resolveColors(value: unknown, presets: Record<string, unknown>): unknown {
  if (Array.isArray(value)) return value.map((item: unknown) => resolveColors(item, presets));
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
    Object.entries(value).map(([key, item]) => [key, resolveColors(item, presets)]),
  );
}

export function resolveLibraryScreenLayout(
  config: Record<string, unknown>,
): Record<string, unknown> {
  if (!isRecord(config.presets)) throw new Error('Missing Library visual presets');
  return { ...config, areas: resolveColors(config.areas, config.presets) };
}
export function loadLibraryAppearanceCatalog(root: string, config: Record<string, unknown>) {
  const definitions: unknown = JSON.parse(
    fs.readFileSync(path.join(root, 'screen/library/appearance.json'), 'utf8'),
  );
  return libraryAppearanceCatalog({ presets: config.presets, window: config.window }, definitions);
}
