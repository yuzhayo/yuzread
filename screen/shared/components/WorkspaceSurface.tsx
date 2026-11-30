import Box from '@mui/material/Box';
import type { ReactNode } from 'react';
import { configuredSx } from '../logic/Appearance.ts';
import { hasParts } from '../logic/ConfigValidation.ts';
import { finite } from '../logic/VisualConfig.ts';
import type { ResolvedConfig, ResolvedPart } from '../logic/ConfigValidation.ts';
import type { ChildProps, ConfigReport } from '../logic/AreaDiscovery.ts';
import WorkspaceFrame, {
  acceptsWorkspaceFrame,
  validateWorkspaceFrame,
  workspaceFrameInput,
} from './WorkspaceFrame.tsx';
import type {
  WorkspaceFrameConfig,
  WorkspaceFrameInput,
  WorkspaceFramePorts,
} from './WorkspaceFrame.tsx';

// CONFIG AND CONTRACT — shared heading and optional workspace content.
export interface WorkspaceSurfaceConfig extends WorkspaceFrameConfig {
  insetPx?: number;
  parts: Record<'heading', ResolvedPart>;
}
export type WorkspaceSurfacePorts = WorkspaceFramePorts;
export type WorkspaceSurfaceInput = WorkspaceFrameInput;
export function validateWorkspaceSurface(
  config: ResolvedConfig,
  report: ConfigReport,
): config is WorkspaceSurfaceConfig {
  const identity = validateWorkspaceFrame(config, report),
    heading = hasParts(config, ['heading']);
  if (!heading) report('parts', 'configured heading', config.parts);
  const inset = config.insetPx === undefined || finite(config.insetPx, 0, 64);
  if (!inset) report('insetPx', 'workspace inset in pixels', config.insetPx);
  return identity && heading && inset;
}
export const acceptsWorkspaceSurface = acceptsWorkspaceFrame;
export const workspaceSurfaceInput = workspaceFrameInput;

// UI AND LOCAL EVENTS — workspace content follows the heading; the frame owns visibility.
export default function WorkspaceSurface({
  config,
  input,
  children,
}: ChildProps<WorkspaceSurfaceConfig, WorkspaceSurfaceInput> & { children?: ReactNode }) {
  const heading = config.parts.heading;
  return (
    <WorkspaceFrame config={config} input={input}>
      <Box
        component="h1"
        sx={{
          ...configuredSx(heading),
          margin: `${config.insetPx ?? 0}px`,
          width: `calc(${heading.size.width}% - ${2 * (config.insetPx ?? 0)}px)`,
          height: `${heading.size.height}%`,
        }}
      >
        {config.label}
      </Box>
      {children}
    </WorkspaceFrame>
  );
}
