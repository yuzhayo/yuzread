import { useEffect, useRef } from 'react';
import { AreaChildren } from '@ui/AreaLayout.tsx';
import { bindArea } from '@logic/AreaDiscovery.ts';
import type { AreaProps } from '@logic/AreaDiscovery.ts';
import { clampSidebarWidth } from '@logic/SidebarSizePorts.ts';
import type { LibrarySidebarPorts } from './LibrarySidebarContract.ts';
import { createLibrarySidebarPorts } from './LibrarySidebarContract.ts';
import LibraryFolderLock from '../shared/components/LibraryFolderLock.tsx';

// CONFIG AND CONTRACT — sidebar composition root; its children own navigation and dragging.
export const areaId = 'librarySidebar';
export const parentName = 'LibrarySidebar';

// STATE AND COORDINATION — one writer merges mode, selection and width into Library's store.
export default function LibrarySidebar({ config, ports, report }: AreaProps<LibrarySidebarPorts>) {
  const restored = useRef(false);
  const reporter = useRef(report);
  reporter.current = report;
  useEffect(() => {
    // LIFECYCLE — native bootstrap lands after the first commit; apply it exactly once.
    if (restored.current) return;
    const layout = ports.libraryLayout.getSnapshot();
    if (layout.workspaceId === null && layout.sidebarWidth === null && !layout.collapsed) return;
    restored.current = true;
    // Delay one task so workspace children have registered before a remembered selection lands.
    setTimeout(() => {
      if (layout.collapsed) ports.layoutMode.publish('collapsed');
      if (layout.workspaceId !== null) ports.activeWorkspace.publish(layout.workspaceId);
      if (layout.sidebarWidth !== null) {
        const limits = config.handles?.sidebar;
        if (limits) ports.sidebarWidth.publish(clampSidebarWidth(layout.sidebarWidth, limits));
      }
    }, 0);
  }, [config.handles, ports]);
  useEffect(() => {
    // STATE AND COORDINATION — the native store coalesces writes; publish every change promptly.
    const save = () => {
      void ports.saveLayout
        .request({
          version: 1,
          workspaceId: ports.activeWorkspace.getSnapshot(),
          collapsed: ports.layoutMode.getSnapshot() === 'collapsed',
          sidebarWidth: ports.sidebarWidth.getSnapshot(),
        })
        .then((result) => {
          if (!result.ok)
            reporter.current({
              code: 'LIBRARY_LAYOUT_SAVE_FAILED',
              expected: 'writable Library layout store',
              actual: result.error,
            });
        });
    };
    const detach = [
      ports.sidebarWidth.subscribe(save),
      ports.layoutMode.subscribe(save),
      ports.activeWorkspace.subscribe(save),
    ];
    return () => detach.forEach((release) => release());
  }, [ports]);
  return (
    <LibraryFolderLock source={ports.collection}>
      <AreaChildren nodes={config.nodes} ports={ports} report={report} />
    </LibraryFolderLock>
  );
}
export const bind = bindArea(LibrarySidebar, createLibrarySidebarPorts);
