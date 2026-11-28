import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { boundsStyle, configuredSx } from '@logic/Appearance.ts';
import { defineChild } from '@logic/AreaDiscovery.ts';
import type { ChildProps, ConfigReport } from '@logic/AreaDiscovery.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import { hasRequestPort, hasStatePort } from '@logic/ParentConnections.ts';
import type {
  LibrarySidebarPorts,
  LibrarySidebarNavigationInput,
} from './LibrarySidebarContract.ts';
import type { WorkspaceRegistration, WorkspaceResult } from '@logic/WorkspacePorts.ts';
import { finite, isId, isObject, validBounds } from '@logic/VisualConfig.ts';
import type { Bounds } from '@logic/VisualConfig.ts';

// CONFIG AND CONTRACT — entries, markers and relative arrangement belong to JSON.
export interface LibrarySidebarEntry {
  id: string;
  workspaceId: string;
  label: string;
  marker: string;
  bounds: Bounds;
}
export interface LibrarySidebarNavigationConfig extends ResolvedConfig {
  entries: LibrarySidebarEntry[];
  markerWidth: number;
  parts: Record<'entry', ResolvedPart>;
}
const entry = (value: unknown): value is LibrarySidebarEntry =>
  isObject(value) &&
  Object.keys(value).length === 5 &&
  isId(value.id) &&
  isId(value.workspaceId) &&
  typeof value.label === 'string' &&
  Boolean(value.label.trim()) &&
  typeof value.marker === 'string' &&
  Boolean(value.marker.trim()) &&
  validBounds(value.bounds);
export function validateNavigation(
  config: ResolvedConfig,
  report: ConfigReport,
): config is LibrarySidebarNavigationConfig {
  let valid = hasParts(config, ['entry']) && finite(config.markerWidth, 1, 100);
  const entries = config.entries;
  if (
    !Array.isArray(entries) ||
    !entries.length ||
    !entries.every(entry) ||
    new Set(entries.map((item) => item.id)).size !== entries.length ||
    new Set(entries.map((item) => item.workspaceId)).size !== entries.length
  )
    valid = false;
  if (!valid)
    report('entries', 'unique navigation/workspace pairs and configured entry visuals', entries);
  return valid;
}

// LOGIC AND CALCULATIONS — one navigation owner validates availability and selection.
export function createNavigationState(workspaceIds: readonly string[]) {
  const available = new Map<string, string>();
  const listeners = new Set<() => void>();
  let snapshot: {
    mode: 'expanded' | 'collapsed';
    activeId: string | null;
    availableIds: readonly string[];
  } = {
    mode: 'expanded',
    activeId: null,
    availableIds: [],
  };
  const publish = (activeId: string | null = snapshot.activeId, mode = snapshot.mode) => {
    const availableIds = workspaceIds.filter((id) => available.has(id));
    if (
      activeId === snapshot.activeId &&
      mode === snapshot.mode &&
      availableIds.length === snapshot.availableIds.length &&
      availableIds.every((id, index) => id === snapshot.availableIds[index])
    )
      return;
    snapshot = { mode, activeId, availableIds };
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
    toggle(): WorkspaceResult {
      publish(snapshot.activeId, snapshot.mode === 'expanded' ? 'collapsed' : 'expanded');
      return { ok: true };
    },
    select(id: string): WorkspaceResult {
      if (!workspaceIds.includes(id) || !available.has(id))
        return { ok: false, error: `Workspace is unavailable: ${id}` };
      publish(id);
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
      const first = workspaceIds[0];
      let active = snapshot.activeId;
      if (active !== null && !available.has(active)) active = null;
      if (active === null && first && available.has(first)) active = first;
      publish(active);
      return { ok: true };
    },
  };
}

// CHILD REGISTRATION — only callbacks and publication endpoints cross the parent.
const accepts = (value: unknown): value is LibrarySidebarPorts =>
  hasStatePort(value, 'layoutMode', 'ui.layout.mode') &&
  hasStatePort(value, 'activeWorkspace', 'ui.workspace.active') &&
  hasRequestPort(value, 'toggleSidebar', 'ui.sidebar.toggle', 'ui.workspace.result') &&
  hasRequestPort(value, 'registerWorkspace', 'ui.workspace.registration', 'ui.workspace.result');
export const child = defineChild(
  'LibrarySidebar',
  LibrarySidebarNavigation,
  validateNavigation,
  {
    componentId: 'library.navigation',
    configKeys: ['entries', 'markerWidth'],
    partKeys: ['entry'],
  },
  accepts,
  (ports, report): LibrarySidebarNavigationInput => ({
    registerToggle: ports.toggleSidebar.register,
    registerWorkspace: ports.registerWorkspace.register,
    publishMode: ports.layoutMode.publish,
    publishActive: ports.activeWorkspace.publish,
    report,
  }),
);

// STATE AND COORDINATION — layout, selection and availability live in this feature.
export default function LibrarySidebarNavigation({
  config,
  input,
}: ChildProps<LibrarySidebarNavigationConfig, LibrarySidebarNavigationInput>) {
  const [navigation] = useState(() =>
    createNavigationState(config.entries.map((item) => item.workspaceId)),
  );
  const snapshot = useSyncExternalStore(navigation.subscribe, navigation.getSnapshot);
  useLayoutEffect(() => {
    const publish = () => {
      const current = navigation.getSnapshot();
      input.publishMode(current.mode);
      input.publishActive(current.activeId);
    };
    const releaseToggle = input.registerToggle(() => navigation.toggle());
    const releaseWorkspace = input.registerWorkspace(navigation.register);
    const unsubscribe = navigation.subscribe(publish);
    publish();
    return () => {
      unsubscribe();
      releaseWorkspace();
      releaseToggle();
    };
  }, [
    navigation,
    input.registerToggle,
    input.registerWorkspace,
    input.publishMode,
    input.publishActive,
  ]);
  const collapsed = snapshot.mode === 'collapsed';
  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const available = navigation.getSnapshot().availableIds;
      const missing = config.entries
        .filter((item) => !available.includes(item.workspaceId))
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
  const select = (workspaceId: string) => {
    const result = navigation.select(workspaceId);
    if (!result.ok)
      input.report({
        code: 'WORKSPACE_OPEN_FAILED',
        expected: 'available paired workspace',
        actual: result.error,
      });
  };

  // UI AND LOCAL EVENTS — one configured control per entry in either sidebar mode.
  return (
    <Box
      component="nav"
      aria-label={config.label}
      className="fill"
      data-sidebar-mode={snapshot.mode}
      sx={{ ...configuredSx(config), position: 'relative' }}
    >
      {config.entries.map((item) => {
        const selected = snapshot.activeId === item.workspaceId;
        return (
          <ButtonBase
            key={item.id}
            aria-label={item.label}
            title={item.label}
            aria-controls={item.workspaceId}
            aria-pressed={selected}
            disabled={!snapshot.availableIds.includes(item.workspaceId)}
            disableRipple
            onClick={() => select(item.workspaceId)}
            sx={{
              ...configuredSx(config.parts.entry),
              ...(selected ? configuredSx(config.parts.entry, 'active') : {}),
              ...boundsStyle(item.bounds),
              position: 'absolute',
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
                width: `${collapsed ? 100 : config.markerWidth}%`,
              }}
            >
              {item.marker}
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
