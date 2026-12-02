import { useLayoutEffect, useRef } from 'react';
import type { ComponentType, CSSProperties, ReactNode } from 'react';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { boundsStyle } from '@logic/Appearance.ts';
import { boundsOverlap, finite, isId, isObject, validBounds } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';
import { isSortableTableConfig } from '../SortableTable.tsx';
import type { SortableTableConfig, TableRowActions } from '../SortableTable.tsx';

type TitleButton = string | null | { id: string; label: string };
interface TitleSection {
  id: string;
  background: string;
  insetPercent?: number;
  table?: SortableTableConfig;
  backLabel?: string;
  details?: { title: string; buttons: TitleButton[]; gapPx: number };
}
export interface TitleScreenItem {
  readonly id: string;
  readonly name?: string;
  /** Readable chapters the last scan found; absent until the catalog is scanned. */
  readonly chapterCount?: number;
}
export const displayTitleName = (title: TitleScreenItem, placeholder: string) =>
  title.name ?? placeholder;
export function titlePlaceholder(config: TitleScreenConfig) {
  for (const placement of config.sections) {
    const members =
      'stack' in placement
        ? [placement.stack.top, placement.stack.remainder, placement.columnSplit?.fill]
        : [placement];
    for (const section of members) if (section?.details) return section.details.title;
  }
  return '';
}
interface TitleScreenContent {
  title: TitleScreenItem;
  image?: string | undefined;
  tableActions?: TableRowActions | undefined;
  tableStatus?: string | undefined;
  thumbnail?: ResolvedPart;
  onClose?: () => void;
  headingPart?: ResolvedPart;
  renderButton?(label: string | null, actionId?: string): ReactNode;
}
export interface TitleSectionProps extends TitleScreenContent {
  section: TitleSection;
  displayName: string;
}
interface TitleStack {
  top: TitleSection & { aspectRatio: number };
  remainder: TitleSection;
}
interface ColumnSplit {
  preferredWidthPx?: number;
  maxWidthPercent: number;
  minRemainderPercent: number;
  fill: TitleSection;
}
type TitlePlacement = { bounds: Bounds } & (
  TitleSection | { stack: TitleStack; columnSplit?: ColumnSplit }
);
export interface TitleScreenConfig {
  label: string;
  spacingPx?: number;
  sections: TitlePlacement[];
}
interface SectionModule {
  sectionId: string;
  default: ComponentType<TitleSectionProps>;
}

// CHILD REGISTRATION — section files supply their own identities and contents.
export function discoverTitleSections(modules: Record<string, SectionModule>) {
  const sections = new Map<string, ComponentType<TitleSectionProps>>();
  for (const { sectionId, default: Content } of Object.values(modules)) {
    if (!isId(sectionId) || typeof Content !== 'function')
      throw new Error('Invalid title section module');
    if (sections.has(sectionId)) throw new Error(`Duplicate title section: ${sectionId}`);
    sections.set(sectionId, Content);
  }
  return sections;
}
const sections = import.meta.env
  ? discoverTitleSections(
      import.meta.glob<SectionModule>('./title-screen/TitleScreenSection*.tsx', { eager: true }),
    )
  : undefined;

const hasText = (value: unknown): value is string =>
  typeof value === 'string' && Boolean(value.trim());
function validDetails(value: unknown): boolean {
  const ids = new Set<string>();
  return (
    isObject(value) &&
    hasText(value.title) &&
    finite(value.gapPx, 0, 24) &&
    Array.isArray(value.buttons) &&
    value.buttons.length === 4 &&
    value.buttons.every((button: unknown) => {
      if (button === null || hasText(button)) return true;
      if (!isObject(button) || !isId(button.id) || !hasText(button.label) || ids.has(button.id))
        return false;
      ids.add(button.id);
      return true;
    })
  );
}

export function isTitleScreenConfig(
  value: unknown,
  registered = sections,
): value is TitleScreenConfig {
  if (
    !isObject(value) ||
    typeof value.label !== 'string' ||
    !value.label.trim() ||
    (value.spacingPx !== undefined && !finite(value.spacingPx, 0, 64)) ||
    !Array.isArray(value.sections) ||
    !value.sections.length
  )
    return false;
  const seen = new Set<string>();
  const placed: Bounds[] = [];
  for (const item of value.sections) {
    if (!isObject(item)) return false;
    const bounds = item.bounds;
    if (!validBounds(bounds) || placed.some((other) => boundsOverlap(bounds, other))) return false;
    placed.push(bounds);
    let members: unknown[] = [item];
    if ('stack' in item) {
      const stack = item.stack;
      if ('id' in item || !isObject(stack) || !isObject(stack.top)) return false;
      const ratio = stack.top.aspectRatio;
      if (typeof ratio !== 'number' || !Number.isFinite(ratio) || ratio <= 0) return false;
      members = [stack.top, stack.remainder];
      if (item.columnSplit !== undefined) {
        const split = item.columnSplit;
        if (
          !isObject(split) ||
          (split.preferredWidthPx !== undefined &&
            !finite(split.preferredWidthPx, 1, Number.MAX_SAFE_INTEGER)) ||
          !finite(split.maxWidthPercent, 0.01, 99.99) ||
          !finite(split.minRemainderPercent, 0.01, 99.99)
        )
          return false;
        members.push(split.fill);
      }
    } else if (item.columnSplit !== undefined) {
      return false;
    }
    for (const member of members) {
      if (
        !isObject(member) ||
        !isId(member.id) ||
        seen.has(member.id) ||
        (registered && !registered.has(member.id)) ||
        (member.backLabel !== undefined && !hasText(member.backLabel)) ||
        (member.details !== undefined && !validDetails(member.details)) ||
        (member.table !== undefined && !isSortableTableConfig(member.table)) ||
        (member.insetPercent !== undefined &&
          (!finite(member.insetPercent, 0, 50) || member.insetPercent === 50)) ||
        typeof member.background !== 'string' ||
        !/^#[0-9a-f]{6}$/i.test(member.background)
      )
        return false;
      seen.add(member.id);
    }
  }
  return !registered || registered.size === seen.size;
}

function renderSection(
  section: TitleSection,
  style: CSSProperties,
  content: TitleScreenContent,
  padding: string | number,
) {
  const { id, background } = section;
  const Content = sections?.get(id);
  if (!Content) throw new Error(`Missing title section: ${id}`);
  return (
    <div
      key={id}
      data-title-section={id}
      style={{
        ...style,
        padding,
        display: 'grid',
        gridTemplate: 'minmax(0, 1fr) / minmax(0, 1fr)',
        backgroundColor: background,
      }}
    >
      <div data-title-content={id} style={{ position: 'relative', minWidth: 0, minHeight: 0 }}>
        <Content
          section={section}
          displayName={displayTitleName(content.title, section.details?.title ?? '')}
          {...content}
        />
      </div>
    </div>
  );
}

function renderStack(
  { top, remainder }: TitleStack,
  style: CSSProperties,
  content: TitleScreenContent,
  spacing: number,
  right: number,
) {
  const half = spacing / 2;
  return (
    <div
      key={top.id}
      style={{
        ...style,
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        scrollbarWidth: 'none',
      }}
    >
      {renderSection(
        top,
        {
          // The visible cover keeps the aspect ratio; the fixed edge space is outside it.
          boxSizing: 'content-box',
          width: `calc(100% - ${spacing + right}px)`,
          aspectRatio: top.aspectRatio,
          flex: 'none',
          minHeight: 0,
          overflow: 'hidden',
        },
        content,
        `${spacing}px ${right}px ${half}px ${spacing}px`,
      )}
      {renderSection(
        remainder,
        { flex: '1 0 0px', minHeight: 0, overflow: 'hidden' },
        content,
        `${half}px ${right}px ${spacing}px ${spacing}px`,
      )}
    </div>
  );
}

// UI — the host owns navigation; this screen places section contents in its own rectangle.
export default function TitleScreen({
  config,
  ...content
}: { config: TitleScreenConfig } & TitleScreenContent) {
  const surface = useRef<HTMLElement>(null);
  const spacing = config.spacingPx ?? 0;
  useLayoutEffect(() => {
    surface.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section
      ref={surface}
      tabIndex={-1}
      aria-label={config.label}
      data-title-id={content.title.id}
      className="fill"
      style={{ position: 'relative' }}
    >
      {config.sections.map((placement) => {
        const position: CSSProperties = { position: 'absolute', ...boundsStyle(placement.bounds) };
        if (!('stack' in placement)) return renderSection(placement, position, content, spacing);
        const { stack, columnSplit } = placement;
        if (!columnSplit) return renderStack(stack, position, content, spacing, spacing);
        // The top-left child has one outside edge and one half-seam on each axis.
        const half = spacing / 2;
        const edgeSpace = spacing + half;
        const heightLimit = `calc((${100 - columnSplit.minRemainderPercent}cqh - ${edgeSpace}px) * ${stack.top.aspectRatio} + ${edgeSpace}px)`;
        const width = `min(${columnSplit.maxWidthPercent}%, ${heightLimit})`;
        return (
          <div key={stack.top.id} style={{ ...position, display: 'flex', containerType: 'size' }}>
            {renderStack(
              stack,
              { width, maxWidth: columnSplit.preferredWidthPx, flex: 'none' },
              content,
              spacing,
              half,
            )}
            {renderSection(
              columnSplit.fill,
              { flex: 1, minWidth: 0 },
              content,
              `${spacing}px ${spacing}px ${spacing}px ${half}px`,
            )}
          </div>
        );
      })}
    </section>
  );
}
