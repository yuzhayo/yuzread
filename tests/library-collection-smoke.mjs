import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { _electron } from 'playwright-core';
import { verifyLibraryStartup } from './library-startup.mjs';
import { catalogFixture } from './library-catalog-fixture.mjs';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const portable = process.argv.includes('--portable'),
  profile = `collection-${Date.now()}`;
const product = path.join(root, 'portable/Yuzread');
const qa = portable
  ? path.join(product, '.qa', profile)
  : path.join(root, '.runtime', `qa-profile-${profile}-library`);
const data = portable ? path.join(qa, 'library/data') : qa;
const scratch = path.join(root, '.agents-temp', profile),
  evidence = path.join(root, '.runtime', `${profile}-${portable ? 'portable' : 'development'}`);
const env = { ...process.env, TEMP: scratch, TMP: scratch };
const editorOnly = process.argv.includes('--editor-only');
delete env.ELECTRON_RUN_AS_NODE;
await fs.mkdir(scratch, { recursive: true });
await fs.mkdir(data, { recursive: true });
await fs.mkdir(evidence, { recursive: true });
const titles = [
  ['lake', 'Lake', 9],
  ['cedar', 'Cedar', 7],
  ['pine', 'Pine', 8],
].map(([id, name, addedOrder]) => ({ id, name, addedOrder, groupIds: [] }));
await fs.writeFile(
  path.join(data, 'library-collection.json'),
  JSON.stringify({
    version: 1,
    revision: 0,
    groups: [],
    titles,
    folder: editorOnly ? scratch : '',
  }),
  { flag: 'wx' },
);
let app, page;
const launch = async (expectSetup = false) => {
  app = await _electron.launch({
    executablePath: path.join(
      portable ? product : path.join(root, '.runtime/suite-runtime'),
      'yuzread-library.exe',
    ),
    args: [...(portable ? [] : [root]), '--qa', `--qa-profile=${profile}`],
    cwd: portable ? product : root,
    env,
  });
  page = await app.firstWindow();
  page.setDefaultTimeout(8000);
  if (!expectSetup) await verifyLibraryStartup(app, page);
};
const btn = (name) => page.getByRole('button', { name, exact: true });
const groupTable = () => page.getByRole('table', { name: 'Group name' });
const add = async (name) => {
  await btn('Add').click();
  await page.getByRole('textbox', { name: 'Group name' }).fill(name);
  await btn('Save').click();
  await groupTable().getByRole('cell', { name, exact: true }).waitFor();
};
const ids = () =>
  page
    .locator('[data-workspace-region="body"] [data-title-id]')
    .evaluateAll((items) => items.map((el) => el.dataset.titleId));
const cover = (id) => page.locator(`[data-workspace-region="body"] [data-title-id="${id}"] button`);
const filter = async (group) => {
  await btn('FILTER').click();
  await page
    .getByRole('dialog', { name: 'FILTER' })
    .getByRole('button', { name: group, exact: true })
    .click();
};
const openGroup = async (id) => {
  await cover(id).dblclick();
  await btn('Group').click();
  return page.getByRole('dialog', { name: 'Group', exact: true });
};
const check = async (dialog, name, value) => {
  const box = dialog.getByRole('checkbox', { name, exact: true });
  await box.setChecked(value);
  await page.waitForFunction(
    ([name, value]) =>
      Array.from(document.querySelectorAll('dialog label')).some(
        (el) =>
          el.textContent.trim() === name &&
          el.querySelector('input')?.checked === value &&
          !el.querySelector('input')?.disabled,
      ),
    [name, value],
  );
};
const capture = (name) => page.screenshot({ path: path.join(evidence, `${name}.png`) });
async function checkEditorWidths(narrow) {
  const form = page.locator('[data-setting-section="groups"] form');
  const [field, save, cancel, area] = await Promise.all(
    [form.locator('input'), btn('Save'), btn('Cancel'), form].map((el) => el.boundingBox()),
  );
  assert.ok(Math.abs(save.width - 88) < 0.1 && Math.abs(cancel.width - save.width) < 0.1);
  assert.equal(cancel.y, save.y);
  const gap = await form.evaluate((el) =>
    parseFloat(getComputedStyle(el).getPropertyValue('--yr-layout-gap')),
  );
  assert.ok(Math.abs(cancel.x - save.x - save.width - gap) < 0.1);
  assert.ok(save.x >= area.x && cancel.x + cancel.width <= area.x + area.width + 0.1);
  if (narrow) assert.ok(save.y >= field.y + field.height);
  else assert.equal(save.y, field.y);
}
async function verifyCollection() {
  const fixture = await catalogFixture(scratch, 36);
  const setup = page.getByRole('dialog', { name: 'Set up your Library' });
  const choose = setup.getByRole('button', { name: 'Choose library folder' });
  await setup.waitFor();
  assert.ok(await choose.evaluate((el) => el === document.activeElement));
  for (const control of [btn('LIBRARY'), btn('GROUP')]) {
    assert.deepEqual(
      await control.evaluate((el) => {
        el.focus();
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        const lock = el.closest('[inert]');
        return [
          document.activeElement === el,
          el.contains(hit),
          lock && getComputedStyle(lock).filter,
        ];
      }),
      [false, false, 'grayscale(1)'],
    );
  }
  for (const selector of [
    '#librarySidebar nav button',
    '[data-setting-section-header]',
    '[data-instance="librarySidebarToggle"] button',
  ]) {
    assert.ok(
      await page
        .locator(selector)
        .first()
        .evaluate((el) => !!el.closest('[inert]')),
    );
  }
  assert.equal(
    await page
      .locator('[data-instance="libraryWindowControls"] button')
      .first()
      .evaluate((el) => !!el.closest('[inert]')),
    false,
  );
  const pick = async (button, choice) => {
    await button.click();
    await promisify(execFile)(
      'powershell.exe',
      [
        '-NoProfile',
        '-NonInteractive',
        '-File',
        path.join(root, 'tests/library-folder-picker.ps1'),
        '-AppPid',
        String(await app.evaluate(() => process.pid)),
        ...(choice ? ['-Folder', choice] : []),
      ],
      { timeout: 22000, env },
    );
  };
  await pick(choose, null);
  await page.waitForFunction(() =>
    document.activeElement?.matches('[data-instance="folderSetup"] button:enabled'),
  );
  assert.ok(await setup.isVisible());
  await page.keyboard.press('Escape');
  assert.ok(await setup.isVisible());
  await pick(choose, fixture.root);
  await setup.waitFor({ state: 'detached' });
  await verifyLibraryStartup(app, page);
  await btn('PATH').click();
  await pick(btn('Browse…'), null);
  await page.waitForFunction(
    (folder) =>
      document.querySelector('input[aria-label="Library folder"]').value === folder &&
      !document.querySelector('[data-setting-section="path"] [data-setting-section-body] button')
        .disabled,
    fixture.root,
  );
  await btn('GROUP').click();
  await add('Favorites');
  await add('Reading');
  await btn('Add').click();
  const draft = page.getByRole('textbox', { name: 'Group name' });
  await draft.fill('reading');
  await draft.press('Enter');
  await page
    .getByRole('alert')
    .filter({ hasText: 'A group with that name already exists.' })
    .waitFor();
  assert.equal(await draft.inputValue(), 'reading');
  await draft.press('Escape');
  await capture('settings');
  await btn('LIBRARY').click();
  let sort = page.getByRole('combobox', { name: 'SORT' });
  await sort.press('Alt+ArrowDown');
  await page.waitForFunction(() =>
    document.querySelector('select[aria-label="SORT"]').matches(':open'),
  );
  await capture('sort');
  await sort.press('Escape');
  await sort.click();
  await page.waitForFunction(() =>
    document.querySelector('select[aria-label="SORT"]').matches(':open'),
  );
  await capture('sort-mouse');
  await sort.press('Escape');
  const sortLabels = {
    newest: 'Newest added',
    oldest: 'Oldest added',
    ascending: 'A–Z',
    descending: 'Z–A',
  };
  for (const [order, expected] of [
    ['newest', ['lake', 'pine', 'cedar']],
    ['oldest', ['cedar', 'pine', 'lake']],
    ['ascending', ['cedar', 'lake', 'pine']],
    ['descending', ['pine', 'lake', 'cedar']],
  ]) {
    await sort.selectOption(order);
    assert.deepEqual(await ids(), expected);
    assert.equal(
      (await page.locator('[data-sort-mode]').innerText()).trim().replace(/\s+/g, ' '),
      `SORT: ${sortLabels[order]} ▾`,
    );
  }
  await cover('lake').click();
  await sort.selectOption('oldest');
  assert.equal(await cover('lake').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('output[aria-label="Selected title"]').innerText(), 'Lake');
  await capture('sorted-selection');
  let dialog = await openGroup('lake');
  await check(dialog, 'Favorites', true);
  await check(dialog, 'Reading', true);
  await capture('memberships');
  await dialog.getByRole('button', { name: 'Close' }).click();
  assert.ok(await btn('Group').evaluate((el) => el === document.activeElement));
  await btn('Return to Library').click();
  dialog = await openGroup('cedar');
  await check(dialog, 'Reading', true);
  await dialog.press('Escape');
  await btn('LIBRARY').click();
  await filter('Favorites');
  assert.deepEqual(await ids(), ['lake']);
  assert.equal(await page.locator('output[aria-label="Selected title"]').innerText(), '');
  await filter('Reading');
  assert.deepEqual(await ids(), ['cedar', 'lake']);
  await btn('FILTER').click();
  await capture('filters');
  await page.getByRole('dialog').press('Escape');
  dialog = await openGroup('lake');
  await check(dialog, 'Reading', false);
  await dialog.press('Escape');
  await btn('Return to Library').click();
  assert.deepEqual(await ids(), ['cedar']);
  await filter('Favorites');
  await btn('SETTING').click();
  await btn('GRID THUMBNAIL').click();
  assert.equal(await page.locator('[data-grid-settings] [data-thumbnail]').count(), 1);
  await btn('Remove').click();
  await capture('group-removal');
  await btn('Remove Favorites').click();
  await groupTable().getByRole('cell', { name: 'Favorites' }).waitFor({ state: 'detached' });
  await btn('Remove').click();
  await btn('LIBRARY').click();
  assert.deepEqual(await ids(), ['cedar', 'pine', 'lake']);
  await app.close();
  app = undefined;
  await launch();
  await btn('PATH').click();
  assert.equal(
    await page.getByRole('textbox', { name: 'Library folder' }).inputValue(),
    fixture.root,
  );
  await btn('LIBRARY').click();
  await filter('Reading');
  assert.deepEqual(await ids(), ['cedar']);
  await filter('All titles');
  await btn('SETTING').click();
  await btn('GROUP').click();
  await add('Keep');
  await btn('LIBRARY').click();
  sort = page.getByRole('combobox', { name: 'SORT' });
  await btn('REFRESH/SCAN').click();
  await sort.selectOption('ascending');
  let grid = page.locator('#workspace1 [data-thumbnail-grid]');
  const book = (name) =>
    grid
      .locator('button')
      .filter({ has: page.locator('img') })
      .and(page.getByRole('button', { name: new RegExp(`: ${name}$`) }));
  await book('Manga 1').waitFor();
  await book('Manga 1').press('Space');
  const titleOutput = page.locator('output[aria-label="Selected title"]');
  assert.equal(await titleOutput.innerText(), 'Manga 1');
  await book('Manga 1').click();
  await new Promise((resolve) => setTimeout(resolve, 1100));
  await book('Manga 1').click();
  assert.equal(await page.locator('[data-title-section]').count(), 0);
  await book('Manga 1').press('Enter');
  const chapters = page.locator('[data-title-section="section3"] tbody td');
  await page.getByRole('cell', { name: 'Chapter 10', exact: true }).waitFor();
  assert.deepEqual(await chapters.allTextContents(), ['Chapter 2', 'Chapter 10']);
  await page.getByRole('columnheader').getByRole('button').click();
  await page.getByRole('columnheader').getByRole('button').click();
  assert.deepEqual(await chapters.allTextContents(), ['Chapter 10', 'Chapter 2']);
  await page.locator('[data-title-section="section1"] img').waitFor();
  await capture('catalog-title-chapters');
  await btn('Return to Library').click();
  await grid.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await book('Manga 36').waitFor();
  const last = await book('Manga 36').locator('..').getAttribute('data-title-id');
  await book('Manga 36').click();
  assert.ok(
    await book('Manga 36').evaluate(
      (el) =>
        getComputedStyle(el, '::after').boxShadow.includes('inset') &&
        getComputedStyle(el, '::after').content !== 'none',
    ),
  );
  await capture('catalog-last-viewport');
  await sort.selectOption('descending');
  assert.equal(await titleOutput.innerText(), 'Manga 36');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(960, 780));
  await page.waitForFunction(() => innerWidth === 960);
  assert.equal(await titleOutput.innerText(), 'Manga 36');
  await grid.evaluate((el) => {
    el.scrollTop = 0;
  });
  await book('Manga 36').dblclick();
  await page.getByRole('cell', { name: 'Chapter 2', exact: true }).waitFor();
  assert.deepEqual(await chapters.allTextContents(), ['Chapter 2']);
  await btn('Group').click();
  const groups = page.getByRole('dialog', { name: 'Group', exact: true });
  await check(groups, 'Reading', true);
  await check(groups, 'Keep', true);
  await groups.press('Escape');
  await btn('Return to Library').click();
  await filter('Reading');
  assert.deepEqual(await ids(), [last]);
  await app.close();
  app = undefined;
  await launch();
  await btn('LIBRARY').click();
  grid = page.locator('#workspace1 [data-thumbnail-grid]');
  await filter('Keep');
  assert.deepEqual(await ids(), [last]);
  await filter('Reading');
  assert.deepEqual(await ids(), [last]);
  const cacheDir = portable
    ? path.join(qa, 'library/cache/archive/library-covers')
    : path.join(data, 'cover-cache');
  await book('Manga 36').waitFor();
  const generated = (await fs.readdir(cacheDir)).filter((n) => n.endsWith('.jpg')).length;
  assert.ok(generated > 0 && generated < 36, 'only viewed covers are generated');
  console.log({
    catalogTitles: 36,
    lastId: last,
    naturalChapters: true,
    coverCacheFiles: generated,
  });
  console.log({
    verdict: 'PASS',
    sorts: 4,
    realFolderPicker: 'confirmed and canceled',
    multipleGroups: true,
    restart: true,
    evidence,
  });
}
async function verifyEditor() {
  await btn('GROUP').click();
  await btn('Add').click();
  const draft = page.getByRole('textbox', { name: 'Group name' });
  await checkEditorWidths(false);
  await capture('group-editor');
  await draft.fill('Saved group');
  await btn('Save').click();
  await groupTable().getByRole('cell', { name: 'Saved group', exact: true }).waitFor();
  await btn('Add').click();
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(720, 500));
  await page.waitForFunction(() => innerWidth === 720);
  await page.getByRole('separator', { name: 'Resize sidebar' }).press('End');
  await page.waitForFunction(
    () => document.querySelector('#librarySidebar').getBoundingClientRect().width === 420,
  );
  await checkEditorWidths(true);
  await capture('group-editor-narrow');
  await draft.fill('Canceled draft');
  await btn('Cancel').click();
  assert.equal(await groupTable().getByRole('cell', { name: 'Canceled draft' }).count(), 0);
  console.log({ verdict: 'PASS', saveAndCancelWidth: 88, sizes: ['normal', 'minimum'], evidence });
}
try {
  await launch(!editorOnly);
  if (editorOnly) await verifyEditor();
  else await verifyCollection();
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
} finally {
  if (app) await app.close();
  await fs.rm(qa, { recursive: true, force: true });
  await fs.rm(scratch, { recursive: true, force: true });
  if (portable && !(await fs.readdir(path.dirname(qa))).length) await fs.rmdir(path.dirname(qa));
}
