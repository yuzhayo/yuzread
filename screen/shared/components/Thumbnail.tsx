import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import type { ResolvedPart } from '../logic/ConfigValidation.ts';

// UI — keep the declared shape, either within the part's size caps or fitted to its container.
export default function Thumbnail({
  part,
  action,
  onSelect,
  selected,
  image,
  imageFit = 'contain',
  fit = 'configured',
}: {
  part: ResolvedPart;
  action?: { label: string; activate(): void };
  selected?: boolean;
  image?: string | undefined;
  imageFit?: 'contain' | 'cover';
  onSelect?(): void;
  fit?: 'configured' | 'contain';
}) {
  const { width, height } = part.size,
    shape = width / height;
  const maxWidth = fit === 'contain' ? 100 : width;
  const maxHeight = fit === 'contain' ? 100 : height;
  const sx = {
    ...configuredSx(part, selected ? 'active' : undefined),
    width: `min(${maxWidth}cqw, ${maxHeight * shape}cqh)`,
    aspectRatio: `${width} / ${height}`,
    height: 'auto',
    flexShrink: 0,
    position: 'relative' as const,
    overflow: 'hidden',
    padding: 0,
    // Paint the configured inset selection ring above the artwork, including color overrides.
    ...(image && selected
      ? {
          '&::after': {
            content: '""',
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            borderRadius: 'inherit',
            boxShadow: 'inherit',
          },
        }
      : {}),
  };
  const artwork = image ? (
    <img
      src={image}
      alt=""
      draggable={false}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: imageFit,
        pointerEvents: 'none',
      }}
    />
  ) : null;
  return action ? (
    <Box
      component="button"
      type="button"
      data-thumbnail
      aria-label={action.label}
      aria-pressed={selected}
      onClick={onSelect ?? action.activate}
      onDoubleClick={onSelect ? action.activate : undefined}
      onKeyDown={(event) => {
        if (onSelect && event.key === 'Enter') {
          event.preventDefault();
          if (!event.repeat) {
            action.activate();
          }
        }
      }}
      sx={{ ...sx, cursor: 'pointer' }}
    >
      {artwork}
    </Box>
  ) : (
    <Box aria-hidden="true" data-thumbnail data-selected={selected || undefined} sx={sx}>
      {artwork}
    </Box>
  );
}
