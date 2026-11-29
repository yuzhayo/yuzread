import { contract, createRequest, createState } from './ParentConnections.ts';
import { isId, isObject, oneOf } from './VisualConfig.ts';

// CONFIG AND CONTRACT — identity-only relay mechanics used by navigation and surfaces.
export interface WorkspaceRegistration {
  action: 'attach' | 'detach';
  id: string;
  owner: string;
}
export type WorkspaceResult = { ok: true } | { ok: false; error: string };
const resultContract = contract(
  'ui.workspace.result',
  (value: unknown): value is WorkspaceResult =>
    isObject(value) &&
    ((value.ok === true && Object.keys(value).length === 1) ||
      (value.ok === false && Object.keys(value).length === 2 && typeof value.error === 'string')),
);
export const createWorkspaceRegistrationPort = () =>
  createRequest(
    contract(
      'ui.workspace.registration',
      (value: unknown): value is WorkspaceRegistration =>
        isObject(value) &&
        Object.keys(value).length === 3 &&
        oneOf(value.action, ['attach', 'detach'] as const) &&
        isId(value.id) &&
        isId(value.owner),
    ),
    resultContract,
    { ok: false, error: 'Workspace navigation is unavailable' },
  );
export const createActiveWorkspacePort = () =>
  createState(
    contract(
      'ui.workspace.active',
      (value: unknown): value is string | null => value === null || isId(value),
    ),
    null,
  );
export const createWorkspaceHomePort = () =>
  createRequest(contract('ui.workspace.home', isId), resultContract, {
    ok: false,
    error: 'Workspace home is unavailable',
  });
export const createSidebarTogglePort = () =>
  createRequest(
    contract('ui.sidebar.toggle', (value: unknown): value is null => value === null),
    resultContract,
    { ok: false, error: 'Sidebar navigation is unavailable' },
  );
