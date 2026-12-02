import { useEffect, useRef } from 'react';
import { AreaChildren } from '@ui/AreaLayout.tsx';
import { bindArea } from '@logic/AreaDiscovery.ts';
import type { AreaProps } from '@logic/AreaDiscovery.ts';
import type { DownloaderSidebarPorts } from './DownloaderSidebarContract.ts';
import { createDownloaderSidebarPorts } from './DownloaderSidebarContract.ts';

// CONFIG AND CONTRACT — sidebar composition root; its children own navigation and dragging.
export const areaId = 'downloaderSidebar';
export const parentName = 'DownloaderSidebar';

// STATE AND COORDINATION — one writer merges mode, selection and width into Downloader's store.
export default function DownloaderSidebar({
  config,
  ports,
  report,
}: AreaProps<DownloaderSidebarPorts>) {
  const reporter = useRef(report);
  reporter.current = report;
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
              code: 'DOWNLOADER_LAYOUT_SAVE_FAILED',
              expected: 'writable Downloader layout store',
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
  return <AreaChildren nodes={config.nodes} ports={ports} report={report} />;
}
export const bind = bindArea(DownloaderSidebar, createDownloaderSidebarPorts);
