import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyPendingCacheCleanup, createCacheCleanup } from '../electron-built/CacheCleanup.cjs';

// CONFIG AND CONTRACT — isolated filesystem proof for role-scoped disposable cache removal.
const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const tempRoot = path.join(root, '.agents-temp');

function fixture(role, withSession) {
  fs.mkdirSync(tempRoot, { recursive: true });
  const directory = fs.mkdtempSync(path.join(tempRoot, 'cache-cleanup-'));
  const userData = path.join(directory, 'data');
  const pages = path.join(directory, 'cache', 'archive');
  const covers = path.join(pages, 'library-covers');
  const temp = path.join(directory, 'cache', 'temp');
  const session = withSession ? path.join(directory, 'cache', 'chromium') : undefined;
  for (const owner of [userData, pages, covers, temp, ...(session ? [session] : [])]) {
    fs.mkdirSync(owner, { recursive: true });
    fs.writeFileSync(path.join(owner, 'entry.bin'), 'entry');
  }
  fs.writeFileSync(path.join(userData, 'settings.json'), '{"keep":true}');
  if (!withSession) {
    fs.mkdirSync(path.join(userData, 'GPUCache'), { recursive: true });
    fs.writeFileSync(path.join(userData, 'GPUCache', 'entry.bin'), 'entry');
  }
  const paths = {
    role,
    userData,
    pages,
    covers,
    session,
    temp,
  };
  return { directory, paths };
}
function cleanup(directory) {
  fs.rmSync(directory, { recursive: true, force: true });
}

test('cache cleanup removes only the named role cache and never persistent settings', () => {
  const { directory, paths } = fixture('reader', true);
  try {
    const cleanupOwner = createCacheCleanup(paths);
    assert.deepEqual(cleanupOwner.clear('unknown-cache'), {
      ok: false,
      error: 'Unknown cache kind',
    });
    assert.equal(cleanupOwner.clear('library-covers').ok, false);
    assert.deepEqual(cleanupOwner.clear('reader-pages'), { ok: true });
    assert.equal(fs.existsSync(path.join(paths.pages, 'entry.bin')), false);
    assert.equal(
      fs.readFileSync(path.join(paths.userData, 'settings.json'), 'utf8'),
      '{"keep":true}',
    );
    assert.equal(fs.existsSync(path.join(paths.temp, 'entry.bin')), true);
    assert.equal(fs.existsSync(path.join(paths.session, 'entry.bin')), true);
    assert.deepEqual(cleanupOwner.clear('reader-temp'), { ok: true });
    assert.equal(fs.existsSync(path.join(paths.temp, 'entry.bin')), false);
  } finally {
    cleanup(directory);
  }
});

test('Library cover cleanup leaves Reader page tiles and catalog data intact', () => {
  const { directory, paths } = fixture('library', false);
  try {
    const cleanupOwner = createCacheCleanup(paths);
    assert.equal(cleanupOwner.clear('reader-pages').ok, false);
    assert.deepEqual(cleanupOwner.clear('library-covers'), { ok: true });
    assert.equal(fs.existsSync(path.join(paths.covers, 'entry.bin')), false);
    assert.equal(fs.existsSync(path.join(paths.pages, 'entry.bin')), true);
    assert.equal(
      fs.readFileSync(path.join(paths.userData, 'settings.json'), 'utf8'),
      '{"keep":true}',
    );
  } finally {
    cleanup(directory);
  }
});

test('Deferred cleanup also finishes page, cover and temp directories on the next launch', () => {
  const portable = fixture('reader', true);
  try {
    fs.writeFileSync(
      path.join(portable.paths.userData, 'cache-cleanup-pending.json'),
      JSON.stringify({ version: 1, kinds: ['reader-temp', 'library-covers', 'library-chromium'] }),
    );
    assert.deepEqual(applyPendingCacheCleanup(portable.paths), { ok: true });
    assert.equal(fs.existsSync(path.join(portable.paths.temp, 'entry.bin')), false);
    assert.equal(fs.statSync(portable.paths.temp).isDirectory(), true);
    // Another application's kinds stay untouched even when the marker names them.
    assert.equal(fs.existsSync(path.join(portable.paths.covers, 'entry.bin')), true);
    assert.equal(fs.existsSync(path.join(portable.paths.session, 'entry.bin')), true);
    assert.equal(
      fs.readFileSync(path.join(portable.paths.userData, 'settings.json'), 'utf8'),
      '{"keep":true}',
    );
    assert.equal(
      fs.existsSync(path.join(portable.paths.userData, 'cache-cleanup-pending.json')),
      false,
    );
  } finally {
    cleanup(portable.directory);
  }
});

test('Chromium cleanup is deferred, merged and applied before the next launch', () => {
  const portable = fixture('reader', true);
  try {
    const cleanupOwner = createCacheCleanup(portable.paths);
    assert.deepEqual(cleanupOwner.clear('reader-chromium'), { ok: true });
    const marker = path.join(portable.paths.userData, 'cache-cleanup-pending.json');
    assert.equal(fs.existsSync(marker), true);
    assert.equal(fs.existsSync(path.join(portable.paths.session, 'entry.bin')), true);
    assert.deepEqual(applyPendingCacheCleanup(portable.paths), { ok: true });
    assert.equal(fs.existsSync(path.join(portable.paths.session, 'entry.bin')), false);
    assert.equal(fs.existsSync(marker), false);
    assert.equal(fs.statSync(portable.paths.session).isDirectory(), true);
    assert.equal(
      fs.readFileSync(path.join(portable.paths.userData, 'settings.json'), 'utf8'),
      '{"keep":true}',
    );
  } finally {
    cleanup(portable.directory);
  }
  const development = fixture('library', false);
  try {
    const cleanupOwner = createCacheCleanup(development.paths);
    assert.deepEqual(cleanupOwner.clear('library-chromium'), { ok: true });
    assert.equal(
      fs.existsSync(path.join(development.paths.userData, 'GPUCache', 'entry.bin')),
      true,
    );
    assert.equal(
      fs.readFileSync(path.join(development.paths.userData, 'settings.json'), 'utf8'),
      '{"keep":true}',
    );
    assert.deepEqual(applyPendingCacheCleanup(development.paths), { ok: true });
    assert.equal(fs.existsSync(path.join(development.paths.userData, 'GPUCache')), false);
    assert.equal(
      fs.existsSync(path.join(development.paths.userData, 'cache-cleanup-pending.json')),
      false,
    );
  } finally {
    cleanup(development.directory);
  }
});
