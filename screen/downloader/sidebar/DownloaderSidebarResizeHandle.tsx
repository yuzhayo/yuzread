import { useRef, useState } from 'react';
import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import { hasStatePort } from '@logic/ParentConnections.ts';
import type { StatePort } from '@logic/ParentConnections.ts';
import type { DownloaderSidebarResizeHandleInput } from './DownloaderSidebarContract.ts';
import { finite, isId, isObject } from '@logic/VisualConfig.ts';
import type { SidebarLimits } from '@logic/SidebarSizePorts.ts';

// CONFIG AND CONTRACT — the divider only relays a width; the sidebar owns the value.
interface HandleConfig extends ResolvedConfig {
  parts: Record<'separator', ResolvedPart>;
  sidebar: SidebarLimits;
}
function validate(config: ResolvedConfig, report: ConfigReport): config is HandleConfig {
  const sidebar = config.sidebar;
  const valid =
    hasParts(config, ['separator']) &&
    isObject(sidebar) &&
    Object.keys(sidebar).length === 4 &&
    isId(sidebar.port) &&
    finite(sidebar.initial, 96, 2000) &&
    finite(sidebar.min, 96, 2000) &&
    finite(sidebar.max, 96, 2000) &&
    sidebar.min <= sidebar.initial &&
    sidebar.initial <= sidebar.max;
  if (!valid)
    report('parts', 'separator visual and sidebar width limits', {
      parts: config.parts,
      sidebar,
    });
  return valid;
}
const accepts = (
  value: unknown,
): value is {
  sidebarWidth: StatePort<number>;
  layoutMode: StatePort<string | null>;
} =>
  hasStatePort(value, 'sidebarWidth', 'ui.sidebar.width') &&
  hasStatePort(value, 'layoutMode', 'ui.layout.mode');
export const child = defineChild(
  'DownloaderSidebar',
  DownloaderSidebarResizeHandle,
  validate,
  {
    componentId: 'downloader.sidebarHandle',
    configKeys: ['sidebar'],
    partKeys: ['separator'],
  },
  accepts,
  (ports, report): DownloaderSidebarResizeHandleInput => ({
    collapsed: () => ports.layoutMode.getSnapshot() === 'collapsed',
    width: () => ports.sidebarWidth.getSnapshot(),
    publishWidth: ports.sidebarWidth.publish,
    report,
  }),
);

// UI AND LOCAL EVENTS — pointer capture keeps the drag alive outside the thin strip.
export default function DownloaderSidebarResizeHandle({
  config,
  input,
}: ChildProps<HandleConfig, DownloaderSidebarResizeHandleInput>) {
  const [dragging, setDragging] = useState(false);
  const origin = useRef<{ x: number; width: number } | null>(null);
  const limits = config.sidebar;
  const apply = (value: number) => {
    const next = Math.round(Math.min(limits.max, Math.max(limits.min, value)));
    input.publishWidth(next);
  };
  return (
    <Box
      component="div"
      role="separator"
      aria-label={config.label}
      aria-orientation="vertical"
      aria-valuemin={limits.min}
      aria-valuemax={limits.max}
      aria-valuenow={input.width()}
      data-resizing={dragging}
      tabIndex={0}
      sx={{
        ...configuredSx(config),
        width: '100%',
        height: '100%',
        cursor: 'col-resize',
        touchAction: 'none',
        userSelect: 'none',
        WebkitAppRegion: 'no-drag',
        outlineStyle: dragging ? 'solid' : undefined,
        '&:focus-visible': { outlineStyle: 'solid' },
        '&:is(:hover, :focus-visible, [data-resizing="true"]) > [aria-hidden]': { opacity: 1 },
      }}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        origin.current = { x: event.clientX, width: input.width() };
        setDragging(true);
      }}
      onPointerMove={(event) => {
        const start = origin.current;
        if (!start) return;
        apply(start.width + (event.clientX - start.x));
      }}
      onPointerUp={(event) => {
        if (!origin.current) return;
        origin.current = null;
        setDragging(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => {
        origin.current = null;
        setDragging(false);
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 32 : 8;
        const moves: Record<string, number> = {
          ArrowLeft: input.width() - step,
          ArrowRight: input.width() + step,
          Home: limits.min,
          End: limits.max,
        };
        const next = moves[event.key];
        if (next === undefined) return;
        event.preventDefault();
        apply(next);
      }}
    >
      <Box
        aria-hidden="true"
        sx={{
          ...configuredSx(config.parts.separator),
          width: `${config.parts.separator.size.width}%`,
          height: `${config.parts.separator.size.height}%`,
          pointerEvents: 'none',
        }}
      />
    </Box>
  );
}
