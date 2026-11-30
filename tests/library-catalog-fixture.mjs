import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

// Populated legacy records for tests of the configured UI, never seeded by the application.
export async function configuredLibraryFixture(userData, folder, count = 0) {
  await fs.mkdir(userData, { recursive: true });
  const titles = Array.from({ length: count }, (_, addedOrder) => ({
    id: `fixture-${addedOrder}`,
    addedOrder,
    groupIds: [],
  }));
  await fs.writeFile(
    path.join(userData, 'library-collection.json'),
    JSON.stringify({ version: 1, revision: 0, folder, groups: [], titles }),
    { flag: 'wx' },
  );
}

// Insert page 10 first: archive storage order must never decide the cover.
export async function catalogFixture(scratch, count = 2) {
  const root = path.join(scratch, 'Manga [local]');
  const pages = path.join(scratch, 'pages');
  await fs.mkdir(pages, { recursive: true });
  for (const [name, color] of [
    ['2.png', 'blue'],
    ['10.png', 'red'],
  ]) {
    await sharp({ create: { width: 24, height: 32, channels: 3, background: color } })
      .png()
      .toFile(path.join(pages, name));
  }
  const archive = path.join(scratch, 'pages.zip');
  execFileSync('tar.exe', ['-a', '-cf', archive, '-C', pages, '10.png', '2.png']);
  for (let i = 1; i <= count; i++) {
    const folder = path.join(root, `Manga ${i}`);
    await fs.mkdir(folder, { recursive: true });
    await fs.copyFile(archive, path.join(folder, 'Chapter 2.cbz'));
    if (i === 1) {
      await fs.copyFile(archive, path.join(folder, 'Chapter 10.CBZ'));
      await fs.copyFile(path.join(pages, '10.png'), path.join(folder, 'cover.png'));
    }
  }
  return { root, archive, pages };
}
