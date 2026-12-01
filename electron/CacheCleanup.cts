import fs from 'node:fs';
import path from 'node:path';
import type { CacheKind, Result } from '../ShellHost.js';

// CONFIG AND CONTRACT — one native owner for disposable cache removal. Only explicit
// application-owned directories are eligible; persistent settings and CBZ sources never are.
const cacheKinds = [
  'reader-pages',
  'reader-chromium',
  'reader-temp',
  'library-covers',
  'library-chromium',
  'library-temp',
] as const;
const chromiumNames = [
  'GPUCache',
  'GrShaderCache',
  'ShaderCache',
  'DawnGraphiteCache',
  'DawnWebGPUCache',
  'GPUPersistentCache',
  'Code Cache',
] as const;
const pendingName = 'cache-cleanup-pending.json';
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const oneOf = <T extends string>(value: unknown, choices: readonly T[]): value is T =>
  typeof value === 'string' && choices.some((choice) => choice === value);
const isCacheKind = (value: unknown): value is CacheKind => oneOf(value, cacheKinds);
const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : 'Cache cleanup failed';
interface PendingCleanup {
  version: 1;
  kinds: CacheKind[];
}
const isPendingCleanup = (value: unknown): value is PendingCleanup =>
  isRecord(value) &&
  value.version === 1 &&
  Array.isArray(value.kinds) &&
  value.kinds.length > 0 &&
  value.kinds.every(isCacheKind);

export interface CacheCleanupPaths {
  role: 'reader' | 'library' | 'downloader';
  userData: string;
  pages: string | undefined;
  covers: string | undefined;
  session: string | undefined;
  temp: string | undefined;
}

// LOGIC AND CALCULATIONS — Chromium and the running process's own temp directory hold
// locked files, so those are removed by the next launch. Pages and covers go immediately.
function directoryFor(paths: CacheCleanupPaths, kind: CacheKind): string | undefined {
  if (kind === 'reader-pages') return paths.pages;
  if (kind === 'reader-temp' || kind === 'library-temp') return paths.temp;
  if (kind === 'library-covers') return paths.covers;
  return undefined;
}
function clearChromium(paths: CacheCleanupPaths): void {
  if (paths.session) {
    fs.rmSync(paths.session, { recursive: true, force: true });
    fs.mkdirSync(paths.session, { recursive: true });
    return;
  }
  for (const name of chromiumNames)
    fs.rmSync(path.join(paths.userData, name), { recursive: true, force: true });
}
function clearEntries(directory: string): number {
  if (!fs.existsSync(directory)) return 0;
  let locked = 0;
  for (const entry of fs.readdirSync(directory))
    try {
      fs.rmSync(path.join(directory, entry), { recursive: true, force: true });
    } catch {
      locked += 1;
    }
  return locked;
}
// Returns how many entries the running process still holds open.
function removeDirectory(directory: string): number {
  try {
    fs.rmSync(directory, { recursive: true, force: true });
    return 0;
  } catch {
    return clearEntries(directory);
  }
}
function queueCleanup(paths: CacheCleanupPaths, kind: CacheKind): void {
  fs.mkdirSync(paths.userData, { recursive: true });
  const file = path.join(paths.userData, pendingName);
  let kinds: CacheKind[] = [kind];
  if (fs.existsSync(file)) {
    const previous: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (isPendingCleanup(previous)) kinds = [...new Set([...previous.kinds, ...kinds])];
  }
  const pending: PendingCleanup = { version: 1, kinds };
  const temporary = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temporary, JSON.stringify(pending), { flag: 'wx' });
  fs.renameSync(temporary, file);
}

export function createCacheCleanup(paths: CacheCleanupPaths) {
  return {
    clear(kind: unknown): Result {
      if (!isCacheKind(kind)) return { ok: false, error: 'Unknown cache kind' };
      if (!kind.startsWith(`${paths.role}-`))
        return { ok: false, error: 'Cache belongs to another application' };
      try {
        // Chromium owns locked files, so it is always removed before the next window opens.
        if (kind.endsWith('-chromium')) {
          queueCleanup(paths, kind);
          return { ok: true };
        }
        if (clearOwned(paths, kind) > 0) queueCleanup(paths, kind);
        return { ok: true };
      } catch (error) {
        return { ok: false, error: errorText(error) };
      }
    },
  };
}

// LIFECYCLE AND CLEANUP — the deferred marker is applied before any window opens.
function clearOwned(paths: CacheCleanupPaths, kind: CacheKind): number {
  const directory = directoryFor(paths, kind);
  if (!directory) throw new Error('Cache directory is unavailable');
  // The temp directory is the process's own scratch space, so it is kept and emptied.
  const locked = kind.endsWith('-temp') ? clearEntries(directory) : removeDirectory(directory);
  if (kind.endsWith('-temp')) fs.mkdirSync(directory, { recursive: true });
  return locked;
}
export function applyPendingCacheCleanup(paths: CacheCleanupPaths): Result {
  const file = path.join(paths.userData, pendingName);
  if (!fs.existsSync(file)) return { ok: true };
  try {
    const value: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (isPendingCleanup(value))
      for (const kind of value.kinds) {
        if (!kind.startsWith(`${paths.role}-`)) continue;
        if (kind.endsWith('-chromium')) clearChromium(paths);
        else clearOwned(paths, kind);
      }
    fs.rmSync(file, { force: true });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: errorText(error) };
  }
}
