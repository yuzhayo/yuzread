import { contract, createRequest, createState } from './ParentConnections.ts';
import { finite, isId, isObject } from './VisualConfig.ts';

// CONFIG AND CONTRACT — Library dashboard memory: pane width, collapse and selection.
// One Library-only native file; Reader and Downloader never see these ports.
export interface LibraryLayoutSnapshot {
  version: 1;
  workspaceId: string | null;
  collapsed: boolean;
  sidebarWidth: number | null;
}
export const isLibraryLayoutSnapshot = (value: unknown): value is LibraryLayoutSnapshot =>
  isObject(value) &&
  Object.keys(value).length === 4 &&
  value.version === 1 &&
  (value.workspaceId === null || isId(value.workspaceId)) &&
  typeof value.collapsed === 'boolean' &&
  (value.sidebarWidth === null || finite(value.sidebarWidth, 96, 2000));
export const emptyLibraryLayout: LibraryLayoutSnapshot = {
  version: 1,
  workspaceId: null,
  collapsed: false,
  sidebarWidth: null,
};

// CONFIG AND CONTRACT — Downloader dashboard memory: pane width, collapse and selection.
// One Downloader-only native file; Reader and Library never see these ports.
export interface DownloaderLayoutSnapshot {
  version: 1;
  workspaceId: string | null;
  collapsed: boolean;
  sidebarWidth: number | null;
}
export const isDownloaderLayoutSnapshot = (value: unknown): value is DownloaderLayoutSnapshot =>
  isObject(value) &&
  Object.keys(value).length === 4 &&
  value.version === 1 &&
  (value.workspaceId === null || isId(value.workspaceId)) &&
  typeof value.collapsed === 'boolean' &&
  (value.sidebarWidth === null || finite(value.sidebarWidth, 96, 2000));
export const emptyDownloaderLayout: DownloaderLayoutSnapshot = {
  version: 1,
  workspaceId: null,
  collapsed: false,
  sidebarWidth: null,
};

// LOGIC AND CALCULATIONS — the pane keeps one remembered width; collapse borrows the rail.
export interface SidebarLimits {
  initial: number;
  min: number;
  max: number;
}
export const clampSidebarWidth = (value: number, limits: SidebarLimits): number =>
  Math.round(Math.min(limits.max, Math.max(limits.min, value)));
export function createSidebarWidthPort(initial: number) {
  return createState(
    contract('ui.sidebar.width', (value: unknown): value is number => finite(value, 96, 2000)),
    initial,
  );
}

// CONFIG AND CONTRACT — persisted layout arrives through the parent and leaves as a request.
export function createLibraryLayoutPort(initial: LibraryLayoutSnapshot) {
  return createState(
    contract('native.library.layout', isLibraryLayoutSnapshot),
    isLibraryLayoutSnapshot(initial) ? initial : emptyLibraryLayout,
  );
}
export const createSaveLibraryLayoutPort = () =>
  createRequest(
    contract('native.library.layout.save.input', isLibraryLayoutSnapshot),
    contract(
      'ui.result',
      (value: unknown): value is { ok: true } | { ok: false; error: string } =>
        isObject(value) &&
        ((value.ok === true && Object.keys(value).length === 1) ||
          (value.ok === false &&
            Object.keys(value).length === 2 &&
            typeof value.error === 'string')),
    ),
    { ok: false, error: 'Library layout storage is unavailable' },
  );

export function createDownloaderLayoutPort(initial: DownloaderLayoutSnapshot) {
  return createState(
    contract('native.downloader.layout', isDownloaderLayoutSnapshot),
    isDownloaderLayoutSnapshot(initial) ? initial : emptyDownloaderLayout,
  );
}
export const createSaveDownloaderLayoutPort = () =>
  createRequest(
    contract('native.downloader.layout.save.input', isDownloaderLayoutSnapshot),
    contract(
      'ui.result',
      (value: unknown): value is { ok: true } | { ok: false; error: string } =>
        isObject(value) &&
        ((value.ok === true && Object.keys(value).length === 1) ||
          (value.ok === false &&
            Object.keys(value).length === 2 &&
            typeof value.error === 'string')),
    ),
    { ok: false, error: 'Downloader layout storage is unavailable' },
  );
