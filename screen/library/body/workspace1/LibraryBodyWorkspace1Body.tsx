import Box from '@mui/material/Box';
import Thumbnail from '@ui/Thumbnail.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import type { LibraryBodyWorkspace1RegionDefinition } from '../LibraryBodyContract.ts';

// UI — the body band hosts the neutral thumbnail placeholder and owns nothing else.
const body: LibraryBodyWorkspace1RegionDefinition = {
  region: 'body',
  render: ({ config, openTitle }) => (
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
      <Thumbnail
        part={config.parts.thumbnail}
        action={{ label: config.openTitleLabel, activate: openTitle }}
      />
    </Box>
  ),
};
export const workspaceRegion = body;
