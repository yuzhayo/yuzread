import fs from 'node:fs';
import path from 'node:path';
import type { DownloaderLayoutSnapshot, Result } from '../../ShellHost.js';

// CONFIG AND CONTRACT — one Downloader-only file. Width limits are declared by the
// Downloader screen plan, so this store never invents its own pixels.
export interface DownloaderLayoutLimits {
  initial: number;
  min: number;
  max: number;
}
export const defaultDownloaderLayout: DownloaderLayoutSnapshot = {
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
function limits(value: unknown): DownloaderLayoutLimits | null {
  if (!record(value) || !finite(value.initial) || !finite(value.min) || !finite(value.max))
    return null;
  return { initial: value.initial, min: value.min, max: value.max };
}

// DISCOVERY — the sidebar width declaration is the single source of drag limits.
export function downloaderLayoutLimits(config: unknown): DownloaderLayoutLimits {
  const found: DownloaderLayoutLimits[] = [];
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
    throw new Error(`Downloader requires one sidebar size declaration, found ${found.length}`);
  const [only] = found;
  if (!only) throw new Error('Downloader sidebar size declaration is missing');
  if (!(only.min >= 96 && only.min <= only.initial && only.initial <= only.max && only.max <= 2000))
    throw new Error('Downloader sidebar size declaration is out of range');
  return only;
}
function width(value: unknown, limit: DownloaderLayoutLimits): number | null {
  return finite(value) ? Math.round(Math.max(limit.min, Math.min(limit.max, value))) : null;
}
function normalize(value: unknown, limit: DownloaderLayoutLimits): DownloaderLayoutSnapshot | null {
  if (!record(value) || value.version !== 1 || Object.keys(value).length !== 4) return null;
  if (value.workspaceId !== null && !identifier(value.workspaceId)) return null;
  if (typeof value.collapsed !== 'boolean') return null;
  if (value.sidebarWidth !== null && !finite(value.sidebarWidth)) return null;
  return {
    version: 1,
    workspaceId: value.workspaceId,
    collapsed: value.collapsed,
    sidebarWidth: width(value.sidebarWidth, limit),
  };
}

// STATE AND COORDINATION — one coalesced atomic writer; the screen never sees paths.
export function createDownloaderLayoutState(directory: string, config: unknown) {
  const limit = downloaderLayoutLimits(config);
  const filePath = path.join(directory, 'downloader-layout.json');
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  let state: DownloaderLayoutSnapshot = defaultDownloaderLayout;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    state = normalize(parsed, limit) ?? state;
  } catch (error) {
    if (!record(error) || error.code !== 'ENOENT')
      console.warn('Ignoring invalid Downloader layout');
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
    const next = normalize(request, limit);
    if (!next) return { ok: false, error: 'Invalid Downloader layout' };
    if (
      next.workspaceId === state.workspaceId &&
      next.collapsed === state.collapsed &&
      next.sidebarWidth === state.sidebarWidth
    )
      return { ok: true };
    state = next;
    try {
      await write();
      return { ok: true };
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : 'Downloader layout could not be saved',
      };
    }
  };
  return {
    filePath,
    limits: limit,
    snapshot: (): DownloaderLayoutSnapshot => state,
    update,
    async flush() {
      if (dirty) await write();
      else if (writing) await writing;
    },
  };
}
