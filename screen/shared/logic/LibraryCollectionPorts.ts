import type {
  LibraryCollectionCommand,
  LibraryCollectionResult,
  Result,
} from '../../../ShellHost.js';
import {
  contract,
  createRequest,
  createState,
  hasStatePort,
  hasRequestPort,
} from './ParentConnections.ts';
import { isObject } from './VisualConfig.ts';

const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s: unknown) => typeof s === 'string');
const ordinal = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
function snapshot(v: unknown): v is LibraryCollectionResult | null {
  if (v === null) return true;
  if (!isObject(v)) return false;
  if (v.ok === false) return typeof v.error === 'string';
  const c = v.collection;
  return (
    v.ok === true &&
    isObject(c) &&
    c.version === 1 &&
    ordinal(c.revision) &&
    typeof c.folder === 'string' &&
    Array.isArray(c.groups) &&
    c.groups.every(
      (g: unknown) => isObject(g) && typeof g.id === 'string' && typeof g.name === 'string',
    ) &&
    Array.isArray(c.titles) &&
    c.titles.every(
      (t: unknown) =>
        isObject(t) &&
        typeof t.id === 'string' &&
        (t.name === undefined || typeof t.name === 'string') &&
        ordinal(t.addedOrder) &&
        strings(t.groupIds),
    )
  );
}
function command(v: unknown): v is LibraryCollectionCommand {
  if (!isObject(v)) return false;
  switch (v.action) {
    case 'chooseFolder':
      return true;
    case 'addGroup':
      return typeof v.name === 'string';
    case 'removeGroup':
      return typeof v.groupId === 'string';
    case 'membership':
      return (
        typeof v.groupId === 'string' &&
        typeof v.titleId === 'string' &&
        typeof v.included === 'boolean'
      );
    default:
      return false;
  }
}
export function createLibraryCollectionPorts(initial: LibraryCollectionResult | null = null) {
  return {
    collection: createState(contract('library.collection', snapshot), initial),
    changeCollection: createRequest(
      contract('library.collection.command', command),
      contract(
        'ui.result',
        (v: unknown): v is Result =>
          isObject(v) && (v.ok === true || (v.ok === false && typeof v.error === 'string')),
      ),
      { ok: false, error: 'Library collection is unavailable' },
    ),
  };
}
export type LibraryCollectionPorts = ReturnType<typeof createLibraryCollectionPorts>;
export const hasCollectionPorts = (v: unknown): v is LibraryCollectionPorts =>
  hasStatePort(v, 'collection', 'library.collection') &&
  hasRequestPort(v, 'changeCollection', 'library.collection.command', 'ui.result');
