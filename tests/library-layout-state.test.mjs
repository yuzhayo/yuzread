import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  createLibraryLayoutState,
  defaultLibraryLayout,
  libraryLayoutLimits,
} from '../electron-built/library/LibraryLayoutState.cjs';

// CONFIG AND CONTRACT — Library memory stays in its own file with validated writes.
const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const config = JSON.parse(fs.readFileSync(path.join(root, 'screen/library/config.json'), 'utf8'));
const limits = libraryLayoutLimits(config);

test('Library limits come only from the declared sidebar handle', () => {
  assert.deepEqual(limits, { initial: 200, min: 200, max: 420 });
  assert.throws(() => libraryLayoutLimits({}), /one sidebar size declaration/);
  assert.throws(
    () =>
      libraryLayoutLimits({
        flow: { grow: 0 },
        handles: { sidebar: { initial: 284, min: 500, max: 100 } },
      }),
    /out of range/,
  );
});

test('Library layout persists only validated snapshots and survives reopening', async () => {
  const scratch = path.join(root, '.agents-temp');
  fs.mkdirSync(scratch, { recursive: true });
  const directory = fs.mkdtempSync(path.join(scratch, 'library-state-'));
  try {
    const first = createLibraryLayoutState(directory, config);
    assert.deepEqual(first.snapshot(), defaultLibraryLayout);
    assert.equal(first.limits.max, 420);
    assert.deepEqual(
      await first.update({
        version: 1,
        workspaceId: 'workspace2',
        collapsed: true,
        sidebarWidth: 999,
      }),
      { ok: true },
    );
    assert.deepEqual(first.snapshot(), {
      version: 1,
      workspaceId: 'workspace2',
      collapsed: true,
      sidebarWidth: 420,
    });
    await first.flush();
    const text = fs.readFileSync(path.join(directory, 'library-layout.json'), 'utf8');
    assert.deepEqual(JSON.parse(text), first.snapshot());
    for (const invalid of [
      { version: 2, workspaceId: null, collapsed: false, sidebarWidth: null },
      { version: 1, workspaceId: '../escape', collapsed: false, sidebarWidth: null },
      { version: 1, workspaceId: null, collapsed: 'yes', sidebarWidth: null },
      { version: 1, workspaceId: null, collapsed: false, sidebarWidth: 'wide' },
      { version: 1, workspaceId: null, collapsed: false, sidebarWidth: null, extra: true },
    ]) {
      assert.equal((await first.update(invalid)).ok, false);
      assert.deepEqual(first.snapshot().workspaceId, 'workspace2');
    }
    fs.writeFileSync(path.join(directory, 'library-layout.json'), '{ not json');
    const reopened = createLibraryLayoutState(directory, config);
    assert.deepEqual(reopened.snapshot(), defaultLibraryLayout);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
