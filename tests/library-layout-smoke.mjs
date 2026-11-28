import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, rm, rmdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright-core';

// CONFIG AND CONTRACT — real Library layout, divider drag and remembered state proof.
const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const portable = process.argv.includes('--portable');
const kind = portable ? 'portable' : 'development';
const profile = `library-layout-${Date.now()}`;
const evidence = path.join(root, '.runtime', `${profile}-${kind}`);
const scratch = path.join(root, '.agents-temp', profile);
const portableRoot = path.join(root, 'portable', 'Yuzread');
await mkdir(evidence, { recursive: true });
await mkdir(scratch, { recursive: true });
const env = { ...process.env, TEMP: scratch, TMP: scratch };
delete env.ELECTRON_RUN_AS_NODE;
const config = JSON.parse(await readFile(path.join(root, 'screen/library/config.json'), 'utf8'));
const nativeConfig = JSON.parse(
  await readFile(path.join(root, 'electron/library/config.json'), 'utf8'),
);
const sidebarConfig = config.areas.find((item) => item.id === 'librarySidebar');
const bodyConfig = config.areas.find((item) => item.id === 'libraryBody');
const entries = sidebarConfig.children[0].entries;
const limits = sidebarConfig.handles.sidebar;
const rail = sidebarConfig.flow.rail;
const errors = [];
const states = [];
const shapes = [];
let application;
let page;
const args = [...(portable ? [] : [root, '--app=library']), '--qa', `--qa-profile=${profile}`];
const executable = portable
  ? path.join(portableRoot, 'yuzread-library.exe')
  : path.join(root, 'node_modules/electron/dist/electron.exe');
const launch = () =>
  _electron.launch({
    executablePath: executable,
    args,
    cwd: portable ? portableRoot : root,
    env,
    timeout: 20000,
  });

const hoverHeader = async (inside) => {
  await application.evaluate(({ BrowserWindow, screen }, hovered) => {
    screen.getCursorScreenPoint = () => {
      const bounds = BrowserWindow.getAllWindows()[0].getContentBounds();
      return {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height * (hovered ? 0.04 : 0.5),
      };
    };
  }, inside);
  await page.waitForFunction(
    (expected) =>
      window.shellDev.snapshot().hoveredSections.includes('libraryWindowsBar') === expected,
    inside,
  );
};
const geometry = async (mode, width) => {
  const expected = mode === 'collapsed' ? rail : width;
  await page.waitForFunction(
    (expected) => {
      const sidebar = document.getElementById('librarySidebar').getBoundingClientRect();
      const body = document.getElementById('libraryBody').getBoundingClientRect();
      return (
        Math.abs(sidebar.x) < 0.6 &&
        Math.abs(sidebar.width - expected.width) < 0.6 &&
        Math.abs(body.x - expected.width) < 0.6 &&
        Math.abs(body.width - (innerWidth - expected.width)) < 0.6 &&
        Math.abs(sidebar.y - (innerHeight * 8) / 100) < 0.6 &&
        Math.abs(sidebar.height - (innerHeight * 92) / 100) < 0.6 &&
        Math.abs(body.y - sidebar.y) < 0.6 &&
        Math.abs(body.height - sidebar.height) < 0.6
      );
    },
    { width: expected },
  );
  const result = await page.evaluate(() => {
    const rect = (id) => {
      const value = document.getElementById(id).getBoundingClientRect();
      return { x: value.x, y: value.y, width: value.width, height: value.height };
    };
    return {
      viewport: { width: innerWidth, height: innerHeight },
      sidebar: rect('librarySidebar'),
      body: rect('libraryBody'),
    };
  });
  assert.ok(Math.abs(result.sidebar.x + result.sidebar.width - result.body.x) < 0.6);
  assert.ok(Math.abs(result.body.x + result.body.width - result.viewport.width) < 0.6);
  assert.ok(result.sidebar.y >= 0 && result.body.y >= 0);
  if (mode === 'expanded') {
    for (const entry of entries) {
      const bounds = await page.getByRole('button', { name: entry.label, exact: true }).boundingBox();
      assert.ok(bounds && bounds.width > 0 && bounds.height > 0);
      assert.ok(bounds.x >= result.sidebar.x && bounds.x + bounds.width <= result.body.x + 0.6);
    }
  }
  return result;
};
const setMode = async (mode, width) => {
  await hoverHeader(true);
  const current = await page.locator('[data-sidebar-mode]').getAttribute('data-sidebar-mode');
  if (current !== mode)
    await page
      .getByRole('button', {
        name: mode === 'collapsed' ? 'Collapse sidebar' : 'Expand sidebar',
        exact: true,
      })
      .click();
  await page.locator(`[data-sidebar-mode="${mode}"]`).waitFor();
  return geometry(mode, mode === 'collapsed' ? rail : width);
};
const thumbnailShape = async () => {
  const cover = await page.locator('[data-workspace="workspace1"] [data-thumbnail]').boundingBox();
  assert.ok(cover && cover.width > 0 && cover.height > 0, 'thumbnail must be laid out');
  assert.ok(
    Math.abs(cover.width / cover.height - 3 / 4) < 0.01,
    `thumbnail keeps a 3:4 box, saw ${cover.width}x${cover.height}`,
  );
  const viewport = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  shapes.push({ viewport, width: cover.width, height: cover.height });
  return cover;
};
const selectedWorkspace = async (entry) => {
  await page.locator(`[data-workspace="${entry.workspaceId}"]:visible`).waitFor();
  assert.equal(await page.locator('[data-workspace]:visible').count(), 1);
  assert.equal(
    await page.locator('[data-workspace]:visible').getAttribute('data-workspace'),
    entry.workspaceId,
  );
  if (entry.workspaceId === 'workspace1') {
    assert.equal(await page.locator('[data-workspace="workspace1"] h1').count(), 0);
    for (const name of ['action', 'body'])
      assert.equal(
        await page
          .locator(`[data-workspace="workspace1"] [data-workspace-region="${name}"]`)
          .count(),
        1,
      );
    assert.equal(await page.locator('[data-workspace="workspace1"] [data-thumbnail]').count(), 1);
    await thumbnailShape();
  } else
    await page
      .getByRole('heading', { name: `Workspace ${entry.marker}`, exact: true })
      .waitFor({ state: 'visible' });
  assert.equal(
    await page.getByRole('button', { name: entry.label, exact: true }).getAttribute('aria-pressed'),
    'true',
  );
  assert.equal(await page.locator('#librarySidebar button[aria-pressed="true"]').count(), 1);
  assert.equal(await page.locator('[data-reader]').count(), 0);
  const hit = await page.locator('[data-workspace]:visible').evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    return element.contains(
      document.elementFromPoint(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2),
    );
  });
  assert.equal(hit, true, 'inactive workspace slots must not intercept the visible workspace');
};
const save = async (name, mode, width, entry) => {
  const observed = await geometry(mode, width);
  await selectedWorkspace(entry);
  await page.screenshot({ path: path.join(evidence, `${name}.png`) });
  states.push({ name, mode, width, workspace: entry.workspaceId, ...observed });
};
const dragDivider = async (delta) => {
  const separator = page.getByRole('separator', { name: sidebarConfig.children[1].label });
  const before = await separator.getAttribute('aria-valuenow');
  const box = await separator.boundingBox();
  assert.ok(box && box.width > 0 && box.height > 0);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + delta, box.y + box.height / 2, { steps: 6 });
  await page.mouse.up();
  const after = Number(await separator.getAttribute('aria-valuenow'));
  assert.equal(after, Math.min(limits.max, Math.max(limits.min, Number(before) + delta)));
  return after;
};
const runNativeDrag = async (handle) => {
  const child = spawn(
    'pwsh',
    [
      '-NoProfile',
      '-NonInteractive',
      '-File',
      path.join(root, 'tests/native-drag.ps1'),
      '-WindowHandle',
      String(handle),
      '-FractionX',
      '0.45',
      '-FractionY',
      '0.04',
      '-DeltaX',
      '50',
      '-DeltaY',
      '30',
    ],
    { cwd: root, env, windowsHide: true },
  );
  let stdout = '',
    stderr = '';
  child.stdout.on('data', (value) => {
    stdout += value;
  });
  child.stderr.on('data', (value) => {
    stderr += value;
  });
  const code = await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', resolve);
  });
  assert.equal(code, 0, stderr);
  const result = JSON.parse(stdout);
  assert.ok(result.dx > 0 || result.dy > 0, 'native drag must move the real QA window');
  return result;
};

try {
  application = await launch();
  page = await application.firstWindow();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.waitForFunction(() => Boolean(window.shellDev));
  const identity = await application.evaluate(async ({ app, BrowserWindow }) => {
    const window = BrowserWindow.getAllWindows()[0];
    if (!window.isVisible()) await new Promise((resolve) => window.once('show', resolve));
    window.setPosition(100, 80);
    window.focus();
    const handle = window.getNativeWindowHandle();
    return {
      name: app.getName(),
      packaged: app.isPackaged,
      userData: app.getPath('userData'),
      executable: process.execPath,
      windowCount: BrowserWindow.getAllWindows().length,
      handle: Number(handle.readBigUInt64LE()),
    };
  });
  assert.equal(identity.name, 'yuzread-library');
  assert.equal(identity.windowCount, 1);
  assert.equal(identity.packaged, portable);
  await selectedWorkspace(entries[0]);
  await hoverHeader(false);
  assert.equal(await page.getByRole('button', { name: 'Close window', exact: true }).count(), 0);
  assert.equal(
    await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).isVisible(),
    false,
    'the hamburger hides with the rest of the hover-only caption',
  );
  await hoverHeader(true);
  await page
    .getByRole('button', { name: 'Collapse sidebar', exact: true })
    .waitFor({ state: 'visible' });
  await page.getByRole('button', { name: 'Close window', exact: true }).waitFor({ state: 'visible' });
  let width = limits.initial;
  await geometry('expanded', width);
  for (const mode of ['expanded', 'collapsed']) {
    await setMode(mode, width);
    for (const entry of entries) {
      const button = page.getByRole('button', { name: entry.label, exact: true });
      await button.click();
      await selectedWorkspace(entry);
      await button.click();
      await save(`${mode}-${entry.workspaceId}`, mode, width, entry);
    }
  }
  await setMode('expanded', width);
  width = await dragDivider(64);
  await geometry('expanded', width);
  await dragDivider(-32);
  width = await dragDivider(16);
  await selectedWorkspace(entries[2]);
  await page.getByRole('button', { name: entries[1].label, exact: true }).focus();
  await page.keyboard.press('Enter');
  await selectedWorkspace(entries[1]);
  await hoverHeader(true);
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).focus();
  await page.keyboard.press('Space');
  await geometry('collapsed', rail);
  await selectedWorkspace(entries[1]);
  await page.getByRole('button', { name: entries[0].label, exact: true }).focus();
  await page.keyboard.press('Space');
  await selectedWorkspace(entries[0]);
  await setMode('expanded', width);
  const drag = await runNativeDrag(identity.handle);

  await hoverHeader(true);
  await page.getByRole('button', { name: 'Minimize window', exact: true }).click();
  assert.equal(
    await application.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0].isMinimized(),
    ),
    true,
  );
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].restore());
  await hoverHeader(false);
  await application.evaluate(
    ({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0].setSize(size.width, size.height),
    { width: nativeConfig.minWidth, height: nativeConfig.minHeight },
  );
  await page.waitForFunction((width) => innerWidth === width, nativeConfig.minWidth);
  await geometry('expanded', width);
  await setMode('expanded', width);
  await page.getByRole('button', { name: entries[0].label, exact: true }).click();
  await save('minimum-workspace1', 'expanded', width, entries[0]);
  await page.getByRole('button', { name: entries[2].label, exact: true }).click();
  await save('minimum-expanded', 'expanded', width, entries[2]);
  await setMode('collapsed', width);
  await save('minimum-collapsed', 'collapsed', rail, entries[2]);
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].maximize());
  await page.waitForFunction((width) => innerWidth > width, nativeConfig.minWidth);
  await setMode('expanded', width);
  await page.getByRole('button', { name: entries[0].label, exact: true }).click();
  await save('maximized-workspace1', 'expanded', width, entries[0]);
  await page.getByRole('button', { name: entries[1].label, exact: true }).click();
  await save('maximized-expanded', 'expanded', width, entries[1]);
  await setMode('collapsed', width);
  await save('maximized-collapsed', 'collapsed', rail, entries[1]);
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].unmaximize());
  await hoverHeader(true);
  await page.getByRole('button', { name: 'Restore default window size', exact: true }).click();
  await page.waitForFunction(
    (size) => innerWidth === size.width && innerHeight === size.height,
    nativeConfig,
  );
  await setMode('expanded', width);
  await page.getByRole('button', { name: entries[0].label, exact: true }).click();
  await hoverHeader(false);
  await save('final-default', 'expanded', width, entries[0]);
  assert.equal(
    await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
    1,
  );
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
  assert.deepEqual(errors, []);

  // A deliberately missing pair stays disabled and diagnosed without breaking valid pairs.
  const missingPair = await page.evaluate(() => structuredClone(window.shellDev.config));
  missingPair.areas.find((item) => item.id === 'libraryBody').children = bodyConfig.children.filter(
    (item) => item.workspaceId !== entries[2].workspaceId,
  );
  await page.evaluate((raw) => window.shellDev.reconfigure(raw), missingPair);
  await page.waitForFunction(() =>
    window.shellDev.records().some((item) => item.code === 'WORKSPACE_PAIR_UNAVAILABLE'),
  );
  assert.equal(
    await page.getByRole('button', { name: entries[2].label, exact: true }).isDisabled(),
    true,
  );
  await page.getByRole('button', { name: entries[1].label, exact: true }).click();
  await selectedWorkspace(entries[1]);
  const expectedDiagnostics = await page.evaluate(() => window.shellDev.records());
  assert.ok(expectedDiagnostics.every((item) => item.code === 'WORKSPACE_PAIR_UNAVAILABLE'));
  assert.deepEqual(errors, []);

  // Restart with the same isolated profile: chosen width, collapse and selection survive.
  await application.close();
  application = await launch();
  page = await application.firstWindow();
  page.setDefaultTimeout(10000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.waitForFunction(() => Boolean(window.shellDev));
  const remembered = await page.evaluate(async () => {
    const bootstrap = await window.shellHost.bootstrap();
    return bootstrap.libraryLayout;
  });
  assert.equal(remembered.sidebarWidth, width);
  assert.equal(remembered.collapsed, false);
  assert.equal(remembered.workspaceId, entries[1].workspaceId);
  await geometry('expanded', width);
  await selectedWorkspace(entries[1]);
  await setMode('collapsed', width);
  await setMode('expanded', width);
  await page.screenshot({ path: path.join(evidence, 'restart-restored.png') });
  assert.deepEqual(errors, []);
  assert.ok(new Set(shapes.map((item) => item.viewport.width)).size >= 3);
  assert.ok(
    shapes.every((item) => Math.abs(item.width / item.height - 3 / 4) < 0.01),
    'every measured thumbnail stays 3:4',
  );
  const result = {
    verdict: 'PASS',
    kind,
    identity,
    drag,
    remembered,
    states,
    shapes,
    checks: [
      'three distinct paired empty workspaces; one visible and selected',
      'pointer and keyboard selection in expanded/collapsed navigation',
      'sidebar uses a fixed pixel width at default, minimum and maximized window sizes',
      'workspace takes the remaining width when the window changes size',
      'dragging the divider changes width; collapse restores the last chosen width',
      'inactive workspaces do not intercept input',
      'workspace 1 thumbnail keeps a 3:4 box at default, minimum and maximized window sizes',
      'header hamburger reveals on hover like the native window controls',
      'real native window drag, minimize and default-size restore',
      'close and relaunch restores selected workspace, collapse and chosen width',
      'one isolated Library window with no renderer/configuration errors',
      'missing workspace pair is diagnosed and disabled without breaking valid pairs',
    ],
    expectedDiagnostics,
    evidence,
  };
  await writeFile(path.join(evidence, 'result.json'), `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
} catch (error) {
  if (page) await page.screenshot({ path: path.join(evidence, 'failure.png') }).catch(() => {});
  await writeFile(
    path.join(evidence, 'failure.json'),
    `${JSON.stringify({ verdict: 'FAIL', error: String(error), stack: error.stack, errors, states }, null, 2)}\n`,
  );
  throw error;
} finally {
  if (application) await application.close();
  const profileRoot = portable
    ? path.join(portableRoot, '.qa', profile)
    : path.join(root, '.runtime', `qa-profile-${profile}-library`);
  await rm(profileRoot, { recursive: true, force: true });
  if (portable) {
    const qa = path.dirname(profileRoot);
    if ((await readdir(qa)).length === 0) await rmdir(qa);
  }
  await rm(scratch, { recursive: true, force: true });
}
