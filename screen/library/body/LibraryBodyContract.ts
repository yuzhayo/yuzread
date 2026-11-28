import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import {
  createActiveWorkspacePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — workspace identity and placement relays, without selection policy.
export const createLibraryBodyPorts = () => ({
  layoutMode: createLayoutModePort(),
  activeWorkspace: createActiveWorkspacePort(),
  registerWorkspace: createWorkspaceRegistrationPort(),
});
export type LibraryBodyPorts = ReturnType<typeof createLibraryBodyPorts>;
