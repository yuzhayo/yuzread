import assert from 'node:assert/strict';
import test from 'node:test';
import { createThumbnailGrid } from '../screen/library/body/workspace1/LibraryBodyWorkspace1Grid.ts';
import { readFile } from 'node:fs/promises';
const load = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const config = await load('../screen/library/config.json');
const ws = config.areas.find((a) => a.id === 'libraryBody').children[0];
const grid = () =>
  createThumbnailGrid(
    ws.gridSizing,
    ws.parts.thumbnail.size,
    config.presets.thumbnail.geometry.borderWidth,
  );
test('manual counts seed once, fit both axes and obey drawable limits', async () => {
  const m = grid();
  m.resize(0, 0);
  assert.equal(m.getSnapshot(), null);
  m.resize(1000, 700);
  const setCount = (axis, target, up, down) => {
    while (m.getSnapshot()[axis] !== target)
      assert.ok(m.command(m.getSnapshot()[axis] < target ? up : down));
  };
  setCount('columns', 4, 'addColumn', 'removeColumn');
  setCount('rows', 3, 'addRow', 'removeRow');
  assert.equal(m.getSnapshot().coverWidth, 163);
  assert.equal(m.getSnapshot().coverHeight, (163 * 4) / 3);
  const before = m.getSnapshot();
  m.resize(0, 0);
  m.resize(NaN, 100);
  m.resize(1000, 700);
  assert.equal(m.getSnapshot(), before);
  setCount('columns', 1, 'addColumn', 'removeColumn');
  setCount('rows', 1, 'addRow', 'removeRow');
  assert.equal(m.command('removeColumn'), false);
  assert.equal(m.command('removeRow'), false);
  const native = await load('../electron/library/config.json');
  const w =
    native.minWidth - config.areas.find((a) => a.id === 'librarySidebar').handles.sidebar.max;
  const h = (native.minHeight * ws.parts.body.size.height) / 100,
    gap = ws.gridSizing.spacingPx,
    minCover = 2 * config.presets.thumbnail.geometry.borderWidth + 1;
  assert.equal(ws.gridSizing.maxColumns, Math.floor((w - gap) / (gap + minCover)));
  assert.equal(ws.gridSizing.maxRows, Math.floor((h - gap) / (gap + (minCover * 4) / 3)));
  setCount('columns', ws.gridSizing.maxColumns, 'addColumn', 'removeColumn');
  setCount('rows', ws.gridSizing.maxRows, 'addRow', 'removeRow');
  assert.equal(m.command('addColumn'), false);
  assert.equal(m.command('addRow'), false);
  m.resize(10, 10);
  assert.equal(m.getSnapshot(), null);
  m.resize(w, h);
  const s = m.getSnapshot();
  assert.equal(s.columns, ws.gridSizing.maxColumns);
  assert.equal(s.rows, ws.gridSizing.maxRows);
  assert.ok(s.coverWidth >= minCover);
});
test('Auto Fill holds its reference across resizes and restores both manual counts', () => {
  const m = grid();
  m.resize(1000, 700);
  const original = m.getSnapshot();
  m.command('toggleAuto');
  assert.equal(m.command('addColumn'), false);
  assert.equal(m.command('removeRow'), false);
  m.resize(1600, 1100);
  const grown = m.getSnapshot();
  assert.ok(grown.columns > original.columns && grown.rows > original.rows);
  m.resize(400, 800);
  m.resize(1600, 1100);
  assert.deepEqual(m.getSnapshot(), grown);
  m.command('toggleAuto');
  assert.equal(m.getSnapshot().columns, original.columns);
  assert.equal(m.getSnapshot().rows, original.rows);
  const pending = grid();
  pending.command('toggleAuto');
  pending.resize(1200, 900);
  assert.equal(pending.getSnapshot().autoFill, true);
});
