import type { HistoryCommand, HistoryReading, HistoryResult, Result } from '../../../ShellHost.js';
import {
  contract,
  createRequest,
  createState,
  hasRequestPort,
  hasStatePort,
} from './ParentConnections.ts';
import { finite, isObject } from './VisualConfig.ts';

const result = contract(
  'ui.result',
  (v: unknown): v is Result =>
    isObject(v) && (v.ok === true || (v.ok === false && typeof v.error === 'string')),
);
export function isHistoryReading(v: unknown): v is HistoryReading {
  if (
    !isObject(v) ||
    typeof v.token !== 'string' ||
    !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v.token)
  )
    return false;
  const p = v.position;
  return (
    p === null ||
    (isObject(p) &&
      typeof p.sourceRevision === 'string' &&
      /^[a-f\d]{64}$/i.test(p.sourceRevision) &&
      typeof p.pageId === 'string' &&
      /^[a-f\d]{64}$/i.test(p.pageId) &&
      finite(p.zoom, 0.25, 8) &&
      [p.pageX, p.pageY, p.viewX, p.viewY].every((n) => finite(n, 0, 1)))
  );
}
export const createReadingPositionPort = () =>
  createRequest(contract('reader.history.position', isHistoryReading), result, {
    ok: false,
    error: 'Reading position could not be saved.',
  });
export const createFlushPositionPort = () =>
  createRequest(
    contract('reader.history.flush', (v: unknown): v is null => v === null),
    result,
    { ok: true },
  );
const historyResult = contract(
  'library.history.snapshot',
  (v: unknown): v is HistoryResult =>
    isObject(v) &&
    ((v.ok === false && typeof v.error === 'string') ||
      (v.ok === true &&
        Number.isSafeInteger(v.revision) &&
        (v.notice === undefined || typeof v.notice === 'string') &&
        (v.noticeTitleId === undefined ||
          (typeof v.noticeTitleId === 'string' && typeof v.notice === 'string')) &&
        Array.isArray(v.titles) &&
        v.titles.every(
          (t: unknown) =>
            isObject(t) &&
            typeof t.id === 'string' &&
            typeof t.name === 'string' &&
            typeof t.pinned === 'boolean',
        ))),
);
export const createHistoryPorts = () => ({
  history: createState(historyResult, { ok: true, revision: 0, titles: [] }),
  changeHistory: createRequest(
    contract(
      'library.history.command',
      (v: unknown): v is HistoryCommand =>
        isObject(v) &&
        (v.action === 'read' ||
          v.action === 'clear' ||
          (typeof v.titleId === 'string' &&
            (v.action === 'open' ||
              v.action === 'delete' ||
              v.action === 'pin' ||
              v.action === 'unpin'))),
    ),
    result,
    { ok: false, error: 'Library History is unavailable.' },
  ),
});
export type HistoryPorts = ReturnType<typeof createHistoryPorts>;
export const hasHistoryPorts = (v: unknown): v is HistoryPorts =>
  hasStatePort(v, 'history', 'library.history.snapshot') &&
  hasRequestPort(v, 'changeHistory', 'library.history.command', 'ui.result');
