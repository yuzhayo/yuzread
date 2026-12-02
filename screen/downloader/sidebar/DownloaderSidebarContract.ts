import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import {
  createActiveWorkspacePort,
  createSidebarTogglePort,
  createWorkspaceHomePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';
import {
  clampSidebarWidth,
  createDownloaderLayoutPort,
  createSaveDownloaderLayoutPort,
  createSidebarWidthPort,
  emptyDownloaderLayout,
} from '@logic/SidebarSizePorts.ts';
import type { Cleanup } from '@logic/ParentConnections.ts';
import type { IssueReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedArea } from '@logic/ConfigValidation.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — one relay per child; the width is owned by this sidebar instance.
export const createDownloaderSidebarPorts = (area: ResolvedArea) => {
  const handle = area.handles?.sidebar;
  if (!handle) throw new Error('Downloader sidebar requires declared width handles');
  return {
    sidebarWidth: createSidebarWidthPort(clampSidebarWidth(handle.initial, handle)),
    layoutMode: createLayoutModePort(),
    activeWorkspace: createActiveWorkspacePort(),
    openWorkspaceHome: createWorkspaceHomePort(),
    toggleSidebar: createSidebarTogglePort(),
    registerWorkspace: createWorkspaceRegistrationPort(),
    downloaderLayout: createDownloaderLayoutPort(emptyDownloaderLayout),
    saveLayout: createSaveDownloaderLayoutPort(),
  };
};
export type DownloaderSidebarPorts = ReturnType<typeof createDownloaderSidebarPorts>;

export interface DownloaderSidebarNavigationInput {
  mode(): string | null;
  setMode(value: string): void;
  subscribeMode(listener: () => void): Cleanup;
  active(): string | null;
  setActive(value: string | null): void;
  openWorkspaceHome(workspaceId: string): Promise<WorkspaceResult>;
  subscribeActive(listener: () => void): Cleanup;
  registerToggle(handler: (value: null) => WorkspaceResult): Cleanup;
  registerWorkspace(handler: (value: WorkspaceRegistration) => WorkspaceResult): Cleanup;
  report: IssueReport;
}
export interface DownloaderSidebarResizeHandleInput {
  collapsed(): boolean;
  width(): number;
  publishWidth(value: number): void;
  report: IssueReport;
}
