import { useLayoutEffect, useMemo, useState } from 'react';
import type { LibraryTitleRecord, LibraryCollectionResult } from '../../../../ShellHost.js';
import type { BrowseSort, LibraryBrowse } from '../LibraryBodyContract.ts';
import { displayTitleName } from '@ui/screen/TitleScreen.tsx';

const byName = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
export function projectTitles(
  titles: readonly LibraryTitleRecord[],
  groupId: string | null,
  sort: BrowseSort,
  capacity: number,
  placeholder: string,
) {
  const records = titles.filter((t) => !groupId || t.groupIds.includes(groupId));
  records.sort((a, b) => {
    const added = a.addedOrder - b.addedOrder;
    if (sort === 'oldest') return added;
    if (sort === 'newest') return -added;
    const order = byName.compare(
      displayTitleName(a, placeholder),
      displayTitleName(b, placeholder),
    );
    return (sort === 'ascending' ? order : -order) || added;
  });
  return records.slice(0, capacity);
}
export function useWorkspaceBrowse(
  result: LibraryCollectionResult | null,
  capacity: number,
  placeholder: string,
): LibraryBrowse {
  const [selectedId, select] = useState<string | null>(null),
    [requestedGroup, setFilter] = useState<string | null>(null),
    [sort, setSort] = useState<BrowseSort>('newest');
  const data = result?.ok ? result.collection : null;
  const filter = data?.groups.some((g) => g.id === requestedGroup) ? requestedGroup : null;
  const visible = useMemo(
    () => projectTitles(data?.titles ?? [], filter, sort, capacity, placeholder),
    [data, filter, sort, capacity, placeholder],
  );
  const selected = visible.find((t) => t.id === selectedId) ?? null;
  useLayoutEffect(() => {
    if (!selected && selectedId) select(null);
    if (filter !== requestedGroup) setFilter(filter);
  }, [selected, selectedId, filter, requestedGroup]);
  return {
    visible,
    groups: data?.groups ?? [],
    selected,
    filter,
    sort,
    select,
    setFilter,
    setSort,
    placeholder,
    error: result && !result.ok ? result.error : '',
  };
}
