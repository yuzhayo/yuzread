import SettingScreenSectionCard from '@ui/SettingScreenSectionCard.tsx';
import type { SettingScreenSectionCardParts } from '@ui/SettingScreenSectionCard.tsx';
import CacheList, { isCacheListConfig } from '@ui/CacheList.tsx';
import type { CacheListParts } from '@ui/CacheList.tsx';
import type { ConfigReport } from '@logic/AreaDiscovery.ts';
import type { CacheKind, Result } from '../../../../ShellHost.js';

// CONFIG AND CONTRACT — the Reader gear popup owns only Reader-safe cache rows.
interface ReaderCacheSection {
  id: string;
  componentId: string;
  label: string;
  expanded: boolean;
  [key: string]: unknown;
}
interface ReaderCacheContext {
  cardParts: SettingScreenSectionCardParts;
  cacheParts: CacheListParts;
  clearCache(kind: CacheKind): Promise<Result>;
}
const validate = (section: ReaderCacheSection, report: ConfigReport): boolean => {
  if (section.componentId === 'reader.cache' && isCacheListConfig(section, 'reader')) return true;
  report('sections', 'configured Reader cache list', section);
  return false;
};

export const settingSection = {
  componentId: 'reader.cache',
  validate,
  render(section: ReaderCacheSection, context: ReaderCacheContext) {
    if (!isCacheListConfig(section, 'reader')) return null;
    return (
      <SettingScreenSectionCard config={section} parts={context.cardParts}>
        <CacheList config={section} parts={context.cacheParts} clear={context.clearCache} />
      </SettingScreenSectionCard>
    );
  },
};
