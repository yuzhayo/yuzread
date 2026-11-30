import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import { createLibraryCollectionPort } from '@logic/LibraryCollectionPorts.ts';
import {
  createActiveWorkspacePort,
  createSidebarTogglePort,
  createWorkspaceHomePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';
import {
  clampSidebarWidth,
  createLibraryLayoutPort,
  createSaveLibraryLayoutPort,
  createSidebarWidthPort,
  emptyLibraryLayout,
} from '@logic/SidebarSizePorts.ts';
import type { Cleanup } from '@logic/ParentConnections.ts';
import type { IssueReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedArea } from '@logic/ConfigValidation.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — one relay per child; the width is owned by this sidebar instance.
export const createLibrarySidebarPorts = (area: ResolvedArea) => {
  const handle = area.handles?.sidebar;
  if (!handle) throw new Error('Library sidebar requires declared width handles');
  return {
    collection: createLibraryCollectionPort(),
    sidebarWidth: createSidebarWidthPort(clampSidebarWidth(handle.initial, handle)),
    layoutMode: createLayoutModePort(),
    activeWorkspace: createActiveWorkspacePort(),
    openWorkspaceHome: createWorkspaceHomePort(),
    toggleSidebar: createSidebarTogglePort(),
    registerWorkspace: createWorkspaceRegistrationPort(),
    libraryLayout: createLibraryLayoutPort(emptyLibraryLayout),
    saveLayout: createSaveLibraryLayoutPort(),
  };
};
export type LibrarySidebarPorts = ReturnType<typeof createLibrarySidebarPorts>;

export interface LibrarySidebarNavigationInput {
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
export interface LibrarySidebarResizeHandleInput {
  collapsed(): boolean;
  width(): number;
  publishWidth(value: number): void;
  report: IssueReport;
}
