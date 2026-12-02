import WindowControlButtons, { isWindowControlConfig } from '@ui/WindowControlButtons.tsx';
import type { WindowControlConfig } from '@ui/WindowControlButtons.tsx';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport, IssueReport } from '@logic/AreaDiscovery.ts';
import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '@logic/ParentConnections.ts';
import { errorText, isObject } from '@logic/VisualConfig.ts';
import { hasActionIcon } from '@ui/ActionButton.tsx';
import type { ActionIcon } from '@ui/ActionButton.tsx';
import type { WindowOperation, WindowActionResult, WindowState } from '../../../ShellHost.js';

// CONFIG AND CONTRACT — Downloader's three native window controls; no acquisition behavior.
export const componentId = 'downloader.windowControls';
export const configKeys = ['order', 'gap', 'labels', 'icons', 'restore', 'partAspectRatio'];
export const partKeys = ['minimize', 'defaultSize', 'close'];
interface DownloaderControlConfig extends WindowControlConfig {
  restore: { label: string; icon: ActionIcon };
}
function validate(
  config: Parameters<typeof isWindowControlConfig>[0],
  report: ConfigReport,
): config is DownloaderControlConfig {
  const restore = config.restore;
  const valid =
    isWindowControlConfig(config) &&
    isObject(restore) &&
    typeof restore.label === 'string' &&
    Boolean(restore.label.trim()) &&
    hasActionIcon(restore.icon);
  if (!valid) report('controls', 'configured labels, icons and window-control row', config);
  return valid;
}
interface DownloaderWindowsAreaControlPorts {
  action: RequestPort<WindowOperation, WindowActionResult>;
  windowState: StatePort<WindowState>;
}
interface DownloaderWindowsAreaControlInput {
  maximized: boolean;
  requestAction(operation: WindowOperation): Promise<WindowActionResult>;
  report: IssueReport;
}
const accepts = (value: unknown): value is DownloaderWindowsAreaControlPorts =>
  hasRequestPort(value, 'action', 'native.window.input', 'native.window.output') &&
  hasStatePort(value, 'windowState', 'native.window.state');
export const child = defineChild(
  'DownloaderWindowsArea',
  DownloaderWindowsAreaControls,
  validate,
  { componentId, configKeys, partKeys },
  accepts,
  (ports, report) => ({
    maximized: ports.windowState.getSnapshot().maximized,
    requestAction: ports.action.request,
    report,
  }),
);

// UI AND LOCAL EVENTS — this owner chooses the operations; native execution is relayed.
export default function DownloaderWindowsAreaControls({
  config,
  input,
}: ChildProps<DownloaderControlConfig, DownloaderWindowsAreaControlInput>) {
  const activate = async (operation: WindowOperation) => {
    try {
      const result = await input.requestAction(operation);
      if (!result.ok) throw new Error(result.error);
    } catch (error) {
      input.report({
        code: 'WINDOW_ACTION_FAILED',
        expected: 'successful native window operation',
        actual: errorText(error),
      });
    }
  };
  return (
    <WindowControlButtons
      config={
        input.maximized
          ? {
              ...config,
              labels: { ...config.labels, defaultSize: config.restore.label },
              icons: { ...config.icons, defaultSize: config.restore.icon },
            }
          : config
      }
      operations={{ minimize: 'minimize', defaultSize: 'toggleMaximize', close: 'close' }}
      onAction={(operation) => {
        void activate(operation);
      }}
    />
  );
}
