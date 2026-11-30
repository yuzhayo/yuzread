import { useEffect, useRef, useState } from 'react';
import type { LibraryTitleRequest, LibraryTitleResult } from '../../../../ShellHost.js';
import { browseWindow } from './ThumbnailGridContract.ts';
import type { GridSnapshot } from './ThumbnailGridContract.ts';

// Load only the visible shelf. Keep images that intersect consecutive windows of the same catalog.
export function useLibraryCoverImages(
  grid: GridSnapshot | null,
  titles: readonly { id: string }[],
  scrollTop: number,
  revision: number | undefined,
  readTitle: (request: LibraryTitleRequest) => Promise<LibraryTitleResult>,
) {
  const { first, end } = grid ? browseWindow(grid, titles.length, scrollTop) : { first: 0, end: 0 };
  const [art, setArt] = useState<{ revision: number; images: Map<string, string> } | null>(null);
  const previous = useRef(art);
  useEffect(() => {
    if (revision === undefined) return;
    const rev = revision,
      images = new Map<string, string>();
    if (previous.current?.revision === rev)
      for (const title of titles.slice(first, end)) {
        const image = previous.current.images.get(title.id);
        if (image) images.set(title.id, image);
      }
    previous.current = { revision: rev, images };
    let active = true,
      next = first;
    setArt({ revision: rev, images: new Map(images) });
    async function load() {
      while (active && next < end) {
        const title = titles[next++];
        if (!title || images.has(title.id)) continue;
        const reply = await readTitle({ kind: 'cover', titleId: title.id, revision: rev }).catch(
          () => null,
        );
        if (
          active &&
          reply?.ok &&
          reply.kind === 'cover' &&
          reply.revision === rev &&
          reply.titleId === title.id &&
          reply.image
        ) {
          images.set(title.id, reply.image);
          setArt({ revision: rev, images: new Map(images) });
        }
      }
    }
    void load();
    void load();
    return () => {
      active = false;
    };
  }, [revision, first, end, titles, readTitle]);
  return art && art.revision === revision ? art.images : new Map<string, string>();
}
