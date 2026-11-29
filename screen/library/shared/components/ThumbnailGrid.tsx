import Thumbnail from '@ui/Thumbnail.tsx';
import type { TitleScreenItem } from '@ui/screen/TitleScreen.tsx';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { GridSnapshot, GridPreview } from './ThumbnailGridContract.ts';

interface BrowseTitles {
  titles: readonly TitleScreenItem[];
  selectedId: string | null;
  select(id: string): void;
  label: string;
  openTitle(titleId: string): void;
}
type GridContents =
  | { browse: BrowseTitles; previewLabel?: never; preview?: never }
  | { previewLabel: string; preview: GridPreview; browse?: never };

// The preview's viewBox scales the entire browse plane, including its empty space and borders.
export default function ThumbnailGrid({
  grid,
  part,
  background,
  browse,
  previewLabel,
  preview,
}: {
  grid: GridSnapshot;
  part: ResolvedPart;
  background: string;
} & GridContents) {
  const { columns, rows, spacingPx, coverWidth, coverHeight, width, height } = grid;
  const capacity = columns * rows;
  const covers = browse
    ? browse.titles.slice(0, capacity)
    : Array.from<undefined>({ length: Math.min(capacity, preview.count) });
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
      {covers.map((title, index) => (
        <div
          key={title?.id ?? index}
          data-title-id={title?.id}
          style={{
            position: 'absolute',
            containerType: 'size',
            width: coverWidth,
            height: coverHeight,
            left: spacingPx + (index % columns) * (coverWidth + spacingPx),
            top: spacingPx + Math.floor(index / columns) * (coverHeight + spacingPx),
          }}
        >
          {title && browse ? (
            <Thumbnail
              part={part}
              fit="contain"
              selected={browse.selectedId === title.id}
              onSelect={() => browse.select(title.id)}
              action={{
                label: `${browse.label}: ${title.name ?? index + 1}`,
                activate: () => browse.openTitle(title.id),
              }}
            />
          ) : (
            <Thumbnail part={part} fit="contain" selected={preview?.selectedIndex === index} />
          )}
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
