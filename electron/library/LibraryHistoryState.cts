import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { HistoryCommand, HistoryResult, ReadingPosition } from '../../ShellHost.js';
import { errorText, isRecord } from '../WindowConfig.cjs';
import {
  historyExchangeRoot,
  historyToken,
  missingHistoryFile,
  readHistoryJson,
  readingPosition,
  writeHistoryJson,
} from '../HistoryExchange.cjs';
import { directName } from './collection/LibraryCollectionTitleFiles.cjs';
import type { ListedArchive } from './collection/LibraryCollectionTitleFiles.cjs';

export interface HistorySource {
  titleId: string;
  titleName: string;
  chapter: ListedArchive;
}
interface Session extends HistorySource {
  token: string;
  order: number;
  issued: number;
}
interface Entry extends Session {
  closed: boolean;
  pin: number;
  sequence: number;
  position: ReadingPosition;
}
interface Store {
  version: 1;
  revision: number;
  entries: Entry[];
  pending: Session[];
}
const count = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const identifier = (v: unknown): v is string => typeof v === 'string' && /^[\w.-]{1,128}$/.test(v);
function session(v: unknown): v is Session {
  return (
    isRecord(v) &&
    identifier(v.titleId) &&
    directName(v.titleName) &&
    isRecord(v.chapter) &&
    directName(v.chapter.name) &&
    /\.cbz$/i.test(v.chapter.name) &&
    typeof v.chapter.fingerprint === 'string' &&
    historyToken(v.token) &&
    count(v.order) &&
    count(v.issued)
  );
}
function store(v: unknown): v is Store {
  if (!(
    isRecord(v) &&
    v.version === 1 &&
    count(v.revision) &&
    Array.isArray(v.entries) &&
    Array.isArray(v.pending) &&
    v.pending.every(session) &&
    v.entries.every(
      (e: unknown) =>
        isRecord(e) &&
        count(e.pin) &&
        count(e.sequence) &&
        typeof e.closed === 'boolean' &&
        readingPosition(e.position) &&
        session(e),
    ) &&
    new Set(v.entries.map((e) => e.titleId)).size === v.entries.length
  ))
    return false;
  const sessions = [...v.entries, ...v.pending];
  const revision = v.revision;
  return (
    new Set(sessions.map((s) => s.token)).size === sessions.length &&
    new Set(sessions.map((s) => s.order)).size === sessions.length &&
    sessions.every((s) => s.order <= revision) &&
    v.entries.every((e) => e.pin <= revision)
  );
}
export const isHistoryCommand = (v: unknown): v is HistoryCommand =>
  isRecord(v) &&
  (v.action === 'read' ||
    v.action === 'clear' ||
    (identifier(v.titleId) &&
      (v.action === 'open' ||
        v.action === 'pin' ||
        v.action === 'unpin' ||
        v.action === 'delete')));

// Filesystem exceptions can contain native paths. Only application messages cross the bridge.
const historyError = (e: unknown) =>
  isRecord(e) && typeof e.code === 'string'
    ? 'Could not access Library History storage.'
    : errorText(e);

// File transactions are serialized by the Library main thread. A progress file can only
// update its issued session. Revoking it never issues a filesystem operation on a book.
export function createLibraryHistoryState(
  profile: string,
  publish: (result: HistoryResult) => void,
) {
  const file = path.join(profile, 'library-history.json');
  const root = historyExchangeRoot(profile);
  let state: Store = { version: 1, revision: 0, entries: [], pending: [] };
  let loadError = '';
  let notice: { notice: string; noticeTitleId: string } | undefined;
  try {
    const data = readHistoryJson(file);
    if (!store(data)) throw new Error('Invalid History file.');
    state = data;
  } catch (e) {
    if (!missingHistoryFile(e))
      loadError = 'Could not read Library History. The original file was preserved.';
  }
  const requireStore = () => {
    if (loadError) throw new Error(loadError);
  };
  function snapshot(): HistoryResult {
    if (loadError) return { ok: false, error: loadError };
    return {
      ok: true,
      revision: state.revision,
      ...notice,
      titles: [...state.entries]
        .sort((a, b) => b.pin - a.pin || b.order - a.order)
        .map((e) => ({ id: e.titleId, name: e.titleName, pinned: e.pin > 0 })),
    };
  }
  function retire(token: string) {
    if (!historyToken(token)) return;
    // A Reader may still have a write in flight. Startup sweeps any orphan left on Windows.
    try {
      const directory = path.join(root, token);
      if (
        !fs.lstatSync(directory).isDirectory() ||
        path.relative(
          path.join(fs.realpathSync.native(root), token),
          fs.realpathSync.native(directory),
        ) !== ''
      )
        return;
      for (const name of fs.readdirSync(directory)) {
        if (
          /^(request|claimed|progress)\.json$/.test(name) ||
          /^(request|progress)\.json\.[a-f\d-]{36}\.tmp$/i.test(name)
        )
          fs.rmSync(path.join(directory, name), { force: true });
      }
      fs.rmdirSync(directory);
    } catch {
      /* already revoked in the committed store */
    }
  }
  function commit(entries: Entry[], pending: Session[], notify: boolean) {
    requireStore();
    const next: Store = { version: 1, revision: state.revision + 1, entries, pending };
    writeHistoryJson(file, next);
    const previous = state;
    state = next;
    const live = new Set(
      [...entries.filter((e) => !e.closed), ...pending].map((item) => item.token),
    );
    for (const old of [...previous.entries.filter((e) => !e.closed), ...previous.pending])
      if (!live.has(old.token)) retire(old.token);
    if (notify) publish(snapshot());
  }
  function reconcile(only?: string) {
    requireStore();
    const entries = new Map(state.entries.map((item) => [item.titleId, item]));
    let changed = false,
      notify = false;
    const finished = new Set<string>();
    for (const item of [...state.entries.filter((e) => !e.closed), ...state.pending]) {
      if (only && item.token !== only) continue;
      let reply: unknown;
      try {
        reply = readHistoryJson(path.join(root, item.token, 'progress.json'));
      } catch (e) {
        if (!missingHistoryFile(e)) throw e;
        if (!('sequence' in item) && Date.now() - item.issued > 86_400_000)
          finished.add(item.token);
        continue;
      }
      if (!isRecord(reply) || !count(reply.sequence))
        throw new Error('Invalid saved Reader position.');
      if (reply.closed === true && reply.position === null && !('sequence' in item)) {
        finished.add(item.token);
        notice = {
          notice: `Reader could not open ${item.titleName}. The previous History entry was kept.`,
          noticeTitleId: item.titleId,
        };
        notify = true;
        continue;
      }
      if (!readingPosition(reply.position)) throw new Error('Invalid saved Reader position.');
      const old = entries.get(item.titleId);
      if (!('sequence' in item)) finished.add(item.token);
      if (
        old &&
        (old.order > item.order || (old.token === item.token && old.sequence >= reply.sequence))
      )
        continue;
      entries.set(item.titleId, {
        ...item,
        sequence: reply.sequence,
        position: reply.position,
        pin: old?.pin ?? 0,
        closed: reply.closed === true,
      });
      changed = true;
      notify ||= old?.token !== item.token;
    }
    if (changed || finished.size)
      commit(
        [...entries.values()],
        state.pending.filter((item) => !finished.has(item.token)),
        notify,
      );
  }
  let watcher: fs.FSWatcher | undefined;
  if (!loadError) {
    try {
      fs.mkdirSync(root, { recursive: true });
      if (
        path.relative(
          path.join(fs.realpathSync.native(profile), 'history-exchange'),
          fs.realpathSync.native(root),
        ) !== ''
      )
        throw new Error('Linked History storage is unavailable.');
      const live = new Set(
        [...state.entries.filter((e) => !e.closed), ...state.pending].map((item) => item.token),
      );
      for (const name of fs.readdirSync(root))
        if (historyToken(name) && !live.has(name)) retire(name);
      reconcile();
      watcher = fs.watch(root, { recursive: true }, (_event, name) => {
        if (!name || path.basename(name) !== 'progress.json') return;
        const token = path.dirname(name);
        if (!historyToken(token)) return;
        try {
          reconcile(token);
        } catch (e) {
          publish({ ok: false, error: historyError(e) });
        }
      });
      watcher.on('error', (e) => publish({ ok: false, error: historyError(e) }));
    } catch (e) {
      loadError = historyError(e);
    }
  }
  function current(titleId: string) {
    return state.entries.find((e) => e.titleId === titleId);
  }
  type Launch = (file: string, token?: string) => Promise<unknown>;
  function prepareRequest(source: HistorySource, archive: string, resume?: Entry) {
    reconcile();
    const latest = current(source.titleId);
    if (resume && (!latest || resume.token !== latest.token))
      throw new Error('History changed. Select the title again.');
    const item: Session = {
      titleId: source.titleId,
      titleName: source.titleName,
      chapter: source.chapter,
      token: randomUUID(),
      order: state.revision + 1,
      issued: Date.now(),
    };
    notice = undefined;
    const directory = path.join(root, item.token);
    fs.mkdirSync(directory);
    try {
      writeHistoryJson(path.join(directory, 'request.json'), {
        file: archive,
        fingerprint: source.chapter.fingerprint,
        position: resume ? latest?.position : null,
        resumeFrom: resume?.token,
      });
      commit(state.entries, [...state.pending, item], false);
      return item;
    } catch (e) {
      retire(item.token);
      throw e;
    }
  }
  async function issue(source: HistorySource, archive: string, launch: Launch, resume?: Entry) {
    let item: Session;
    try {
      item = prepareRequest(source, archive, resume);
    } catch (e) {
      // If History storage is unavailable, ordinary Library chapter opens still work.
      // A requested resume must never silently open at the top instead.
      if (resume) throw e;
      notice = { notice: historyError(e), noticeTitleId: source.titleId };
      publish(loadError ? { ok: false, error: loadError } : snapshot());
      await launch(archive);
      return;
    }
    try {
      await launch(archive, item.token);
    } catch (e) {
      if (state.pending.some((p) => p.token === item.token))
        commit(
          state.entries,
          state.pending.filter((p) => p.token !== item.token),
          false,
        );
      throw e;
    }
  }
  return {
    issue,
    close: () => watcher?.close(),
    async command(
      value: unknown,
      resolve: (id: string, chapter: ListedArchive) => Promise<string>,
      launch: Launch,
    ): Promise<HistoryResult> {
      try {
        reconcile();
        if (!isHistoryCommand(value)) throw new Error('Invalid History action.');
        if (value.action === 'clear') {
          const kept = state.entries.filter((e) => e.pin > 0),
            ids = new Set(kept.map((e) => e.titleId));
          const pending = state.pending.filter((e) => ids.has(e.titleId));
          if (kept.length !== state.entries.length || pending.length !== state.pending.length)
            commit(kept, pending, true);
        } else if ('titleId' in value) {
          const entry = current(value.titleId);
          if (!entry) throw new Error('This History entry is no longer available.');
          if (value.action === 'open')
            await issue(entry, await resolve(entry.titleId, entry.chapter), launch, entry);
          else if (value.action === 'delete')
            commit(
              state.entries.filter((e) => e !== entry),
              state.pending.filter((e) => e.titleId !== entry.titleId),
              true,
            );
          else if (
            (value.action === 'pin' && !entry.pin) ||
            (value.action === 'unpin' && entry.pin > 0)
          )
            commit(
              state.entries.map((e) =>
                e === entry ? { ...e, pin: value.action === 'pin' ? state.revision + 1 : 0 } : e,
              ),
              state.pending,
              true,
            );
        }
        return snapshot();
      } catch (e) {
        return { ok: false, error: historyError(e) };
      }
    },
  };
}
