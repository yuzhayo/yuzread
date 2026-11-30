import { useLayoutEffect, useMemo, useState } from 'react';
import type { LibraryTitleRecord, LibraryCollectionResult } from '../../../../ShellHost.js';
import type { BrowseSort, LibraryBrowse } from '../LibraryBodyContract.ts';
import { displayTitleName } from '@ui/screen/TitleScreen.tsx';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import type { GridSnapshot } from '../../shared/components/ThumbnailGridContract.ts';
import { browseWindow } from '../../shared/components/ThumbnailGridContract.ts';
export function previewWindow(browse: LibraryBrowse, grid: GridSnapshot | null) {
  if (!grid) return { count: 0, selectedIndex: -1, first: 0, scrollTop: 0 };
  const { first, end, top } = browseWindow(grid, browse.visible.length, browse.scrollTop);
  const count = end - first;
  const index = browse.selected ? browse.visible.indexOf(browse.selected) - first : -1;
  return {
    count,
    selectedIndex: index >= 0 && index < count ? index : -1,
    first,
    scrollTop: top,
  };
}

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
function compareAdded(a: LibraryTitleRecord, b: LibraryTitleRecord, direction: 1 | -1) {
  if (a.addedUtcNs === undefined && b.addedUtcNs === undefined)
    return direction * (a.addedOrder - b.addedOrder);
  // Undated records follow dated folders in either direction.
  if (a.addedUtcNs === undefined) return 1;
  if (b.addedUtcNs === undefined) return -1;
  if (a.addedUtcNs === b.addedUtcNs) return 0;
  return BigInt(a.addedUtcNs) < BigInt(b.addedUtcNs) ? -direction : direction;
}
export function projectTitles(
  titles: readonly LibraryTitleRecord[],
  groupId: string | null,
  sort: BrowseSort,
  placeholder: string,
) {
  const records = titles.filter((t) => !groupId || t.groupIds.includes(groupId));
  records.sort((a, b) => {
    if (sort === 'newest' || sort === 'oldest') {
      const added = compareAdded(a, b, sort === 'newest' ? -1 : 1);
      if (added !== 0) return added;
    }
    const order = byName.compare(
      displayTitleName(a, placeholder),
      displayTitleName(b, placeholder),
    );
    return (sort === 'descending' ? -order : order) || a.addedOrder - b.addedOrder;
  });
  return records;
}
export function useWorkspaceBrowse(
  result: LibraryCollectionResult | null,
  placeholder: string,
  change: LibraryCollectionPorts['changeCollection']['request'],
  readTitle: LibraryBrowse['readTitle'],
): LibraryBrowse {
  const [selectedId, select] = useState<string | null>(null),
    [requestedGroup, setFilter] = useState<string | null>(null),
    [sort, setSort] = useState<BrowseSort>('newest');
  const data = result?.ok ? result.collection : null;
  const [scanning, setScanning] = useState(false),
    [scanError, setScanError] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  async function scan() {
    if (scanning || !data?.folder) return;
    setScanError('');
    setScanning(true);
    try {
      const reply = await change({ action: 'scan' });
      if (!reply.ok) setScanError(reply.error);
    } catch {
      setScanError('Scan could not finish.');
    } finally {
      setScanning(false);
    }
  }
  const filter = data?.groups.some((g) => g.id === requestedGroup) ? requestedGroup : null;
  const visible = useMemo(
    () => projectTitles(data?.titles ?? [], filter, sort, placeholder),
    [data, filter, sort, placeholder],
  );
  const selected = visible.find((t) => t.id === selectedId) ?? null;
  useLayoutEffect(() => {
    if (!selected && selectedId) select(null);
    if (filter !== requestedGroup) setFilter(filter);
  }, [selected, selectedId, filter, requestedGroup]);
  return {
    visible,
    catalogRevision: data?.catalog?.revision,
    readTitle,
    scrollTop,
    setScrollTop,
    scan,
    scanning,
    canScan: !!data?.folder,
    status:
      data?.catalog && data.catalog.root !== data.folder
        ? `Showing ${data.catalog.root}. Scan to import the chosen folder.`
        : data?.catalog && !data.titles.length
          ? 'No manga titles in this library.'
          : '',
    groups: data?.groups ?? [],
    selected,
    filter,
    sort,
    select,
    setFilter,
    setSort,
    placeholder,
    error: result && !result.ok ? result.error : scanError,
  };
}
