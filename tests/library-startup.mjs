import assert from 'node:assert/strict';

// Check the launch surface before any click, move or resize; both clean and existing profiles use it.
export async function verifyLibraryStartup(application, page) {
  const setting = page.getByRole('button', { name: 'SETTING', pressed: true, exact: true });
  await setting.waitFor();
  const workspace = page.getByRole('region', { name: 'Workspace 3', exact: true });
  await workspace
    .getByRole('button', { name: 'GRID THUMBNAIL', expanded: false, exact: true })
    .waitFor();
  assert.equal(await workspace.locator('[data-setting-section-body]:visible').count(), 0);
  assert.equal(await workspace.locator('[data-setting-section]').count(), 3);
  await page.locator('[data-sidebar-mode="expanded"]').waitFor();
  assert.equal((await page.locator('#librarySidebar').boundingBox()).width, 200);

  const captured = { x: 499, y: 53, width: 1550, height: 1103 };
  const { bounds, workArea, maximized } = await application.evaluate(
    async ({ BrowserWindow, screen }, target) => {
      const window = BrowserWindow.getAllWindows()[0];
      if (!window.isVisible()) await new Promise((resolve) => window.once('show', resolve));
      return {
        bounds: window.getBounds(),
        workArea: screen.getDisplayMatching(target).workArea,
        maximized: window.isMaximized(),
      };
    },
    captured,
  );
  assert.equal(maximized, false);
  const width = Math.min(captured.width, workArea.width),
    height = Math.min(captured.height, workArea.height);
  assert.deepEqual(bounds, {
    x: Math.max(workArea.x, Math.min(captured.x, workArea.x + workArea.width - width)),
    y: Math.max(workArea.y, Math.min(captured.y, workArea.y + workArea.height - height)),
    width,
    height,
  });
  return bounds;
}
