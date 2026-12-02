import { createWindowControlPorts } from '@logic/WindowControlPorts.ts';
import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import { createSidebarTogglePort } from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — native window and sidebar relays; features own their actions.
export const createDownloaderWindowsPorts = () => ({
  ...createWindowControlPorts(),
  layoutMode: createLayoutModePort(),
  toggleSidebar: createSidebarTogglePort(),
});
export type DownloaderWindowsPorts = ReturnType<typeof createDownloaderWindowsPorts>;
