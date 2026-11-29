import { Component, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import { boundsStyle, configuredSx } from '../logic/Appearance.ts';
import type {
  AcceptedNode,
  InspectionSettings,
  LayoutPlan,
  ResolvedConfig,
} from '../logic/ConfigValidation.ts';
import type { Diagnostics } from '../logic/Diagnostics.ts';
import type { BoundArea, IssueReport } from '../logic/AreaDiscovery.ts';
import ConfiguredRow from './ConfiguredRow.tsx';
import LayoutInspector from './LayoutInspector.tsx';

// LOGIC — shared frame/slot mechanics only, no feature imports or action selection.
class ChildBoundary extends Component<
  { node: ResolvedConfig; report: IssueReport; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    const node = this.props.node;
    this.props.report({
      code: 'COMPONENT_RENDER_FAILED',
      componentId: node.componentId,
      instanceId: node.id,
      parentId: node.parentId,
      filePath: node.filePath,
      configPath: node.configPath,
      expected: 'renderable child',
      actual: error.message,
    });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
export function AreaChildren<P>({
  nodes,
  ports,
  report,
}: {
  nodes: AcceptedNode<P>[];
  ports: P;
  report: IssueReport;
}) {
  return (
    <>
      {nodes.map((node) => (
        <div
          className="shell-slot"
          key={node.config.id}
          data-instance={node.config.id}
          data-component={node.config.componentId}
          data-parent={node.config.parentId}
          data-source={node.config.filePath}
          data-drag-region={node.config.interaction?.dragRegion ?? 'no-drag'}
          style={{
            ...boundsStyle(node.config.bounds),
            pointerEvents: node.config.interaction?.pointerEvents ?? 'auto',
          }}
        >
          <ChildBoundary node={node.config} report={report}>
            {node.kind === 'child' ? (
              node.render(ports)
            ) : (
              <ConfiguredRow
                config={node.config}
                renderPart={(name) => {
                  const child = node.children.find((c) => c.config.id === name);
                  return child ? (
                    <ChildBoundary node={child.config} report={report}>
                      {child.render(ports)}
                    </ChildBoundary>
                  ) : null;
                }}
              />
            )}
          </ChildBoundary>
        </div>
      ))}
    </>
  );
}
class AreaBoundary extends Component<
  { id: string; diagnostics: Diagnostics; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    this.props.diagnostics.report({
      code: 'AREA_RENDER_FAILED',
      instanceId: this.props.id,
      expected: 'renderable area',
      actual: error.message,
    });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
const idleSubscription = () => () => {};
function AreaFrame({
  area,
  hoveredSections,
  inspect,
  diagnostics,
}: {
  area: BoundArea;
  hoveredSections: readonly string[];
  inspect: InspectionSettings | null;
  diagnostics: Diagnostics;
}) {
  const section = area.config;
  const bounds = useSyncExternalStore(
    area.layout?.subscribe ?? idleSubscription,
    area.layout?.getSnapshot ?? (() => section.bounds),
  );
  const revealed = Boolean(section.hoverVisual && hoveredSections.includes(section.id));
  const presentation = revealed && section.hoverVisual ? { visual: section.hoverVisual } : section;
  const duration = section.visual.geometry.transitionMs;
  return (
    <Box
      component="section"
      id={section.id}
      aria-label={section.label}
      className={`shell-section${section.draggable ? ' shell-drag' : ''}`}
      data-overlay={section.overlay}
      data-layer={section.zIndex}
      sx={{
        ...boundsStyle(bounds),
        ...configuredSx(presentation),
        ...(section.revealEdgeHeight !== undefined && !revealed ? { display: 'none' } : {}),
        zIndex: section.zIndex,
        ...(area.layout
          ? {
              transition: `left ${duration}ms ease-out, top ${duration}ms ease-out, width ${duration}ms ease-out, height ${duration}ms ease-out`,
              '@media (prefers-reduced-motion: reduce)': { transition: 'none' },
            }
          : {}),
      }}
    >
      {inspect && <LayoutInspector node={section} settings={inspect} />}
      <AreaBoundary id={section.id} diagnostics={diagnostics}>
        <Box
          className="fill"
          sx={{
            visibility: section.hoverPreset !== undefined && !revealed ? 'hidden' : 'visible',
          }}
        >
          {area.render()}
        </Box>
      </AreaBoundary>
    </Box>
  );
}
// UI — a flow pane owns its own stretch rule inside the shared row, not an x/width pair.
function AreaPane({
  area,
  hoveredSections,
  diagnostics,
}: {
  area: BoundArea;
  hoveredSections: readonly string[];
  diagnostics: Diagnostics;
}) {
  const flow = area.flow;
  const section = area.config;
  const basis = useSyncExternalStore(
    flow?.subscribe ?? idleSubscription,
    flow?.getBasis ?? (() => 0),
  );
  if (!flow) return null;
  const revealed = Boolean(section.hoverVisual && hoveredSections.includes(section.id));
  const presentation = revealed && section.hoverVisual ? { visual: section.hoverVisual } : section;
  const fill = flow.grow === 1;
  return (
    <Box
      component="section"
      id={section.id}
      aria-label={section.label}
      className={`shell-through${section.draggable ? ' shell-drag' : ''}`}
      data-overlay={section.overlay}
      data-layer={section.zIndex}
      data-pane={fill ? 'fill' : 'fixed'}
      sx={{
        ...configuredSx(presentation),
        position: 'relative',
        flexGrow: fill ? 1 : 0,
        flexShrink: 0,
        flexBasis: fill ? 0 : basis,
        minWidth: fill ? 0 : basis,
        minHeight: 0,
        height: '100%',
        zIndex: section.zIndex,
      }}
    >
      <AreaBoundary id={section.id} diagnostics={diagnostics}>
        <Box
          className="fill"
          sx={{
            visibility: section.hoverPreset !== undefined && !revealed ? 'hidden' : 'visible',
          }}
        >
          {area.render()}
        </Box>
      </AreaBoundary>
    </Box>
  );
}
// UI — one row per declared flow band; members are ordered by their own declaration.
function AreaRow({
  name,
  areas,
  hoveredSections,
  diagnostics,
}: {
  name: string;
  areas: BoundArea[];
  hoveredSections: readonly string[];
  diagnostics: Diagnostics;
}) {
  const band = areas[0]?.config.bounds;
  if (!band) return null;
  return (
    <Box
      component="div"
      data-flow-row={name}
      sx={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: `${band.y}%`,
        height: `${band.height}%`,
        display: 'flex',
        flexDirection: 'row',
        alignItems: 'stretch',
        minWidth: 0,
        minHeight: 0,
      }}
    >
      {[...areas]
        .sort((a, b) => (a.flow?.order ?? 0) - (b.flow?.order ?? 0))
        .map((area) => (
          <AreaPane
            key={area.config.id}
            area={area}
            hoveredSections={hoveredSections}
            diagnostics={diagnostics}
          />
        ))}
    </Box>
  );
}
// UI — generic screen frame; lower layers mount first, preserving native drag regions.
export default function AreaLayout({
  plan,
  hoveredSections,
  inspection,
  generation,
  diagnostics,
}: {
  plan: LayoutPlan;
  hoveredSections: readonly string[];
  inspection: boolean;
  generation: number;
  diagnostics: Diagnostics;
}) {
  const inspect = inspection ? plan.development : null;
  const rows = new Map<string, BoundArea[]>();
  for (const area of plan.areas)
    if (area.flow) rows.set(area.flow.row, [...(rows.get(area.flow.row) ?? []), area]);
  const mounted = new Set<string>();
  return (
    <main
      className="shell-root"
      data-ready="true"
      style={{ backgroundColor: plan.window?.background }}
    >
      {[...plan.areas]
        .sort((a, b) => a.config.zIndex - b.config.zIndex)
        .map((area) => {
          if (!area.flow)
            return (
              <AreaFrame
                key={`${area.config.id}-${generation}`}
                area={area}
                hoveredSections={hoveredSections}
                inspect={inspect}
                diagnostics={diagnostics}
              />
            );
          if (mounted.has(area.flow.row)) return null;
          mounted.add(area.flow.row);
          return (
            <AreaRow
              key={`row-${area.flow.row}-${generation}`}
              name={area.flow.row}
              areas={rows.get(area.flow.row) ?? []}
              hoveredSections={hoveredSections}
              diagnostics={diagnostics}
            />
          );
        })}
    </main>
  );
}
