import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { errorText, isRecord } from '../WindowConfig.cjs';
import type {
  LibraryAppearanceRole,
  LibraryAppearanceSnapshot,
  LibraryAppearanceResult,
} from '../../ShellHost.js';

export async function createLibraryAppearanceState(
  directory: string,
  roles: LibraryAppearanceRole[],
) {
  const file = path.join(directory, 'library-appearance.json');
  const fields = new Map<string, { initial: number | string; max: number }>();
  for (const role of roles)
    for (const [field, initial] of Object.entries(role.defaults))
      fields.set(`${role.id}.${field}`, { initial, max: role.maxSize });
  const valid = (id: string, value: unknown): value is number | string => {
    const field = fields.get(id);
    if (!field) return false;
    return typeof field.initial === 'number'
      ? typeof value === 'number' && Number.isInteger(value) && value >= 10 && value <= field.max
      : typeof value === 'string' &&
          /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value) &&
          (id !== 'window.fill' || value.length === 7);
  };
  let state: LibraryAppearanceSnapshot = { revision: 0, values: {}, error: '' };
  try {
    const stored: unknown = JSON.parse(await fs.readFile(file, 'utf8'));
    if (!isRecord(stored) || stored.version !== 1 || !isRecord(stored.values))
      throw new Error('Unsupported appearance file');
    const values: Record<string, string | number> = {};
    for (const [id, value] of Object.entries(stored.values)) {
      if (!valid(id, value)) throw new Error(`Invalid saved appearance: ${id}`);
      values[id] = value;
    }
    state = { ...state, values };
  } catch (e) {
    if (!isRecord(e) || e.code !== 'ENOENT') state = { ...state, error: errorText(e) };
  }
  let pending = Promise.resolve(),
    closed = false;
  const sameValues = (a: Record<string, string | number>, b: Record<string, string | number>) =>
    Object.keys(a).length === Object.keys(b).length &&
    Object.entries(a).every(([id, value]) => b[id] === value);
  async function commit(next: Record<string, string | number>): Promise<LibraryAppearanceResult> {
    if (sameValues(next, state.values)) return { ok: true, snapshot: state };
    await fs.mkdir(directory, { recursive: true });
    const tmp = `${file}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(tmp, JSON.stringify({ version: 1, values: next }, null, 2) + '\n', {
        flag: 'wx',
      });
      await fs.rename(tmp, file);
    } finally {
      await fs.rm(tmp, { force: true });
    }
    state = { revision: state.revision + 1, values: next, error: '' };
    return { ok: true, snapshot: state };
  }
  async function apply(edit: unknown): Promise<LibraryAppearanceResult> {
    try {
      if (state.error) throw new Error(state.error);
      if (!isRecord(edit)) throw new Error('Invalid appearance change');
      if ('values' in edit) {
        if (Object.keys(edit).length !== 1 || !isRecord(edit.values))
          throw new Error('Invalid appearance batch');
        const next = { ...state.values };
        for (const [id, raw] of Object.entries(edit.values)) {
          const field = fields.get(id);
          if (!field) throw new Error('Unknown appearance setting');
          if (raw === null) {
            delete next[id];
            continue;
          }
          if (!valid(id, raw)) throw new Error('Invalid appearance value');
          const normalized = typeof raw === 'string' ? raw.toLowerCase() : raw;
          if (normalized === field.initial) delete next[id];
          else next[id] = normalized;
        }
        return await commit(next);
      }
      if (typeof edit.id !== 'string' || Object.keys(edit).length !== 2)
        throw new Error('Invalid appearance change');
      const id = edit.id,
        field = fields.get(id);
      if (!field) throw new Error('Unknown appearance setting');
      const previous = state.values[id] ?? field.initial;
      let value: unknown = edit.value;
      if ('step' in edit) {
        if ((edit.step !== 1 && edit.step !== -1) || typeof previous !== 'number')
          throw new Error('Invalid font step');
        value = Math.min(field.max, Math.max(10, previous + edit.step));
      }
      if ('rgb' in edit) {
        if (
          typeof previous !== 'string' ||
          typeof edit.rgb !== 'string' ||
          !/^#[\da-f]{6}$/i.test(edit.rgb)
        )
          throw new Error('Invalid RGB color');
        value = edit.rgb + previous.slice(7);
      }
      if ('alpha' in edit) {
        const alpha = edit.alpha;
        if (
          id === 'window.fill' ||
          typeof previous !== 'string' ||
          typeof alpha !== 'number' ||
          !Number.isInteger(alpha) ||
          alpha < 0 ||
          alpha > 255
        )
          throw new Error('Invalid opacity');
        value = previous.slice(0, 7) + (alpha === 255 ? '' : alpha.toString(16).padStart(2, '0'));
      }
      if (value !== null && !valid(id, value)) throw new Error('Invalid appearance value');
      const next = { ...state.values };
      const normalized = typeof value === 'string' ? value.toLowerCase() : value;
      if (normalized === null || normalized === field.initial) delete next[id];
      else next[id] = normalized;
      return await commit(next);
    } catch (e) {
      return { ok: false, error: errorText(e) };
    }
  }
  return {
    snapshot: () => state,
    change(edit: unknown): Promise<LibraryAppearanceResult> {
      if (closed) return Promise.resolve({ ok: false, error: 'Library is closing' });
      const work = pending.then(() => apply(edit));
      pending = work.then(
        () => undefined,
        () => undefined,
      );
      return work;
    },
    close() {
      closed = true;
      return pending;
    },
  };
}
