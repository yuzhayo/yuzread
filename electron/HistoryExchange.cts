import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { isRecord } from './WindowConfig.cjs';
import type { ReadingPosition } from '../ShellHost.js';

// Only the two native processes see these files. Each launch has its own directory;
// retiring it revokes the writer, which never creates directories itself.
export const historyToken = (v: unknown): v is string =>
  typeof v === 'string' && /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v);
const digest = (v: unknown) => typeof v === 'string' && /^[a-f\d]{64}$/i.test(v);
const fraction = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1;
export const readingPosition = (v: unknown): v is ReadingPosition =>
  isRecord(v) &&
  digest(v.sourceRevision) &&
  digest(v.pageId) &&
  typeof v.zoom === 'number' &&
  v.zoom >= 0.25 &&
  v.zoom <= 8 &&
  [v.pageX, v.pageY, v.viewX, v.viewY].every(fraction);
const temporaryPath = (file: string) => `${file}.${randomUUID()}.tmp`;
const writeOptions = { flag: 'wx', flush: true };
export function writeHistoryJson(file: string, value: unknown) {
  const temporary = temporaryPath(file);
  try {
    fs.writeFileSync(temporary, JSON.stringify(value), writeOptions);
    fs.renameSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}
// Library may briefly hold progress.json open while Windows tries to replace it.
export async function writeHistoryProgress(file: string, value: unknown): Promise<void> {
  const temporary = temporaryPath(file);
  try {
    await fs.promises.writeFile(temporary, JSON.stringify(value), writeOptions);
    for (let attempt = 0; ; attempt++) {
      try {
        await fs.promises.rename(temporary, file);
        return;
      } catch (error) {
        if (
          attempt >= 5 ||
          !isRecord(error) ||
          !['EPERM', 'EBUSY', 'EACCES'].includes(String(error.code))
        )
          throw error;
        await wait(10 * (attempt + 1));
      }
    }
  } catch (error) {
    await fs.promises.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}
export function readHistoryJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
export const missingHistoryFile = (e: unknown) => isRecord(e) && e.code === 'ENOENT';
export function historyExchangeRoot(profile: string) {
  return path.join(profile, 'history-exchange');
}
