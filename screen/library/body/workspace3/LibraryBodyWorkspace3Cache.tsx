import CacheList, { isCacheListConfig } from '@ui/CacheList.tsx';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { LibrarySettingsSectionDefinition } from '../LibraryBodyContract.ts';

// CONFIG AND CONTRACT — Workspace 3 owns only Library-safe cache rows.
const partKeys = ['cacheRow', 'cacheName', 'cacheInfo', 'cacheClear'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'cache',
  partKeys,
  bind(options, host) {
    if (!hasParts(host, partKeys) || !isCacheListConfig(options, 'library')) return null;
    const parts = {
      row: host.parts.cacheRow,
      name: host.parts.cacheName,
      info: host.parts.cacheInfo,
      clear: host.parts.cacheClear,
    };
    return (context) => <CacheList config={options} parts={parts} clear={context.clearCache} />;
  },
};
