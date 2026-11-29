import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createLibraryCollectionState } from '../electron-built/library/LibraryCollectionState.cjs';

test('Library preserves independent memberships, IDs and folder through failures, edits and restart', async () => {
  const scratch = path.resolve('.agents-temp');
  await fs.mkdir(scratch, { recursive: true });
  const dir = await fs.mkdtemp(path.join(scratch, 'collection-test-'));
  const file = path.join(dir, 'library-collection.json');
  try {
    const store = await createLibraryCollectionState(dir, 3);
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
    assert.deepEqual((await createLibraryCollectionState(dir, 3)).snapshot(), store.snapshot());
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
    const broken = await createLibraryCollectionState(dir, 3);
    assert.equal(broken.snapshot().ok, false);
    assert.equal((await broken.change({ action: 'removeGroup', groupId: b.id })).ok, false);
    assert.equal(await fs.readFile(file, 'utf8'), '{"version":99}');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
