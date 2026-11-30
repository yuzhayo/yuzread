import assert from 'node:assert/strict';

// The workspace keeps its accessible name and both halves stay inside the inset card.
export async function verifyLibrarySettingCard(page) {
  const setting = page.getByRole('button', { name: 'SETTING', exact: true });
  await setting.click();
  const workspace = page.getByRole('region', { name: 'Workspace 3', exact: true });
  const card = workspace.locator('[data-setting-section="section1"]');
  const header = workspace.getByRole('button', { name: 'GRID THUMBNAIL', exact: true });
  const body = card.locator('[data-setting-section-body]');
  await header.waitFor();
  assert.equal(await header.getAttribute('aria-expanded'), 'false');
  await body.waitFor({ state: 'hidden' });
  assert.equal(await workspace.getByRole('heading').count(), 0);
  assert.equal(await workspace.getByText('Workspace 3', { exact: true }).count(), 0);
  const frame = await workspace.boundingBox();
  const closed = await card.boundingBox();
  assert.ok(frame && closed);
  const gap = await card.evaluate((el) =>
    parseFloat(getComputedStyle(el).getPropertyValue('--yr-layout-gap')),
  );
  assert.ok(Math.abs(closed.x - frame.x - gap) < 0.1);
  assert.ok(Math.abs(frame.x + frame.width - closed.x - closed.width - gap) < 0.1);
  assert.ok(Math.abs(closed.y - frame.y - gap) < 0.1);
  const pathHeader = workspace.getByRole('button', { name: 'PATH', exact: true });
  const pathLabel = pathHeader.locator('span');
  const beforeHover = await pathLabel.boundingBox();
  await pathHeader.hover();
  assert.deepEqual(
    await pathLabel.boundingBox(),
    beforeHover,
    'hover must not move the PATH label',
  );
  await header.click();
  await body.waitFor({ state: 'visible' });
  assert.equal(await setting.getAttribute('aria-pressed'), 'true');
  assert.equal(await workspace.getAttribute('data-workspace'), 'workspace3');
  assert.equal(await card.count(), 1);
  assert.equal(await header.getAttribute('aria-controls'), await body.getAttribute('id'));
  assert.equal(await header.getAttribute('aria-expanded'), 'true');
  await body.getByRole('img', { name: 'BROWSE GRID PREVIEW' }).waitFor();
  await body.getByRole('button', { name: 'AUTO FILL', exact: true }).waitFor();
  const open = await card.boundingBox();
  assert.ok(open && open.height > closed.height);
  assert.deepEqual([open.x, open.y, open.width], [closed.x, closed.y, closed.width]);

  await header.press('Enter');
  await body.waitFor({ state: 'hidden' });
  assert.equal(await header.getAttribute('aria-expanded'), 'false');
  assert.equal(await body.count(), 1, 'collapsing keeps the body mounted');
}
