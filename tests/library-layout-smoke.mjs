import assert from 'node:assert/strict';
import { mkdir, readFile, readdir, rm, rmdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { _electron } from 'playwright-core';

// CONFIG AND CONTRACT — real Library layout proof, independent of catalog content.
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
const errors = [];
const states = [];
let application;
let page;

const hoverHeader = async (inside) => {
  await application.evaluate(({ BrowserWindow, screen }, hovered) => {
    screen.getCursorScreenPoint = () => {
      const bounds = BrowserWindow.getAllWindows()[0].getContentBounds();
      return {
        x: bounds.x + bounds.width / 2,
        y: bounds.y + bounds.height * (hovered ? 0.02 : 0.5),
      };
    };
  }, inside);
  await page.waitForFunction(
    (expected) =>
      window.shellDev.snapshot().hoveredSections.includes('libraryWindowsBar') === expected,
    inside,
  );
};
const geometry = async (mode) => {
  const expected = [
    { id: 'librarySidebar', ...sidebarConfig.layout.variants[mode] },
    { id: 'libraryBody', ...bodyConfig.layout.variants[mode] },
  ];
  await page.waitForFunction(
    (items) =>
      items.every((item) => {
        const rect = document.getElementById(item.id).getBoundingClientRect();
        return (
          Math.abs(rect.x - (innerWidth * item.x) / 100) < 0.6 &&
          Math.abs(rect.y - (innerHeight * item.y) / 100) < 0.6 &&
          Math.abs(rect.width - (innerWidth * item.width) / 100) < 0.6 &&
          Math.abs(rect.height - (innerHeight * item.height) / 100) < 0.6
        );
      }),
    expected,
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
  for (const entry of entries) {
    const bounds = await page.getByRole('button', { name: entry.label, exact: true }).boundingBox();
    assert.ok(bounds && bounds.width > 0 && bounds.height > 0);
    assert.ok(bounds.x >= result.sidebar.x && bounds.x + bounds.width <= result.body.x + 0.6);
  }
  return result;
};
const setMode = async (mode) => {
  const current = await page.locator('[data-sidebar-mode]').getAttribute('data-sidebar-mode');
  if (current !== mode)
    await page
      .getByRole('button', {
        name: mode === 'collapsed' ? 'Collapse sidebar' : 'Expand sidebar',
        exact: true,
      })
      .click();
  await page.locator(`[data-sidebar-mode="${mode}"]`).waitFor();
  return geometry(mode);
};
const selectedWorkspace = async (entry) => {
  await page
    .getByRole('heading', { name: `Workspace ${entry.marker}`, exact: true })
    .waitFor({ state: 'visible' });
  assert.equal(await page.locator('[data-workspace]:visible').count(), 1);
  assert.equal(
    await page.locator('[data-workspace]:visible').getAttribute('data-workspace'),
    entry.workspaceId,
  );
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
const save = async (name, mode, entry) => {
  const observed = await geometry(mode);
  await selectedWorkspace(entry);
  await page.screenshot({ path: path.join(evidence, `${name}.png`) });
  states.push({ name, mode, workspace: entry.workspaceId, ...observed });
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
      '0.02',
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
  application = await _electron.launch({
    executablePath: portable
      ? path.join(portableRoot, 'yuzread-library.exe')
      : path.join(root, 'node_modules/electron/dist/electron.exe'),
    args: [...(portable ? [] : [root, '--app=library']), '--qa', `--qa-profile=${profile}`],
    cwd: portable ? portableRoot : root,
    env,
    timeout: 20000,
  });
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
  await page
    .getByRole('button', { name: 'Collapse sidebar', exact: true })
    .waitFor({ state: 'visible' });
  const expanded = await geometry('expanded');
  for (const mode of ['expanded', 'collapsed']) {
    await setMode(mode);
    for (const entry of entries) {
      const button = page.getByRole('button', { name: entry.label, exact: true });
      await button.click();
      await selectedWorkspace(entry);
      await button.click();
      await save(`${mode}-${entry.workspaceId}`, mode, entry);
    }
  }
  const collapsed = await geometry('collapsed');
  assert.ok(collapsed.body.width > expanded.body.width);
  await setMode('expanded');
  await selectedWorkspace(entries[2]);
  await page.getByRole('button', { name: entries[1].label, exact: true }).focus();
  await page.keyboard.press('Enter');
  await selectedWorkspace(entries[1]);
  await page.getByRole('button', { name: 'Collapse sidebar', exact: true }).focus();
  await page.keyboard.press('Space');
  await geometry('collapsed');
  await selectedWorkspace(entries[1]);
  await page.getByRole('button', { name: entries[0].label, exact: true }).focus();
  await page.keyboard.press('Space');
  await selectedWorkspace(entries[0]);
  await setMode('expanded');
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
  for (const mode of ['expanded', 'collapsed']) {
    await setMode(mode);
    await page.getByRole('button', { name: entries[2].label, exact: true }).click();
    await save(`minimum-${mode}`, mode, entries[2]);
  }
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].maximize());
  await page.waitForFunction((width) => innerWidth > width, nativeConfig.minWidth);
  for (const mode of ['expanded', 'collapsed']) {
    await setMode(mode);
    await page.getByRole('button', { name: entries[1].label, exact: true }).click();
    await save(`maximized-${mode}`, mode, entries[1]);
  }
  await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].unmaximize());
  await hoverHeader(true);
  await page.getByRole('button', { name: 'Restore default window size', exact: true }).click();
  await page.waitForFunction(
    (size) => innerWidth === size.width && innerHeight === size.height,
    nativeConfig,
  );
  await setMode('expanded');
  await page.getByRole('button', { name: entries[0].label, exact: true }).click();
  await hoverHeader(false);
  await save('final-default', 'expanded', entries[0]);
  assert.equal(
    await application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
    1,
  );
  assert.deepEqual(await page.evaluate(() => window.shellDev.records()), []);
  assert.deepEqual(errors, []);
  // A malformed pair stays disabled and produces a diagnostic while valid pairs work.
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
  const result = {
    verdict: 'PASS',
    kind,
    identity,
    drag,
    states,
    checks: [
      'three distinct paired empty workspaces; one visible and selected',
      'pointer and keyboard selection in expanded/collapsed navigation',
      'sidebar collapse grows workspace and preserves selection',
      'inactive workspaces do not intercept input',
      'persistent header toggle with hover-only native controls',
      'real native window drag, minimize and default-size restore',
      'default, minimum and maximized layout evidence',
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
