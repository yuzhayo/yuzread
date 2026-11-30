import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { _electron } from 'playwright-core';
import { configuredLibraryFixture } from './library-catalog-fixture.mjs';
const root = path.resolve(fileURLToPath(new URL('../', import.meta.url))),
  product = path.join(root, 'portable/Yuzread'),
  portable = process.argv.includes('--portable');
const profile = `appearance-${Date.now()}`,
  qa = portable
    ? path.join(product, '.qa', profile)
    : path.join(root, '.runtime', `qa-profile-${profile}-library`),
  scratch = path.join(root, '.agents-temp', profile),
  evidence = path.join(root, '.runtime', profile + (portable ? '-portable' : '-dev'));
await fs.mkdir(scratch, { recursive: true });
await fs.mkdir(evidence, { recursive: true });
await configuredLibraryFixture(portable ? path.join(qa, 'library/data') : qa, scratch, 12);
const env = { ...process.env, TEMP: scratch, TMP: scratch };
delete env.ELECTRON_RUN_AS_NODE;
let app, page;
async function launch() {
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
  page.setDefaultTimeout(7000);
  await button('SETTING').waitFor();
}
const button = (name) => page.getByRole('button', { name, exact: true });
const capture = (name) => page.screenshot({ path: path.join(evidence, `${name}.png`) });
const css = async (selector, property, expected) =>
  page.waitForFunction(
    ([s, p, v]) => {
      const e = document.querySelector(s);
      return e && getComputedStyle(e).getPropertyValue(p) === v;
    },
    [selector, property, expected],
  );
async function color(name, value) {
  const input = page.getByLabel(`${name} color`, { exact: true });
  await input.focus();
  await input.fill(value);
}
async function verifySiblingIsolation(role) {
  const sibling = await _electron.launch({
    executablePath: path.join(product, `yuzread-${role}.exe`),
    args: ['--qa', `--qa-profile=${profile}`],
    cwd: product,
    env,
  });
  try {
    const window = await sibling.firstWindow();
    await window.locator('main[data-ready]').waitFor();
    const result = await window.evaluate(async () => ({
      theme: (await window.shellHost.bootstrap()).libraryAppearance,
      scope: document.querySelector('#root').dataset.appearance ?? null,
      write: (await window.shellHost.library.setAppearance({ id: 'nav.size', value: 20 })).ok,
    }));
    assert.deepEqual(result, { theme: null, scope: null, write: false });
    await assert.rejects(fs.access(path.join(qa, role, 'data', 'library-appearance.json')), {
      code: 'ENOENT',
    });
  } finally {
    await sibling.close();
  }
}
try {
  await launch();
  const nav = page.locator('#librarySidebar nav');
  await nav.locator('img').last().waitFor();
  const icons = await nav.locator('img').evaluateAll(async (els) =>
    Promise.all(
      els.map(async (e) => {
        await e.decode();
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const ctx = c.getContext('2d');
        ctx.drawImage(e, 0, 0, 128, 128);
        return [
          e.naturalWidth,
          e.naturalHeight,
          e.alt,
          e.src,
          ctx.getImageData(0, 0, 1, 1).data[3],
          ctx.getImageData(64, 64, 1, 1).data[3],
        ];
      }),
    ),
  );
  assert.equal(new Set(icons.map((x) => x[3])).size, 3);
  for (const [w, h, alt, src, corner, center] of icons) {
    assert.deepEqual([w, h, alt, corner, center], [128, 128, '', 0, 255]);
    assert.match(src, /\/assets\/[^/]+\.png$/);
  }
  await button('HISTORY').press('Enter');
  await page.locator('#workspace2:visible').waitFor();
  await capture('sidebar');
  await button('SETTING').click();
  assert.equal(await page.locator('[data-setting-section]').count(), 6);
  assert.equal(await page.locator('[data-setting-section-body]:visible').count(), 0);
  await button('GRID THUMBNAIL').click();
  const increment = button('INCREASE HORIZONTAL');
  await increment.click();
  const count = await page.locator('output[aria-label="HORIZONTAL"]').innerText();
  await button('GRID THUMBNAIL').click();
  await button('FONT SIZE').click();
  let font = page.locator('[data-editor=font]');
  const definitions = (await page.evaluate(() => window.shellHost.bootstrap())).libraryAppearance
    .roles;
  const fontCount = await font.getByRole('group').count();
  const fonts = definitions.filter((role) => role.defaults.size !== undefined);
  assert.equal(fontCount, fonts.length);
  const colorIds = definitions.flatMap((role) =>
    Object.entries(role.defaults)
      .filter(([, value]) => typeof value === 'string')
      .map(([field]) => `${role.id}.${field}`),
  );
  const readVars = (selector) =>
    page.evaluate(
      ([ids, target]) => {
        const element = document.querySelector(target);
        if (!element) return null;
        const style = getComputedStyle(element);
        return Object.fromEntries(
          ids.map((id) => [id, style.getPropertyValue(`--yr-${id.replace('.', '-')}`).trim()]),
        );
      },
      [colorIds, selector],
    );
  const rgb = (hex) => {
    const value = hex.replace('#', '').slice(0, 6);
    return `rgb(${Number.parseInt(value.slice(0, 2), 16)}, ${Number.parseInt(value.slice(2, 4), 16)}, ${Number.parseInt(value.slice(4, 6), 16)})`;
  };
  for (const role of fonts) {
    await font.getByRole('group', { name: role.label, exact: true }).locator('output').focus();
    await css(
      `[data-preview-for="${role.id}.size"] [data-sample~="${role.id}"]`,
      'font-size',
      `${role.defaults.size}px`,
    );
  }
  await button('Increase Sidebar labels').click();
  await css('#librarySidebar nav button', 'font-size', '19px');
  await css('[data-editor=font] [data-sample=nav]', 'font-size', '19px');
  await capture('fonts');
  await button('Increase Chapter names').click();
  await css('[data-editor=font] [data-sample="chapterRow"]', 'font-size', '14px');
  await button('FONT SIZE').click();
  await button('COLORS').click();
  const colors = page.locator('[data-editor=color]');
  const colorCount = definitions.reduce(
    (n, r) => n + Object.values(r.defaults).filter((v) => typeof v === 'string').length,
    0,
  );
  assert.equal(await colors.locator('[data-swatch]').count(), colorCount);
  for (const role of definitions) {
    const field = Object.keys(role.defaults).find((f) => f !== 'size');
    if (!field) continue;
    await colors.locator(`[data-edit-key="${role.id}.${field}"] output`).focus();
    await colors
      .locator(`[data-preview-for="${role.id}.${field}"] [data-sample~="${role.id}"]`)
      .first()
      .waitFor();
  }
  const saveColors = colors.getByRole('button', { name: 'Save', exact: true });
  assert.equal(await saveColors.isDisabled(), true);
  const input = page.getByLabel('Sidebar surface · Background color', { exact: true });
  const original = await input.inputValue();
  await input.click();
  await colors.locator('input[type="color"]:open').waitFor();
  const target = await app.evaluate(({ BrowserWindow }) => ({
    handle: String(BrowserWindow.getAllWindows()[0].getNativeWindowHandle().readBigUInt64LE()),
    pid: String(process.pid),
  }));
  execFileSync(
    'pwsh',
    [
      '-NoProfile',
      '-NonInteractive',
      '-File',
      path.join(root, 'tests/library-picker-drag.ps1'),
      '-LibraryHandle',
      target.handle,
      '-LibraryPid',
      target.pid,
    ],
    { env, windowsHide: true, timeout: 20000 },
  );
  assert.notEqual(
    await input.inputValue(),
    original,
    'the original palette accepts a color after the drag',
  );
  await input.press('Enter');
  await colors.getByRole('button', { name: 'Cancel color edit' }).click();
  assert.equal(await input.inputValue(), original);
  assert.ok(await saveColors.isDisabled(), 'cancelling preserves the draft from before opening');
  await color('Sidebar surface · Background', '#ecf1f6');
  await css('#librarySidebar', 'background-color', 'rgb(54, 26, 38)');
  await css(
    '[data-appearance-preview] [data-sample=sidebar]',
    'background-color',
    'rgb(236, 241, 246)',
  );
  assert.equal(await saveColors.isDisabled(), false);
  await colors.getByText('Unsaved changes').waitFor();
  await button('COLORS').click();
  await button('COLORS').click();
  await css('#librarySidebar', 'background-color', 'rgb(54, 26, 38)');
  await css(
    '[data-appearance-preview] [data-sample=sidebar]',
    'background-color',
    'rgb(236, 241, 246)',
  );
  assert.equal(await saveColors.isDisabled(), false);
  await saveColors.click();
  await css('#librarySidebar', 'background-color', 'rgb(236, 241, 246)');
  assert.equal(await saveColors.isDisabled(), true);
  await capture('badges-light');
  await colors.getByRole('button', { name: 'Use default' }).click();
  await css('#librarySidebar', 'background-color', 'rgb(236, 241, 246)');
  await saveColors.click();
  await css('#librarySidebar', 'background-color', 'rgb(54, 26, 38)');
  await color('Thumbnail · Selection outline', '#b545e1');
  await color('Alternate rows · Background', '#654321');
  await color('Group and filter popup · Backdrop', '#9070ab');
  const alpha = colors.getByRole('slider');
  await alpha.focus();
  await alpha.press('Home');
  await page.waitForFunction(
    () =>
      document.querySelector('[data-editor=color] .appearance-opacity output')?.textContent ===
      '0%',
  );
  await alpha.press('PageUp');
  await page.waitForFunction(() => {
    const v = Number(document.querySelector('[data-editor=color] input[type=range]').value);
    return v > 0 && v < 255;
  });
  await capture('colors');
  await saveColors.click();
  let saved = (await page.evaluate(() => window.shellHost.bootstrap())).libraryAppearance.snapshot
    .values;
  await button('LIBRARY').click();
  const cover = page.locator('[data-thumbnail-grid] button').first();
  await cover.click();
  assert.match(await cover.evaluate((el) => getComputedStyle(el).boxShadow), /181, 69, 225/);
  await button('FILTER').click();
  const backdrop = await page
    .locator('dialog')
    .evaluate((el) => getComputedStyle(el, '::backdrop').backgroundColor);
  assert.match(backdrop, /144, 112, 171/);
  await page.locator('dialog').press('Escape');
  await page.getByRole('combobox', { name: 'SORT' }).press('Alt+ArrowDown');
  await page.waitForFunction(() => document.querySelector('select').matches(':open'));
  await page.keyboard.press('Escape');
  await cover.dblclick();
  await css('[data-table-scroll] tbody tr:first-child td', 'font-size', '14px');
  await css('[data-table-scroll] tbody tr:nth-child(2)', 'background-color', 'rgb(101, 67, 33)');
  await css('[data-table-scroll] th button', 'font-size', '13px');
  await button('SETTING').click();
  await button('AUTO PALETTE').click();
  const palette = page.locator('[data-palette]'),
    generateTheme = palette.getByRole('button', { name: 'Generate', exact: true }),
    saveTheme = palette.getByRole('button', { name: 'Save theme', exact: true });
  await palette.getByText('Add a color to generate a theme').waitFor();
  assert.equal(await generateTheme.isDisabled(), true);
  assert.equal(await saveTheme.isDisabled(), true);
  const liveBefore = await readVars('#root');
  assert.equal(Object.keys(liveBefore).length, colorIds.length);
  const chooseColor = palette.getByLabel('Color', { exact: true });
  const addColor = palette.getByRole('button', { name: 'Add color', exact: true });
  const swatches = palette.locator('[data-palette-swatch]');
  for (const value of ['#22c6c9', '#229fc9', '#2254c9', '#6d22c9']) {
    await chooseColor.fill(value);
    assert.equal(await swatches.count(), 0, 'moving the picker only previews a candidate');
  }
  for (const [index, value] of ['#3d7bd1', '#b545e1', '#f2a900'].entries()) {
    await chooseColor.fill(value);
    await addColor.click();
    assert.equal(await swatches.nth(index).locator('input').inputValue(), value);
  }
  await swatches.nth(2).locator('input').fill('#be7831');
  assert.equal(await swatches.nth(2).locator('output').innerText(), '#BE7831');
  assert.equal(await swatches.count(), 3, 'editing a swatch replaces it in place');
  const paletteLabels = JSON.parse(
    await fs.readFile(path.join(root, 'screen/library/config.json'), 'utf8'),
  )
    .areas.flatMap((area) => area.children)
    .flatMap((child) => child.sections ?? [])
    .find((section) => section.id === 'autoPalette').options.labels;
  assert.equal(
    await palette.locator('[data-palette-swatch] input').first().getAttribute('aria-label'),
    `${paletteLabels.swatch} 1`,
    'swatch names come from the configured labels',
  );
  await palette.getByRole('button', { name: 'Remove color 3', exact: true }).click();
  assert.equal(await palette.locator('[data-palette-swatch]').count(), 2);
  assert.equal(await saveTheme.isDisabled(), true);
  await generateTheme.click();
  await palette.getByText(`${paletteLabels.ready} · 1`, { exact: true }).waitFor();
  const firstPreview = await readVars('[data-palette-preview]');
  await generateTheme.click();
  await palette.getByText(`${paletteLabels.ready} · 2`, { exact: true }).waitFor();
  const staged = await readVars('[data-palette-preview]');
  assert.notEqual(staged['browseBody.fill'], firstPreview['browseBody.fill']);
  assert.equal(staged['nav.activeFill'], firstPreview['nav.activeFill']);
  await chooseColor.fill('#22c6c9');
  assert.equal(await saveTheme.isDisabled(), false);
  assert.deepEqual(
    await readVars('[data-palette-preview]'),
    staged,
    'an unadded color keeps the generated preview',
  );
  assert.deepEqual(await readVars('#root'), liveBefore, 'Generate does not touch the live Library');
  assert.deepEqual(
    (await page.evaluate(() => window.shellHost.bootstrap())).libraryAppearance.snapshot.values,
    saved,
    'Generate does not persist a theme',
  );
  assert.notDeepEqual(staged, liveBefore, 'the preview shows the generated theme');
  assert.equal(staged['nav.activeFill'], '#3d7bd1');
  await capture('palette-preview');
  await saveTheme.click();
  await palette.getByText('Theme saved').waitFor();
  const applied = await readVars('#root');
  assert.deepEqual(applied, staged, 'Save theme applies exactly the latest preview');
  await css('#root', '--yr-sidebar-fill', staged['sidebar.fill']);
  await page.waitForFunction(
    ([expected]) =>
      getComputedStyle(document.querySelector('#librarySidebar')).backgroundColor === expected,
    [rgb(staged['sidebar.fill'])],
  );
  await css('#root', '--yr-nav-size', '19px');
  await css('#root', '--yr-chapterRow-size', '14px');
  const sizes = (values) =>
    Object.fromEntries(Object.entries(values).filter(([id]) => id.endsWith('.size')));
  const themeSaved = (await page.evaluate(() => window.shellHost.bootstrap())).libraryAppearance
    .snapshot.values;
  assert.deepEqual(sizes(themeSaved), sizes(saved), 'Save theme leaves font sizes alone');
  saved = themeSaved;
  await capture('palette-saved');
  await button('AUTO PALETTE').click();
  await button('GRID THUMBNAIL').click();
  assert.equal(await page.locator('output[aria-label="HORIZONTAL"]').innerText(), count);
  await button('GRID THUMBNAIL').click();
  await app.close();
  app = undefined;
  await launch();
  await css('#librarySidebar nav button', 'font-size', '19px');
  assert.deepEqual(
    (await page.evaluate(() => window.shellHost.bootstrap())).libraryAppearance.snapshot.values,
    saved,
  );
  assert.deepEqual(await readVars('#root'), staged, 'the generated theme survives restart');
  await button('FONT SIZE').click();
  font = page.locator('[data-editor=font]');
  await font.getByRole('group', { name: 'Sidebar labels', exact: true }).locator('output').focus();
  await font.getByRole('button', { name: 'Use default' }).click();
  await css('#librarySidebar nav button', 'font-size', '18px');
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].setSize(720, 500));
  await page.getByRole('separator', { name: 'Resize sidebar' }).press('End');
  await page.waitForFunction(
    () => document.querySelector('#librarySidebar').getBoundingClientRect().width === 420,
  );
  const [left, right] = await font
    .locator(':scope > div')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  assert.ok(right.top >= left.bottom - 1);
  await capture('narrow');
  await app.evaluate(({ screen, BrowserWindow }) => {
    const b = BrowserWindow.getAllWindows()[0].getContentBounds();
    screen.getCursorScreenPoint = () => ({ x: b.x + 40, y: b.y + 1 });
  });
  await button('Collapse sidebar').click();
  await page.locator('[data-sidebar-mode=collapsed]').waitFor();
  assert.equal(await page.locator('#librarySidebar nav img').count(), 3);
  await app.evaluate(({ screen, BrowserWindow }) => {
    const b = BrowserWindow.getAllWindows()[0].getContentBounds();
    screen.getCursorScreenPoint = () => ({ x: b.x + 40, y: b.y + 300 });
  });
  await button('HISTORY').press('Enter');
  await page.locator('#workspace2:visible').waitFor();
  await capture('rail');
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
  if (portable) {
    await verifySiblingIsolation('reader');
    await verifySiblingIsolation('downloader');
  }
  console.log({
    verdict: 'PASS',
    fontCount,
    colorCount,
    icons: icons.length,
    evidence,
  });
} catch (error) {
  if (page && !page.isClosed()) {
    await capture('failure').catch(() => {});
    console.error(
      await page
        .locator('[data-setting-section-header]')
        .evaluateAll((els) =>
          els.map((el) => [
            el.textContent,
            el.getAttribute('aria-expanded'),
            el.getBoundingClientRect().y,
          ]),
        ),
    );
  }
  throw error;
} finally {
  if (app) await app.close();
  await fs.rm(qa, { recursive: true, force: true });
  await fs.rm(scratch, { recursive: true, force: true });
  if (portable && !(await fs.readdir(path.dirname(qa))).length) await fs.rmdir(path.dirname(qa));
}
