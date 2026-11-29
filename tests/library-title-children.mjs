import assert from 'node:assert/strict';

export async function verifyTitleChildSpacing(surface) {
  const geometry = await surface.evaluate((root) => {
    const rect = (selector) => root.querySelector(selector).getBoundingClientRect().toJSON();
    return {
      frame: root.getBoundingClientRect().toJSON(),
      top: rect('[data-title-section="section1"]'),
      cover: rect('[data-thumbnail]'),
      lower: rect('[data-title-content="section2"]'),
      table: rect('[data-table-scroll]'),
    };
  });
  const { frame, top, cover, lower, table } = geometry;
  const near = (actual, expected, label) =>
    assert.ok(Math.abs(actual - expected) < 0.1, `${label}: ${actual}, expected ${expected}`);
  near(cover.height * 0.75, cover.width, '3:4 visible cover');
  for (const child of [cover, lower]) {
    near(child.left - frame.left, 12, 'left outside edge');
    near(top.right - child.right, 6, 'left half of center seam');
    near(table.left - child.right, 12, 'child to table');
  }
  near(table.left - top.right, 6, 'right half of center seam');
  near(cover.top - frame.top, 12, 'above cover');
  near(top.bottom - cover.bottom, 6, 'above horizontal seam');
  near(lower.top - top.bottom, 6, 'below horizontal seam');
  near(lower.top - cover.bottom, 12, 'cover to lower content');
  near(frame.bottom - lower.bottom, 12, 'below lower content');
  near(table.top - frame.top, 12, 'above table');
  near(frame.right - table.right, 12, 'right of table');
  near(frame.bottom - table.bottom, 12, 'below table');
  assert.ok(frame.bottom - top.bottom >= frame.height * 0.2 - 0.1);
  return geometry;
}

export async function verifyTitleTable(surface) {
  const table = surface.getByRole('table', { name: 'Chapter preview' });
  const headers = table.getByRole('columnheader');
  const firstCell = table.locator('tbody tr').first().getByRole('cell').first();
  await headers.nth(0).getByRole('button').click();
  assert.equal(await firstCell.innerText(), 'A New Arrival');
  await headers.nth(0).getByRole('button').press('Enter');
  assert.equal(await firstCell.innerText(), 'Winter Road');
  assert.equal(await headers.nth(0).getAttribute('aria-sort'), 'descending');
  await headers.nth(1).getByRole('button').click();
  assert.deepEqual(
    await table.locator('tbody tr td:nth-child(2)').allTextContents(),
    Array.from({ length: 32 }, (_, i) => String(i + 1)),
  );
  const scroller = surface.locator('[data-table-scroll]');
  const headerBefore = await headers.first().boundingBox(),
    rowBefore = await firstCell.boundingBox();
  const offset = await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    return el.scrollTop;
  });
  assert.ok(offset > 0, 'preview rows should overflow the table viewport');
  assert.ok(
    Math.abs((await headers.first().boundingBox()).y - headerBefore.y) < 0.1,
    'header stays pinned',
  );
  assert.ok((await firstCell.boundingBox()).y < rowBefore.y, 'rows scroll underneath');
  await scroller.evaluate((el) => {
    el.scrollTop = 0;
  });
}
