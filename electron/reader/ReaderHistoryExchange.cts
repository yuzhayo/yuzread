import fs from 'node:fs';
import path from 'node:path';
import { isRecord } from '../WindowConfig.cjs';
import { archiveFileIdentity } from '../ArchiveFileIdentity.cjs';
import {
  historyExchangeRoot,
  historyToken,
  readingPosition,
  readHistoryJson,
  writeHistoryProgress,
  missingHistoryFile,
} from '../HistoryExchange.cjs';
import type { Chapter, HistoryReading, ReadingPosition, Result } from '../../ShellHost.js';

export function createReaderHistoryExchange(profile: string) {
  const root = historyExchangeRoot(profile);
  const sessions = new Map<
    string,
    {
      chapter: Chapter;
      sequence: number;
      position: ReadingPosition | null;
      revoked: boolean;
      pending?: Promise<Result>;
    }
  >();
  const finishing = new Map<string, Promise<void>>();
  const progressPath = (token: string) => path.join(root, token, 'progress.json');
  function finish(token: string): Promise<void> | undefined {
    if (!historyToken(token)) return;
    const existing = finishing.get(token);
    if (existing) return existing;
    const session = sessions.get(token);
    sessions.delete(token);
    const pending = (async () => {
      await session?.pending;
      if (session?.revoked) return;
      try {
        await writeHistoryProgress(progressPath(token), {
          sequence: (session?.sequence ?? 0) + 1,
          position: session?.position ?? null,
          closed: true,
        });
      } catch (error) {
        if (!missingHistoryFile(error))
          console.error('Could not finalize History checkpoint:', error);
      }
    })().finally(() => finishing.delete(token));
    finishing.set(token, pending);
    return pending;
  }
  return {
    active: () => [...sessions.values()].some((session) => !session.revoked),
    finish,
    async close() {
      for (const token of sessions.keys()) finish(token);
      await Promise.all(finishing.values());
    },
    claim(token: string, file: string): HistoryReading {
      if (!historyToken(token)) throw new Error('Invalid History request.');
      const directory = path.join(root, token);
      const request = path.join(directory, 'request.json');
      const value = readHistoryJson(request);
      if (
        !isRecord(value) ||
        typeof value.file !== 'string' ||
        path.relative(value.file, file) !== '' ||
        !(value.position === null || readingPosition(value.position))
      )
        throw new Error('History request does not match this archive.');
      fs.renameSync(request, path.join(directory, 'claimed.json'));
      try {
        if (
          value.fingerprint !==
          archiveFileIdentity(value.file, fs.lstatSync(file, { bigint: true }))
        )
          throw new Error('The chapter changed before Reader could open it.');
      } catch (e) {
        finish(token);
        throw e;
      }
      let position = value.position;
      // A running Reader flushes the outgoing view before taking the next FIFO item.
      // Use that newer point for a same-chapter resume requested while it was scrolling.
      if (position && historyToken(value.resumeFrom)) {
        try {
          const previous = readHistoryJson(path.join(root, value.resumeFrom, 'progress.json'));
          if (
            isRecord(previous) &&
            readingPosition(previous.position) &&
            previous.position.sourceRevision === position.sourceRevision
          )
            position = previous.position;
        } catch (e) {
          if (!missingHistoryFile(e)) throw e;
        }
      }
      return { token, position };
    },
    bind(token: string, chapter: Chapter) {
      sessions.set(token, { chapter, sequence: 0, position: null, revoked: false });
    },
    async release(id: string) {
      const releases: Promise<void>[] = [];
      for (const [token, session] of sessions)
        if (session.chapter.id === id || session.chapter.catalogId === id) {
          const pending = finish(token);
          if (pending) releases.push(pending);
        }
      await Promise.all(releases);
    },
    async save(update: unknown): Promise<Result> {
      if (!isRecord(update) || !historyToken(update.token) || !readingPosition(update.position))
        return { ok: false, error: 'Invalid Reader position.' };
      const { token, position } = update;
      const session = sessions.get(token);
      if (session?.revoked) return { ok: true };
      if (
        !session ||
        position.sourceRevision !== session.chapter.sourceRevision ||
        !session.chapter.pages.some((page) => page.id === position.pageId)
      )
        return { ok: false, error: 'Reading session has changed.' };
      const previous = session.pending ?? Promise.resolve();
      const pending = previous.then(async (): Promise<Result> => {
        if (session.revoked) return { ok: true };
        try {
          const sequence = session.sequence + 1;
          await writeHistoryProgress(progressPath(token), { sequence, position });
          session.sequence = sequence;
          session.position = position;
          return { ok: true };
        } catch (error) {
          if (missingHistoryFile(error)) {
            session.revoked = true;
            return { ok: true };
          }
          return { ok: false, error: 'Could not save the reading position.' };
        }
      });
      session.pending = pending;
      return pending;
    },
  };
}
