import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import {
  createActiveWorkspacePort,
  createWorkspaceHomePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — workspace identity and placement relays, without selection policy.
export const createDownloaderBodyPorts = () => ({
  layoutMode: createLayoutModePort(),
  activeWorkspace: createActiveWorkspacePort(),
  openWorkspaceHome: createWorkspaceHomePort(),
  registerWorkspace: createWorkspaceRegistrationPort(),
});
export type DownloaderBodyPorts = ReturnType<typeof createDownloaderBodyPorts>;
