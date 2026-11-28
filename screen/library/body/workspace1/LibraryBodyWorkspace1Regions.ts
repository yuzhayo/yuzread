import { isObject } from '@logic/VisualConfig.ts';
import type {
  LibraryBodyWorkspace1Region,
  LibraryBodyWorkspace1RegionDefinition,
} from '../LibraryBodyContract.ts';

// CONFIG AND CONTRACT — Workspace 1 discovers declarations only inside its own folder.
const names: readonly LibraryBodyWorkspace1Region[] = ['action', 'body'];
const definition = (value: unknown): value is LibraryBodyWorkspace1RegionDefinition =>
  isObject(value) &&
  names.some((name) => name === value.region) &&
  typeof value.render === 'function';

// LOGIC AND CALCULATIONS — reject duplicate local regions instead of choosing one.
export function discoverWorkspaceRegions(modules: Record<string, unknown>) {
  const result = new Map<LibraryBodyWorkspace1Region, LibraryBodyWorkspace1RegionDefinition>();
  for (const module of Object.values(modules)) {
    if (!isObject(module) || !definition(module.workspaceRegion)) continue;
    if (result.has(module.workspaceRegion.region))
      throw new TypeError(`Duplicate Workspace 1 region: ${module.workspaceRegion.region}`);
    result.set(module.workspaceRegion.region, module.workspaceRegion);
  }
  return result;
}
