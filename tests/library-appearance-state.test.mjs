import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createLibraryAppearanceState } from '../electron-built/library/LibraryAppearanceState.cjs';
import { loadLibraryAppearanceCatalog } from '../electron-built/library/LibraryPresentation.cjs';

test('Library theme derives shipped defaults and persists only valid committed overrides', async () => {
  const read = async (f) => JSON.parse(await fs.readFile(f, 'utf8'));
  const config = await read('screen/library/config.json');
  config.presets = { ...(await read('screen/config.json')).presets, ...config.presets };
  config.window = await read('electron/library/config.json');
  const roles = loadLibraryAppearanceCatalog(process.cwd(), config);
  const withoutSettings = structuredClone(config);
  for (const area of withoutSettings.areas)
    area.children = area.children.filter((child) => child.workspaceId !== 'workspace3');
  assert.deepEqual(loadLibraryAppearanceCatalog(process.cwd(), withoutSettings), roles);
  assert.equal(roles.find((r) => r.id === 'nav').defaults.size, 18);
  assert.equal(roles.find((r) => r.id === 'browseCover').defaults.ring, '#8eb8fb');
  const temp = path.resolve('.agents-temp');
  await fs.mkdir(temp, { recursive: true });
  const dir = await fs.mkdtemp(path.join(temp, 'appearance-state-'));
  const file = path.join(dir, 'library-appearance.json');
  try {
    const store = await createLibraryAppearanceState(dir, roles);
    assert.deepEqual(store.snapshot().values, {});
    await Promise.all([
      store.change({ id: 'nav.size', step: 1 }),
      store.change({ id: 'nav.size', step: 1 }),
      store.change({ id: 'dialog.backdrop', value: '#12345680' }),
    ]);
    assert.deepEqual(store.snapshot().values, { 'nav.size': 20, 'dialog.backdrop': '#12345680' });
    await Promise.all([
      store.change({ id: 'dialog.backdrop', alpha: 80 }),
      store.change({ id: 'dialog.backdrop', rgb: '#abcdef' }),
    ]);
    assert.equal(store.snapshot().values['dialog.backdrop'], '#abcdef50');
    for (const edit of [
      { id: 'nav.size', value: 400 },
      { id: 'nav.size', value: 15.5 },
      { id: 'dialog.backdrop', value: 'url(no)' },
      { id: 'bad.id', value: 15 },
      { id: 'window.fill', value: '#00000000' },
    ])
      assert.equal((await store.change(edit)).ok, false);
    const restored = await createLibraryAppearanceState(dir, roles);
    assert.deepEqual(restored.snapshot().values, store.snapshot().values);
    await restored.change({ id: 'nav.size', value: null });
    assert.deepEqual((await read(file)).values, { 'dialog.backdrop': '#abcdef50' });
    await fs.rename(file, file + '.saved');
    await fs.mkdir(file);
    assert.equal((await restored.change({ id: 'nav.size', step: 1 })).ok, false);
    assert.equal(restored.snapshot().values['nav.size'], undefined);
    await fs.rmdir(file);
    assert.ok((await restored.change({ id: 'nav.size', step: 1 })).ok);
    await fs.writeFile(file, '{"version":99}');
    const future = await createLibraryAppearanceState(dir, roles);
    assert.ok(future.snapshot().error);
    assert.equal((await future.change({ id: 'nav.size', step: 1 })).ok, false);
    assert.equal(await fs.readFile(file, 'utf8'), '{"version":99}');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Library theme applies a validated batch once and rejects invalid batches atomically', async () => {
  const read = async (f) => JSON.parse(await fs.readFile(f, 'utf8'));
  const config = await read('screen/library/config.json');
  config.presets = { ...(await read('screen/config.json')).presets, ...config.presets };
  config.window = await read('electron/library/config.json');
  const roles = loadLibraryAppearanceCatalog(process.cwd(), config);
  const temp = path.resolve('.agents-temp');
  await fs.mkdir(temp, { recursive: true });
  const dir = await fs.mkdtemp(path.join(temp, 'appearance-batch-'));
  const file = path.join(dir, 'library-appearance.json');
  try {
    const store = await createLibraryAppearanceState(dir, roles);
    const first = await store.change({
      values: {
        'nav.size': 20,
        'browseCover.ring': '#ff0000',
        'dialog.backdrop': '#12345680',
      },
    });
    assert.equal(first.ok, true);
    assert.equal(first.snapshot.revision, 1);
    assert.deepEqual(store.snapshot().values, {
      'nav.size': 20,
      'browseCover.ring': '#ff0000',
      'dialog.backdrop': '#12345680',
    });
    const before = await fs.readFile(file, 'utf8');
    assert.equal((await store.change({ values: { 'nav.size': 21, 'bad.id': 1 } })).ok, false);
    assert.equal(store.snapshot().revision, 1);
    assert.equal(await fs.readFile(file, 'utf8'), before);
    const cleared = await store.change({
      values: { 'nav.size': null, 'dialog.backdrop': null },
    });
    assert.equal(cleared.ok, true);
    assert.equal(cleared.snapshot.revision, 2);
    assert.deepEqual(store.snapshot().values, { 'browseCover.ring': '#ff0000' });
    const noop = await store.change({ values: { 'browseCover.ring': '#ff0000' } });
    assert.equal(noop.ok, true);
    assert.equal(noop.snapshot.revision, 2);
    assert.equal((await store.change({ values: { 'nav.size': 400 } })).ok, false);
    assert.equal((await store.change({ values: { 'nav.size': 21 }, id: 'nav.size' })).ok, false);
    const restored = await createLibraryAppearanceState(dir, roles);
    assert.deepEqual(restored.snapshot().values, { 'browseCover.ring': '#ff0000' });
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
