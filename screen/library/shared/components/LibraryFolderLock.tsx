import { useSyncExternalStore, type ReactNode } from 'react';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';

export type LibraryCollectionSource = Pick<
  LibraryCollectionPorts['collection'],
  'subscribe' | 'getSnapshot'
>;

// Keep child registrations and layout mounted, but remove the locked surface from input and focus.
export default function LibraryFolderLock({
  source,
  children,
}: {
  source: LibraryCollectionSource;
  children: ReactNode;
}) {
  const result = useSyncExternalStore(source.subscribe, source.getSnapshot);
  const locked = !result?.ok || !result.collection.folder;
  return (
    <div
      className="fill"
      inert={locked}
      style={locked ? { filter: 'grayscale(1)', opacity: 0.45 } : undefined}
    >
      {children}
    </div>
  );
}
