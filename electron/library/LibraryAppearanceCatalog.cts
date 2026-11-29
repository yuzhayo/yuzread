import type { LibraryAppearanceRole } from '../../ShellHost.js';
import { isRecord } from '../WindowConfig.cjs';

// The file describes visual subjects. Resolve only scalar appearance leaves, following the
// same preset precedence as the screen; no selectors or user-provided config paths cross IPC.
const paths: Record<string, string> = {
  size: 'geometry.fontSize',
  text: 'colors.foreground',
  fill: 'colors.background',
  border: 'colors.border',
  hoverFill: 'states.hover.colors.background',
  hoverText: 'states.hover.colors.foreground',
  activeFill: 'states.active.colors.background',
  activeText: 'states.active.colors.foreground',
  focus: 'states.focusVisible.colors.outline',
  disabledText: 'states.disabled.colors.foreground',
  disabledFill: 'states.disabled.colors.background',
  ring: 'states.active.geometry.shadow',
  shadow: 'geometry.shadow',
  backdrop: 'backdrop',
  accent: 'accent',
  track: 'track',
  thumb: 'thumb',
};
function at(value: unknown, path: string): unknown {
  let current = value;
  for (const key of path.split('.')) {
    if (Array.isArray(current) && /^\d+$/.test(key)) current = current[Number(key)];
    else if (isRecord(current) && Object.hasOwn(current, key)) current = current[key];
    else return undefined;
  }
  return current;
}
function leaf(source: unknown, path: string, presets: Record<string, unknown>) {
  let node = source;
  const seen = new Set<string>();
  while (isRecord(node)) {
    const value = at(node, path);
    if (value !== undefined) return value;
    if (typeof node.preset !== 'string' || seen.has(node.preset)) break;
    seen.add(node.preset);
    node = presets[node.preset];
  }
  return undefined;
}
function color(value: unknown): string {
  if (value === 'transparent') return '#00000000';
  if (typeof value === 'string' && /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value))
    return (
      value.length <= 5 ? '#' + [...value.slice(1)].map((c) => c + c).join('') : value
    ).toLowerCase();
  throw new Error(`Invalid appearance color: ${String(value)}`);
}
export function libraryAppearanceCatalog(config: unknown): LibraryAppearanceRole[] {
  if (!isRecord(config) || !isRecord(config.presets) || !Array.isArray(config.areas))
    throw new Error('Missing Library visual configuration');
  const presets = config.presets,
    sources: Record<string, unknown> = { ...presets, window: config.window };
  for (const area of config.areas) {
    if (!isRecord(area) || !Array.isArray(area.children)) continue;
    for (const child of area.children)
      if (isRecord(child) && typeof child.id === 'string') sources[child.id] = child;
  }
  const definitions = at(sources, 'workspace3.appearanceRoles');
  if (!Array.isArray(definitions) || !definitions.length)
    throw new Error('Missing Library appearance roles');
  const seen = new Set<string>();
  return definitions.map((r: unknown) => {
    if (
      !isRecord(r) ||
      typeof r.id !== 'string' ||
      !/^[a-z][a-zA-Z0-9]*$/.test(r.id) ||
      seen.has(r.id) ||
      typeof r.label !== 'string' ||
      typeof r.area !== 'string' ||
      typeof r.sample !== 'string' ||
      typeof r.source !== 'string' ||
      !Array.isArray(r.fields) ||
      !r.fields.length
    )
      throw new Error('Invalid Library appearance role');
    seen.add(r.id);
    const base = at(sources, r.source),
      defaults: Record<string, string | number> = {};
    const maxSize = r.maxSize ?? 32;
    if (typeof maxSize !== 'number' || !Number.isInteger(maxSize) || maxSize < 10 || maxSize > 96)
      throw new Error(`Invalid size range: ${r.id}`);
    if (!isRecord(base)) throw new Error(`Missing visual source: ${r.source}`);
    for (const field of r.fields) {
      if (
        typeof field !== 'string' ||
        !Object.hasOwn(paths, field) ||
        Object.hasOwn(defaults, field)
      )
        throw new Error(`Invalid appearance field: ${r.id}`);
      const path = paths[field];
      if (!path) throw new Error('Missing appearance property');
      const override = isRecord(r.defaults) ? r.defaults[field] : undefined;
      let value =
        typeof override === 'string' && override.startsWith('@')
          ? at(sources, override.slice(1))
          : (override ?? leaf(base, path, presets));
      if (value === undefined && path.startsWith('states.'))
        value = leaf(base, path.split('.').slice(2).join('.'), presets);
      if (field === 'size') {
        if (typeof value !== 'number' || !Number.isInteger(value) || value < 10 || value > maxSize)
          throw new Error(`Invalid default size: ${r.id}`);
        defaults[field] = value;
      } else {
        if ((field === 'ring' || field === 'shadow') && typeof value === 'string')
          value = value.match(/#[\da-f]+$/i)?.[0];
        defaults[field] = color(value);
      }
    }
    return { id: r.id, area: r.area, label: r.label, sample: r.sample, maxSize, defaults };
  });
}
