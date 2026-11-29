import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import { configuredSx } from '../logic/Appearance.ts';
import type { ResolvedConfig } from '../logic/ConfigValidation.ts';
import type { ChildProps, ConfigReport, IssueReport } from '../logic/AreaDiscovery.ts';
import { hasRequestPort, hasStatePort } from '../logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '../logic/ParentConnections.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '../logic/WorkspacePorts.ts';
import { errorText, isId } from '../logic/VisualConfig.ts';

// CONFIG AND CONTRACT — reused workspace shell mechanics; no route selection policy.
export interface WorkspaceFrameConfig extends ResolvedConfig {
  workspaceId: string;
}
export interface WorkspaceFramePorts {
  activeWorkspace: StatePort<string | null>;
  openWorkspaceHome: RequestPort<string, WorkspaceResult>;
  registerWorkspace: RequestPort<WorkspaceRegistration, WorkspaceResult>;
}
export interface WorkspaceFrameInput {
  activeWorkspace: string | null;
  registerHome: RequestPort<string, WorkspaceResult>['register'];
  registerWorkspace(request: WorkspaceRegistration): Promise<WorkspaceResult>;
  report: IssueReport;
}
export interface WorkspaceScreenNavigation<Route extends { screenId: string }> {
  screen: Route | null;
  openScreen(screen: Route): void;
  closeScreen(): void;
}
export function validateWorkspaceFrame(
  config: ResolvedConfig,
  report: ConfigReport,
): config is WorkspaceFrameConfig {
  const valid = isId(config.workspaceId);
  if (!valid) report('workspaceId', 'workspace identity', config.workspaceId);
  return valid;
}
export const acceptsWorkspaceFrame = (value: unknown): value is WorkspaceFramePorts =>
  hasStatePort(value, 'activeWorkspace', 'ui.workspace.active') &&
  hasRequestPort(value, 'openWorkspaceHome', 'ui.workspace.home', 'ui.workspace.result') &&
  hasRequestPort(value, 'registerWorkspace', 'ui.workspace.registration', 'ui.workspace.result');
export const workspaceFrameInput = (
  ports: WorkspaceFramePorts,
  report: IssueReport,
): WorkspaceFrameInput => ({
  activeWorkspace: ports.activeWorkspace.getSnapshot(),
  registerHome: ports.openWorkspaceHome.register,
  registerWorkspace: ports.registerWorkspace.request,
  report,
});

// LIFECYCLE AND CLEANUP — inactive surfaces retain identity without capturing input.
export default function WorkspaceFrame<Route extends { screenId: string }>({
  config,
  input,
  children,
}: ChildProps<WorkspaceFrameConfig, WorkspaceFrameInput> & {
  children?: ReactNode | ((navigation: WorkspaceScreenNavigation<Route>) => ReactNode);
}) {
  const [registered, setRegistered] = useState(false);
  const [screen, openScreen] = useState<Route | null>(null);
  const frame = useRef<HTMLElement>(null);
  const closeScreen = () => {
    frame.current?.focus({ preventScroll: true });
    openScreen(null);
  };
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
  useLayoutEffect(() => {
    if (!visible) {
      openScreen(null);
      return;
    }
    return input.registerHome((id) => {
      if (id !== config.workspaceId) return { ok: false, error: `Workspace is not active: ${id}` };
      openScreen(null);
      return { ok: true };
    });
  }, [visible, config.workspaceId, input.registerHome]);
  return (
    <Box
      component="section"
      ref={frame}
      tabIndex={-1}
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
      {typeof children === 'function'
        ? visible && children({ screen, openScreen, closeScreen })
        : children}
    </Box>
  );
}
