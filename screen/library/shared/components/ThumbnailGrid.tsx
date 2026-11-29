import Thumbnail from '@ui/Thumbnail.tsx';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { GridSnapshot } from './ThumbnailGridContract.ts';

// The preview's viewBox scales the entire browse plane, including its empty space and borders.
export default function ThumbnailGrid({
  grid,
  part,
  background,
  action,
  previewLabel,
}: {
  grid: GridSnapshot;
  part: ResolvedPart;
  background: string;
  action?: { label: string; activate(): void };
  previewLabel?: string;
}) {
  const { columns, rows, spacingPx, coverWidth, coverHeight, width, height } = grid;
  const plane = (
    <div
      data-thumbnail-grid
      data-columns={columns}
      data-rows={rows}
      style={{
        position: 'relative',
        width,
        height,
        backgroundColor: background,
        overflow: 'hidden',
      }}
    >
      {Array.from({ length: columns * rows }, (_, index) => (
        <div
          key={index}
          style={{
            position: 'absolute',
            containerType: 'size',
            width: coverWidth,
            height: coverHeight,
            left: spacingPx + (index % columns) * (coverWidth + spacingPx),
            top: spacingPx + Math.floor(index / columns) * (coverHeight + spacingPx),
          }}
        >
          <Thumbnail
            part={part}
            fit="contain"
            {...(index === 0 && action && !previewLabel ? { action } : {})}
          />
        </div>
      ))}
    </div>
  );
  return previewLabel ? (
    <svg role="img" aria-label={previewLabel} className="fill" viewBox={`0 0 ${width} ${height}`}>
      <foreignObject width={width} height={height} aria-hidden="true">
        {plane}
      </foreignObject>
    </svg>
  ) : (
    plane
  );
}
