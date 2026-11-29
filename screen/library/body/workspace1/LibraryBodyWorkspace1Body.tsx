import Box from '@mui/material/Box';
import ThumbnailGrid from '../../shared/components/ThumbnailGrid.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import type {
  LibraryBodyWorkspace1RegionDefinition,
  LibraryBodyWorkspace1RegionContext,
} from '../LibraryBodyContract.ts';
import { browseWindow } from '../../shared/components/ThumbnailGridContract.ts';
import { useEffect, useRef, useState } from 'react';

// UI — browse supplies the title records and handles the selected cover's identity.
function BrowseBody({ config, openTitle, grid, browse }: LibraryBodyWorkspace1RegionContext) {
  const { first, end } = grid
    ? browseWindow(grid, browse.visible.length, browse.scrollTop)
    : { first: 0, end: 0 };
  const { catalogRevision: revision, readTitle, visible } = browse;
  const [art, setArt] = useState<{ revision: number; images: ReadonlyMap<string, string> } | null>(
    null,
  );
  const previousWindow = useRef<{ revision: number; images: Map<string, string> } | null>(null);
  useEffect(() => {
    if (revision === undefined) return;
    let active = true,
      next = first;
    const images = new Map<string, string>();
    if (previousWindow.current?.revision === revision) {
      for (const title of visible.slice(first, end)) {
        const image = previousWindow.current.images.get(title.id);
        if (image) images.set(title.id, image);
      }
    }
    previousWindow.current = { revision, images };
    setArt({ revision, images: new Map(images) });
    async function load(rev: number) {
      while (active && next < end) {
        const title = visible[next++];
        if (!title) return;
        if (images.has(title.id)) continue;
        const reply = await readTitle({ kind: 'cover', titleId: title.id, revision: rev }).catch(
          () => null,
        );
        if (
          active &&
          reply?.ok &&
          reply.kind === 'cover' &&
          reply.titleId === title.id &&
          reply.revision === rev &&
          reply.image
        ) {
          images.set(title.id, reply.image);
          setArt({ revision: rev, images: new Map(images) });
        }
      }
    }
    void load(revision);
    void load(revision);
    return () => {
      active = false;
    };
  }, [revision, first, end, visible, readTitle]);
  return (
    <Box
      data-workspace-region="body"
      sx={{
        ...configuredSx(config.parts.body),
        width: `${config.parts.body.size.width}%`,
        height: `${config.parts.body.size.height}%`,
        flexShrink: 0,
        flexDirection: 'column',
        alignItems: 'stretch',
        justifyContent: 'flex-start',
        containerType: 'size',
        position: 'relative',
      }}
    >
      {(browse.error || browse.status) && (
        <span
          role={browse.error ? 'alert' : 'status'}
          style={{
            position: 'absolute',
            bottom: 0,
            zIndex: 1,
            background: 'inherit',
            pointerEvents: 'none',
          }}
        >
          {browse.error || browse.status}
        </span>
      )}
      {grid && (
        <ThumbnailGrid
          grid={grid}
          background={config.parts.body.visual.colors.background}
          part={config.parts.thumbnail}
          browse={{
            titles: browse.visible,
            selectedId: browse.selected?.id ?? null,
            select: browse.select,
            label: config.openTitleLabel,
            openTitle,
            images: art && art.revision === revision ? art.images : new Map(),
            scrollTop: browse.scrollTop,
            setScrollTop: browse.setScrollTop,
          }}
        />
      )}
    </Box>
  );
}
const body: LibraryBodyWorkspace1RegionDefinition = {
  region: 'body',
  render: (context) => <BrowseBody {...context} />,
};
export const workspaceRegion = body;
