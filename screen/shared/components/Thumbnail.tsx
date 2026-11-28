import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import type { ResolvedPart } from '../logic/ConfigValidation.ts';

// UI — reusable neutral placeholder; content, data and behavior arrive with the owner.
export default function Thumbnail({ part }: { part: ResolvedPart }) {
  return (
    <Box
      aria-hidden="true"
      data-thumbnail
      sx={{
        ...configuredSx(part),
        width: `${part.size.width}%`,
        height: `${part.size.height}%`,
      }}
    />
  );
}
