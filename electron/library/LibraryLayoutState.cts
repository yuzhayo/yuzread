import fs from 'node:fs';
import path from 'node:path';
import type {
  LibraryLayoutSnapshot,
  LibraryThumbnailGridSettings,
  Result,
} from '../../ShellHost.js';

// CONFIG AND CONTRACT — one Library-only file. Width limits are declared by the
// Library screen plan, so this store never invents its own pixels.
export interface LibraryLayoutLimits {
  initial: number;
  min: number;
  max: number;
}
export const defaultLibraryLayout: LibraryLayoutSnapshot = {
  version: 1,
  workspaceId: null,
  collapsed: false,
  sidebarWidth: null,
};
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}
function identifier(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z][\w.-]{0,63}$/.test(value);
}
function limits(value: unknown): LibraryLayoutLimits | null {
  if (!record(value) || !finite(value.initial) || !finite(value.min) || !finite(value.max))
    return null;
  return { initial: value.initial, min: value.min, max: value.max };
}

// DISCOVERY — the sidebar width declaration is the single source of drag limits.
export function libraryLayoutLimits(config: unknown): LibraryLayoutLimits {
  const found: LibraryLayoutLimits[] = [];
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    if (!record(value)) return;
    const candidate =
      record(value.flow) && record(value.handles) ? value.handles.sidebar : undefined;
    const next = limits(candidate);
    if (next) found.push(next);
    Object.values(value).forEach(visit);
  };
  visit(config);
  if (found.length !== 1)
    throw new Error(`Library requires one sidebar size declaration, found ${found.length}`);
  const [only] = found;
  if (!only) throw new Error('Library sidebar size declaration is missing');
  if (!(only.min >= 96 && only.min <= only.initial && only.initial <= only.max && only.max <= 2000))
    throw new Error('Library sidebar size declaration is out of range');
  return only;
}
function width(value: unknown, limit: LibraryLayoutLimits): number | null {
  return finite(value) ? Math.round(Math.max(limit.min, Math.min(limit.max, value))) : null;
}
function thumbnailGrid(value: unknown): value is LibraryThumbnailGridSettings {
  return (
    record(value) &&
    Object.keys(value).length === 3 &&
    Number.isInteger(value.columns) &&
    finite(value.columns) &&
    value.columns >= 1 &&
    value.columns <= 128 &&
    typeof value.autoFill === 'boolean' &&
    finite(value.referenceWidth) &&
    value.referenceWidth >= 0 &&
    value.referenceWidth <= Number.MAX_SAFE_INTEGER
  );
}
function normalize(
  value: unknown,
  limit: LibraryLayoutLimits,
  previous: LibraryLayoutSnapshot = defaultLibraryLayout,
): LibraryLayoutSnapshot | null {
  if (!record(value)) return null;
  if (Object.keys(value).length === 1 && thumbnailGrid(value.thumbnailGrid))
    return { ...previous, thumbnailGrid: value.thumbnailGrid };
  if (
    value.version !== 1 ||
    Object.keys(value).length !== (value.thumbnailGrid === undefined ? 4 : 5) ||
    (value.thumbnailGrid !== undefined && !thumbnailGrid(value.thumbnailGrid))
  )
    return null;
  if (value.workspaceId !== null && !identifier(value.workspaceId)) return null;
  if (typeof value.collapsed !== 'boolean') return null;
  if (value.sidebarWidth !== null && !finite(value.sidebarWidth)) return null;
  return {
    version: 1,
    workspaceId: value.workspaceId,
    collapsed: value.collapsed,
    sidebarWidth: width(value.sidebarWidth, limit),
    ...(value.thumbnailGrid !== undefined
      ? { thumbnailGrid: value.thumbnailGrid }
      : previous.thumbnailGrid
        ? { thumbnailGrid: previous.thumbnailGrid }
        : {}),
  };
}

// STATE AND COORDINATION — one coalesced atomic writer; the screen never sees paths.
export function createLibraryLayoutState(directory: string, config: unknown) {
  const limit = libraryLayoutLimits(config);
  const filePath = path.join(directory, 'library-layout.json');
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  let state: LibraryLayoutSnapshot = defaultLibraryLayout;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    state = normalize(parsed, limit) ?? state;
  } catch (error) {
    if (!record(error) || error.code !== 'ENOENT') console.warn('Ignoring invalid Library layout');
  }
  let dirty = false;
  let writing: Promise<void> | null = null;
  const write = async () => {
    dirty = true;
    if (!writing)
      writing = (async () => {
        while (dirty) {
          dirty = false;
          const text = `${JSON.stringify(state, null, 2)}\n`;
          await fs.promises.mkdir(directory, { recursive: true });
          try {
            await fs.promises.writeFile(temporaryPath, text, { encoding: 'utf8', flag: 'w' });
            await fs.promises.rename(temporaryPath, filePath);
          } catch (error) {
            await fs.promises.rm(temporaryPath, { force: true }).catch(() => {});
            throw error;
          }
        }
      })().finally(() => {
        writing = null;
      });
    await writing;
  };
  const update = async (request: unknown): Promise<Result> => {
    const next = normalize(request, limit, state);
    if (!next) return { ok: false, error: 'Invalid Library layout' };
    if (
      next.workspaceId === state.workspaceId &&
      next.collapsed === state.collapsed &&
      next.sidebarWidth === state.sidebarWidth &&
      next.thumbnailGrid?.columns === state.thumbnailGrid?.columns &&
      next.thumbnailGrid?.autoFill === state.thumbnailGrid?.autoFill &&
      next.thumbnailGrid?.referenceWidth === state.thumbnailGrid?.referenceWidth
    )
      return { ok: true };
    state = next;
    try {
      await write();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Library layout could not be saved',
      };
    }
  };
  return {
    filePath,
    limits: limit,
    snapshot: (): LibraryLayoutSnapshot => state,
    update,
    async flush() {
      if (dirty) await write();
      else if (writing) await writing;
    },
  };
}
