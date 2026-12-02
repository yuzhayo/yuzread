import assert from 'node:assert/strict';
import test from 'node:test';
import { createThumbnailGrid } from '../screen/library/body/workspace1/LibraryBodyWorkspace1Grid.ts';
import {
  browseWindow,
  chapterCaption,
  previewContract,
} from '../screen/library/shared/components/ThumbnailGridContract.ts';
import { projectTitles } from '../screen/library/body/workspace1/LibraryBodyWorkspace1Browse.ts';
import { readFile } from 'node:fs/promises';
import { resolveLibraryScreenLayout } from '../electron-built/library/LibraryPresentation.cjs';
const load = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));
const config = resolveLibraryScreenLayout(await load('../screen/library/config.json'));
const ws = config.areas.find((a) => a.id === 'libraryBody').children[0];
const grid = (preferences) =>
  createThumbnailGrid(
    ws.gridSizing,
    ws.parts.thumbnail.size,
    config.presets.thumbnail.geometry.borderWidth,
    preferences,
  );
test('sorting and filtering reach records beyond the preview bound', () => {
  const model = grid();
  model.resize(1000, 700);
  const geom = model.getSnapshot();
  const records = Array.from({ length: 1500 }, (_, i) => ({
    id: `id-${i}`,
    name: `Manga ${i}`,
    addedOrder: i,
    groupIds: i % 2 === 0 ? ['g'] : [],
  }));
  const sorted = projectTitles(records, null, 'ascending', 'Manga title');
  assert.equal(sorted.length, 1500);
  assert.equal(sorted.at(-1).id, 'id-1499');
  const last = browseWindow(geom, sorted.length, Number.MAX_SAFE_INTEGER);
  assert.equal(last.end, 1500);
  assert.ok(last.first > 1024);
  assert.ok(
    previewContract.accept({
      count: sorted.length,
      selectedIndex: last.first,
      scrollTop: last.top,
    }),
  );
  assert.equal(projectTitles(records, 'g', 'descending', 'Manga title')[0].id, 'id-1498');
});
test('date sort uses exact folder times, A–Z for ties and legacy order for undated titles', () => {
  const titles = [
    { name: 'Pine', addedUtcNs: '1700000000000000000' },
    { name: 'Lake', addedUtcNs: '1700000000000000100' },
    { name: 'Cedar', addedUtcNs: '1700000000000000000' },
    { name: 'Elm', addedUtcNs: '-100' },
    { name: 'Legacy A' },
    { name: 'Legacy B' },
  ].map((title, addedOrder) => ({ ...title, id: title.name, addedOrder, groupIds: [] }));
  const names = (sort) => projectTitles(titles, null, sort, '').map((t) => t.name);
  assert.deepEqual(names('newest'), ['Lake', 'Cedar', 'Pine', 'Elm', 'Legacy B', 'Legacy A']);
  assert.deepEqual(names('oldest'), ['Elm', 'Cedar', 'Pine', 'Lake', 'Legacy A', 'Legacy B']);
});
test('continuous rows share one 12 px gap, clip partial rows and end without a blank page', () => {
  const snapshot = (over = {}) => ({
    spacingPx: 12,
    maxColumns: 19,
    initialColumns: 4,
    width: 828,
    height: 620,
    columns: 4,
    coverWidth: 192,
    coverHeight: 288,
    autoFill: false,
    ...over,
  });
  const top = (index, grid) =>
    12 + Math.floor(index / grid.columns) * (grid.coverHeight + grid.spacingPx);
  const grid = snapshot(),
    stride = grid.coverHeight + grid.spacingPx,
    totalHeight = 3 * stride + 12;
  const first = browseWindow(grid, 9, 0);
  assert.deepEqual([first.first, first.end, first.top], [0, 9, 0]);
  assert.equal(first.totalHeight, totalHeight);
  assert.equal(top(8, grid), 612);
  assert.ok(top(8, grid) < grid.height, 'the ninth title starts inside the viewport');
  assert.equal(top(8, grid) + grid.coverHeight - grid.height, 288 - 8);
  for (let row = 1; row < 3; row++)
    assert.equal(top(row * grid.columns, grid) - top((row - 1) * grid.columns, grid), stride);
  assert.equal(totalHeight - (top(8, grid) + grid.coverHeight), 12, 'only the normal bottom gap');
  assert.ok(first.totalHeight < 2 * grid.height, 'no reserved blank page');
  const short = browseWindow(grid, 8, 0);
  assert.deepEqual([short.first, short.end], [0, 8]);
  assert.equal(short.totalHeight, 2 * stride + 12);
  assert.equal(browseWindow(grid, 0, 0).totalHeight, 0);
  const incomplete = browseWindow(grid, 5, 0);
  assert.deepEqual([incomplete.first, incomplete.end], [0, 5]);
  const cut = browseWindow(grid, 20, 400);
  assert.deepEqual([cut.first, cut.end, cut.top], [4, 16, 400]);
  assert.ok(top(cut.first, grid) < cut.top && top(cut.first, grid) + grid.coverHeight > cut.top);
  const end = browseWindow(grid, 9, Number.MAX_SAFE_INTEGER);
  assert.deepEqual([end.first, end.end, end.top], [0, 9, totalHeight - grid.height]);
  assert.equal(
    end.top + grid.height,
    totalHeight,
    'the last row bottom plus one gap ends the list',
  );
});
test('manual columns fill the width; height only changes which rows are visible', async () => {
  const m = grid();
  m.resize(0, 0);
  assert.equal(m.getSnapshot(), null);
  m.resize(1000, 700);
  const setColumns = (target) => {
    while (m.getSnapshot().columns !== target)
      assert.ok(m.command(m.getSnapshot().columns < target ? 'addColumn' : 'removeColumn'));
  };
  assert.equal(m.getSnapshot().columns, 4);
  const before = m.getSnapshot();
  m.resize(0, 0);
  m.resize(NaN, 100);
  m.resize(1000, 700);
  assert.equal(m.getSnapshot(), before);
  for (const width of [520, 1320, 1800]) {
    m.resize(width, 1000);
    const wide = m.getSnapshot();
    assert.equal(wide.columns, 4);
    assert.equal(wide.coverWidth * 4 + 5 * wide.spacingPx, width);
    assert.equal(wide.coverHeight, (wide.coverWidth * 3) / 2);
    m.resize(width, 240);
    const short = m.getSnapshot();
    assert.equal(short.coverWidth, wide.coverWidth);
    assert.ok(browseWindow(short, 177, 0).end < browseWindow(wide, 177, 0).end);
  }
  setColumns(1);
  assert.equal(m.command('removeColumn'), false);
  const native = await load('../electron/library/config.json');
  const w =
    native.minWidth - config.areas.find((a) => a.id === 'librarySidebar').handles.sidebar.max;
  const h = (native.minHeight * ws.parts.body.size.height) / 100,
    gap = ws.gridSizing.spacingPx,
    minCover = 2 * config.presets.thumbnail.geometry.borderWidth + 1;
  assert.ok(ws.gridSizing.maxColumns <= Math.floor((w - gap) / (gap + minCover)));
  setColumns(ws.gridSizing.maxColumns);
  assert.equal(m.command('addColumn'), false);
  m.resize(10, 10);
  assert.equal(m.getSnapshot(), null);
  m.resize(w, h);
  const s = m.getSnapshot();
  assert.equal(s.columns, ws.gridSizing.maxColumns);
  assert.ok(s.coverWidth >= minCover);
  m.resize(w, 2160);
  const dense = browseWindow(m.getSnapshot(), 5000, 0);
  assert.ok(dense.end > 1024 && dense.end < 5000, 'a tall viewport can show more than 1024 covers');
});
test('Auto Fill uses the captured width and restores the manual column count', () => {
  const m = grid();
  m.resize(1000, 700);
  const original = m.getSnapshot();
  m.command('toggleAuto');
  assert.equal(m.command('addColumn'), false);
  assert.equal(m.command('removeColumn'), false);
  m.resize(1600, 1100);
  const grown = m.getSnapshot();
  assert.equal(
    grown.columns,
    Math.round((1600 - grown.spacingPx) / (original.coverWidth + grown.spacingPx)),
  );
  assert.equal(grown.columns * (grown.coverWidth + grown.spacingPx) + grown.spacingPx, 1600);
  m.resize(1600, 240);
  assert.equal(m.getSnapshot().coverWidth, grown.coverWidth);
  m.resize(400, 800);
  m.resize(1600, 1100);
  assert.deepEqual(m.getSnapshot(), grown);
  m.command('toggleAuto');
  assert.equal(m.getSnapshot().columns, original.columns);
  const pending = grid();
  pending.command('toggleAuto');
  pending.resize(1200, 900);
  assert.equal(pending.getSnapshot().autoFill, true);
});

test('six manual columns and Auto Fill density survive a new grid lifetime', () => {
  const first = grid();
  first.resize(1000, 700);
  first.command('addColumn');
  first.command('addColumn');
  assert.equal(first.getSnapshot().columns, 6);
  const reopened = grid(first.preferences());
  reopened.resize(1000, 700);
  assert.equal(reopened.getSnapshot().columns, 6);
  reopened.command('toggleAuto');
  reopened.resize(1500, 700);
  const resized = reopened.getSnapshot();
  assert.notEqual(resized.columns, 6);
  const automatic = grid(reopened.preferences());
  automatic.resize(1500, 700);
  assert.equal(automatic.getSnapshot().autoFill, true);
  assert.equal(automatic.getSnapshot().columns, resized.columns);
  automatic.command('toggleAuto');
  assert.equal(automatic.getSnapshot().columns, 6, 'Auto Fill retains the saved manual choice');
});

test('a saved grid can arrive after initial measurement without writing a default', () => {
  const model = grid();
  model.resize(1000, 700);
  model.restore({ columns: 6, autoFill: false, referenceWidth: 0 });
  assert.equal(model.getSnapshot().columns, 6);
  model.restore({ columns: 128, autoFill: false, referenceWidth: 0 });
  assert.equal(model.getSnapshot().columns, ws.gridSizing.maxColumns);
});

test('a cover chapter caption shows the scanned number and never invents one', () => {
  assert.equal(chapterCaption('CH', 12, '—'), 'CH 12');
  assert.equal(chapterCaption('CH', 0, '—'), 'CH 0');
  assert.equal(chapterCaption('CH', undefined, '—'), 'CH —');
  assert.equal(chapterCaption('Chapter', 7, '?'), 'Chapter 7');
});
