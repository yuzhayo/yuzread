import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, rm, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright-core';
import { verifyLibraryStartup } from './library-startup.mjs';
import { configuredLibraryFixture } from './library-catalog-fixture.mjs';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url))),
  portable = process.argv.includes('--portable');
const profile = `grid-preview-${Date.now()}`,
  product = path.join(root, 'portable', 'Yuzread');
const layout = JSON.parse(await readFile(path.join(root, 'screen/library/config.json'), 'utf8'));
const gap = layout.layoutGapPx;
const bodyFraction =
  layout.areas
    .find((area) => area.id === 'libraryBody')
    .children.find((child) => child.workspaceId === 'workspace1').parts.body.size.height / 100;
const evidence = path.join(root, '.runtime', `${profile}-${portable ? 'portable' : 'development'}`);
const scratch = path.join(root, '.agents-temp', profile);
await mkdir(scratch, { recursive: true });
await mkdir(evidence, { recursive: true });
await configuredLibraryFixture(
  portable
    ? path.join(product, '.qa', profile, 'library/data')
    : path.join(root, '.runtime', `qa-profile-${profile}-library`),
  scratch,
  100,
);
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
  const group = page.getByRole('group', { name: 'HORIZONTAL', exact: true });
  const label = await group.getByText('HORIZONTAL', { exact: true }).boundingBox();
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
  near(bounds.y - value.bottom, 8);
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
      return {
        index: Number(tile.closest('[data-index]')?.dataset.index),
        x: (b.left - outer.left) / scale,
        y: (b.top - outer.top) / scale,
        width: b.width / scale,
        height: b.height / scale,
      };
    });
    return {
      width,
      height,
      scale,
      scaleY: outer.height / height,
      scrollTop: Number(el.dataset.scrollTop),
      columns: Number(el.dataset.columns),
      covers,
    };
  });
}
function verifyGeometry(g) {
  near(g.scale, g.scaleY);
  assert.ok(g.covers.length > 0);
  const { width: w, height: h } = g.covers[0];
  near(w, (h * 2) / 3);
  near(g.columns * w + (g.columns + 1) * gap, g.width);
  let previousIndex = -1;
  for (const cover of g.covers) {
    assert.ok(Number.isInteger(cover.index) && cover.index > previousIndex);
    previousIndex = cover.index;
    near(cover.x, gap + (cover.index % g.columns) * (w + gap));
    near(cover.y, gap + Math.floor(cover.index / g.columns) * (h + gap) - g.scrollTop);
    near(cover.width, w);
    near(cover.height, h);
  }
  const firstRow = Math.floor(g.covers[0].index / g.columns),
    lastRow = Math.floor(g.covers.at(-1).index / g.columns);
  for (let row = firstRow + 1; row <= lastRow; row++) {
    const above = g.covers.find((cover) => cover.index === (row - 1) * g.columns),
      below = g.covers.find((cover) => cover.index === row * g.columns);
    assert.ok(above && below);
    near(below.y - above.y, h + gap);
  }
}

async function browseTitleIds(browse) {
  const covers = browse.getByRole('button');
  const count = await covers.count();
  assert.ok(count > 0, 'every generated cover opens a title');
  const ids = await covers.evaluateAll((buttons) =>
    buttons.map((button) => button.closest('[data-title-id]')?.dataset.titleId),
  );
  assert.ok(ids.every(Boolean));
  assert.equal(new Set(ids).size, count);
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
  await preview.locator('[data-thumbnail]').first().click();
  assert.ok(await image.isVisible(), 'the miniature stays in Settings');
  const body = page.locator('[data-workspace-region="body"]'),
    browse = body.locator('[data-thumbnail-grid]');
  await button('LIBRARY').click();
  await browse.waitFor();
  const initialIds = await browseTitleIds(browse);
  const firstCover = browse.getByRole('button').first(),
    partialIndex = initial.covers.at(-1).index,
    partialCover = browse.locator(`[data-index="${partialIndex}"] [data-thumbnail]`);
  const selectedTitle = page.locator('output[aria-label="Selected title"]');
  assert.equal(await selectedTitle.innerText(), '');
  await firstCover.hover();
  assert.equal(await selectedTitle.innerText(), '');
  await firstCover.click();
  assert.equal(await selectedTitle.innerText(), 'Manga title');
  assert.equal(await firstCover.getAttribute('aria-pressed'), 'true');
  assert.match(await firstCover.evaluate((el) => getComputedStyle(el).boxShadow), /inset/);
  await partialCover.click();
  assert.equal(await firstCover.getAttribute('aria-pressed'), 'false');
  assert.equal(await partialCover.getAttribute('aria-pressed'), 'true');
  await page.screenshot({ path: path.join(evidence, 'browse-selection.png') });
  await openCover(page, browse, partialIndex, initialIds[partialIndex], 'Enter');
  await button('Return to Library').click();
  await browse.waitFor();
  await button('SETTING').click();
  const selectedPreview = preview.locator('[data-thumbnail][data-selected="true"]');
  assert.equal(await selectedPreview.count(), 1, 'the miniature keeps the visible selection');
  assert.match(await selectedPreview.evaluate((el) => getComputedStyle(el).boxShadow), /inset/);
  await button('LIBRARY').click();
  await browse.evaluate((el) => el.scrollTo(0, 0));
  await page.waitForFunction(
    () =>
      document.querySelector('[data-workspace-region="body"] [data-thumbnail-grid]')?.dataset
        .scrollTop === '0',
  );
  await button('SETTING').click();
  assert.equal(await page.getByText('VERTICAL', { exact: true }).count(), 0);
  for (const name of ['HORIZONTAL', 'AUTO FILL']) {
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
  await button('LIBRARY').click();
  await browse.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  await page.waitForFunction(() => {
    const plane = document.querySelector('[data-workspace-region="body"] [data-thumbnail-grid]');
    return plane && Number(plane.dataset.scrollTop) > 0;
  });
  const bottom = await measure(browse);
  verifyGeometry(bottom);
  const lastBottom = bottom.covers.at(-1);
  assert.ok(lastBottom.index > 0, 'the bottom window is not the first page');
  assert.ok(
    Math.abs(lastBottom.y + lastBottom.height + gap - bottom.height) < 1,
    'the list ends with only the normal bottom gap',
  );
  await browse.evaluate((el) => el.scrollTo(0, 0));
  await page.waitForFunction(() => {
    const plane = document.querySelector('[data-workspace-region="body"] [data-thumbnail-grid]');
    return plane?.dataset.scrollTop === '0';
  });
  await button('SETTING').click();
  await button('INCREASE HORIZONTAL').click();
  const manual = await measure(preview);
  verifyGeometry(manual);
  assert.equal(manual.columns, initial.columns + 1);
  await button('DECREASE HORIZONTAL').click();
  await button('INCREASE HORIZONTAL').press('Enter');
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
  assert.equal(actual.columns, manual.columns);
  const actualByIndex = new Map(actual.covers.map((cover) => [cover.index, cover]));
  for (const cover of manual.covers) {
    const measured = actualByIndex.get(cover.index);
    assert.ok(measured, `browse draws preview cover ${cover.index}`);
    for (const key of ['x', 'y', 'width', 'height']) near(measured[key], cover[key]);
  }
  await page.screenshot({ path: path.join(evidence, 'browse.png') });
  const manualIds = await browseTitleIds(browse);
  assert.deepEqual(manualIds.slice(0, initialIds.length), initialIds);
  for (const [i, titleId] of manualIds.slice(0, manual.covers.length).entries()) {
    await openCover(page, browse, i, titleId, ['click', 'Enter', 'Space'][i % 3]);
    if (i === manual.covers.length - 1) {
      await page.screenshot({ path: path.join(evidence, 'selected-title.png') });
      await button('LIBRARY').click();
    } else await button('Return to Library').click();
    await browse.waitFor();
  }
  await button('SETTING').click();
  await auto.press('Space');
  assert.equal(await auto.innerText(), 'ON');
  assert.equal(await auto.getAttribute('aria-pressed'), 'true');
  for (const name of ['INCREASE HORIZONTAL', 'DECREASE HORIZONTAL'])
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
    page.waitForFunction(
      ([fraction, gap]) => {
        const plane = document.querySelector('[data-grid-settings] [data-thumbnail-grid]'),
          frame = document.querySelector('#libraryBody').getBoundingClientRect();
        return (
          plane &&
          Math.abs(parseFloat(plane.style.width) - frame.width) < 0.1 &&
          Math.abs(parseFloat(plane.style.height) - (fraction * frame.height - gap)) < 0.1
        );
      },
      [bodyFraction, gap],
    );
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
    Math.max(1, Math.round((resized.width - gap) / (gap + manual.covers[0].width))),
  );
  assert.equal(
    Number(await page.locator('output[aria-label="HORIZONTAL"]').innerText()),
    resized.columns,
  );
  await button('LIBRARY').click();
  const autoBrowse = await measure(browse);
  verifyGeometry(autoBrowse);
  assert.equal(autoBrowse.columns, resized.columns);
  const autoIds = await browseTitleIds(browse);
  const shared = Math.min(autoIds.length, manualIds.length);
  assert.deepEqual(autoIds.slice(0, shared), manualIds.slice(0, shared));
  const moved = Array.from({ length: shared }, (_, i) => i).find(
    (i) => Math.floor(i / actual.columns) !== Math.floor(i / autoBrowse.columns),
  );
  assert.ok(moved !== undefined, 'a reflowed row is available');
  await openCover(page, browse, moved, autoIds[moved], 'Enter');
  await button('SETTING').click();
  await auto.click();
  assert.equal(await auto.innerText(), 'OFF');
  assert.equal(await auto.getAttribute('aria-pressed'), 'false');
  await button('DECREASE HORIZONTAL').click();
  await resize(1800, 500);
  await settled();
  const wide = await measure(preview);
  assert.equal(wide.columns, 4);
  verifyGeometry(wide);
  await button('LIBRARY').click();
  const wideBrowse = await measure(browse);
  verifyGeometry(wideBrowse);
  near(wideBrowse.width, wide.width);
  near(wideBrowse.covers[0].width, wide.covers[0].width);
  await button('SETTING').click();
  await resize(1800, 1050);
  await settled();
  const tall = await measure(preview);
  near(tall.covers[0].width, wide.covers[0].width);
  assert.ok(tall.covers.length > wide.covers.length);
  await button('INCREASE HORIZONTAL').click();
  await resize(720, 500);
  await divider.press('End');
  await settled();
  const small = await measure(preview);
  verifyGeometry(small);
  assert.equal(small.columns, manual.columns);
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
  // Returning from a title can retain a scroll offset. Compare the same range of IDs.
  await browse.evaluate((el) => el.scrollTo(0, 0));
  await page.waitForFunction(
    () => document.querySelector('#workspace1 [data-thumbnail-grid]')?.dataset.scrollTop === '0',
  );
  const smallIds = await browseTitleIds(browse),
    sharedSmall = Math.min(smallIds.length, manualIds.length);
  assert.deepEqual(smallIds.slice(0, sharedSmall), manualIds.slice(0, sharedSmall));
  const toolbar = page.locator('[data-workspace-region="action"]');
  const rects = await toolbar
    .locator(':scope > *')
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
  assert.equal(rects.length, 4);
  for (let i = 1; i < rects.length; i++)
    assert.ok(rects[i].width > 0 && rects[i].left >= rects[i - 1].right - 0.5);
  const toolbarBox = await toolbar.boundingBox();
  assert.ok(rects[3].right > toolbarBox.x + toolbarBox.width, 'the action band scrolls');
  await toolbar.evaluate((el) => el.scrollTo(el.scrollWidth, 0));
  const scrolledRects = await toolbar
    .locator(':scope > *')
    .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect().toJSON()));
  assert.ok(scrolledRects[3].right <= toolbarBox.x + toolbarBox.width + 0.5);
  assert.equal(
    (await page.locator('[data-sort-mode]').innerText()).trim().replace(/\s+/g, ' '),
    'SORT: Newest added ▾',
  );
  await page.screenshot({ path: path.join(evidence, 'narrow-browse.png') });
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
  console.log({
    verdict: 'PASS',
    initialColumns: initial.columns,
    manualColumns: manual.columns,
    autoColumnsAfterResize: resized.columns,
    distinctTitlesOpened: manual.covers.length,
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
