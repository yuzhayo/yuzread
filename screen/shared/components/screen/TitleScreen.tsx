import { useLayoutEffect, useRef } from 'react';
import type { ComponentType } from 'react';
import { boundsStyle } from '@logic/Appearance.ts';
import { boundsOverlap, isId, isObject, validBounds } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';

interface TitleSection {
  id: string;
  bounds: Bounds;
  background: string;
}
export interface TitleScreenConfig {
  label: string;
  sections: TitleSection[];
}
interface SectionModule {
  sectionId: string;
  default: ComponentType;
}

// CHILD REGISTRATION — section files supply their own identities and contents.
export function discoverTitleSections(modules: Record<string, SectionModule>) {
  const sections = new Map<string, ComponentType>();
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
    if (
      !isObject(item) ||
      !isId(item.id) ||
      seen.has(item.id) ||
      (registered && !registered.has(item.id)) ||
      typeof item.background !== 'string' ||
      !/^#[0-9a-f]{6}$/i.test(item.background)
    )
      return false;
    const bounds = item.bounds;
    if (!validBounds(bounds) || placed.some((other) => boundsOverlap(bounds, other))) return false;
    seen.add(item.id);
    placed.push(bounds);
  }
  return !registered || registered.size === seen.size;
}

// UI — the host owns navigation; this screen places section contents in its own rectangle.
export default function TitleScreen({ config }: { config: TitleScreenConfig }) {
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
      {config.sections.map(({ id, bounds, background }) => {
        const Content = sections?.get(id);
        if (!Content) throw new Error(`Missing title section: ${id}`);
        return (
          <div
            key={id}
            data-title-section={id}
            style={{ position: 'absolute', ...boundsStyle(bounds), backgroundColor: background }}
          >
            <Content />
          </div>
        );
      })}
    </section>
  );
}
