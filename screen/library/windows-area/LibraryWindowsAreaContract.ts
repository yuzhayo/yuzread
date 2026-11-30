import { createWindowControlPorts } from '@logic/WindowControlPorts.ts';
import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import { createLibraryCollectionPort } from '@logic/LibraryCollectionPorts.ts';
import { createSidebarTogglePort } from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — native window and sidebar relays; features own their actions.
export const createLibraryWindowsPorts = () => ({
  ...createWindowControlPorts(),
  collection: createLibraryCollectionPort(),
  layoutMode: createLayoutModePort(),
  toggleSidebar: createSidebarTogglePort(),
});
export type LibraryWindowsPorts = ReturnType<typeof createLibraryWindowsPorts>;
