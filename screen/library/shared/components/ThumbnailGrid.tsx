import Thumbnail from '@ui/Thumbnail.tsx';
import type { TitleScreenItem } from '@ui/screen/TitleScreen.tsx';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { GridSnapshot, GridPreview } from './ThumbnailGridContract.ts';
import { browseWindow } from './ThumbnailGridContract.ts';
import { useRef, useLayoutEffect } from 'react';

interface BrowseTitles {
  titles: readonly TitleScreenItem[];
  selectedId: string | null;
  select(id: string): void;
  label: string;
  openTitle(titleId: string): void;
  images: ReadonlyMap<string, string>;
  scrollTop: number;
  setScrollTop(value: number): void;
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
  const viewport = useRef<HTMLDivElement>(null);
  const window = browseWindow(grid, browse?.titles.length ?? 0, browse?.scrollTop ?? 0);
  const first = browse ? Math.max(0, window.first - columns) : 0;
  const covers = browse
    ? browse.titles.slice(first, window.end + columns)
    : Array.from<undefined>({ length: Math.min(capacity, preview.count) });
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el || !browse) return;
    if (Math.abs(el.scrollTop - window.top) > 0.5) el.scrollTop = window.top;
    if (window.top !== browse.scrollTop) browse.setScrollTop(window.top);
  }, [window.top, browse?.scrollTop]);
  const plane = (
    <div
      data-thumbnail-grid
      ref={viewport}
      onScroll={browse ? (e) => browse.setScrollTop(e.currentTarget.scrollTop) : undefined}
      data-columns={columns}
      data-rows={rows}
      style={{
        position: 'relative',
        width,
        height,
        backgroundColor: background,
        overflow: 'hidden',
        overflowY: browse ? 'auto' : 'hidden',
        scrollbarWidth: 'none',
        flexShrink: 0,
      }}
    >
      {browse && (
        <div aria-hidden="true" style={{ height: window.totalHeight, pointerEvents: 'none' }} />
      )}
      {covers.map((title, localIndex) => {
        const index = first + localIndex;
        return (
          <div
            key={title?.id ?? index}
            data-title-id={title?.id}
            style={{
              position: 'absolute',
              containerType: 'size',
              width: coverWidth,
              height: coverHeight,
              left: spacingPx + (index % columns) * (coverWidth + spacingPx),
              top:
                Math.floor(index / capacity) * height +
                spacingPx +
                Math.floor((index % capacity) / columns) * (coverHeight + spacingPx),
            }}
          >
            {title && browse ? (
              <Thumbnail
                part={part}
                fit="contain"
                selected={browse.selectedId === title.id}
                image={browse.images.get(title.id)}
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
        );
      })}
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
