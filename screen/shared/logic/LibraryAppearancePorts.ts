import type { LibraryAppearanceData, LibraryAppearanceChange, Result } from '../../../ShellHost.js';
import {
  contract,
  createRequest,
  createState,
  hasRequestPort,
  hasStatePort,
} from './ParentConnections.ts';
import { finite, isObject } from './VisualConfig.ts';

const scalar = (v: unknown): v is number | string =>
  (typeof v === 'string' && /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(v)) ||
  (Number.isInteger(v) && finite(v, 10, 96));
const values = (v: unknown): boolean => isObject(v) && Object.values(v).every(scalar);
const appearanceChange = (v: unknown): v is LibraryAppearanceChange => {
  if (!isObject(v)) return false;
  if ('values' in v)
    return (
      Object.keys(v).length === 1 &&
      isObject(v.values) &&
      Object.values(v.values).every((value) => value === null || scalar(value))
    );
  return (
    typeof v.id === 'string' &&
    Object.keys(v).length === 2 &&
    (v.step === 1 ||
      v.step === -1 ||
      v.value === null ||
      scalar(v.value) ||
      (typeof v.rgb === 'string' && /^#[\da-f]{6}$/i.test(v.rgb)) ||
      (Number.isInteger(v.alpha) && finite(v.alpha, 0, 255)))
  );
};
export function createAppearancePorts(initial: LibraryAppearanceData | null = null) {
  const result = contract(
    'ui.result',
    (v: unknown): v is Result =>
      isObject(v) && (v.ok === true || (v.ok === false && typeof v.error === 'string')),
  );
  return {
    frameColorPicker: createRequest(
      contract('library.picker.frame', (v: unknown): v is null => v === null),
      result,
      { ok: false, error: 'Library picker drag support is unavailable' },
    ),
    appearance: createState(
      contract(
        'library.appearance',
        (v: unknown): v is LibraryAppearanceData | null =>
          v === null ||
          (isObject(v) &&
            isObject(v.snapshot) &&
            Number.isSafeInteger(v.snapshot.revision) &&
            typeof v.snapshot.error === 'string' &&
            values(v.snapshot.values) &&
            Array.isArray(v.roles) &&
            v.roles.every(
              (r: unknown) =>
                isObject(r) &&
                typeof r.id === 'string' &&
                /^[a-z][a-zA-Z0-9]*$/.test(r.id) &&
                typeof r.label === 'string' &&
                typeof r.sample === 'string' &&
                typeof r.area === 'string' &&
                finite(r.maxSize, 10, 96) &&
                values(r.defaults),
            )),
      ),
      initial,
    ),
    changeAppearance: createRequest(
      contract('library.appearance.change', appearanceChange),
      result,
      { ok: false, error: 'Appearance settings unavailable' },
    ),
  };
}
export type AppearancePorts = ReturnType<typeof createAppearancePorts>;
export const hasAppearancePorts = (v: unknown): v is AppearancePorts =>
  hasStatePort(v, 'appearance', 'library.appearance') &&
  hasRequestPort(v, 'frameColorPicker', 'library.picker.frame', 'ui.result') &&
  hasRequestPort(v, 'changeAppearance', 'library.appearance.change', 'ui.result');
