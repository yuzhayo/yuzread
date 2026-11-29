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
  assert.equal(await headers.count(), 1);
  const header = table.getByRole('columnheader', { name: 'Chapter name', exact: true });
  const button = header.getByRole('button', { name: 'Chapter name', exact: true });
  const originalBounds = await header.boundingBox();
  assert.equal(await table.locator('tbody tr td:nth-child(2)').count(), 0);
  const firstCell = table.locator('tbody tr').first().getByRole('cell').first();
  await button.click();
  assert.equal(await firstCell.innerText(), 'A New Arrival');
  assert.equal(await header.getAttribute('aria-sort'), 'ascending');
  await button.press('Enter');
  assert.equal(await firstCell.innerText(), 'Winter Road');
  assert.equal(await header.getAttribute('aria-sort'), 'descending');
  assert.equal(await button.innerText(), 'Chapter name');
  assert.deepEqual(await header.boundingBox(), originalBounds);
  const scroller = surface.locator('[data-table-scroll]');
  assert.equal(
    await scroller.evaluate((el) => el.clientWidth === el.offsetWidth),
    true,
    'no scrollbar gutter',
  );
  const overlay = scroller.getByRole('scrollbar');
  const page = surface.page();
  const range = await overlay.elementHandle();
  const rowBefore = await firstCell.boundingBox();
  const offset = await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    return el.scrollTop;
  });
  assert.ok(offset > 0, 'preview rows should overflow the table viewport');
  await page.waitForFunction((el) => Number(getComputedStyle(el).opacity) > 0, range);
  assert.deepEqual(await header.boundingBox(), originalBounds, 'header stays pinned');
  assert.ok((await firstCell.boundingBox()).y < rowBefore.y, 'rows scroll underneath');
  const rail = await overlay.boundingBox();
  assert.ok(
    Math.abs(rail.y - originalBounds.y - originalBounds.height) < 0.1,
    'overlay starts below header',
  );
  await page.waitForFunction((el) => getComputedStyle(el).opacity === '0', range);
  const x = rail.x + rail.width / 2;
  await page.mouse.move(x, rail.y + rail.height - 3);
  await page.mouse.down();
  try {
    await page.mouse.move(x, rail.y + 3, { steps: 8 });
  } finally {
    await page.mouse.up();
  }
  assert.ok(
    (await scroller.evaluate((el) => el.scrollTop)) < offset,
    'dragging the overlaid thumb scrolls the rows',
  );
  await range.dispose();
  await scroller.evaluate((el) => {
    el.scrollTop = 0;
  });
}
