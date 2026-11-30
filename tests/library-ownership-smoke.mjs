import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright-core';
import { configuredLibraryFixture } from './library-catalog-fixture.mjs';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url))),
  product = path.join(root, 'portable', 'Yuzread');
const profile = `ownership-${Date.now()}`,
  scratch = path.join(root, '.agents-temp', profile),
  evidence = path.join(root, '.runtime', profile);
const env = { ...process.env, TEMP: scratch, TMP: scratch };
delete env.ELECTRON_RUN_AS_NODE;
await fs.mkdir(scratch, { recursive: true });
await fs.mkdir(evidence, { recursive: true });
const button = (page, name) => page.getByRole('button', { name, exact: true });
async function withApp(options, verify) {
  const app = await _electron.launch({ ...options, env, timeout: 15000 });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(8000);
    await page.locator('main[data-ready]').waitFor();
    await verify(app, page);
  } finally {
    await app.close();
  }
}
async function noSettings() {
  const fixture = path.join(scratch, 'application');
  for (const rel of [
    'package.json',
    'electron-built',
    'screen-built',
    'screen/config.json',
    'screen/library/appearance.json',
    'electron/library/config.json',
    'electron/library/application.json',
    'electron/assets/yuzread-library.ico',
    'electron/assets/yuzread-library.png',
  ]) {
    const dest = path.join(fixture, rel);
    await fs.mkdir(path.dirname(dest), { recursive: true });
    await fs.cp(path.join(root, rel), dest, { recursive: true });
  }
  const layout = JSON.parse(
    await fs.readFile(path.join(root, 'screen/library/config.json'), 'utf8'),
  );
  const body = layout.areas.find((a) => a.id === 'libraryBody');
  body.children = body.children.filter((c) => c.workspaceId !== 'workspace3');
  await fs.writeFile(path.join(fixture, 'screen/library/config.json'), JSON.stringify(layout));
  const userData = path.join(fixture, '.runtime', `qa-profile-${profile}-library`);
  await fs.mkdir(userData, { recursive: true });
  const saved = '{"version":1,"values":{"nav.size":21,"mangaTitle.size":28,"titleButton.size":24}}';
  const themeFile = path.join(userData, 'library-appearance.json');
  await fs.writeFile(themeFile, saved);
  const { catalogFixture } = await import('./library-catalog-fixture.mjs');
  const { createLibraryCollectionState } =
    await import('../electron-built/library/LibraryCollectionState.cjs');
  const manga = await catalogFixture(scratch, 1);
  const store = await createLibraryCollectionState(userData);
  await store.change({ action: 'chooseFolder' }, async () => manga.root);
  assert.ok((await store.change({ action: 'scan' })).ok);
  await store.close();
  await withApp(
    {
      executablePath: path.join(root, 'node_modules/electron/dist/electron.exe'),
      args: [fixture, '--app=library', '--qa', `--qa-profile=${profile}`],
      cwd: fixture,
    },
    async (app, page) => {
      await page.locator('#workspace1:visible').waitFor();
      assert.ok(await button(page, 'SETTING').isDisabled());
      assert.equal(await page.locator('[data-setting-section]').count(), 0);
      assert.equal(
        await button(page, 'LIBRARY').evaluate((el) => getComputedStyle(el).fontSize),
        '21px',
      );
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(720, 500));
      await page.waitForFunction(() => innerWidth === 720 && innerHeight === 500);
      await page.locator('[data-thumbnail-grid] button').first().dblclick();
      const panel = page.locator('[data-title-content="section2"] > div');
      await panel.waitFor();
      assert.equal(await panel.locator('h2').innerText(), 'Manga 1');
      await page.getByRole('cell', { name: 'Chapter 10', exact: true }).waitFor();
      assert.equal(
        await panel.locator('h2').evaluate((el) => getComputedStyle(el).fontSize),
        '28px',
      );
      assert.equal(
        await panel
          .locator('button')
          .first()
          .evaluate((el) => getComputedStyle(el).fontSize),
        '24px',
      );
      assert.ok(
        await panel.evaluate(
          (el) =>
            el.style.gridTemplateRows.includes('max-content') &&
            getComputedStyle(el).overflow === 'auto',
        ),
      );
      const group = button(page, 'Group');
      await group.click();
      await page.getByRole('dialog', { name: 'Group', exact: true }).waitFor();
      await page.keyboard.press('Escape');
      await page.screenshot({ path: path.join(evidence, 'title-without-settings.png') });
      const issues = await page.evaluate(() => window.shellDev.records());
      assert.ok(issues.length && issues.every((i) => i.code === 'WORKSPACE_PAIR_UNAVAILABLE'));
      assert.equal(await fs.readFile(themeFile, 'utf8'), saved);
    },
  );
}
async function verifyLibrary(app, page) {
  await page.locator('#workspace3:visible').waitFor();
  const cards = page.locator('#workspace3 [data-setting-section]');
  assert.deepEqual(await cards.locator('[data-setting-section-header]').allTextContents(), [
    'GRID THUMBNAIL',
    'PATH',
    'GROUP',
    'FONT SIZE',
    'COLORS',
    'AUTO PALETTE',
  ]);
  assert.equal(await cards.locator('[data-setting-section-body]:visible').count(), 0);
  for (const card of await cards.all())
    assert.equal(
      await card.locator('button').first().getAttribute('aria-controls'),
      await card.locator('[data-setting-section-body]').getAttribute('id'),
    );
  await button(page, 'GRID THUMBNAIL').click();
  const x = page.locator('output[aria-label="HORIZONTAL"]');
  const old = Number(await x.innerText());
  await button(page, 'INCREASE HORIZONTAL').click();
  assert.equal(Number(await x.innerText()), old + 1);
  await button(page, 'GRID THUMBNAIL').click();
  await button(page, 'PATH').click();
  await app.evaluate(({ dialog }) => {
    dialog.showOpenDialog = async () => ({ canceled: true, filePaths: [] });
  });
  await button(page, 'Browse…').click();
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-setting-section=path] [data-setting-section-body] button')
        .disabled,
  );
  assert.equal(await page.getByRole('textbox', { name: 'Library folder' }).inputValue(), scratch);
  await button(page, 'GROUP').click();
  await button(page, 'Add').click();
  const draft = page.getByRole('textbox', { name: 'Group name' });
  await draft.fill('Retained draft');
  await button(page, 'GROUP').click();
  await button(page, 'GROUP').click();
  assert.equal(await draft.inputValue(), 'Retained draft');
  await button(page, 'Save').click();
  await page.getByRole('cell', { name: 'Retained draft' }).waitFor();
  for (const [kind, label] of [
    ['font', 'FONT SIZE'],
    ['color', 'COLORS'],
  ]) {
    const editor = page.locator(`[data-editor=${kind}]`);
    assert.equal(await editor.count(), 0);
    await button(page, label).click();
    await editor.waitFor();
    if (kind === 'font') {
      await button(page, 'Increase Sidebar labels').click();
      await page.waitForFunction(
        () =>
          getComputedStyle(document.querySelector('#librarySidebar nav button')).fontSize ===
          '19px',
      );
    } else assert.ok((await editor.locator('[data-swatch]').count()) > 0);
    await button(page, label).click();
    assert.ok(await editor.isHidden());
  }
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
}
async function verifyReader(app, page) {
  await app.evaluate(({ BrowserWindow, screen }) => {
    const w = BrowserWindow.getAllWindows()[0];
    screen.getCursorScreenPoint = () => {
      const b = w.getContentBounds();
      return { x: b.x + 20, y: b.y + 8 };
    };
  });
  await button(page, 'Setting Screen').click();
  const popup = page.getByRole('dialog', { name: 'Setting Screen', exact: true });
  await popup.waitFor();
  const card = popup.locator('[data-setting-section]').first(),
    header = card.locator('[data-setting-section-header]'),
    body = card.locator('[data-setting-section-body]');
  assert.equal(await header.getAttribute('aria-controls'), await body.getAttribute('id'));
  if ((await header.getAttribute('aria-expanded')) === 'false') await header.press('Enter');
  const slider = body.getByRole('slider');
  await slider.waitFor();
  const original = await slider.elementHandle();
  await header.press('Space');
  assert.ok(await body.isHidden());
  await header.press('Enter');
  assert.ok(await original.evaluate((el) => el.isConnected));
  assert.ok(await slider.isVisible());
}
try {
  if (process.argv.includes('--without-settings')) await noSettings();
  else {
    await configuredLibraryFixture(path.join(product, '.qa', profile, 'library/data'), scratch);
    for (const [role, check] of [
      ['library', verifyLibrary],
      ['reader', verifyReader],
    ])
      await withApp(
        {
          executablePath: path.join(product, `yuzread-${role}.exe`),
          args: ['--qa', `--qa-profile=${profile}`],
          cwd: product,
        },
        check,
      );
  }
  console.log({
    verdict: 'PASS',
    check: process.argv.includes('--without-settings')
      ? 'native start, saved theme and enlarged title without Settings'
      : 'configured Library sections and shared Reader/Library card lifecycle',
    evidence,
  });
} finally {
  await fs.rm(scratch, { recursive: true, force: true });
  if (!process.argv.includes('--without-settings')) {
    const qa = path.join(product, '.qa');
    await fs.rm(path.join(qa, profile), { recursive: true, force: true });
    if (!(await fs.readdir(qa)).length) await fs.rmdir(qa);
  }
}
