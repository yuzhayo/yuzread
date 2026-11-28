import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import { hasParts } from '../logic/ConfigValidation.ts';
import type { ResolvedConfig, ResolvedPart } from '../logic/ConfigValidation.ts';
import type { ChildProps, ConfigReport, IssueReport } from '../logic/AreaDiscovery.ts';
import { hasRequestPort, hasStatePort } from '../logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '../logic/ParentConnections.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '../logic/WorkspacePorts.ts';
import { errorText, isId } from '../logic/VisualConfig.ts';

// CONFIG AND CONTRACT — reused empty surface mechanics; no route selection policy.
export interface WorkspaceSurfaceConfig extends ResolvedConfig {
  workspaceId: string;
  parts: Record<'heading', ResolvedPart>;
}
export interface WorkspaceSurfacePorts {
  activeWorkspace: StatePort<string | null>;
  registerWorkspace: RequestPort<WorkspaceRegistration, WorkspaceResult>;
}
export interface WorkspaceSurfaceInput {
  activeWorkspace: string | null;
  registerWorkspace(request: WorkspaceRegistration): Promise<WorkspaceResult>;
  report: IssueReport;
}
export function validateWorkspaceSurface(
  config: ResolvedConfig,
  report: ConfigReport,
): config is WorkspaceSurfaceConfig {
  const valid = isId(config.workspaceId) && hasParts(config, ['heading']);
  if (!valid)
    report('workspaceId', 'workspace identity and configured heading', config.workspaceId);
  return valid;
}
export const acceptsWorkspaceSurface = (value: unknown): value is WorkspaceSurfacePorts =>
  hasStatePort(value, 'activeWorkspace', 'ui.workspace.active') &&
  hasRequestPort(value, 'registerWorkspace', 'ui.workspace.registration', 'ui.workspace.result');
export const workspaceSurfaceInput = (
  ports: WorkspaceSurfacePorts,
  report: IssueReport,
): WorkspaceSurfaceInput => ({
  activeWorkspace: ports.activeWorkspace.getSnapshot(),
  registerWorkspace: ports.registerWorkspace.request,
  report,
});

// LIFECYCLE AND CLEANUP — inactive surfaces retain identity without capturing input.
export default function WorkspaceSurface({
  config,
  input,
}: ChildProps<WorkspaceSurfaceConfig, WorkspaceSurfaceInput>) {
  const [registered, setRegistered] = useState(false);
  useEffect(() => {
    let active = true;
    const notify = async (action: WorkspaceRegistration['action']) => {
      try {
        const result = await input.registerWorkspace({
          action,
          id: config.workspaceId,
          owner: `${config.parentId}.${config.id}`,
        });
        if (!result.ok) throw new Error(result.error);
        if (active && action === 'attach') setRegistered(true);
      } catch (error) {
        if (active)
          input.report({
            code: 'WORKSPACE_REGISTRATION_FAILED',
            expected: 'unique paired workspace',
            actual: errorText(error),
          });
      }
    };
    void notify('attach');
    return () => {
      active = false;
      void notify('detach');
    };
  }, [config.workspaceId, config.parentId, config.id, input.registerWorkspace, input.report]);
  const visible = registered && input.activeWorkspace === config.workspaceId;
  const heading = config.parts.heading;
  return (
    <Box
      component="section"
      id={config.workspaceId}
      aria-label={config.label}
      hidden={!visible}
      data-workspace={config.workspaceId}
      className="fill"
      sx={{
        ...configuredSx(config),
        display: visible ? 'flex' : 'none',
        flexDirection: 'column',
        alignItems: 'stretch',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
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
    </Box>
  );
}
