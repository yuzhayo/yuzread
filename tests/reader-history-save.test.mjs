import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { archiveFileIdentity } from '../electron-built/ArchiveFileIdentity.cjs';
import { writeHistoryJson } from '../electron-built/HistoryExchange.cjs';
import { createLibraryHistoryState } from '../electron-built/library/LibraryHistoryState.cjs';
import { createReaderHistoryExchange } from '../electron-built/reader/ReaderHistoryExchange.cjs';
import { createReadingCheckpoint } from '../screen/reader/body/reader/BodyReaderHistory.ts';

const scratch = fileURLToPath(new URL('../.agents-temp/', import.meta.url));
const chapter = {
  id: 'chapter',
  catalogId: 'catalog',
  sourceRevision: 'a'.repeat(64),
  pages: [{ id: 'b'.repeat(64) }],
};
const point = {
  sourceRevision: chapter.sourceRevision,
  pageId: chapter.pages[0].id,
  zoom: 1.25,
  pageX: 0.4,
  pageY: 0.8,
  viewX: 0.5,
  viewY: 0.7,
};

async function exchange(t) {
  fs.mkdirSync(scratch, { recursive: true });
  const profile = fs.mkdtempSync(path.join(scratch, 'reader-history-'));
  const archive = path.join(profile, 'chapter.cbz');
  fs.writeFileSync(archive, 'fixture for the bookmark handoff');
  const reader = createReaderHistoryExchange(profile);
  const library = createLibraryHistoryState(profile, () => {});
  t.after(async () => {
    library.close();
    await reader.close();
    fs.rmSync(profile, { recursive: true, force: true });
  });
  const titleId = randomUUID();
  let token;
  await library.issue(
    {
      titleId,
      titleName: 'Fixture',
      chapter: {
        name: 'chapter.cbz',
        fingerprint: archiveFileIdentity(archive, fs.lstatSync(archive, { bigint: true })),
      },
    },
    archive,
    async (file, request) => {
      token = request;
      assert.equal(reader.claim(token, file).position, null);
      reader.bind(token, chapter);
    },
  );
  assert.ok(token);
  const directory = path.join(profile, 'history-exchange', token);
  const progress = path.join(directory, 'progress.json');
  const save = (position) => reader.save({ token, position });
  assert.deepEqual(await save(point), { ok: true });
  return { archive, reader, library, profile, titleId, directory, progress, save };
}

test(
  'a Windows sharing violation can recover and the newest point survives close and Resume',
  {
    skip: process.platform !== 'win32',
  },
  async (t) => {
    const { archive, reader, library, profile, titleId, directory, progress, save } =
      await exchange(t);
    // Restart Library after verifying the closed checkpoint; a live watcher can consume and retire it.
    library.close();
    const held = fs.openSync(progress, 'r');
    const release = wait(35).then(() => fs.closeSync(held));
    let latest;
    try {
      assert.throws(() => writeHistoryJson(progress, {}), { code: 'EPERM' });
      latest = { ...point, pageY: 0.91 };
      const first = save({ ...point, pageY: 0.83 });
      const last = save(latest);
      const closed = reader.close();
      assert.deepEqual(await Promise.all([first, last]), [{ ok: true }, { ok: true }]);
      await closed;
    } finally {
      await release;
    }
    assert.deepEqual(JSON.parse(fs.readFileSync(progress, 'utf8')), {
      sequence: 4,
      position: latest,
      closed: true,
    });
    assert.deepEqual(fs.readdirSync(directory).sort(), ['claimed.json', 'progress.json']);
    const reopened = createLibraryHistoryState(profile, () => {});
    t.after(() => reopened.close());
    let resume;
    const result = await reopened.command(
      { action: 'open', titleId },
      async () => archive,
      async (file, token) => {
        resume = reader.claim(token, file).position;
      },
    );
    assert.equal(result.ok, true);
    assert.deepEqual(resume, latest);
  },
);

test(
  'an exhausted Windows retry preserves the earlier bookmark and cleans its temporary file',
  {
    skip: process.platform !== 'win32',
  },
  async (t) => {
    const { directory, progress, save } = await exchange(t);
    const held = fs.openSync(progress, 'r');
    try {
      assert.deepEqual(await save({ ...point, pageY: 0.9 }), {
        ok: false,
        error: 'Could not save the reading position.',
      });
      assert.deepEqual(JSON.parse(fs.readFileSync(progress, 'utf8')), {
        sequence: 1,
        position: point,
      });
      assert.deepEqual(fs.readdirSync(directory).sort(), ['claimed.json', 'progress.json']);
    } finally {
      fs.closeSync(held);
    }
  },
);

test('saving or releasing after Library removes the bookmark does not recreate its directory', async (t) => {
  const { reader, library, titleId, directory, archive, save } = await exchange(t);
  const removed = await library.command(
    { action: 'delete', titleId },
    async () => archive,
    async () => {},
  );
  assert.equal(removed.ok, true);
  assert.equal(fs.existsSync(directory), false);
  assert.deepEqual(await save(point), { ok: true });
  await reader.release(chapter.catalogId);
  assert.equal(fs.existsSync(directory), false);
});

test('Reader saves once per scheduled scroll interval and flush waits for the latest position', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const writes = [];
  let position = point;
  let complete;
  const checkpoint = createReadingCheckpoint(
    ({ position }) => {
      writes.push(position.pageY);
      return new Promise((resolve) => {
        complete = resolve;
      });
    },
    () => {},
  );
  const turn = () => new Promise((resolve) => setImmediate(resolve));
  checkpoint.track('active', () => position);
  await turn();
  assert.deepEqual(writes, [0.8]);
  for (const pageY of [0.81, 0.82, 0.83]) {
    position = { ...point, pageY };
    checkpoint.schedule();
  }
  t.mock.timers.tick(1499);
  assert.deepEqual(writes, [0.8]);
  t.mock.timers.tick(1);
  position = { ...point, pageY: 0.95 };
  const closed = checkpoint.detach();
  complete({ ok: true });
  await turn();
  assert.deepEqual(writes, [0.8, 0.95]);
  complete({ ok: true });
  assert.deepEqual(await closed, { ok: true });
});

test('a bookmark warning clears on confirmed recovery; a detached session cannot report late errors', async () => {
  const reports = [];
  let response = { ok: false, error: 'Could not save the reading position.' };
  const checkpoint = createReadingCheckpoint(
    async () => response,
    (message) => reports.push(message),
  );
  checkpoint.track('first', () => point);
  assert.deepEqual(await checkpoint.flush(), response);
  assert.deepEqual(reports, [response.error]);
  response = { ok: true };
  assert.deepEqual(await checkpoint.flush(), response);
  assert.deepEqual(reports, ['Could not save the reading position.', null]);
  response = { ok: false, error: 'late failure' };
  checkpoint.track('outgoing', () => point);
  await checkpoint.detach();
  assert.deepEqual(reports, ['Could not save the reading position.', null]);
});
