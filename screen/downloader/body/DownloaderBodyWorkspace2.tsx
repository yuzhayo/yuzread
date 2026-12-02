import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import Typography from '@mui/material/Typography';
import WorkspaceFrame, {
  acceptsWorkspaceFrame,
  validateWorkspaceFrame,
  workspaceFrameInput,
} from '@ui/WorkspaceFrame.tsx';
import type {
  WorkspaceFrameConfig,
  WorkspaceFrameInput,
  WorkspaceFramePorts,
} from '@ui/WorkspaceFrame.tsx';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ChildRegistration, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';

// CONFIG AND CONTRACT — Workspace 2 (DOWNLOAD): the shell every Downloader workspace starts with.
export const skeletonParts = ['action', 'body'] as const;
interface Workspace2Config extends WorkspaceFrameConfig {
  parts: Record<'action' | 'body', ResolvedPart>;
}
function validateWorkspace(
  config: ResolvedConfig,
  report: ConfigReport,
): config is Workspace2Config {
  const frame = validateWorkspaceFrame(config, report);
  const parts = hasParts(config, skeletonParts);
  if (!parts) report('parts', skeletonParts, config.parts);
  return frame && parts;
}

// UI AND LOCAL EVENTS — action band plus an empty body until the queue feature owns them.
function DownloaderBodyWorkspace2({
  config,
  input,
}: ChildProps<Workspace2Config, WorkspaceFrameInput>) {
  return (
    <WorkspaceFrame config={config} input={input}>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
          width: '100%',
          height: `${config.parts.action.size.height}%`,
          minHeight: 44,
          px: 2,
          boxSizing: 'border-box',
          flexShrink: 0,
          ...configuredSx(config.parts.action),
        }}
      >
        <Typography variant="subtitle2" sx={{ letterSpacing: 1.2 }}>
          {config.label}
        </Typography>
        <Typography variant="caption" sx={{ opacity: 0.4 }}>
          Action area · not configured yet
        </Typography>
      </Box>
      <Box
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 0,
        }}
      >
        <Typography variant="body2" sx={{ opacity: 0.3 }}>
          DOWNLOAD workspace
        </Typography>
      </Box>
    </WorkspaceFrame>
  );
}

// CHILD REGISTRATION — the parent discovers this identity and places it by declaration.
export const child: ChildRegistration = defineChild<
  Workspace2Config,
  WorkspaceFrameInput,
  WorkspaceFramePorts
>(
  'DownloaderBody',
  DownloaderBodyWorkspace2,
  validateWorkspace,
  {
    componentId: 'downloader.workspace2',
    configKeys: ['workspaceId', 'parts'],
    partKeys: skeletonParts,
  },
  (value): value is WorkspaceFramePorts => acceptsWorkspaceFrame(value),
  (ports, report) => workspaceFrameInput(ports, report),
);
