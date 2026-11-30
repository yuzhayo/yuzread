import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import type { Entry } from 'yauzl';
import {
  compareNames,
  directPath,
  titleFiles,
  supportedPage,
} from './LibraryCollectionTitleFiles.cjs';
import type { TitleFolder } from './LibraryCollectionTitleFiles.cjs';

const inputLimit = 32 * 1024 * 1024,
  outputLimit = 256 * 1024;
async function readBounded(file: string, limit: number) {
  const handle = await fs.open(file, 'r');
  try {
    const { size } = await handle.stat();
    if (!size || size > limit) throw new Error('Image size limit');
    const bytes = Buffer.alloc(size);
    let offset = 0;
    while (offset < size) {
      const { bytesRead } = await handle.read(bytes, offset, size - offset, offset);
      if (!bytesRead) throw new Error('Incomplete image');
      offset += bytesRead;
    }
    return bytes;
  } finally {
    await handle.close();
  }
}
async function firstPage(file: string) {
  const { openPromise } = await import('yauzl');
  const zip = await openPromise(file, { autoClose: false });
  try {
    if (zip.entryCount > 100000) throw new Error('Archive entry limit');
    let first: Entry | undefined;
    for await (const entry of zip.eachEntry()) {
      if (!supportedPage(entry)) continue;
      if (!first || compareNames(entry.fileName, first.fileName) < 0) first = entry;
    }
    if (!first || first.uncompressedSize > inputLimit) throw new Error('Page unavailable');
    const stream = await zip.openReadStreamPromise(first);
    const chunks: Buffer[] = [];
    let length = 0;
    try {
      for await (const value of stream) {
        const chunk: unknown = value;
        if (!Buffer.isBuffer(chunk) || length + chunk.length > first.uncompressedSize)
          throw new Error('Invalid page');
        length += chunk.length;
        chunks.push(chunk);
      }
      if (length !== first.uncompressedSize) throw new Error('Incomplete page');
      return Buffer.concat(chunks, length);
    } finally {
      stream.destroy();
    }
  } finally {
    zip.close();
  }
}

// Only the Library's own hash-named thumbnails are eligible for eviction.
export function createCoverCache(cache: string) {
  const jobs = new Map<string, Promise<string | null>>();
  const slots: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
  let closing = false,
    turn = 0;
  async function load(id: string, root: string, title: TitleFolder) {
    const files = await titleFiles(root, title, true);
    const chapter = files.chapters[0]?.name;
    for (const name of [...files.covers, ...(chapter ? [chapter] : [])]) {
      if (closing) break;
      try {
        const source = await directPath(files.directory, name);
        const stat = await fs.stat(source, { bigint: true });
        // A copied cover can retain its timestamp and byte length even when its pixels change.
        const artwork = name === chapter ? null : await readBounded(source, inputLimit);
        const fingerprint = createHash('sha256').update(
          JSON.stringify([
            id,
            name,
            String(stat.size),
            String(stat.mtimeNs),
            String(stat.ctimeNs),
            String(stat.ino),
          ]),
        );
        if (artwork) fingerprint.update(artwork);
        const digest = fingerprint.digest('hex');
        const target = path.join(cache, `${digest}.jpg`);
        let image: Buffer | undefined;
        try {
          image = await readBounded(target, outputLimit);
        } catch {
          /* Disposable cache miss. */
        }
        if (!image || image[0] !== 255 || image[1] !== 216 || image.length > outputLimit) {
          const bytes = artwork ?? (await firstPage(source));
          const { default: sharp } = await import('sharp');
          image = await sharp(bytes, { limitInputPixels: 64000000, failOn: 'error' })
            .rotate()
            .resize({ width: 320, height: 480, fit: 'inside', withoutEnlargement: true })
            .flatten({ background: '#ffffff' })
            .jpeg({ quality: 82 })
            .toBuffer();
          if (image.length > outputLimit) continue;
          const temp = `${target}.${randomUUID()}.tmp`;
          try {
            await fs.mkdir(cache, { recursive: true });
            await fs.writeFile(temp, image, { flag: 'wx' });
            await fs.rename(temp, target);
            const entries = (await fs.readdir(cache)).filter((n) => /^[0-9a-f]{64}\.jpg$/.test(n));
            if (entries.length > 256) {
              const times = await Promise.all(
                entries.map(async (n) => ({
                  n,
                  time: (await fs.stat(path.join(cache, n))).mtimeMs,
                })),
              );
              for (const old of times
                .sort((a, b) => a.time - b.time)
                .slice(0, entries.length - 256))
                await fs.rm(path.join(cache, old.n), { force: true });
            }
          } catch {
            /* An unwritable disposable cache must not hide a readable image. */
          } finally {
            await fs.rm(temp, { force: true }).catch(() => {});
          }
        }
        return `data:image/jpeg;base64,${image.toString('base64')}`;
      } catch {
        /* Try the next exact cover, then the natural-first chapter. */
      }
    }
    return null;
  }
  return {
    read(id: string, root: string, title: TitleFolder, revision: number) {
      const key = JSON.stringify([id, root, title.name, revision]);
      const pending = jobs.get(key);
      if (pending) return pending;
      if (closing || jobs.size >= 1024) return Promise.resolve(null);
      const slot = turn++ % slots.length;
      const task = Promise.resolve(slots[slot])
        .then(() => (closing ? null : load(id, root, title)))
        .finally(() => jobs.delete(key));
      slots[slot] = task.catch(() => null);
      jobs.set(key, task);
      return task;
    },
    async close() {
      closing = true;
      await Promise.allSettled(slots);
    },
  };
}
