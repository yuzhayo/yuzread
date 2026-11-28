import { AreaChildren } from '@ui/AreaLayout.tsx';
import { bindArea } from '@logic/AreaDiscovery.ts';
import type { AreaProps } from '@logic/AreaDiscovery.ts';
import { createLibrarySidebarPorts } from './LibrarySidebarContract.ts';
import type { LibrarySidebarPorts } from './LibrarySidebarContract.ts';

// CONFIG AND CONTRACT — sidebar composition root, without navigation decisions.
export const areaId = 'librarySidebar';
export const parentName = 'LibrarySidebar';

// CONNECTIONS AND PLACEMENT — discovered features receive only parent-local ports.
export default function LibrarySidebar({ config, ports, report }: AreaProps<LibrarySidebarPorts>) {
  return <AreaChildren nodes={config.nodes} ports={ports} report={report} />;
}
export const bind = bindArea(LibrarySidebar, createLibrarySidebarPorts);
