import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import { hasParts } from '../logic/ConfigValidation.ts';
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

// CONFIG AND CONTRACT — reused empty surface mechanics; no route selection policy.
export interface WorkspaceSurfaceConfig extends WorkspaceFrameConfig {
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
  return identity && heading;
}
export const acceptsWorkspaceSurface = acceptsWorkspaceFrame;
export const workspaceSurfaceInput = workspaceFrameInput;

// UI AND LOCAL EVENTS — the heading is the only surface content; the frame owns visibility.
export default function WorkspaceSurface({
  config,
  input,
}: ChildProps<WorkspaceSurfaceConfig, WorkspaceSurfaceInput>) {
  const heading = config.parts.heading;
  return (
    <WorkspaceFrame config={config} input={input}>
      <Box
        component="h1"
        sx={{
          ...configuredSx(heading),
          margin: 0,
          width: `${heading.size.width}%`,
          height: `${heading.size.height}%`,
        }}
      >
        {config.label}
      </Box>
    </WorkspaceFrame>
  );
}
