import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  LibraryCollection,
  LibraryCollectionResult,
  LibraryTitleRecord,
} from '../../ShellHost.js';
import { errorText, isRecord } from '../WindowConfig.cjs';

const id = (v: unknown): v is string => typeof v === 'string' && /^[\w.-]{1,128}$/.test(v);
const name = (v: unknown): v is string =>
  typeof v === 'string' && v.trim().length > 0 && v.length <= 256;
const natural = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
function storedCollection(v: unknown): v is LibraryCollection {
  if (
    !isRecord(v) ||
    v.version !== 1 ||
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
      (title.name !== undefined && !name(title.name)) ||
      !Array.isArray(title.groupIds) ||
      !title.groupIds.every((g: unknown) => id(g) && groupIds.has(g)) ||
      new Set(title.groupIds).size !== title.groupIds.length
    )
      return false;
    titleIds.add(title.id);
  }
  return true;
}

export function libraryDemoCapacity(config: unknown): number {
  if (isRecord(config) && Array.isArray(config.areas)) {
    for (const area of config.areas) {
      if (!isRecord(area) || !Array.isArray(area.children)) continue;
      for (const child of area.children) {
        if (
          !isRecord(child) ||
          child.componentId !== 'library.workspace1' ||
          !isRecord(child.gridSizing)
        )
          continue;
        const { maxColumns, maxRows } = child.gridSizing;
        if (
          natural(maxColumns) &&
          natural(maxRows) &&
          maxColumns * maxRows > 0 &&
          maxColumns * maxRows <= 1024
        )
          return maxColumns * maxRows;
      }
    }
  }
  throw new Error('Library demo collection requires valid grid limits');
}

function changeGroups(
  collection: LibraryCollection,
  cmd: Record<string, unknown>,
): LibraryCollection {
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
  if (!title) throw new Error('Title not found.');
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
export async function createLibraryCollectionState(directory: string, capacity: number) {
  const file = path.join(directory, 'library-collection.json');
  let current: LibraryCollectionResult;
  const save = async (collection: LibraryCollection) => {
    await fs.mkdir(directory, { recursive: true });
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      await fs.writeFile(temporary, JSON.stringify(collection), { flag: 'wx' });
      await fs.rename(temporary, file);
    } finally {
      await fs.rm(temporary, { force: true });
    }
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
      current = { ok: true, collection: existing };
    } else {
      const titles = Array.from({ length: capacity }, (_, addedOrder): LibraryTitleRecord => ({
        id: randomUUID(),
        addedOrder,
        groupIds: [],
      }));
      await save({ version: 1, revision: 0, folder: '', titles, groups: [] });
    }
  } catch (error) {
    current = { ok: false, error: `Cannot load Library collection: ${errorText(error)}` };
  }

  let pending = Promise.resolve();
  let closing = false;
  function commit(
    update: (state: LibraryCollection) => LibraryCollection,
  ): Promise<LibraryCollectionResult> {
    if (closing) return Promise.resolve({ ok: false, error: 'Library is closing' });
    const task = pending.then(async () => {
      if (!current.ok) return current;
      const previous = current.collection,
        next = update(previous);
      if (next !== previous) await save({ ...next, revision: previous.revision + 1 });
      return current;
    });
    pending = task.then(
      () => undefined,
      () => undefined,
    );
    return task;
  }
  return {
    snapshot: () => current,
    async change(
      command: unknown,
      pick: (folder: string) => Promise<string | null>,
    ): Promise<LibraryCollectionResult> {
      if (!current.ok) return current;
      try {
        if (!isRecord(command)) throw new Error('Invalid Library command');
        if (command.action === 'chooseFolder') {
          const folder = await pick(current.collection.folder);
          if (folder === null) return current;
          if (!path.isAbsolute(folder)) throw new Error('Expected an absolute folder path');
          return await commit((previous) =>
            previous.folder === folder ? previous : { ...previous, folder },
          );
        }
        return await commit((previous) => changeGroups(previous, command));
      } catch (error) {
        return { ok: false, error: errorText(error) };
      }
    },
    close: () => {
      closing = true;
      return pending;
    },
  };
}
