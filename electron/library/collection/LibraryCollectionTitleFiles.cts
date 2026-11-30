import fs from 'node:fs/promises';
import path from 'node:path';
import type { Entry } from 'yauzl';

const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
export function compareNames(a: string, b: string) {
  return natural.compare(a, b) || (a < b ? -1 : a > b ? 1 : 0);
}
export interface TitleFolder {
  name: string;
  identity: string;
  addedUtcNs?: string;
}
export function directName(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 255 &&
    value !== '.' &&
    value !== '..' &&
    !/[\\/:\0]/.test(value)
  );
}
// Older catalogs stored the birth time only in the device:inode:birthtime identity.
export function legacyFolderCreationTime(identity: string): string | undefined {
  return /^(?:0|[1-9]\d{0,19}):[1-9]\d{0,19}:(-?[1-9]\d{0,27})$/.exec(identity)?.[1];
}
async function folderMetadata(directory: string) {
  const stat = await fs.lstat(directory, { bigint: true });
  if (!stat.isDirectory()) throw new Error('Title directory changed');
  return {
    identity: stat.ino > 0n ? `${stat.dev}:${stat.ino}:${stat.birthtimeNs}` : '',
    ...(stat.birthtimeNs !== 0n && { addedUtcNs: stat.birthtimeNs.toString() }),
  };
}
// Directory entries and their resolved targets must both stay immediately below the trusted parent.
export async function directPath(parent: string, name: string) {
  if (!directName(name)) throw new Error('Invalid title file name');
  const target = path.join(parent, name);
  const actual = await fs.realpath(target);
  if (path.relative(target, actual) !== '') throw new Error('Linked title source unavailable');
  return actual;
}
async function titleDirectory(root: string, title: TitleFolder) {
  const directory = await directPath(await fs.realpath(root), title.name);
  const { identity } = await folderMetadata(directory);
  if (title.identity && title.identity !== identity) throw new Error('Title directory changed');
  return directory;
}
export function supportedPage(entry: Entry) {
  return (
    /\.(png|jpe?g|webp|gif|avif|tiff?)$/i.test(entry.fileName) &&
    entry.canDecodeFileData() &&
    !entry.fileName.split('/').some((part) => part.startsWith('.') || part === '__MACOSX')
  );
}
async function supportedArchive(file: string, validated?: Set<string>) {
  const stat = validated ? await fs.stat(file, { bigint: true }) : null;
  const key = stat?.ino
    ? JSON.stringify([
        file,
        String(stat.dev),
        String(stat.ino),
        String(stat.size),
        String(stat.mtimeNs),
        String(stat.ctimeNs),
      ])
    : null;
  if (key && validated?.has(key)) return true;
  try {
    const { openPromise } = await import('yauzl');
    const zip = await openPromise(file, { autoClose: false });
    try {
      if (zip.entryCount > 100000) return false;
      for await (const entry of zip.eachEntry())
        if (supportedPage(entry)) {
          if (validated && key) {
            if (validated.size >= 10000) validated.clear();
            validated.add(key);
          }
          return true;
        }
      return false;
    } finally {
      zip.close();
    }
  } catch (error) {
    // An unreadable/disappearing file is not proof that its title has no chapters.
    if (error instanceof Error && 'code' in error) throw error;
    return false;
  }
}
const artwork = /^cover\.(png|jpe?g|webp|gif|avif|tiff?)$/i;
export async function titleFiles(
  root: string,
  title: TitleFolder,
  firstOnly: boolean,
  signal?: AbortSignal,
  validated?: Set<string>,
) {
  const directory = await titleDirectory(root, title);
  const files = (await fs.readdir(directory, { withFileTypes: true })).filter((e) => e.isFile());
  const candidates = files
    .map((e) => e.name)
    .filter((n) => /\.cbz$/i.test(n))
    .sort(compareNames);
  if (candidates.length > 10000) throw new Error('Chapter folder exceeds the catalog limit');
  const chapters: string[] = [];
  for (const name of candidates) {
    signal?.throwIfAborted();
    if (await supportedArchive(await directPath(directory, name), validated)) {
      chapters.push(name);
      if (firstOnly) break;
    }
  }
  const covers = files
    .map((e) => e.name)
    .filter((n) => artwork.test(n))
    .sort(
      (a, b) =>
        Number(b.toLowerCase() === 'cover.png') - Number(a.toLowerCase() === 'cover.png') ||
        compareNames(a, b),
    );
  return { directory, chapters, covers };
}
export async function scanFolders(root: string, signal: AbortSignal, validated?: Set<string>) {
  const canonical = await fs.realpath(root);
  const directories = (await fs.readdir(canonical, { withFileTypes: true })).filter((e) =>
    e.isDirectory(),
  );
  const result: TitleFolder[] = [];
  for (const entry of directories.sort((a, b) => compareNames(a.name, b.name))) {
    signal.throwIfAborted();
    const title = {
      name: entry.name,
      ...(await folderMetadata(await directPath(canonical, entry.name))),
    };
    if ((await titleFiles(canonical, title, true, signal, validated)).chapters.length)
      result.push(title);
  }
  signal.throwIfAborted();
  return result;
}
