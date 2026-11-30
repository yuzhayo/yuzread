import type {
  LibraryCollectionCommand,
  LibraryCollectionResult,
  LibraryTitleRequest,
  LibraryTitleResult,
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
    (c.catalog === undefined ||
      (isObject(c.catalog) && typeof c.catalog.root === 'string' && ordinal(c.catalog.revision))) &&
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
        (t.addedUtcNs === undefined ||
          (typeof t.addedUtcNs === 'string' && /^-?[1-9]\d{0,27}$/.test(t.addedUtcNs))) &&
        strings(t.groupIds),
    )
  );
}
function command(v: unknown): v is LibraryCollectionCommand {
  if (!isObject(v)) return false;
  switch (v.action) {
    case 'chooseFolder':
    case 'scan':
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
export const createLibraryCollectionPort = (initial: LibraryCollectionResult | null = null) =>
  createState(contract('library.collection', snapshot), initial);
export function createLibraryCollectionPorts(initial: LibraryCollectionResult | null = null) {
  return {
    collection: createLibraryCollectionPort(initial),
    readTitle: createRequest(
      contract(
        'library.title.request',
        (v: unknown): v is LibraryTitleRequest =>
          isObject(v) &&
          typeof v.titleId === 'string' &&
          /^[\w.-]{1,128}$/.test(v.titleId) &&
          ordinal(v.revision) &&
          (v.kind === 'cover' || v.kind === 'chapters' || v.kind === 'releaseChapters'),
      ),
      contract(
        'library.title.result',
        (v: unknown): v is LibraryTitleResult =>
          isObject(v) &&
          (v.ok === false
            ? typeof v.error === 'string'
            : v.ok === true &&
              typeof v.titleId === 'string' &&
              ordinal(v.revision) &&
              (v.kind === 'releaseChapters' ||
                (v.kind === 'cover' &&
                  (v.image === null ||
                    (typeof v.image === 'string' &&
                      v.image.length <= 350000 &&
                      /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v.image)))) ||
                (v.kind === 'chapters' && strings(v.chapters) && v.chapters.length <= 10000))),
      ),
      { ok: false, error: 'Library title is unavailable' },
    ),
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
export const hasFolderPorts = (
  v: unknown,
): v is Pick<LibraryCollectionPorts, 'collection' | 'changeCollection'> =>
  hasStatePort(v, 'collection', 'library.collection') &&
  hasRequestPort(v, 'changeCollection', 'library.collection.command', 'ui.result');
export const hasCollectionPorts = (v: unknown): v is LibraryCollectionPorts =>
  hasFolderPorts(v) &&
  hasRequestPort(v, 'readTitle', 'library.title.request', 'library.title.result');
