import type { ConfigReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import { isId, isObject } from '@logic/VisualConfig.ts';
import { isSettingScreenSectionCardConfig } from '@ui/SettingScreenSectionCard.tsx';
import type { SettingScreenSectionCardConfig } from '@ui/SettingScreenSectionCard.tsx';
import type {
  LibrarySettingsBody,
  LibrarySettingsSectionDefinition,
} from '../LibraryBodyContract.ts';

export interface BoundLibrarySettingsSection {
  card: SettingScreenSectionCardConfig;
  render: LibrarySettingsBody;
  lazy: boolean;
}
function isDefinition(v: unknown): v is LibrarySettingsSectionDefinition {
  return (
    isObject(v) &&
    isId(v.componentId) &&
    typeof v.bind === 'function' &&
    Array.isArray(v.partKeys) &&
    v.partKeys.every(isId) &&
    new Set(v.partKeys).size === v.partKeys.length &&
    (v.lazy === undefined || typeof v.lazy === 'boolean')
  );
}
export function discoverLibrarySettingsSections(modules: Record<string, unknown>) {
  const definitions = new Map<string, LibrarySettingsSectionDefinition>();
  for (const [path, module] of Object.entries(modules)) {
    if (!isObject(module) || !('settingSection' in module)) continue;
    const section = module.settingSection;
    if (!isDefinition(section)) throw new Error(`Invalid Library settings section: ${path}`);
    if (definitions.has(section.componentId))
      throw new Error(`Duplicate Library settings component: ${section.componentId}`);
    definitions.set(section.componentId, section);
  }
  return definitions;
}
export function bindLibrarySettingsSections(
  host: ResolvedConfig,
  definitions: ReadonlyMap<string, LibrarySettingsSectionDefinition>,
  report: ConfigReport,
): BoundLibrarySettingsSection[] | null {
  if (!Array.isArray(host.sections)) {
    report('sections', 'ordered Library settings sections', host.sections);
    return null;
  }
  const seen = new Set<string>(),
    bound: BoundLibrarySettingsSection[] = [];
  for (const [index, entry] of host.sections.entries()) {
    const key = `sections[${index}]`;
    if (
      !isObject(entry) ||
      !isSettingScreenSectionCardConfig(entry) ||
      !isId(entry.componentId) ||
      seen.has(entry.id) ||
      Object.keys(entry).some(
        (k) => !['id', 'componentId', 'label', 'expanded', 'options'].includes(k),
      )
    ) {
      report(key, 'unique section ID, component ID and card declaration', entry);
      return null;
    }
    const definition = definitions.get(entry.componentId);
    if (!definition) {
      report(`${key}.componentId`, 'discovered Library settings component', entry.componentId);
      return null;
    }
    const parts: Record<string, ResolvedPart> = {};
    for (const name of definition.partKeys) {
      const part = host.parts[name];
      if (!part) {
        report(`${key}.parts.${name}`, `configured part for ${entry.componentId}`, name);
        return null;
      }
      parts[name] = part;
    }
    const render = definition.bind(entry.options, { parts });
    if (typeof render !== 'function') {
      report(`${key}.options`, `valid options for ${entry.componentId}`, entry.options);
      return null;
    }
    seen.add(entry.id);
    bound.push({ card: entry, render, lazy: definition.lazy === true });
  }
  return bound;
}
