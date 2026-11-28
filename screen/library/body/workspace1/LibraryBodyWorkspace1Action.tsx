import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import type { LibraryBodyWorkspace1RegionDefinition } from '../LibraryBodyContract.ts';

// UI — the action band holds workspace actions; it stays empty until a feature owns one.
const action: LibraryBodyWorkspace1RegionDefinition = {
  region: 'action',
  render: ({ config }) => (
    <Box
      data-workspace-region="action"
      sx={{
        ...configuredSx(config.parts.action),
        width: `${config.parts.action.size.width}%`,
        height: `${config.parts.action.size.height}%`,
        flexShrink: 0,
      }}
    />
  ),
};
export const workspaceRegion = action;
