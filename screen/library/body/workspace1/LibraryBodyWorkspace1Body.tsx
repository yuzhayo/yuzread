import Box from '@mui/material/Box';
import ThumbnailGrid from '../../shared/components/ThumbnailGrid.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import type { LibraryBodyWorkspace1RegionDefinition } from '../LibraryBodyContract.ts';

// UI — browse supplies the title records and handles the selected cover's identity.
const body: LibraryBodyWorkspace1RegionDefinition = {
  region: 'body',
  render: ({ config, openTitle, grid, browse }) => (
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
      }}
    >
      {browse.error && <span role="alert">{browse.error}</span>}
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
          }}
        />
      )}
    </Box>
  ),
};
export const workspaceRegion = body;
