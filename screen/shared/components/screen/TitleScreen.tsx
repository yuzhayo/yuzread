import { useLayoutEffect, useRef } from 'react';
import type { ComponentType, CSSProperties } from 'react';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { boundsStyle } from '@logic/Appearance.ts';
import { boundsOverlap, finite, isId, isObject, validBounds } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';

interface TitleSection {
  id: string;
  background: string;
  insetPercent?: number;
}
export interface TitleSectionProps {
  insetPercent: number;
  thumbnail: ResolvedPart | undefined;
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

export function isTitleScreenConfig(
  value: unknown,
  registered = sections,
): value is TitleScreenConfig {
  if (
    !isObject(value) ||
    typeof value.label !== 'string' ||
    !value.label.trim() ||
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
  { id, background, insetPercent = 0 }: TitleSection,
  style: CSSProperties,
  thumbnail: ResolvedPart | undefined,
) {
  const Content = sections?.get(id);
  if (!Content) throw new Error(`Missing title section: ${id}`);
  return (
    <div
      key={id}
      data-title-section={id}
      style={{ position: 'relative', ...style, backgroundColor: background }}
    >
      <Content insetPercent={insetPercent} thumbnail={thumbnail} />
    </div>
  );
}

function renderStack(
  { top, remainder }: TitleStack,
  style: CSSProperties,
  thumbnail: ResolvedPart | undefined,
) {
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
          width: '100%',
          aspectRatio: top.aspectRatio,
          flex: 'none',
          minHeight: 0,
          overflow: 'hidden',
        },
        thumbnail,
      )}
      {renderSection(remainder, { flex: '1 0 0px', minHeight: 0, overflow: 'hidden' }, thumbnail)}
    </div>
  );
}

// UI — the host owns navigation; this screen places section contents in its own rectangle.
export default function TitleScreen({
  config,
  thumbnail,
}: {
  config: TitleScreenConfig;
  thumbnail?: ResolvedPart;
}) {
  const surface = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    surface.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section
      ref={surface}
      tabIndex={-1}
      aria-label={config.label}
      className="fill"
      style={{ position: 'relative' }}
    >
      {config.sections.map((placement) => {
        const position: CSSProperties = { position: 'absolute', ...boundsStyle(placement.bounds) };
        if (!('stack' in placement)) return renderSection(placement, position, thumbnail);
        const { stack, columnSplit } = placement;
        if (!columnSplit) return renderStack(stack, position, thumbnail);
        // Leave room below the cover even when the window is wide and short.
        const heightLimit = `calc(${100 - columnSplit.minRemainderPercent}cqh * ${stack.top.aspectRatio})`;
        const width = `min(${columnSplit.maxWidthPercent}%, ${heightLimit})`;
        return (
          <div key={stack.top.id} style={{ ...position, display: 'flex', containerType: 'size' }}>
            {renderStack(
              stack,
              { width, maxWidth: columnSplit.preferredWidthPx, flex: 'none' },
              thumbnail,
            )}
            {renderSection(columnSplit.fill, { flex: 1, minWidth: 0 }, thumbnail)}
          </div>
        );
      })}
    </section>
  );
}
