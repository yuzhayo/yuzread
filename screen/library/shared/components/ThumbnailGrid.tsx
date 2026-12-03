import Thumbnail from '@ui/Thumbnail.tsx';
import type { TitleScreenItem } from '@ui/screen/TitleScreen.tsx';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { GridSnapshot, GridPreview } from './ThumbnailGridContract.ts';
import { browseWindow, chapterCaption } from './ThumbnailGridContract.ts';
import { useRef, useLayoutEffect } from 'react';

interface BrowseTitles {
  titles: readonly TitleScreenItem[];
  selectedId: string | null;
  select(id: string): void;
  label: string;
  openTitle(titleId: string): void;
  images: ReadonlyMap<string, string>;
  pinned?: ReadonlySet<string>;
  chapterUnknown: string;
  scrollTop: number;
  setScrollTop(value: number): void;
}
type GridContents =
  | { browse: BrowseTitles; previewLabel?: never; preview?: never }
  | { previewLabel: string; preview: GridPreview; browse?: never };

// UI — the labels sit above the artwork but stay transparent and click-through.
const labelPlate = {
  display: 'block',
  maxWidth: '100%',
  padding: '0.3em 0.45em',
  borderRadius: '0.3em',
  backgroundColor: 'rgba(0, 0, 0, 0.55)',
  backdropFilter: 'blur(4px)',
  color: '#fff',
  textShadow: '0 1px 2px rgba(0, 0, 0, 0.9)',
  lineHeight: 1.25,
} as const;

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
  const { columns, spacingPx, coverWidth, coverHeight, width, height } = grid;
  const viewport = useRef<HTMLDivElement>(null);
  const window = browseWindow(
    grid,
    browse?.titles.length ?? preview?.count ?? 0,
    browse?.scrollTop ?? preview?.scrollTop ?? 0,
  );
  const first = browse ? Math.max(0, window.first - columns) : window.first,
    last = browse ? Math.min(browse.titles.length, window.end + columns) : window.end,
    covers = browse
      ? browse.titles.slice(first, last)
      : Array.from<undefined>({ length: Math.max(0, last - first) });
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
      data-first={window.first}
      data-scroll-top={window.top}
      style={{
        position: 'relative',
        width,
        height,
        backgroundColor: background,
        overflow: browse ? 'hidden' : 'clip',
        overflowY: browse ? 'auto' : 'clip',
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
            data-index={index}
            style={{
              position: 'absolute',
              containerType: 'size',
              width: coverWidth,
              height: coverHeight,
              left: spacingPx + (index % columns) * (coverWidth + spacingPx),
              top:
                spacingPx +
                Math.floor(index / columns) * (coverHeight + spacingPx) -
                (browse ? 0 : window.top),
            }}
          >
            {title && browse ? (
              <Thumbnail
                part={part}
                fit="contain"
                selected={browse.selectedId === title.id}
                image={browse.images.get(title.id)}
                imageFit="cover"
                onSelect={() => browse.select(title.id)}
                action={{
                  label: `${browse.label}: ${title.name ?? index + 1}${browse.pinned?.has(title.id) ? ' (pinned)' : ''}`,
                  activate: () => browse.openTitle(title.id),
                }}
              />
            ) : (
              <Thumbnail part={part} fit="contain" selected={preview?.selectedIndex === index} />
            )}
            {title && browse && !!title.name && (
              <span
                aria-hidden="true"
                data-thumbnail-title
                style={{
                  position: 'absolute',
                  left: '4%',
                  right: '4%',
                  bottom: '2%',
                  display: 'flex',
                  justifyContent: 'flex-start',
                  pointerEvents: 'none',
                }}
              >
                <span
                  style={{
                    ...labelPlate,
                    boxSizing: 'border-box',
                    width: '100%',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    overflowWrap: 'anywhere',
                    whiteSpace: 'normal',
                    textAlign: 'left',
                    fontSize: 'clamp(11px, 8.5cqw, 20px)',
                  }}
                >
                  {title.name ?? ''}
                </span>
              </span>
            )}
            {title && browse && (
              <span
                aria-hidden="true"
                data-thumbnail-chapter
                style={{
                  position: 'absolute',
                  top: '4%',
                  right: '4%',
                  display: 'flex',
                  pointerEvents: 'none',
                }}
              >
                <span
                  style={{
                    ...labelPlate,
                    whiteSpace: 'nowrap',
                    fontVariantNumeric: 'tabular-nums',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                    fontSize: 'clamp(14px, 9.5cqw, 24px)',
                  }}
                >
                  {chapterCaption(title.chapterCount, browse.chapterUnknown)}
                </span>
              </span>
            )}
            {title && browse?.pinned?.has(title.id) && (
              <span
                aria-hidden="true"
                data-history-pin
                style={{
                  position: 'absolute',
                  inset: 5,
                  border: '3px double var(--yr-browseCover-ring, currentColor)',
                  borderRadius: '3px',
                  pointerEvents: 'none',
                  boxShadow: '0 0 0 1px #222, inset 0 0 0 1px #222',
                }}
              />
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
