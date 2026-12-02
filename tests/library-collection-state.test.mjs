import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createLibraryCollectionState } from '../electron-built/library/LibraryCollectionState.cjs';
import { catalogFixture } from './library-catalog-fixture.mjs';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

test('Library preserves independent memberships, IDs and folder through failures, edits and restart', async () => {
  const scratch = path.resolve('.agents-temp');
  await fs.mkdir(scratch, { recursive: true });
  const dir = await fs.mkdtemp(path.join(scratch, 'collection-test-'));
  const file = path.join(dir, 'library-collection.json');
  try {
    await fs.writeFile(
      file,
      JSON.stringify({
        version: 1,
        revision: 0,
        folder: '',
        groups: [],
        titles: ['first', 'second'].map((id, addedOrder) => ({
          id,
          name: id,
          addedOrder,
          groupIds: [],
        })),
      }),
    );
    const store = await createLibraryCollectionState(dir);
    const change = (cmd, picker = () => assert.fail('unexpected folder dialog')) =>
      store.change(cmd, picker);
    const snap = () => store.snapshot().collection;
    const [title, other] = snap().titles;
    assert.ok((await change({ action: 'chooseFolder' }, async () => dir)).ok);
    assert.ok((await change({ action: 'chooseFolder' }, async () => null)).ok);
    assert.equal(snap().folder, dir);
    const add = (name) => change({ action: 'addGroup', name });
    assert.ok((await Promise.all([add(' Reading '), add('Favorites')])).every((r) => r.ok));
    assert.equal((await add('READING')).ok, false);
    assert.equal((await add(' ')).ok, false);
    const [a, b] = snap().groups;
    const set = (t, g, included) =>
      change({ action: 'membership', titleId: t.id, groupId: g.id, included });
    await Promise.all([
      set(title, a, true),
      set(title, b, true),
      set(other, b, true),
      set(title, b, true),
    ]);
    assert.deepEqual(snap().titles[0].groupIds, [a.id, b.id]);
    assert.deepEqual((await createLibraryCollectionState(dir)).snapshot(), store.snapshot());
    await set(title, b, false);
    await change({ action: 'removeGroup', groupId: a.id });
    assert.deepEqual(snap().titles[0].groupIds, []);
    assert.deepEqual(snap().titles[1].groupIds, [b.id]);
    const before = snap();
    await fs.rename(file, file + '.saved');
    await fs.mkdir(file);
    assert.equal((await add('Retry')).ok, false);
    assert.deepEqual(snap(), before);
    await fs.rmdir(file);
    assert.ok((await add('Retry')).ok);
    const pendingPicker = Promise.withResolvers();
    const latePick = change({ action: 'chooseFolder' }, () => pendingPicker.promise);
    assert.ok((await add('While picker is open')).ok);
    await store.close();
    pendingPicker.resolve(path.join(dir, 'late'));
    assert.equal((await latePick).ok, false);
    assert.equal(snap().folder, dir);
    await fs.writeFile(file, '{"version":99}');
    const broken = await createLibraryCollectionState(dir);
    assert.equal(broken.snapshot().ok, false);
    assert.equal((await broken.change({ action: 'removeGroup', groupId: b.id })).ok, false);
    assert.equal(await fs.readFile(file, 'utf8'), '{"version":99}');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Open folder uses the scanned directory and refuses unavailable, replaced or stale titles', async () => {
  const scratch = path.resolve('.agents-temp');
  await fs.mkdir(scratch, { recursive: true });
  const dir = await fs.mkdtemp(path.join(scratch, 'title-folder-'));
  const store = await createLibraryCollectionState(dir);
  try {
    const { root } = await catalogFixture(dir);
    const name = 'Series [1] & Friends';
    const expected = path.join(root, name);
    await fs.rename(path.join(root, 'Manga 1'), expected);
    await store.change({ action: 'chooseFolder' }, async () => root);
    const { collection } = await store.change({ action: 'scan' });
    const title = collection.titles.find((item) => item.name === name);
    const request = { titleId: title.id, revision: collection.catalog.revision };
    const launched = [];
    const openDirectory = async (directory) => { launched.push(directory); return ''; };
    const open = (value = request) => store.openTitleFolder(value, openDirectory);

    // Editing Settings does not move a title to the new root until it is scanned.
    const otherRoot = path.join(dir, 'other library');
    await fs.mkdir(path.join(otherRoot, name), { recursive: true });
    await store.change({ action: 'chooseFolder' }, async () => otherRoot);
    const catalogFile = path.join(dir, 'library-collection.json');
    const before = await fs.readFile(catalogFile);
    assert.deepEqual(await open(), { ok: true });
    assert.deepEqual(launched, [expected]);
    assert.equal((await open({ ...request, path: otherRoot })).ok, false);
    assert.equal((await open({ ...request, titleId: 'absent' })).ok, false);
    const shellFailure = await store.openTitleFolder(request, async () => 'private Windows path');
    assert.equal(shellFailure.ok, false);
    assert.match(shellFailure.error, /File Explorer/);
    assert.doesNotMatch(shellFailure.error, /private Windows path/);
    await fs.rename(expected, path.join(dir, 'original title'));
    assert.equal((await open()).ok, false);
    await fs.mkdir(expected);
    assert.equal((await open()).ok, false);
    assert.deepEqual(await fs.readFile(catalogFile), before);
    assert.equal((await store.change({ action: 'scan' })).ok, true);
    assert.match((await open()).error, /catalog changed/);
    assert.deepEqual(launched, [expected]);
  } finally {
    await store.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('first scan preserves legacy bytes; rescans bind folders, not slots, across roots and restarts', async (t) => {
  const base = path.resolve('.agents-temp');
  await fs.mkdir(base, { recursive: true });
  const dir = await fs.mkdtemp(path.join(base, 'catalog-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const { root, archive, pages } = await catalogFixture(dir);
  const file = path.join(dir, 'library-collection.json');
  const legacy = {
    version: 1,
    revision: 4,
    folder: root,
    groups: [
      { id: 'g', name: 'A' },
      { id: 'h', name: 'B' },
    ],
    titles: [
      { id: 'unbound', name: 'Manga 1', addedOrder: 0, groupIds: ['g', 'h'] },
      { id: 'demo', addedOrder: 1, groupIds: [] },
    ],
  };
  const original = JSON.stringify(legacy, null, 2);
  await fs.writeFile(file, original);
  let store = await createLibraryCollectionState(dir);
  const scan = () => store.change({ action: 'scan' });
  const pick = (folder) => store.change({ action: 'chooseFolder' }, async () => folder);
  const snap = () => store.snapshot().collection;
  assert.deepEqual(snap(), legacy);
  const backup = path.join(dir, 'library-collection.v1-4.json');
  await fs.writeFile(backup, 'do not overwrite');
  assert.equal((await scan()).ok, false);
  assert.equal(await fs.readFile(file, 'utf8'), original);
  assert.equal(await fs.readFile(backup, 'utf8'), 'do not overwrite');
  await fs.unlink(backup);
  const nested = path.join(root, 'nested', 'sub');
  await fs.mkdir(nested, { recursive: true });
  await fs.copyFile(archive, path.join(nested, 'ignored.cbz'));
  await fs.writeFile(path.join(root, 'nested', 'bad.cbz'), 'not a zip');
  assert.ok((await scan()).ok);
  assert.equal(await fs.readFile(backup, 'utf8'), original);
  const [a, b] = snap().titles;
  const folderStat = await fs.lstat(path.join(root, 'Manga 1'), { bigint: true });
  assert.equal(a.addedUtcNs, folderStat.birthtimeNs.toString());
  assert.deepEqual(
    snap().titles.map((x) => x.name),
    ['Manga 1', 'Manga 2'],
  );
  assert.notEqual(a.id, 'unbound');
  assert.deepEqual(a.groupIds, []);
  assert.deepEqual(
    JSON.parse(await fs.readFile(file, 'utf8')).titles.find((x) => x.id === 'unbound'),
    legacy.titles[0],
  );
  const read = (titleId, kind, listId = 'current') =>
    store.readTitle({ titleId, kind, listId, revision: snap().catalog.revision });
  const rows = (await read(a.id, 'chapters')).chapters;
  assert.deepEqual(
    rows.map((row) => row.name),
    ['Chapter 2', 'Chapter 10'],
  );
  const launched = [];
  const open = (titleId, chapterId) =>
    store.openChapter({ titleId, chapterId, revision: snap().catalog.revision }, async (file) =>
      launched.push(file),
    );
  assert.equal((await open(a.id, rows[1].id)).ok, true);
  assert.equal((await open(b.id, rows[0].id)).ok, false);
  assert.equal((await open(a.id, 'unknown')).ok, false);
  assert.deepEqual(launched, [path.join(root, 'Manga 1', 'Chapter 10.CBZ')]);
  const pixel = async (id) => {
    const { image } = await read(id, 'cover');
    return [
      ...(
        await sharp(Buffer.from(image.split(',')[1], 'base64'))
          .raw()
          .toBuffer()
      ).subarray(0, 3),
    ];
  };
  assert.ok((await pixel(a.id))[0] > 240);
  assert.ok((await pixel(b.id))[2] > 240);
  const art = path.join(root, 'Manga 1', 'cover.png');
  await fs.copyFile(path.join(pages, '2.png'), art);
  assert.ok((await pixel(a.id))[2] > 240);
  await fs.writeFile(art, 'invalid');
  await fs.copyFile(path.join(pages, '10.png'), path.join(root, 'Manga 1', 'cover.jpg'));
  assert.ok((await pixel(a.id))[0] > 240);
  assert.equal((await read('../outside', 'chapters')).ok, false);
  const interrupted = read(a.id, 'chapters');
  assert.equal((await read(a.id, 'releaseChapters')).kind, 'releaseChapters');
  assert.equal((await interrupted).ok, false);
  const second = (await read(b.id, 'chapters', 'next')).chapters;
  assert.deepEqual(
    second.map((row) => row.name),
    ['Chapter 2'],
  );
  await read(b.id, 'releaseChapters', 'earlier');
  assert.equal((await open(b.id, second[0].id)).ok, true);
  assert.equal((await open(a.id, rows[0].id)).ok, false);
  const brokenPages = path.join(dir, 'broken-pages.zip');
  await fs.writeFile(path.join(pages, 'invalid.png'), 'unreadable image');
  execFileSync('tar.exe', ['-a', '-cf', brokenPages, '-C', pages, 'invalid.png']);
  await fs.copyFile(brokenPages, path.join(root, 'Manga 2', 'Chapter 2.cbz'));
  assert.equal((await read(b.id, 'cover')).image, null);
  assert.equal((await open(b.id, second[0].id)).ok, false);
  const replaced = (await read(b.id, 'chapters')).chapters;
  assert.deepEqual(
    replaced.map((row) => row.name),
    ['Chapter 2'],
  );
  await read(b.id, 'releaseChapters');
  assert.equal((await open(b.id, replaced[0].id)).ok, false);
  await store.change({ action: 'membership', titleId: a.id, groupId: 'g', included: true });
  await fs.rename(path.join(root, 'Manga 1'), path.join(root, 'Renamed'));
  await fs.copyFile(archive, path.join(root, 'Renamed', 'Chapter 3.cbz'));
  await scan();
  const renamed = snap().titles.find((t) => t.id === a.id);
  assert.equal(renamed.name, 'Renamed');
  assert.deepEqual(renamed.groupIds, ['g']);
  assert.equal(renamed.addedOrder, a.addedOrder);
  assert.equal(renamed.addedUtcNs, a.addedUtcNs);
  const other = path.join(dir, 'other');
  await fs.mkdir(other);
  const sameChapter = (await read(renamed.id, 'chapters')).chapters[0];
  await pick(other);
  assert.equal(snap().catalog.root, root);
  assert.equal((await open(renamed.id, sameChapter.id)).ok, true);
  await scan();
  assert.equal((await open(renamed.id, sameChapter.id)).ok, false);
  assert.deepEqual(snap().titles, []);
  await fs.mkdir(path.join(other, 'Renamed'));
  await fs.copyFile(archive, path.join(other, 'Renamed', 'part.cbz'));
  await scan();
  assert.notEqual(snap().titles[0].id, a.id);
  await pick(root);
  await scan();
  assert.deepEqual(
    snap().titles.find((t) => t.id === a.id),
    renamed,
  );
  await fs.rename(root, `${root}.offline`);
  const last = snap();
  assert.equal((await scan()).ok, false);
  assert.deepEqual(snap(), last);
  await store.close();
  // Restore a pre-date v2 catalog with the drive offline. Opening it must be read-only.
  const oldCatalog = JSON.parse(await fs.readFile(file, 'utf8'));
  for (const title of oldCatalog.titles) delete title.addedUtcNs;
  const oldBytes = JSON.stringify(oldCatalog);
  await fs.writeFile(file, oldBytes);
  store = await createLibraryCollectionState(dir);
  assert.deepEqual(snap(), last);
  assert.equal(await fs.readFile(file, 'utf8'), oldBytes);
  await fs.rename(`${root}.offline`, root);
  await fs.rename(path.join(root, 'Manga 2'), path.join(dir, 'held'));
  await scan();
  assert.ok(!snap().titles.some((t) => t.id === b.id));
  await fs.rename(path.join(dir, 'held'), path.join(root, 'Manga 2'));
  await scan();
  assert.ok(snap().titles.some((t) => t.id === b.id));
  await store.close();
});

test('superseded scan A→B→A cannot commit and simultaneous membership changes survive', async (t) => {
  const base = path.resolve('.agents-temp');
  await fs.mkdir(base, { recursive: true });
  const dir = await fs.mkdtemp(path.join(base, 'scan-race-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  let gate = Promise.withResolvers(),
    calls = 0;
  await fs.writeFile(
    path.join(dir, 'library-collection.json'),
    JSON.stringify({
      version: 1,
      revision: 0,
      folder: '',
      groups: [],
      titles: [{ id: 'known', name: 'Known', addedOrder: 0, groupIds: [] }],
    }),
  );
  const store = await createLibraryCollectionState(dir, undefined, async () => {
    calls++;
    return gate.promise;
  });
  const pick = (folder) => store.change({ action: 'chooseFolder' }, async () => folder);
  await pick(dir);
  const stale = store.change({ action: 'scan' });
  const duplicate = store.change({ action: 'scan' });
  await pick(path.join(dir, 'B'));
  await pick(dir);
  gate.resolve([]);
  assert.equal((await stale).ok, false);
  assert.equal((await duplicate).ok, false);
  assert.equal(calls, 1);
  gate = Promise.withResolvers();
  const pending = store.change({ action: 'scan' });
  await store.change({ action: 'addGroup', name: 'Kept' });
  const state = store.snapshot().collection;
  await store.change({
    action: 'membership',
    titleId: state.titles[0].id,
    groupId: state.groups[0].id,
    included: true,
  });
  gate.resolve([]);
  assert.ok((await pending).ok);
  const disk = JSON.parse(await fs.readFile(path.join(dir, 'library-collection.json'), 'utf8'));
  assert.deepEqual(disk.titles[0].groupIds, [state.groups[0].id]);
  await store.close();
});

test('first use stays empty until a folder is saved and only untouched legacy seeds are removed', async (t) => {
  const base = path.resolve('.agents-temp');
  await fs.mkdir(base, { recursive: true });
  const dir = await fs.mkdtemp(path.join(base, 'first-folder-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'library-collection.json');
  let store = await createLibraryCollectionState(dir);
  const choose = (folder) => store.change({ action: 'chooseFolder' }, async () => folder);
  assert.deepEqual(store.snapshot().collection.titles, []);
  assert.equal((await choose(null)).collection.folder, '');
  assert.equal((await store.change({ action: 'addGroup', name: 'early' })).ok, false);
  await assert.rejects(fs.access(file), { code: 'ENOENT' });
  await fs.mkdir(file);
  assert.equal((await choose(dir)).ok, false);
  assert.equal(store.snapshot().collection.folder, '');
  await fs.rmdir(file);
  await choose(dir);
  await store.close();
  const keep = { id: randomUUID(), addedOrder: 1, groupIds: ['real'] };
  const catalog = {
    version: 2,
    revision: 3,
    folder: dir,
    catalog: { root: dir, revision: 3 },
    groups: [{ id: 'real', name: 'Real' }],
    titles: [
      { id: randomUUID(), addedOrder: 0, groupIds: [] },
      keep,
      {
        id: randomUUID(),
        name: 'Offline',
        addedOrder: 2,
        groupIds: [],
        binding: { root: dir, identity: '', available: false },
      },
      { id: randomUUID(), name: 'Named', addedOrder: 3, groupIds: [] },
    ],
  };
  await fs.writeFile(file, JSON.stringify(catalog));
  store = await createLibraryCollectionState(dir);
  assert.equal(store.snapshot().collection.folder, dir);
  assert.deepEqual(store.snapshot().collection.titles, []);
  assert.equal(await fs.readFile(file, 'utf8'), JSON.stringify(catalog));
  await store.change({ action: 'addGroup', name: 'Later' });
  assert.deepEqual(JSON.parse(await fs.readFile(file, 'utf8')).titles, catalog.titles.slice(1));
  await store.close();
});

test('a scan stores each title the readable chapter count, and later writes keep it', async (t) => {
  const scratch = path.resolve('.agents-temp');
  await fs.mkdir(scratch, { recursive: true });
  const dir = await fs.mkdtemp(path.join(scratch, 'chapter-count-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const store = await createLibraryCollectionState(dir);
  const { root, archive } = await catalogFixture(dir);
  await store.change({ action: 'chooseFolder' }, async () => root);
  const scanned = await store.change({ action: 'scan' });
  assert.deepEqual(
    scanned.collection.titles.map((title) => [title.name, title.chapterCount]),
    [
      ['Manga 1', 2],
      ['Manga 2', 1],
    ],
  );
  // A group edit is a sidebar-style write and must not drop the scanned counts.
  const grouped = await store.change({ action: 'addGroup', name: 'Kept' });
  assert.deepEqual(
    grouped.collection.titles.map((title) => title.chapterCount),
    [2, 1],
  );
  await store.close();
  // Restart restores the stored counts without enumerating any folder again.
  const reopened = await createLibraryCollectionState(dir);
  assert.deepEqual(
    reopened.snapshot().collection.titles.map((title) => title.chapterCount),
    [2, 1],
  );
  // Only a new scan may change the number.
  await fs.copyFile(archive, path.join(root, 'Manga 2', 'Chapter 3.cbz'));
  const rescanned = await reopened.change({ action: 'scan' });
  assert.deepEqual(
    rescanned.collection.titles.map((title) => [title.name, title.chapterCount]),
    [
      ['Manga 1', 2],
      ['Manga 2', 2],
    ],
  );
  await reopened.close();
});
