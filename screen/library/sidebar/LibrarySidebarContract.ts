import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import {
  createActiveWorkspacePort,
  createSidebarTogglePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';
import type { Cleanup } from '@logic/ParentConnections.ts';
import type { IssueReport } from '@logic/AreaDiscovery.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — instance-owned relay ports; feature state stays in navigation.
export const createLibrarySidebarPorts = () => ({
  layoutMode: createLayoutModePort(),
  activeWorkspace: createActiveWorkspacePort(),
  toggleSidebar: createSidebarTogglePort(),
  registerWorkspace: createWorkspaceRegistrationPort(),
});
export type LibrarySidebarPorts = ReturnType<typeof createLibrarySidebarPorts>;
export interface LibrarySidebarNavigationInput {
  registerToggle(handler: (value: null) => WorkspaceResult): Cleanup;
  registerWorkspace(handler: (value: WorkspaceRegistration) => WorkspaceResult): Cleanup;
  publishMode(value: string): void;
  publishActive(value: string | null): void;
  report: IssueReport;
}
