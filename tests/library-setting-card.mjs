import assert from 'node:assert/strict';

// The sidebar label changes; the workspace identity, heading and single empty card stay distinct.
export async function verifyLibrarySettingCard(page) {
  const setting = page.getByRole('button', { name: 'Setting', exact: true });
  await setting.click();
  const workspace = page.getByRole('region', { name: 'Workspace 3', exact: true });
  const heading = workspace.getByRole('heading', { name: 'Workspace 3', exact: true });
  const header = workspace.getByRole('button', { name: 'Section 1', exact: true });
  const body = workspace.locator('[data-setting-section-body]');
  await header.waitFor();
  assert.equal(await header.getAttribute('aria-expanded'), 'false');
  await body.waitFor({ state: 'hidden' });
  await header.click();
  await body.waitFor({ state: 'visible' });
  assert.equal(await setting.getAttribute('aria-pressed'), 'true');
  assert.equal(await workspace.getAttribute('data-workspace'), 'workspace3');
  assert.equal(await workspace.locator('[data-setting-section]').count(), 1);
  assert.equal(await header.getAttribute('aria-controls'), await body.getAttribute('id'));
  assert.equal(await header.getAttribute('aria-expanded'), 'true');
  assert.equal(await body.evaluate((element) => element.hasChildNodes()), false);
  const titleBox = await heading.boundingBox();
  const headerBox = await header.boundingBox();
  assert.ok(titleBox && headerBox && headerBox.y >= titleBox.y + titleBox.height - 0.1);

  await header.press('Enter');
  await body.waitFor({ state: 'hidden' });
  assert.equal(await header.getAttribute('aria-expanded'), 'false');
  assert.equal(await body.count(), 1, 'collapsing keeps the body mounted');
}
