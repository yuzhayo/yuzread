import { AreaChildren } from '@ui/AreaLayout.tsx';
import { bindArea } from '@logic/AreaDiscovery.ts';
import type { AreaProps } from '@logic/AreaDiscovery.ts';
import { useSyncExternalStore } from 'react';
import { createDownloaderBodyPorts } from './DownloaderBodyContract.ts';
import type { DownloaderBodyPorts } from './DownloaderBodyContract.ts';

// CONFIG AND CONTRACT — Downloader workspace composition, without child selection rules.
export const areaId = 'downloaderBody';
export const parentName = 'DownloaderBody';

// DISCOVERY AND PLACEMENT — the workspace composes children; it does not start downloads.
export default function DownloaderBody({ config, ports, report }: AreaProps<DownloaderBodyPorts>) {
  useSyncExternalStore(ports.activeWorkspace.subscribe, ports.activeWorkspace.getSnapshot);
  return <AreaChildren nodes={config.nodes} ports={ports} report={report} />;
}
export const bind = bindArea(DownloaderBody, createDownloaderBodyPorts);
