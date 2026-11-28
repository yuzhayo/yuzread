import { contract, createState, hasStatePort } from './ParentConnections.ts';
import type { Cleanup, ParentPort } from './ParentConnections.ts';
import { isId, isObject, validBounds } from './VisualConfig.ts';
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
