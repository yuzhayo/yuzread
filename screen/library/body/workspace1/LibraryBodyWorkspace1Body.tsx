import Box from '@mui/material/Box';
import ThumbnailGrid from '../../shared/components/ThumbnailGrid.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import type {
  LibraryBodyWorkspace1RegionDefinition,
  LibraryBodyWorkspace1RegionContext,
} from '../LibraryBodyContract.ts';
import { useLibraryCoverImages } from '../../shared/components/LibraryCoverImages.ts';

// UI — browse supplies the title records and handles the selected cover's identity.
function BrowseBody({ config, openTitle, grid, browse }: LibraryBodyWorkspace1RegionContext) {
  const images = useLibraryCoverImages(
    grid,
    browse.visible,
    browse.scrollTop,
    browse.catalogRevision,
    browse.readTitle,
  );
  return (
    <Box
      data-workspace-region="body"
      sx={{
        ...configuredSx(config.parts.body),
        width: `${config.parts.body.size.width}%`,
        flex: '1 1 0',
        minHeight: 0,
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
            images,
            chapterLabel: config.browseLabels.chapter,
            chapterUnknown: config.browseLabels.chapterUnknown,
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
