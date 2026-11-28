import { contract, createState, hasStatePort } from './ParentConnections.ts';
import type { Cleanup, ParentPort } from './ParentConnections.ts';
import { isId, isObject, validBounds, finite } from './VisualConfig.ts';
import type { Bounds } from './VisualConfig.ts';

// CONFIG AND CONTRACT — optional parent-scoped layout modes, without application policy.
export interface AreaLayoutConfig {
  port: string;
  group: string;
  defaultMode: string;
  variants: Record<string, Bounds>;
}
export interface AreaLayoutBinding {
  getSnapshot(): Bounds;
  subscribe(listener: () => void): Cleanup;
  dispose(): void;
}
export const createLayoutModePort = () =>
  createState(
    contract(
      'ui.layout.mode',
      (value: unknown): value is string | null => value === null || isId(value),
    ),
    null,
  );
export function isAreaLayoutConfig(value: unknown): value is AreaLayoutConfig {
  return (
    isObject(value) &&
    Object.keys(value).length === 4 &&
    isId(value.port) &&
    isId(value.group) &&
    isId(value.defaultMode) &&
    isObject(value.variants) &&
    Object.keys(value.variants).length > 0 &&
    Object.keys(value.variants).length <= 32 &&
    Object.entries(value.variants).every(([mode, bounds]) => isId(mode) && validBounds(bounds)) &&
    Object.hasOwn(value.variants, value.defaultMode)
  );
}
export const sameBounds = (left: Bounds, right: Bounds) =>
  left.x === right.x &&
  left.y === right.y &&
  left.width === right.width &&
  left.height === right.height;

// STATE AND COORDINATION — cache valid placement; subscriptions belong to this binding.
export function bindAreaLayout(
  config: AreaLayoutConfig,
  ports: Record<string, ParentPort>,
  invalidMode: (value: unknown) => void,
): AreaLayoutBinding {
  if (!hasStatePort(ports, config.port, 'ui.layout.mode'))
    throw new TypeError(`Layout requires a compatible state port: ${config.port}`);
  const port = ports[config.port];
  const initial = config.variants[config.defaultMode];
  if (!port || !initial) throw new TypeError('Layout has no default placement');
  let snapshot = initial;
  const listeners = new Set<() => void>();
  const update = () => {
    const value = port.getSnapshot();
    const mode = value === null ? config.defaultMode : value;
    const next =
      typeof mode === 'string' && Object.hasOwn(config.variants, mode)
        ? config.variants[mode]
        : undefined;
    if (!next) {
      invalidMode(value);
      return;
    }
    if (snapshot === next) return;
    snapshot = next;
    listeners.forEach((listener) => listener());
  };
  update();
  const disconnect = port.subscribe(update);
  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      disconnect();
      listeners.clear();
    },
  };
}

// CONFIG AND CONTRACT — a flow area joins one horizontal row instead of owning an x/width.
// Bounds stay the vertical band; the row divides that band by each member's own stretch rule.
export type AreaFlowConfig =
  | { row: string; order: number; grow: 0; port: string; rail: number; mode: string }
  | { row: string; order: number; grow: 1 };
export interface AreaFlowBinding {
  row: string;
  order: number;
  grow: 0 | 1;
  getBasis(): number;
  subscribe(listener: () => void): Cleanup;
  dispose(): void;
}
export function isAreaFlowConfig(value: unknown): value is AreaFlowConfig {
  if (!isObject(value) || !isId(value.row) || !Number.isInteger(value.order)) return false;
  if (typeof value.order !== 'number' || value.order < 0 || value.order > 31) return false;
  if (!Object.hasOwn(value, 'grow')) return false;
  if (value.grow === 1) return Object.keys(value).length === 3;
  if (value.grow !== 0) return false;
  return (
    Object.keys(value).length === 6 &&
    isId(value.port) &&
    finite(value.rail, 24, 1000) &&
    isId(value.mode)
  );
}

// LOGIC — the fixed pane remembers its chosen width; collapse borrows the rail width.
export function bindAreaFlow(
  config: AreaFlowConfig,
  ports: Record<string, ParentPort>,
): AreaFlowBinding {
  if (config.grow === 1)
    return {
      row: config.row,
      order: config.order,
      grow: 1,
      getBasis: () => 0,
      subscribe: () => () => {},
      dispose() {},
    };
  if (!hasStatePort(ports, config.port, 'ui.sidebar.width'))
    throw new TypeError(`Flow pane requires a compatible width port: ${config.port}`);
  if (!hasStatePort(ports, config.mode, 'ui.layout.mode'))
    throw new TypeError(`Flow pane requires a compatible mode port: ${config.mode}`);
  const width = ports[config.port],
    mode = ports[config.mode];
  if (!width || !mode) throw new TypeError(`Flow pane has incomplete ports: ${config.port}`);
  const getBasis = () => {
    const value = width.getSnapshot();
    if (typeof value !== 'number') throw new TypeError('Flow pane width is not a number');
    return mode.getSnapshot() === 'collapsed' ? config.rail : value;
  };
  const listeners = new Set<() => void>();
  const detach = [width.subscribe(emit), mode.subscribe(emit)];
  function emit() {
    listeners.forEach((listener) => listener());
  }
  return {
    row: config.row,
    order: config.order,
    grow: 0,
    getBasis,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      detach.forEach((cleanup) => cleanup());
      listeners.clear();
    },
  };
}
