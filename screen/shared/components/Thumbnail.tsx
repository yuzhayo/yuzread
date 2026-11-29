import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import type { ResolvedPart } from '../logic/ConfigValidation.ts';

// UI — keep the declared shape, either within the part's size caps or fitted to its container.
export default function Thumbnail({
  part,
  action,
  fit = 'configured',
}: {
  part: ResolvedPart;
  action?: { label: string; activate(): void };
  fit?: 'configured' | 'contain';
}) {
  const { width, height } = part.size,
    shape = width / height;
  const maxWidth = fit === 'contain' ? 100 : width;
  const maxHeight = fit === 'contain' ? 100 : height;
  const sx = {
    ...configuredSx(part),
    width: `min(${maxWidth}cqw, ${maxHeight * shape}cqh)`,
    aspectRatio: `${width} / ${height}`,
    height: 'auto',
    flexShrink: 0,
  };
  return action ? (
    <Box
      component="button"
      type="button"
      data-thumbnail
      aria-label={action.label}
      onClick={action.activate}
      sx={{ ...sx, cursor: 'pointer' }}
    />
  ) : (
    <Box aria-hidden="true" data-thumbnail sx={sx} />
  );
}
