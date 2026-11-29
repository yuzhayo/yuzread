import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import Box from '@mui/material/Box';

// Keep native wheel, touch, keyboard and range dragging inside the same scroll region.
export default function SortableTableScrollbar({
  viewport,
  viewportId,
  label,
}: {
  viewport: RefObject<HTMLDivElement | null>;
  viewportId: string;
  label: string;
}) {
  const control = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const view = viewport.current,
      range = control.current;
    const table = view?.querySelector('table');
    const header = table?.tHead;
    if (!view || !range || !table || !header) return;
    let idle: number | undefined;
    const syncValue = () => {
      range.value = String(view.scrollTop);
      range.setAttribute('aria-valuenow', range.value);
    };
    const reveal = () => {
      range.dataset.visible = 'true';
      window.clearTimeout(idle);
      idle = window.setTimeout(() => delete range.dataset.visible, 700);
    };
    const scrolled = () => {
      syncValue();
      reveal();
    };
    const measure = () => {
      const headerHeight = header.getBoundingClientRect().height;
      const track = Math.max(0, view.clientHeight - headerHeight);
      const max = Math.max(0, view.scrollHeight - view.clientHeight);
      range.hidden = !max || !track;
      range.max = String(max);
      range.setAttribute('aria-valuemax', range.max);
      range.style.top = `${headerHeight}px`;
      range.style.height = `${track}px`;
      const thumb = Math.min(track, Math.max(20, (track * track) / Math.max(1, track + max)));
      range.style.setProperty('--table-thumb-height', `${thumb}px`);
      syncValue();
    };
    const resize = new ResizeObserver(measure);
    for (const element of [view, table, header]) resize.observe(element);
    measure();
    view.addEventListener('scroll', scrolled, { passive: true });
    range.addEventListener('pointerenter', reveal);
    return () => {
      resize.disconnect();
      window.clearTimeout(idle);
      view.removeEventListener('scroll', scrolled);
      range.removeEventListener('pointerenter', reveal);
    };
  }, [viewport]);

  return (
    <div style={{ position: 'sticky', top: 0, height: 0, zIndex: 2, pointerEvents: 'none' }}>
      <Box
        component="input"
        ref={control}
        type="range"
        role="scrollbar"
        hidden
        min={0}
        defaultValue={0}
        aria-label={label}
        aria-controls={viewportId}
        aria-orientation="vertical"
        aria-valuemin={0}
        aria-valuenow={0}
        onInput={(event) => {
          if (viewport.current) viewport.current.scrollTop = event.currentTarget.valueAsNumber;
        }}
        sx={{
          position: 'absolute',
          right: 0,
          width: '10px',
          margin: 0,
          padding: 0,
          border: 0,
          appearance: 'none',
          background: 'transparent',
          color: 'inherit',
          writingMode: 'vertical-lr',
          direction: 'ltr',
          touchAction: 'none',
          pointerEvents: 'auto',
          opacity: 0,
          transition: 'opacity 150ms',
          '&[data-visible="true"], &:active, &:focus-visible': { opacity: 0.8 },
          '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
          '&::-webkit-slider-runnable-track': {
            width: '100%',
            height: '100%',
            background: 'transparent',
          },
          '&::-webkit-slider-thumb': {
            WebkitAppearance: 'none',
            width: '6px',
            height: 'var(--table-thumb-height)',
            borderRadius: '99px',
            background: 'currentColor',
          },
        }}
      />
    </div>
  );
}
