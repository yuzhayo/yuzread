import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  LibraryCollection,
  LibraryCollectionResult,
  LibraryTitleRecord,
  LibraryTitleRequest,
  LibraryTitleResult,
  Result,
} from '../../ShellHost.js';
import { errorText, isRecord } from '../WindowConfig.cjs';
import {
  directName,
  legacyFolderCreationTime,
  resolveListedArchive,
  scanFolders,
  titleDirectory,
  titleFiles,
} from './collection/LibraryCollectionTitleFiles.cjs';
import type {
  ListedArchive,
  ScannedTitle,
  TitleFolder,
} from './collection/LibraryCollectionTitleFiles.cjs';
import { createCoverCache } from './collection/LibraryCollectionCover.cjs';
import type { HistorySource } from './LibraryHistoryState.cjs';

interface StoredTitle extends LibraryTitleRecord {
  binding?: { root: string; identity: string; available: boolean };
}
interface StoredCollection extends Omit<LibraryCollection, 'version' | 'titles'> {
  version: 1 | 2;
  titles: StoredTitle[];
}
const sameRoot = (left: string, right: string) => path.relative(left, right) === '';
function active(title: StoredTitle, state: StoredCollection) {
  return state.catalog
    ? !!title.binding?.available && sameRoot(title.binding.root, state.catalog.root)
    : !title.binding;
}

const id = (v: unknown): v is string => typeof v === 'string' && /^[\w.-]{1,128}$/.test(v);
const name = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= 256;
const natural = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
function titleRequest(v: unknown): v is LibraryTitleRequest {
  return (
    isRecord(v) &&
    id(v.titleId) &&
    natural(v.revision) &&
    (v.kind === 'cover' ||
      ((v.kind === 'chapters' || v.kind === 'releaseChapters') && id(v.listId)))
  );
}
function storedCollection(v: unknown): v is StoredCollection {
  if (
    !isRecord(v) ||
    (v.version !== 1 && v.version !== 2) ||
    (v.version === 1
      ? v.catalog !== undefined
      : !isRecord(v.catalog) ||
        typeof v.catalog.root !== 'string' ||
        !path.isAbsolute(v.catalog.root) ||
        !natural(v.catalog.revision) ||
        !natural(v.revision) ||
        v.catalog.revision > v.revision) ||
    !natural(v.revision) ||
    typeof v.folder !== 'string' ||
    (v.folder && !path.isAbsolute(v.folder)) ||
    !Array.isArray(v.groups) ||
    !Array.isArray(v.titles)
  )
    return false;
  const groupIds = new Set<string>(),
    groupNames = new Set<string>(),
    titleIds = new Set<string>();
  for (const group of v.groups) {
    if (
      !isRecord(group) ||
      !id(group.id) ||
      !name(group.name) ||
      group.name.trim() !== group.name ||
      groupIds.has(group.id) ||
      groupNames.has(group.name.toLowerCase())
    )
      return false;
    groupIds.add(group.id);
    groupNames.add(group.name.toLowerCase());
  }
  for (const title of v.titles) {
    if (
      !isRecord(title) ||
      !id(title.id) ||
      titleIds.has(title.id) ||
      !natural(title.addedOrder) ||
      (title.addedUtcNs !== undefined &&
        title.addedUtcNs !== '0' &&
        !(typeof title.addedUtcNs === 'string' && /^-?[1-9]\d{0,27}$/.test(title.addedUtcNs))) ||
      (title.binding !== undefined &&
        (v.version !== 2 ||
          !directName(title.name) ||
          !isRecord(title.binding) ||
          typeof title.binding.root !== 'string' ||
          !path.isAbsolute(title.binding.root) ||
          typeof title.binding.identity !== 'string' ||
          typeof title.binding.available !== 'boolean')) ||
      (title.name !== undefined && !name(title.name)) ||
      (title.chapterCount !== undefined && !natural(title.chapterCount)) ||
      !Array.isArray(title.groupIds) ||
      !title.groupIds.every((g: unknown) => id(g) && groupIds.has(g)) ||
      new Set(title.groupIds).size !== title.groupIds.length
    )
      return false;
    titleIds.add(title.id);
  }
  return true;
}

// Old seed rows contained only a generated UUID, a slot number and empty memberships.
function isUntouchedDemoTitle(title: StoredTitle) {
  return (
    Object.keys(title).length === 3 &&
    /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(title.id) &&
    title.groupIds.length === 0
  );
}

function changeGroups(
  collection: StoredCollection,
  cmd: Record<string, unknown>,
): StoredCollection {
  if (cmd.action === 'addGroup') {
    const label = typeof cmd.name === 'string' ? cmd.name.trim() : '';
    if (!name(label)) throw new Error('Enter a group name of 1–256 characters.');
    if (collection.groups.some((g) => g.name.toLowerCase() === label.toLowerCase()))
      throw new Error('A group with that name already exists.');
    return { ...collection, groups: [...collection.groups, { id: randomUUID(), name: label }] };
  }
  const groupId = cmd.groupId;
  if (!id(groupId) || !collection.groups.some((g) => g.id === groupId))
    throw new Error('Group not found.');
  if (cmd.action === 'removeGroup')
    return {
      ...collection,
      groups: collection.groups.filter((g) => g.id !== groupId),
      titles: collection.titles.map((t) => ({
        ...t,
        groupIds: t.groupIds.filter((g) => g !== groupId),
      })),
    };
  if (cmd.action !== 'membership' || typeof cmd.included !== 'boolean')
    throw new Error('Invalid membership change.');
  const title = collection.titles.find((t) => t.id === cmd.titleId);
  if (!title || !active(title, collection)) throw new Error('Title not found.');
  if (title.groupIds.includes(groupId) === cmd.included) return collection;
  const groupIds = cmd.included
    ? [...title.groupIds, groupId]
    : title.groupIds.filter((g) => g !== groupId);
  return {
    ...collection,
    titles: collection.titles.map((t) => (t === title ? { ...t, groupIds } : t)),
  };
}

// Publish only after atomic replacement. Every command starts from the last committed state.
function reconcile(state: StoredCollection, folders: ScannedTitle[]): StoredCollection {
  const root = state.folder;
  const previous = state.titles.filter((t) => t.binding && sameRoot(t.binding.root, root));
  const matches = new Map<string, StoredTitle[]>();
  function key(identity: string, name: string) {
    return identity ? `id:${identity}` : `name:${name.toLowerCase()}`;
  }
  for (const t of previous) {
    if (!t.binding || !t.name || (!t.binding.identity && !t.binding.available)) continue;
    const k = key(t.binding.identity, t.name);
    const values = matches.get(k) ?? [];
    values.push(t);
    matches.set(k, values);
  }
  const seen = new Set<string>();
  let nextOrder = state.titles.reduce((next, t) => Math.max(next, t.addedOrder + 1), 0);
  const updated = folders.map(({ name, identity, addedUtcNs, chapters }): StoredTitle => {
    const k = key(identity, name);
    if (seen.has(k)) throw new Error('Ambiguous folder identity; previous catalog retained.');
    seen.add(k);
    const candidates = matches.get(k);
    if (candidates && candidates.length > 1) throw new Error('Ambiguous saved folder identity.');
    const existing = candidates?.[0];
    const firstCreationTime = existing?.addedUtcNs ?? addedUtcNs;
    return {
      ...(existing ?? { id: randomUUID(), addedOrder: nextOrder++, groupIds: [] }),
      ...(firstCreationTime !== undefined && { addedUtcNs: firstCreationTime }),
      name,
      chapterCount: chapters,
      binding: { root, identity, available: true },
    };
  });
  const found = new Set(updated.map((t) => t.id));
  const retained = state.titles
    .filter((t) => !found.has(t.id))
    .map((t) =>
      t.binding?.available && sameRoot(t.binding.root, root)
        ? { ...t, binding: { ...t.binding, available: false } }
        : t,
    );
  return {
    ...state,
    version: 2,
    catalog: { root, revision: state.revision + 1 },
    titles: [...retained, ...updated],
  };
}

export async function createLibraryCollectionState(
  directory: string,
  cacheDirectory = path.join(directory, 'cover-cache'),
  enumerate = scanFolders,
) {
  const file = path.join(directory, 'library-collection.json');
  const covers = createCoverCache(cacheDirectory);
  const verifiedArchives = new Set<string>();
  let chapters:
    | {
        titleId: string;
        revision: number;
        listId: string;
        abort: AbortController;
        files: Map<string, ListedArchive>;
        root: string;
        folder: TitleFolder;
      }
    | undefined;
  function releaseChapters() {
    chapters?.abort.abort();
    chapters = undefined;
  }
  let current: { ok: true; collection: StoredCollection } | { ok: false; error: string };
  let scan: { abort: AbortController; task: Promise<LibraryCollectionResult> } | undefined;
  function snapshot(): LibraryCollectionResult {
    if (!current.ok) return current;
    const state = current.collection;
    return {
      ok: true,
      collection: {
        version: 1,
        revision: state.revision,
        folder: state.folder,
        groups: state.groups,
        ...(state.catalog
          ? { catalog: { root: state.catalog.root, revision: state.catalog.revision } }
          : {}),
        titles: state.titles
          .filter((t) => active(t, state))
          .map(({ id, name, addedOrder, addedUtcNs, chapterCount, groupIds }) => ({
            id,
            ...(name !== undefined ? { name } : {}),
            addedOrder,
            ...(addedUtcNs !== undefined && { addedUtcNs }),
            ...(chapterCount !== undefined && { chapterCount }),
            groupIds,
          })),
      },
    };
  }
  const save = async (collection: StoredCollection) => {
    await fs.mkdir(directory, { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporary, JSON.stringify(collection), { flag: 'wx' });
      if (current?.ok && current.collection.version === 1 && collection.version === 2) {
        const original = await fs.readFile(file);
        const backup = path.join(
          directory,
          `library-collection.v1-${current.collection.revision}.json`,
        );
        try {
          await fs.copyFile(file, backup, fs.constants.COPYFILE_EXCL);
        } catch (error) {
          if (!isRecord(error) || error.code !== 'EEXIST') throw error;
        }
        if (!(await fs.readFile(backup)).equals(original))
          throw new Error('Library migration backup does not match.');
      }
      await fs.rename(temporary, file);
    } finally {
      await fs.rm(temporary, { force: true });
    }
    if (current?.ok && current.collection.folder !== collection.folder) {
      scan?.abort.abort();
      scan = undefined;
    }
    if (chapters && chapters.revision !== collection.catalog?.revision) releaseChapters();
    current = { ok: true, collection };
  };
  try {
    let text: string | undefined;
    try {
      text = await fs.readFile(file, 'utf8');
    } catch (error) {
      if (!isRecord(error) || error.code !== 'ENOENT') throw error;
    }
    if (text !== undefined) {
      const existing: unknown = JSON.parse(text);
      if (!storedCollection(existing)) throw new Error('Unsupported or invalid Library collection');
      // The next normal atomic save drops unused seed rows. Never rewrite a catalog on open.
      existing.titles = existing.titles.filter((title) => !isUntouchedDemoTitle(title));
      // Recover dates in memory. Only a subsequent normal collection change writes the file.
      for (const title of existing.titles) {
        if (title.addedUtcNs === '0') delete title.addedUtcNs;
        if (title.addedUtcNs !== undefined || !title.binding) continue;
        const recovered = legacyFolderCreationTime(title.binding.identity);
        if (recovered !== undefined) title.addedUtcNs = recovered;
      }
      current = { ok: true, collection: existing };
    } else {
      current = {
        ok: true,
        collection: { version: 1, revision: 0, folder: '', titles: [], groups: [] },
      };
    }
  } catch (error) {
    current = { ok: false, error: 'Cannot load Library collection. The saved file was kept.' };
  }

  let pending = Promise.resolve();
  let closing = false;
  function commit(
    update: (state: StoredCollection) => StoredCollection,
  ): Promise<LibraryCollectionResult> {
    if (closing) return Promise.resolve({ ok: false, error: 'Library is closing' });
    const task = pending.then(async () => {
      if (!current.ok) return current;
      const previous = current.collection,
        next = update(previous);
      if (next !== previous) {
        try {
          await save({ ...next, revision: previous.revision + 1 });
        } catch {
          throw new Error('Cannot save Library collection. Previous catalog retained.');
        }
      }
      return snapshot();
    });
    pending = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }
  return {
    snapshot,
    async openTitleFolder(
      request: unknown,
      openDirectory: (directory: string) => Promise<string>,
    ): Promise<Result> {
      if (
        !isRecord(request) ||
        Object.keys(request).length !== 2 ||
        !id(request.titleId) ||
        !natural(request.revision)
      )
        return { ok: false, error: 'Invalid title folder request.' };
      const { titleId, revision } = request;
      if (closing || !current.ok || current.collection.catalog?.revision !== revision)
        return { ok: false, error: 'The Library catalog changed. Reopen the title and try again.' };
      const state = current.collection;
      const title = state.titles.find((item) => item.id === titleId && active(item, state));
      if (!title?.binding || !title.name || (!title.binding.identity && !title.addedUtcNs))
        return { ok: false, error: 'This title has no verified folder. Refresh the Library.' };
      let directory: string;
      try {
        directory = await titleDirectory(title.binding.root, {
          name: title.name,
          identity: title.binding.identity,
          ...(title.addedUtcNs && { addedUtcNs: title.addedUtcNs }),
        });
      } catch {
        return {
          ok: false,
          error:
            'This title folder changed or is unavailable. Check the drive or refresh the Library.',
        };
      }
      if (closing || !current.ok || current.collection.catalog?.revision !== revision)
        return { ok: false, error: 'The Library catalog changed. Reopen the title and try again.' };
      try {
        if ((await openDirectory(directory)) === '') return { ok: true };
      } catch {
        /* Explorer can also reject the request. */
      }
      return { ok: false, error: 'Could not open the title folder in File Explorer. Try again.' };
    },
    async resolveHistoryChapter(titleId: string, archive: ListedArchive) {
      if (closing || !current.ok) throw new Error('Library collection is unavailable.');
      const state = current.collection;
      const title = state.titles.find((t) => t.id === titleId && active(t, state));
      if (!title?.binding || !title.name)
        throw new Error('This History title is unavailable in the current Library.');
      try {
        const file = await resolveListedArchive(
          title.binding.root,
          { name: title.name, identity: title.binding.identity },
          archive,
          verifiedArchives,
        );
        if (
          closing ||
          !current.ok ||
          state.catalog?.revision !== current.collection.catalog?.revision
        )
          throw new Error();
        return file;
      } catch {
        throw new Error('This chapter changed or is unavailable. Its History record was kept.');
      }
    },
    async readTitle(request: unknown): Promise<LibraryTitleResult> {
      if (closing || !current.ok || !titleRequest(request))
        return { ok: false, error: 'Invalid title request.' };
      const result = { ok: true, titleId: request.titleId, revision: request.revision } as const;
      if (request.kind === 'releaseChapters') {
        if (
          chapters?.titleId === request.titleId &&
          chapters.revision === request.revision &&
          chapters.listId === request.listId
        )
          releaseChapters();
        return { ...result, kind: 'releaseChapters' };
      }
      const state = current.collection;
      const title = state.titles.find((t) => t.id === request.titleId && active(t, state));
      if (!title?.binding || !title.name || state.catalog?.revision !== request.revision)
        return { ok: false, error: 'Title is unavailable. Refresh the Library.' };
      const { root, identity } = title.binding;
      const folder = { name: title.name, identity };
      try {
        if (request.kind === 'cover')
          return {
            ...result,
            kind: 'cover',
            image: await covers.read(title.id, root, folder, request.revision),
          };
        releaseChapters();
        const abort = new AbortController();
        const entries = new Map<string, ListedArchive>();
        chapters = {
          titleId: title.id,
          revision: request.revision,
          listId: request.listId,
          root,
          folder,
          abort,
          files: entries,
        };
        const files = await titleFiles(root, folder, false, abort.signal, verifiedArchives);
        abort.signal.throwIfAborted();
        return {
          ...result,
          kind: 'chapters',
          chapters: files.chapters.map((chapter) => {
            const chapterId = randomUUID();
            entries.set(chapterId, chapter);
            return { id: chapterId, name: chapter.name.slice(0, -4) };
          }),
        };
      } catch {
        return { ok: false, error: 'Title files are unavailable. Refresh the Library.' };
      }
    },
    async openChapter(
      request: unknown,
      launch: (file: string, source: HistorySource) => Promise<unknown>,
    ): Promise<Result> {
      const list = chapters;
      if (
        closing ||
        !list ||
        !isRecord(request) ||
        Object.keys(request).length !== 3 ||
        request.titleId !== list.titleId ||
        request.revision !== list.revision ||
        !id(request.chapterId)
      )
        return { ok: false, error: 'Chapter is no longer available. Reopen the title.' };
      const entry = list.files.get(request.chapterId);
      if (!entry) return { ok: false, error: 'Chapter is no longer available. Reopen the title.' };
      let file: string;
      try {
        file = await resolveListedArchive(list.root, list.folder, entry, verifiedArchives);
        list.abort.signal.throwIfAborted();
      } catch {
        return {
          ok: false,
          error: 'Chapter changed or is unavailable. Reopen the title and try again.',
        };
      }
      try {
        await launch(file, { titleId: list.titleId, titleName: list.folder.name, chapter: entry });
        return { ok: true };
      } catch {
        return {
          ok: false,
          error:
            'Could not start Yuzread Reader. Check that its executable is available and try again.',
        };
      }
    },
    async change(
      command: unknown,
      pick: (folder: string) => Promise<string | null>,
    ): Promise<LibraryCollectionResult> {
      if (!current.ok) return current;
      try {
        if (!isRecord(command)) throw new Error('Invalid Library command');
        if (command.action === 'chooseFolder') {
          const folder = await pick(current.collection.folder);
          if (folder === null) return snapshot();
          if (!path.isAbsolute(folder)) throw new Error('Expected an absolute folder path');
          return await commit((previous) =>
            previous.folder === folder ? previous : { ...previous, folder },
          );
        }
        if (!current.collection.folder) throw new Error('Choose a Library folder first.');
        if (command.action === 'scan') {
          if (closing) throw new Error('Library is closing');
          if (scan) return await scan.task;
          const root = current.collection.folder;
          const abort = new AbortController();
          const task = enumerate(root, abort.signal, verifiedArchives)
            .then((folders) =>
              commit((state) => {
                abort.signal.throwIfAborted();
                return reconcile(state, folders);
              }),
            )
            .catch((): LibraryCollectionResult => ({
              ok: false,
              error: abort.signal.aborted
                ? 'Scan superseded.'
                : 'Scan could not finish. The previous catalog was kept.',
            }));
          scan = { abort, task };
          try {
            return await task;
          } finally {
            if (scan?.abort === abort) scan = undefined;
          }
        }
        return await commit((previous) => changeGroups(previous, command));
      } catch (error) {
        return { ok: false, error: errorText(error) };
      }
    },
    close: async () => {
      closing = true;
      scan?.abort.abort();
      releaseChapters();
      verifiedArchives.clear();
      await Promise.all([pending, scan?.task, covers.close()]);
    },
  };
}
