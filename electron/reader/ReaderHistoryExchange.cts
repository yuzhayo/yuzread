import fs from 'node:fs';
import path from 'node:path';
import { isRecord } from '../WindowConfig.cjs';
import { archiveFileIdentity } from '../ArchiveFileIdentity.cjs';
import {
  historyExchangeRoot,
  historyToken,
  readingPosition,
  readHistoryJson,
  writeHistoryJson,
  missingHistoryFile,
} from '../HistoryExchange.cjs';
import type { Chapter, HistoryReading, ReadingPosition, Result } from '../../ShellHost.js';

export function createReaderHistoryExchange(profile: string) {
  const root = historyExchangeRoot(profile);
  const sessions = new Map<
    string,
    { chapter: Chapter; sequence: number; position: ReadingPosition | null; revoked: boolean }
  >();
  function finish(token: string) {
    const session = sessions.get(token);
    sessions.delete(token);
    if (!historyToken(token) || session?.revoked) return;
    try {
      writeHistoryJson(path.join(root, token, 'progress.json'), {
        sequence: (session?.sequence ?? 0) + 1,
        position: session?.position ?? null,
        closed: true,
      });
    } catch (e) {
      if (!missingHistoryFile(e)) console.error('Could not finalize History checkpoint:', e);
    }
  }
  return {
    active: () => [...sessions.values()].some((session) => !session.revoked),
    finish,
    close() {
      for (const token of sessions.keys()) finish(token);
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
    release(id: string) {
      for (const [token, session] of sessions)
        if (session.chapter.id === id || session.chapter.catalogId === id) finish(token);
    },
    save(update: unknown): Result {
      if (!isRecord(update) || !historyToken(update.token) || !readingPosition(update.position))
        return { ok: false, error: 'Invalid Reader position.' };
      const session = sessions.get(update.token);
      if (session?.revoked) return { ok: true };
      const position = update.position;
      if (
        !session ||
        position.sourceRevision !== session.chapter.sourceRevision ||
        !session.chapter.pages.some((page) => page.id === position.pageId)
      )
        return { ok: false, error: 'Reading session has changed.' };
      try {
        writeHistoryJson(path.join(root, update.token, 'progress.json'), {
          sequence: ++session.sequence,
          position,
        });
        session.position = position;
        return { ok: true };
      } catch (e) {
        if (missingHistoryFile(e)) {
          session.revoked = true;
          return { ok: true };
        }
        return { ok: false, error: 'Could not save the reading position.' };
      }
    },
  };
}
