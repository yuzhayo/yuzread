import assert from 'node:assert/strict';
import { mkdir, readdir, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright-core';
import { verifyLibraryStartup } from './library-startup.mjs';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url))),
  portable = process.argv.includes('--portable');
const profile = `grid-preview-${Date.now()}`,
  product = path.join(root, 'portable', 'Yuzread');
const evidence = path.join(root, '.runtime', `${profile}-${portable ? 'portable' : 'development'}`);
const scratch = path.join(root, '.agents-temp', profile);
await mkdir(scratch, { recursive: true });
await mkdir(evidence, { recursive: true });
const env = { ...process.env, TEMP: scratch, TMP: scratch };
delete env.ELECTRON_RUN_AS_NODE;
const near = (value, expected) =>
  assert.ok(Math.abs(value - expected) < 0.12, `${value} != ${expected}`);

async function verifyStepperWidths(page, auto) {
  const bounds = await auto.boundingBox();
  const autoLabel = await page.getByText('AUTO FILL', { exact: true }).boundingBox();
  assert.ok(bounds && autoLabel);
  near(autoLabel.height, bounds.height);
  near(autoLabel.y + autoLabel.height / 2, bounds.y + bounds.height / 2);
  assert.ok(bounds.height >= 46);
  let previousBottom;
  for (const name of ['HORIZONTAL', 'VERTICAL']) {
    const group = page.getByRole('group', { name, exact: true });
    const label = await group.getByText(name, { exact: true }).boundingBox();
    assert.ok(label);
    const [minus, value, plus] = await group
      .locator('button, output')
      .evaluateAll((cells) => cells.map((cell) => cell.getBoundingClientRect().toJSON()));
    near(label.x, autoLabel.x);
    near(label.width, autoLabel.width);
    near(label.width, value.width);
    near(label.height, value.height);
    near(label.y + label.height / 2, value.top + value.height / 2);
    near(minus.left - label.x - label.width, 8);
    near(minus.left, bounds.x);
    near(plus.right, bounds.x + bounds.width);
    near(minus.width, value.width);
    near(plus.width, value.width);
    near(minus.top, value.top);
    near(plus.top, value.top);
    near(value.left - minus.right, 8);
    near(plus.left - value.right, 8);
    near(value.height, bounds.height);
    if (previousBottom !== undefined) near(value.top - previousBottom, 8);
    previousBottom = value.bottom;
  }
  near(bounds.y - previousBottom, 8);
}

// Measure covers in browse coordinates, even when the same plane is miniaturized in Settings.
async function measure(plane) {
  return plane.evaluate((el) => {
    const outer = el.getBoundingClientRect(),
      width = parseFloat(el.style.width),
      height = parseFloat(el.style.height);
    const scale = outer.width / width;
    const covers = Array.from(el.querySelectorAll('[data-thumbnail]'), (tile) => {
      const b = tile.getBoundingClientRect();
      return [
        (b.left - outer.left) / scale,
        (b.top - outer.top) / scale,
        b.width / scale,
        b.height / scale,
      ];
    });
    return {
      width,
      height,
      scale,
      scaleY: outer.height / height,
      columns: Number(el.dataset.columns),
      rows: Number(el.dataset.rows),
      covers,
    };
  });
}
function verifyGeometry(g) {
  near(g.scale, g.scaleY);
  assert.equal(g.covers.length, g.columns * g.rows);
  const [, , w, h] = g.covers[0];
  near(w, h * 0.75);
  for (const [i, box] of g.covers.entries()) {
    near(box[0], 12 + (i % g.columns) * (w + 12));
    near(box[1], 12 + Math.floor(i / g.columns) * (h + 12));
    near(box[2], w);
    near(box[3], h);
    assert.ok(box[0] + w <= g.width - 12 + 0.12 && box[1] + h <= g.height - 12 + 0.12);
  }
}

async function browseTitleIds(browse, expectedCount) {
  const covers = browse.getByRole('button');
  assert.equal(await covers.count(), expectedCount, 'every generated cover opens a title');
  const ids = await covers.evaluateAll((buttons) =>
    buttons.map((button) => button.closest('[data-title-id]')?.dataset.titleId),
  );
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size, expectedCount);
  return ids;
}

async function openCover(page, browse, index, expectedId, gesture) {
  const cover = browse.getByRole('button').nth(index);
  if (gesture === 'click') await cover.dblclick();
  else {
    if (gesture === 'Space') {
      await cover.press('Space');
      assert.equal(await cover.getAttribute('aria-pressed'), 'true');
      assert.ok(await browse.isVisible());
    }
    await cover.press('Enter');
  }
  const title = page.getByRole('region', { name: 'Title screen', exact: true });
  await title.waitFor();
  assert.equal(await title.getAttribute('data-title-id'), expectedId);
  await title.getByRole('heading', { name: 'Manga title', exact: true }).waitFor();
}

let app;
try {
  app = await _electron.launch({
    executablePath: path.join(
      portable ? product : path.join(root, '.runtime', 'suite-runtime'),
      'yuzread-library.exe',
    ),
    args: [...(portable ? [] : [root]), '--qa', `--qa-profile=${profile}`],
    cwd: portable ? product : root,
    env,
  });
  const page = await app.firstWindow();
  page.setDefaultTimeout(10000);
  await verifyLibraryStartup(app, page);
  const button = (name) => page.getByRole('button', { name, exact: true });
  const card = button('GRID THUMBNAIL'),
    auto = button('AUTO FILL');
  await card.click();
  const image = page.getByRole('img', { name: 'BROWSE GRID PREVIEW', exact: true }),
    preview = image.locator('[data-thumbnail-grid]');
  await preview.waitFor();
  const initial = await measure(preview);
  assert.equal(await preview.locator('button, a[href], [tabindex="0"]').count(), 0);
  await preview.locator('[data-thumbnail]').last().click();
  assert.ok(await image.isVisible(), 'the miniature stays in Settings');
  const body = page.locator('[data-workspace-region="body"]'),
    browse = body.locator('[data-thumbnail-grid]');
  await button('LIBRARY').click();
  await browse.waitFor();
  const initialIds = await browseTitleIds(browse, initial.covers.length);
  const firstCover = browse.getByRole('button').first(),
    lastCover = browse.getByRole('button').last();
  const selectedTitle = page.locator('output[aria-label="Selected title"]');
  assert.equal(await selectedTitle.innerText(), '');
  await firstCover.hover();
  assert.equal(await selectedTitle.innerText(), '');
  await firstCover.click();
  assert.equal(await selectedTitle.innerText(), 'Manga title');
  assert.equal(await firstCover.getAttribute('aria-pressed'), 'true');
  assert.match(await firstCover.evaluate((el) => getComputedStyle(el).boxShadow), /inset/);
  await lastCover.click();
  await lastCover.click();
  assert.ok(await browse.isVisible());
  assert.equal(await firstCover.getAttribute('aria-pressed'), 'false');
  assert.equal(await lastCover.getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: path.join(evidence, 'browse-selection.png') });
  await button('SETTING').click();
  assert.match(
    await preview
      .locator('[data-thumbnail]')
      .last()
      .evaluate((el) => getComputedStyle(el).boxShadow),
    /inset/,
  );
  for (const name of ['HORIZONTAL', 'VERTICAL', 'AUTO FILL']) {
    const label = page.getByText(name, { exact: true });
    const appearance = await label.evaluate((el) => {
      const css = getComputedStyle(el);
      return {
        border: css.border,
        background: css.backgroundColor,
        letterStroke: css.webkitTextStrokeWidth,
        interactive: el.tabIndex >= 0 || Boolean(el.closest('button, [role="button"], label')),
      };
    });
    assert.deepEqual(appearance, {
      border: '1px solid rgb(83, 107, 130)',
      background: 'rgba(0, 0, 0, 0)',
      letterStroke: '0px',
      interactive: false,
    });
    await label.click();
  }
  assert.equal(await auto.innerText(), 'OFF');
  assert.equal(await auto.getAttribute('aria-pressed'), 'false');
  assert.deepEqual(await measure(preview), initial);
  verifyGeometry(initial);
  await button('INCREASE HORIZONTAL').click();
  await button('INCREASE VERTICAL').press('Enter');
  const manual = await measure(preview);
  verifyGeometry(manual);
  assert.equal(manual.columns, initial.columns + 1);
  assert.equal(manual.rows, initial.rows + 1);
  await button('DECREASE HORIZONTAL').click();
  await button('INCREASE HORIZONTAL').click();
  await button('DECREASE VERTICAL').click();
  await button('INCREASE VERTICAL').click();
  const controls = await page
    .locator('[data-grid-settings] > div')
    .evaluateAll((nodes) => nodes.map((el) => el.getBoundingClientRect().toJSON()));
  near(controls[0].width, controls[1].width);
  assert.ok(controls[0].right <= controls[1].left);
  await verifyStepperWidths(page, auto);
  await page.screenshot({ path: path.join(evidence, 'setting.png') });
  await button('LIBRARY').click();
  const actual = await measure(browse);
  verifyGeometry(actual);
  near(actual.scale, 1);
  const bodyBox = await body.boundingBox();
  near(bodyBox.width, actual.width);
  near(bodyBox.height, actual.height);
  assert.deepEqual([actual.columns, actual.rows], [manual.columns, manual.rows]);
  for (const [i, box] of actual.covers.entries())
    box.forEach((v, j) => near(v, manual.covers[i][j]));
  await page.screenshot({ path: path.join(evidence, 'browse.png') });
  const manualIds = await browseTitleIds(browse, actual.covers.length);
  assert.deepEqual(manualIds.slice(0, initialIds.length), initialIds);
  for (const [i, titleId] of manualIds.entries()) {
    await openCover(page, browse, i, titleId, ['click', 'Enter', 'Space'][i % 3]);
    if (i === manualIds.length - 1) {
      await page.screenshot({ path: path.join(evidence, 'selected-title.png') });
      await button('LIBRARY').click();
    } else await button('Return to Library').click();
    await browse.waitFor();
  }
  await button('SETTING').click();
  await auto.press('Space');
  assert.equal(await auto.innerText(), 'ON');
  assert.equal(await auto.getAttribute('aria-pressed'), 'true');
  for (const name of [
    'INCREASE HORIZONTAL',
    'DECREASE HORIZONTAL',
    'INCREASE VERTICAL',
    'DECREASE VERTICAL',
  ])
    assert.ok(await button(name).isDisabled());
  await card.click();
  await card.click();
  assert.equal(await auto.getAttribute('aria-pressed'), 'true');
  const resize = async (w, h) => {
    await app.evaluate(
      ({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0].setSize(w, h),
      [w, h],
    );
    await page.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [w, h]);
  };
  const settled = async () =>
    page.waitForFunction(() => {
      const plane = document.querySelector('[data-grid-settings] [data-thumbnail-grid]'),
        frame = document.querySelector('#libraryBody').getBoundingClientRect();
      return (
        plane &&
        Math.abs(parseFloat(plane.style.width) - frame.width) < 0.1 &&
        Math.abs(parseFloat(plane.style.height) - 0.91 * frame.height) < 0.1
      );
    });
  await resize(1000, 760);
  await settled();
  const divider = page.getByRole('separator', { name: 'Resize sidebar' });
  const b = await divider.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 200, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await settled();
  const resized = await measure(preview);
  verifyGeometry(resized);
  near(resized.width, 600);
  assert.equal(
    resized.columns,
    Math.max(1, Math.floor((resized.width - 12) / (12 + manual.covers[0][2]) + 1e-6)),
  );
  assert.equal(
    resized.rows,
    Math.max(1, Math.floor((resized.height - 12) / (12 + manual.covers[0][3]) + 1e-6)),
  );
  assert.equal(
    Number(await page.locator('output[aria-label="HORIZONTAL"]').innerText()),
    resized.columns,
  );
  assert.equal(
    Number(await page.locator('output[aria-label="VERTICAL"]').innerText()),
    resized.rows,
  );
  await button('LIBRARY').click();
  const autoBrowse = await measure(browse);
  verifyGeometry(autoBrowse);
  assert.deepEqual([autoBrowse.columns, autoBrowse.rows], [resized.columns, resized.rows]);
  const autoIds = await browseTitleIds(browse, autoBrowse.covers.length);
  assert.deepEqual(autoIds, manualIds.slice(0, autoIds.length));
  const moved = autoIds.length - 1;
  assert.notEqual(Math.floor(moved / actual.columns), Math.floor(moved / autoBrowse.columns));
  await openCover(page, browse, moved, autoIds[moved], 'Enter');
  await button('SETTING').click();
  await auto.click();
  assert.equal(await auto.innerText(), 'OFF');
  assert.equal(await auto.getAttribute('aria-pressed'), 'false');
  await resize(720, 500);
  await divider.press('End');
  await settled();
  const small = await measure(preview);
  verifyGeometry(small);
  assert.deepEqual([small.columns, small.rows], [manual.columns, manual.rows]);
  assert.ok(await button('INCREASE HORIZONTAL').isEnabled());
  const inside = await page.locator('[data-grid-settings]').evaluate((el) => {
    const left = el.firstElementChild.getBoundingClientRect();
    return [...el.querySelectorAll('button, output')].every((n) => {
      const r = n.getBoundingClientRect();
      return r.width > 0 && r.left >= left.left - 0.1 && r.right <= left.right + 0.1;
    });
  });
  assert.ok(inside, 'controls fit at minimum size');
  await verifyStepperWidths(page, auto);
  await page.screenshot({ path: path.join(evidence, 'minimum.png') });
  await button('LIBRARY').click();
  await browse.waitFor();
  assert.deepEqual(await browseTitleIds(browse, small.covers.length), manualIds);
  const toolbar = page.locator('[data-workspace-region="action"]');
  const rects = await toolbar
    .locator(':scope > *')
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
  assert.equal(rects.length, 4);
  for (let i = 1; i < rects.length; i++)
    assert.ok(rects[i].width > 0 && rects[i].left >= rects[i - 1].right);
  assert.ok(rects[3].right <= (await toolbar.boundingBox()).x + small.width);
  await page.screenshot({ path: path.join(evidence, 'narrow-browse.png') });
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
  console.log({
    verdict: 'PASS',
    initial: [initial.columns, initial.rows],
    manual: [manual.columns, manual.rows],
    autoAfterResize: [resized.columns, resized.rows],
    distinctTitlesOpened: manualIds.length,
    reflowedTitle: autoIds[moved],
    evidence,
  });
} finally {
  if (app) await app.close();
  const qa = path.join(product, '.qa');
  await rm(
    portable
      ? path.join(qa, profile)
      : path.join(root, '.runtime', `qa-profile-${profile}-library`),
    { recursive: true, force: true },
  );
  if (portable && !(await readdir(qa)).length) await rmdir(qa);
  await rm(scratch, { recursive: true, force: true });
}
