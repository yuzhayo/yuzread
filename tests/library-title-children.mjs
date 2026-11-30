import assert from 'node:assert/strict';

export async function verifyTitleChildSpacing(surface, gap) {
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
  near((cover.height * 2) / 3, cover.width, '2:3 visible cover');
  for (const child of [cover, lower]) {
    near(child.left - frame.left, gap, 'left outside edge');
    near(top.right - child.right, gap / 2, 'left half of center seam');
    near(table.left - child.right, gap, 'child to table');
  }
  near(table.left - top.right, gap / 2, 'right half of center seam');
  near(cover.top - frame.top, gap, 'above cover');
  near(top.bottom - cover.bottom, gap / 2, 'above horizontal seam');
  near(lower.top - top.bottom, gap / 2, 'below horizontal seam');
  near(lower.top - cover.bottom, gap, 'cover to lower content');
  near(frame.bottom - lower.bottom, gap, 'below lower content');
  near(table.top - frame.top, gap, 'above table');
  near(frame.right - table.right, gap, 'right of table');
  near(frame.bottom - table.bottom, gap, 'below table');
  assert.ok(frame.bottom - top.bottom >= frame.height * 0.2 - 0.1);
  return geometry;
}

export async function verifyTitleActions(surface, gesture) {
  const page = surface.page();
  const cover = await surface.locator('[data-thumbnail]').boundingBox();
  const back = surface.getByRole('button', { name: 'Return to Library', exact: true });
  const hit = await back.boundingBox();
  const near = (actual, expected) =>
    assert.ok(Math.abs(actual - expected) < 0.1, `${actual} != ${expected}`);
  assert.ok(cover && hit);
  near(hit.x, cover.x);
  near(hit.y, cover.y);
  near(hit.width, cover.width);
  near(hit.height, cover.height / 2);
  assert.equal(
    await back.evaluate((el) => getComputedStyle(el).backgroundColor),
    'rgba(0, 0, 0, 0)',
  );
  const x = cover.x + cover.width / 2;
  await page.mouse.click(x, cover.y + cover.height / 2 + 2);
  assert.ok(await surface.isVisible(), 'the bottom half is reserved');

  const panel = surface.locator('[data-title-content="section2"]');
  const title = panel.getByRole('heading', { name: 'Manga title', exact: true });
  assert.equal(await title.locator('button').count(), 0);
  const buttons = panel.locator('button');
  assert.deepEqual(await buttons.allTextContents(), [
    'Open folder',
    'Check updates',
    'Group',
    'Resume',
  ]);
  assert.equal(await panel.getByRole('button').count(), 4);
  assert.ok(await buttons.nth(2).isEnabled());
  assert.ok(await buttons.nth(3).isDisabled());
  const panelBox = await panel.boundingBox(),
    heading = await title.boundingBox();
  const [left, right, lowerLeft, lowerRight] = await Promise.all(
    [0, 1, 2, 3].map((i) => buttons.nth(i).boundingBox()),
  );
  near(heading.x, panelBox.x);
  near(heading.y, panelBox.y);
  near(heading.width, panelBox.width);
  assert.ok(left.y > heading.y + heading.height && lowerLeft.y > left.y + left.height);
  near(left.x, heading.x);
  near(right.x + right.width, heading.x + heading.width);
  near(left.y, right.y);
  near(lowerLeft.y, lowerRight.y);
  near(left.x, lowerLeft.x);
  near(right.x, lowerRight.x);
  for (const box of [right, lowerLeft, lowerRight]) {
    near(box.width, left.width);
    near(box.height, left.height);
  }
  near(lowerRight.y + lowerRight.height, panelBox.y + panelBox.height);
  await buttons.nth(0).click();
  await buttons.nth(1).click();
  assert.ok(await surface.isVisible(), 'preview actions leave the title screen open');
  if (gesture === 'click') await page.mouse.click(x, cover.y + cover.height / 2 - 2);
  else await back.press(gesture);
  await page.getByRole('button', { name: 'Open title screen: 1', exact: true }).waitFor();
  assert.equal(await surface.count(), 0);
  assert.ok(
    await page
      .locator('[data-workspace="workspace1"]')
      .evaluate((el) => el === document.activeElement),
  );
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
