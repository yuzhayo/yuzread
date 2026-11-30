import { AreaChildren } from '@ui/AreaLayout.tsx';
import { bindArea } from '@logic/AreaDiscovery.ts';
import type { AreaProps } from '@logic/AreaDiscovery.ts';
import { useSyncExternalStore } from 'react';
import { createLibraryBodyPorts } from './LibraryBodyContract.ts';
import type { LibraryBodyPorts } from './LibraryBodyContract.ts';
import LibraryAppearanceSheet from '../shared/components/LibraryAppearanceSheet.tsx';
import LibraryFolderLock from '../shared/components/LibraryFolderLock.tsx';

// CONFIG AND CONTRACT — Library workspace composition, without child selection rules.
export const areaId = 'libraryBody';
export const parentName = 'LibraryBody';

// DISCOVERY AND PLACEMENT — the workspace composes children; it does not scan a catalog.
export default function LibraryBody({ config, ports, report }: AreaProps<LibraryBodyPorts>) {
  useSyncExternalStore(ports.activeWorkspace.subscribe, ports.activeWorkspace.getSnapshot);
  return (
    <>
      <LibraryAppearanceSheet source={ports.appearance} />
      <LibraryFolderLock source={ports.collection}>
        <AreaChildren
          nodes={config.nodes.filter((node) => node.config.duringFolderSetup !== true)}
          ports={ports}
          report={report}
        />
      </LibraryFolderLock>
      <AreaChildren
        nodes={config.nodes.filter((node) => node.config.duringFolderSetup === true)}
        ports={ports}
        report={report}
      />
    </>
  );
}
export const bind = bindArea(LibraryBody, createLibraryBodyPorts);
