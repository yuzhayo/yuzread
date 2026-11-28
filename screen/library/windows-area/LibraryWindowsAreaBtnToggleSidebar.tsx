import Box from '@mui/material/Box';
import ActionButton, { hasActionIcon } from '@ui/ActionButton.tsx';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport, IssueReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedConfig } from '@logic/ConfigValidation.ts';
import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '@logic/ParentConnections.ts';
import type { WorkspaceResult } from '@logic/WorkspacePorts.ts';
import { errorText, isObject } from '@logic/VisualConfig.ts';

// CONFIG AND CONTRACT — header control forwards a toggle, never owns sidebar state.
interface ToggleConfig extends ResolvedConfig {
  icon: string;
  labels: { expand: string; collapse: string };
}
interface TogglePorts {
  toggleSidebar: RequestPort<null, WorkspaceResult>;
  layoutMode: StatePort<string | null>;
}
interface ToggleInput {
  collapsed: boolean;
  toggle(value: null): Promise<WorkspaceResult>;
  report: IssueReport;
}
function validate(config: ResolvedConfig, report: ConfigReport): config is ToggleConfig {
  const labels = config.labels;
  const valid =
    hasActionIcon(config.icon) &&
    isObject(labels) &&
    Object.keys(labels).length === 2 &&
    typeof labels.expand === 'string' &&
    Boolean(labels.expand.trim()) &&
    typeof labels.collapse === 'string' &&
    Boolean(labels.collapse.trim());
  if (!valid) report('labels', 'expand/collapse labels and registered icon', labels);
  return valid;
}
const accepts = (value: unknown): value is TogglePorts =>
  hasRequestPort(value, 'toggleSidebar', 'ui.sidebar.toggle', 'ui.workspace.result') &&
  hasStatePort(value, 'layoutMode', 'ui.layout.mode');
export const child = defineChild(
  'LibraryWindowsArea',
  LibraryWindowsAreaBtnToggleSidebar,
  validate,
  { componentId: 'library.toggleSidebar', configKeys: ['icon', 'labels'] },
  accepts,
  (ports, report): ToggleInput => ({
    collapsed: ports.layoutMode.getSnapshot() === 'collapsed',
    toggle: ports.toggleSidebar.request,
    report,
  }),
);

// UI AND LOCAL EVENTS — persistent control stays visible inside the hover-only caption.
export default function LibraryWindowsAreaBtnToggleSidebar({
  config,
  input,
}: ChildProps<ToggleConfig, ToggleInput>) {
  const toggle = async () => {
    try {
      const result = await input.toggle(null);
      if (!result.ok) throw new Error(result.error);
    } catch (error) {
      input.report({
        code: 'SIDEBAR_TOGGLE_FAILED',
        expected: 'connected sidebar toggle',
        actual: errorText(error),
      });
    }
  };
  return (
    <Box className="fill" sx={{ visibility: 'visible' }}>
      <ActionButton
        config={config}
        icon={config.icon}
        label={input.collapsed ? config.labels.expand : config.labels.collapse}
        expanded={!input.collapsed}
        controls="librarySidebar"
        onClick={() => {
          void toggle();
        }}
      />
    </Box>
  );
}
