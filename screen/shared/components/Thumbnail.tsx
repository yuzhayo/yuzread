import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import type { ResolvedPart } from '../logic/ConfigValidation.ts';

// UI — reusable neutral placeholder. The declared part caps both directions: at most
// `width`% of the parent's width and `height`% of its height. The box always keeps the
// declared width:height shape, so the height cap converts into an equivalent width cap
// and the shape can never stretch with the window.
export default function Thumbnail({ part }: { part: ResolvedPart }) {
  const { width, height } = part.size,
    shape = width / height;
  return (
    <Box
      aria-hidden="true"
      data-thumbnail
      sx={{
        ...configuredSx(part),
        width: `min(${width}cqw, ${height * shape}cqh)`,
        aspectRatio: `${width} / ${height}`,
        height: 'auto',
        flexShrink: 0,
      }}
    />
  );
}
