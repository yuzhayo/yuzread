import WorkspaceSurface, {
  acceptsWorkspaceSurface,
  validateWorkspaceSurface,
  workspaceSurfaceInput,
} from '@ui/WorkspaceSurface.tsx';
import { defineChild } from '@logic/AreaDiscovery.ts';

// CHILD REGISTRATION — independent empty workspace; identity and appearance are configured.
export const child = defineChild(
  'LibraryBody',
  WorkspaceSurface,
  validateWorkspaceSurface,
  {
    componentId: 'library.workspace2',
    configKeys: ['workspaceId', 'insetPx'],
    partKeys: ['heading'],
  },
  acceptsWorkspaceSurface,
  workspaceSurfaceInput,
);
