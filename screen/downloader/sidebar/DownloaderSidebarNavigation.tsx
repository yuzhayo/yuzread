import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { boundsStyle, configuredSx } from '@logic/Appearance.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import type { RequestPort, StatePort } from '@logic/ParentConnections.ts';
import type { DownloaderSidebarNavigationInput } from './DownloaderSidebarContract.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '@logic/WorkspacePorts.ts';
import { errorText, finite, isId, isObject, validBounds } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';
const badges = {
  comix: new URL('./assets/comix.png', import.meta.url).href,
  download: new URL('./assets/download.png', import.meta.url).href,
  setting: new URL('./assets/setting.png', import.meta.url).href,
};
export type DownloaderBadge = keyof typeof badges;
export const isDownloaderBadge = (value: unknown): value is DownloaderBadge =>
  typeof value === 'string' && Object.hasOwn(badges, value);
function DownloaderSidebarBadge({ icon }: { icon: DownloaderBadge }) {
  return (
    <img
      alt=""
      draggable={false}
      src={badges[icon]}
      style={{
        display: 'block',
        width: '100%',
        height: '80%',
        maxWidth: 32,
        maxHeight: 32,
        objectFit: 'contain',
      }}
    />
  );
}

// CONFIG AND CONTRACT — older declarations can still supply a text marker instead of a badge.
export interface DownloaderSidebarEntry {
  id: string;
  workspaceId: string;
  label: string;
  marker?: string;
  icon?: DownloaderBadge;
  bounds?: Bounds;
}
export interface DownloaderSidebarNavigationConfig extends ResolvedConfig {
  entries: DownloaderSidebarEntry[];
  startupWorkspaceId?: string;
  markerWidth: number;
  topInsetPx?: number;
  spacingPx?: number;
  rowHeightPercent?: number;
  parts: Record<'entry', ResolvedPart>;
}
const entry = (value: unknown): value is DownloaderSidebarEntry =>
  isObject(value) &&
  Object.keys(value).length === (value.bounds === undefined ? 4 : 5) &&
  isId(value.id) &&
  isId(value.workspaceId) &&
  typeof value.label === 'string' &&
  Boolean(value.label.trim()) &&
  ((value.icon === undefined && typeof value.marker === 'string' && !!value.marker.trim()) ||
    (value.marker === undefined && isDownloaderBadge(value.icon))) &&
  (value.bounds === undefined || validBounds(value.bounds));
export function validateNavigation(
  config: ResolvedConfig,
  report: ConfigReport,
): config is DownloaderSidebarNavigationConfig {
  const entries = config.entries;
  if (
    !hasParts(config, ['entry']) ||
    !finite(config.markerWidth, 1, 100) ||
    (config.topInsetPx !== undefined && !finite(config.topInsetPx, 0, 64)) ||
    !Array.isArray(entries) ||
    !entries.length ||
    !entries.every(entry) ||
    !(config.spacingPx === undefined
      ? config.rowHeightPercent === undefined && entries.every((item) => item.bounds !== undefined)
      : finite(config.spacingPx, 1, 16) &&
        finite(config.rowHeightPercent, 1, 100) &&
        config.topInsetPx === undefined &&
        entries.every((item) => item.bounds === undefined)) ||
    new Set(entries.map((item) => item.id)).size !== entries.length ||
    new Set(entries.map((item) => item.workspaceId)).size !== entries.length
  ) {
    report('entries', 'unique navigation/workspace pairs and entry visuals', entries);
    return false;
  }
  if (
    config.startupWorkspaceId !== undefined &&
    !entries.some((item) => item.workspaceId === config.startupWorkspaceId)
  ) {
    report('startupWorkspaceId', 'a declared workspace ID', config.startupWorkspaceId);
    return false;
  }
  return true;
}

// LOGIC AND CALCULATIONS — availability registry; selection and collapse live in parent ports.
export function createNavigationState(workspaceIds: readonly string[]) {
  const available = new Map<string, string>();
  const listeners = new Set<() => void>();
  let snapshot: readonly string[] = [];
  const publish = () => {
    const next = workspaceIds.filter((id) => available.has(id));
    if (next.length === snapshot.length && next.every((id, index) => id === snapshot[index]))
      return;
    snapshot = next;
    listeners.forEach((listener) => listener());
  };
  return {
    getSnapshot: () => snapshot,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    isAvailable: (id: string) => available.has(id),
    select(id: string): WorkspaceResult {
      if (!workspaceIds.includes(id) || !available.has(id))
        return { ok: false, error: `Workspace is unavailable: ${id}` };
      return { ok: true };
    },
    register(request: WorkspaceRegistration): WorkspaceResult {
      if (!workspaceIds.includes(request.id))
        return { ok: false, error: `Workspace has no sidebar pair: ${request.id}` };
      const owner = available.get(request.id);
      if (
        (owner !== undefined && owner !== request.owner) ||
        [...available].some(([id, item]) => item === request.owner && id !== request.id)
      )
        return { ok: false, error: `Duplicate workspace registration: ${request.id}` };
      if (request.action === 'attach') available.set(request.id, request.owner);
      else if (owner === request.owner) available.delete(request.id);
      publish();
      return { ok: true };
    },
  };
}

// CHILD REGISTRATION — navigation relays narrow parent-owned state endpoints.
type Ports = {
  layoutMode: StatePort<string | null>;
  activeWorkspace: StatePort<string | null>;
  openWorkspaceHome: RequestPort<string, WorkspaceResult>;
  toggleSidebar: RequestPort<null, WorkspaceResult>;
  registerWorkspace: RequestPort<WorkspaceRegistration, WorkspaceResult>;
};
const accepts = (value: unknown): value is Ports =>
  hasStatePort(value, 'layoutMode', 'ui.layout.mode') &&
  hasStatePort(value, 'activeWorkspace', 'ui.workspace.active') &&
  hasRequestPort(value, 'openWorkspaceHome', 'ui.workspace.home', 'ui.workspace.result') &&
  hasRequestPort(value, 'toggleSidebar', 'ui.sidebar.toggle', 'ui.workspace.result') &&
  hasRequestPort(value, 'registerWorkspace', 'ui.workspace.registration', 'ui.workspace.result');
export const child = defineChild(
  'DownloaderSidebar',
  DownloaderSidebarNavigation,
  validateNavigation,
  {
    componentId: 'downloader.navigation',
    configKeys: [
      'entries',
      'markerWidth',
      'startupWorkspaceId',
      'topInsetPx',
      'spacingPx',
      'rowHeightPercent',
    ],
    partKeys: ['entry'],
  },
  accepts,
  (ports, report): DownloaderSidebarNavigationInput => ({
    mode: () => ports.layoutMode.getSnapshot(),
    setMode: ports.layoutMode.publish,
    subscribeMode: ports.layoutMode.subscribe,
    active: () => ports.activeWorkspace.getSnapshot(),
    setActive: ports.activeWorkspace.publish,
    openWorkspaceHome: ports.openWorkspaceHome.request,
    subscribeActive: ports.activeWorkspace.subscribe,
    registerToggle: ports.toggleSidebar.register,
    registerWorkspace: ports.registerWorkspace.register,
    report,
  }),
);

// STATE AND COORDINATION — selection/availability live here; shared ports carry the choice.
export default function DownloaderSidebarNavigation({
  config,
  input,
}: ChildProps<DownloaderSidebarNavigationConfig, DownloaderSidebarNavigationInput>) {
  const [navigation] = useState(() =>
    createNavigationState(config.entries.map((item) => item.workspaceId)),
  );
  const pendingSelection = useRef<string | null>(config.startupWorkspaceId ?? null);
  const availableIds = useSyncExternalStore(navigation.subscribe, navigation.getSnapshot);
  const mode = useSyncExternalStore(input.subscribeMode, input.mode);
  const active = useSyncExternalStore(input.subscribeActive, input.active);
  useLayoutEffect(() => {
    const releaseToggle = input.registerToggle(() => {
      input.setMode(input.mode() === 'collapsed' ? 'expanded' : 'collapsed');
      return { ok: true };
    });
    const releaseWorkspace = input.registerWorkspace((request) => {
      const result = navigation.register(request);
      if (result.ok) {
        const current = input.active();
        const next = availableIdsFrom(navigation);
        const preferred = pendingSelection.current;
        if (preferred !== null && next.includes(preferred)) {
          pendingSelection.current = null;
          input.setActive(preferred);
        } else if (current === null || (current !== null && !next.includes(current))) {
          input.setActive(next[0] ?? null);
        }
      }
      return result;
    });
    return () => {
      releaseWorkspace();
      releaseToggle();
    };
  }, [input, navigation]);
  useEffect(() => {
    // LIFECYCLE — a remembered selection may arrive before its workspace registers.
    if (active !== null && !availableIds.includes(active)) pendingSelection.current = active;
  }, [active, availableIds]);
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const next = availableIdsFrom(navigation);
      const missing = config.entries
        .filter((item) => !next.includes(item.workspaceId))
        .map((item) => item.workspaceId);
      if (missing.length)
        input.report({
          code: 'WORKSPACE_PAIR_UNAVAILABLE',
          expected: 'registered workspace for every sidebar entry',
          actual: missing,
        });
    });
    return () => {
      active = false;
    };
  }, [navigation, config.entries, input.report]);
  const collapsed = mode === 'collapsed';
  const select = async (workspaceId: string) => {
    try {
      const available = navigation.select(workspaceId);
      if (!available.ok) throw new Error(available.error);
      pendingSelection.current = null;
      if (input.active() !== workspaceId) {
        input.setActive(workspaceId);
        return;
      }
      const result = await input.openWorkspaceHome(workspaceId);
      if (!result.ok) throw new Error(result.error);
    } catch (error) {
      input.report({
        code: 'WORKSPACE_OPEN_FAILED',
        expected: 'available paired workspace home',
        actual: errorText(error),
      });
    }
  };
  return (
    <Box
      component="nav"
      aria-label={config.label}
      className="fill"
      data-sidebar-mode={mode ?? 'expanded'}
      sx={{
        ...configuredSx(config),
        position: 'relative',
        ...(config.spacingPx !== undefined
          ? {
              flexDirection: 'column',
              alignItems: 'stretch',
              justifyContent: 'flex-start',
              padding: `${config.spacingPx}px`,
              gap: `${config.spacingPx}px`,
            }
          : {
              top: `${config.topInsetPx ?? 0}px`,
              height: `calc(100% - ${config.topInsetPx ?? 0}px)`,
            }),
      }}
    >
      {config.entries.map((item) => {
        const selected = active === item.workspaceId;
        return (
          <ButtonBase
            key={item.id}
            aria-label={item.label}
            title={item.label}
            aria-controls={item.workspaceId}
            aria-pressed={selected}
            disabled={!availableIds.includes(item.workspaceId)}
            disableRipple
            onClick={() => select(item.workspaceId)}
            sx={{
              ...configuredSx(config.parts.entry),
              ...(selected ? configuredSx(config.parts.entry, 'active') : {}),
              ...(item.bounds
                ? {
                    position: 'absolute',
                    ...boundsStyle(item.bounds),
                    ...(item.icon && {
                      height: `max(${item.bounds.height}%,var(--yr-nav-size,18px))`,
                      top: `max(${item.bounds.y}%,calc(var(--yr-nav-size,18px) * ${item.bounds.height ? item.bounds.y / item.bounds.height : 0}))`,
                    }),
                  }
                : {
                    position: 'relative',
                    flexShrink: 0,
                    height: `max(${config.rowHeightPercent}%,var(--yr-nav-size,18px))`,
                  }),
            }}
          >
            <Box
              component="span"
              aria-hidden="true"
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                height: '100%',
                width: `${collapsed ? 100 : config.markerWidth}%`,
              }}
            >
              {item.icon ? <DownloaderSidebarBadge icon={item.icon} /> : item.marker}
            </Box>
            {!collapsed && (
              <Box
                component="span"
                sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
              >
                {item.label}
              </Box>
            )}
          </ButtonBase>
        );
      })}
    </Box>
  );
}
function availableIdsFrom(state: ReturnType<typeof createNavigationState>): readonly string[] {
  return state.getSnapshot();
}
