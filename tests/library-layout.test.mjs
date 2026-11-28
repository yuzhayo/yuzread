import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { bindArea, discoverAreas } from '../screen/shared/logic/AreaDiscovery.ts';
import { createDiagnostics } from '../screen/shared/logic/Diagnostics.ts';
import { validateScreenConfig } from '../screen/shared/logic/ConfigValidation.ts';
import { createLayoutModePort } from '../screen/shared/logic/AreaLayoutState.ts';
import {
  connectParents,
  contract,
  createState,
  parentBinding,
} from '../screen/shared/logic/ParentConnections.ts';
import { createWindowControlPorts } from '../screen/shared/logic/WindowControlPorts.ts';
import {
  createNavigationState,
  validateNavigation,
} from '../screen/library/sidebar/LibrarySidebarNavigation.tsx';
import * as Sidebar from '../screen/library/sidebar/LibrarySidebar.tsx';
import * as Navigation from '../screen/library/sidebar/LibrarySidebarNavigation.tsx';
import * as Body from '../screen/library/body/LibraryBody.tsx';
import * as Workspace1 from '../screen/library/body/LibraryBodyWorkspace1.tsx';
import * as Workspace2 from '../screen/library/body/LibraryBodyWorkspace2.tsx';
import * as Workspace3 from '../screen/library/body/LibraryBodyWorkspace3.tsx';
import * as Header from '../screen/library/windows-area/LibraryWindowsArea.tsx';
import * as Toggle from '../screen/library/windows-area/LibraryWindowsAreaBtnToggleSidebar.tsx';
import * as Controls from '../screen/library/windows-area/LibraryWindowsAreaControls.tsx';
import * as Title from '../screen/library/windows-area/LibraryWindowsAreaTitle.tsx';
import * as DownloaderBody from '../screen/downloader/body/DownloaderBody.tsx';
import * as DownloaderHeader from '../screen/downloader/windows-area/DownloaderWindowsArea.tsx';
import * as DownloaderControls from '../screen/downloader/windows-area/DownloaderWindowsAreaControls.tsx';
import * as DownloaderTitle from '../screen/downloader/windows-area/DownloaderWindowsAreaTitle.tsx';

const presets = JSON.parse(
  await readFile(new URL('../screen/config.json', import.meta.url), 'utf8'),
).presets;
const bounds = (x, width) => ({ x, y: 4, width, height: 96 });
const side = bounds(0, 22);
const body = bounds(22, 78);
const area = (id, initial, variants) => ({
  id,
  parentId: 'window',
  folder: `proof/${id}`,
  label: id,
  enabled: true,
  draggable: false,
  bounds: initial,
  preset: 'base',
  children: [],
  ...(variants
    ? { layout: { port: 'mode', group: 'dashboard', defaultMode: 'expanded', variants } }
    : {}),
});
const profiles = () => [
  area('sidebar', side, { expanded: side, collapsed: bounds(0, 6) }),
  area('workspace', body, { expanded: body, collapsed: bounds(6, 94) }),
];
const connection = {
  from: { area: 'sidebar', port: 'mode' },
  to: { area: 'workspace', port: 'mode' },
};
function inspect(areas = profiles(), connections = [connection], makePort = createLayoutModePort) {
  const diagnostics = createDiagnostics(async () => ({ ok: true }));
  const ports = new Map();
  const catalog = areas.map((config) => ({
    areaId: config.id,
    parentName: 'LayoutProbe',
    folder: config.folder,
    filePath: `${config.folder}/LayoutProbe.tsx`,
    valid: true,
    bind: (resolved, visualPresets, sink) =>
      bindArea(
        () => null,
        () => {
          const local = { mode: makePort() };
          ports.set(config.id, local);
          return local;
        },
      )(resolved, visualPresets, sink, []),
  }));
  const plan = validateScreenConfig(
    { schemaVersion: 2, status: { ready: 'Ready', issues: 'Issues' }, presets, areas, connections },
    catalog,
    diagnostics,
    { endpoints: {}, settle: async () => {}, dispose() {} },
  );
  return { plan, ports, diagnostics, close: () => plan.areas.forEach((item) => item.dispose()) };
}

test('connected profiles resize both frames from the same mode and keep stable snapshots', () => {
  const fixture = inspect();
  assert.deepEqual(fixture.diagnostics.getSnapshot(), []);
  const [sidebar, workspace] = fixture.plan.areas;
  const disconnect = connectParents(
    fixture.plan.connections,
    new Map(fixture.plan.areas.map((item) => [item.config.id, item])),
  );
  try {
    assert.equal(sidebar.layout.getSnapshot(), sidebar.layout.getSnapshot());
    assert.deepEqual(sidebar.layout.getSnapshot(), side);
    assert.deepEqual(workspace.layout.getSnapshot(), body);
    let updates = 0;
    const unsubscribe = workspace.layout.subscribe(() => updates++);
    fixture.ports.get('sidebar').mode.publish('collapsed');
    assert.deepEqual(sidebar.layout.getSnapshot(), bounds(0, 6));
    assert.deepEqual(workspace.layout.getSnapshot(), bounds(6, 94));
    assert.equal(updates, 1);
    fixture.ports.get('sidebar').mode.publish('collapsed');
    assert.equal(updates, 1);
    unsubscribe();
    fixture.ports.get('sidebar').mode.publish('expanded');
    assert.deepEqual(workspace.layout.getSnapshot(), body);
    assert.equal(updates, 1);
  } finally {
    disconnect();
    fixture.close();
  }
});

test('unknown runtime mode reports a diagnostic and preserves valid geometry', () => {
  const fixture = inspect([profiles()[0]], []);
  const frame = fixture.plan.areas[0].layout;
  fixture.ports.get('sidebar').mode.publish('collapsed');
  const valid = frame.getSnapshot();
  fixture.ports.get('sidebar').mode.publish('missing');
  assert.equal(frame.getSnapshot(), valid);
  assert.ok(fixture.diagnostics.getSnapshot().some((item) => item.code === 'UNKNOWN_LAYOUT_MODE'));
  fixture.close();
});

test('static areas retain their original bounds without a layout binding', () => {
  const fixture = inspect([area('static', bounds(0, 100))], []);
  assert.deepEqual(fixture.diagnostics.getSnapshot(), []);
  assert.equal(fixture.plan.areas[0].layout, undefined);
  assert.deepEqual(fixture.plan.areas[0].config.bounds, bounds(0, 100));
  fixture.close();
});

test('invalid profiles, extra keys and mismatched default bounds are rejected', () => {
  for (const change of [
    (config) => {
      config.layout.variants.collapsed.width = 101;
    },
    (config) => {
      config.layout.extra = 1;
    },
    (config) => {
      config.layout.defaultMode = 'missing';
    },
    (config) => {
      config.bounds = { ...config.bounds, width: 21 };
    },
  ]) {
    const config = structuredClone(profiles()[0]);
    change(config);
    const fixture = inspect([config], []);
    assert.equal(fixture.plan.areas.length, 0);
    assert.ok(
      fixture.diagnostics.getSnapshot().some((item) => item.code === 'INVALID_AREA_LAYOUT'),
    );
    fixture.close();
  }
});

test('overlap introduced only in the collapsed profile is rejected', () => {
  const areas = profiles();
  areas[1].layout.variants.collapsed = bounds(5, 95);
  const fixture = inspect(areas);
  assert.equal(fixture.plan.areas.length, 0);
  assert.ok(fixture.diagnostics.getSnapshot().some((item) => item.code === 'AREA_OVERLAP'));
  fixture.close();
});

test('layout groups reject independent state sources and incompatible modes', () => {
  const disconnected = inspect(profiles(), []);
  assert.equal(disconnected.plan.areas.length, 0);
  assert.ok(
    disconnected.diagnostics
      .getSnapshot()
      .some((item) => item.code === 'DISCONNECTED_LAYOUT_GROUP'),
  );
  disconnected.close();
  const areas = profiles();
  areas[1].layout.variants.other = body;
  const mismatch = inspect(areas);
  assert.equal(mismatch.plan.areas.length, 0);
  assert.ok(
    mismatch.diagnostics.getSnapshot().some((item) => item.code === 'INCOMPATIBLE_LAYOUT_GROUP'),
  );
  mismatch.close();
});

test('layout binding rejects an incompatible parent state contract', () => {
  const fixture = inspect([profiles()[0]], [], () =>
    createState(
      contract('wrong.mode', (value) => value === null),
      null,
    ),
  );
  assert.equal(fixture.plan.areas.length, 0);
  assert.ok(fixture.diagnostics.getSnapshot().some((item) => item.code === 'AREA_CONFIG_REJECTED'));
  assert.ok(
    fixture.diagnostics.getSnapshot().some((item) => item.actual.includes('compatible state port')),
  );
  fixture.close();
});

const library = JSON.parse(
  await readFile(new URL('../screen/library/config.json', import.meta.url), 'utf8'),
);
const libraryModules = {
  './library/sidebar/LibrarySidebar.tsx': Sidebar,
  './library/sidebar/LibrarySidebarNavigation.tsx': Navigation,
  './library/body/LibraryBody.tsx': Body,
  './library/body/LibraryBodyWorkspace1.tsx': Workspace1,
  './library/body/LibraryBodyWorkspace2.tsx': Workspace2,
  './library/body/LibraryBodyWorkspace3.tsx': Workspace3,
  './library/windows-area/LibraryWindowsArea.tsx': Header,
  './library/windows-area/LibraryWindowsAreaBtnToggleSidebar.tsx': Toggle,
  './library/windows-area/LibraryWindowsAreaControls.tsx': Controls,
  './library/windows-area/LibraryWindowsAreaTitle.tsx': Title,
};
async function inspectApplication(config, modules) {
  const sink = createDiagnostics(async () => ({ ok: true }));
  const catalog = await discoverAreas(
    Object.fromEntries(
      Object.entries(modules).map(([file, module]) => [
        file,
        async () => module['module.exports'] ?? module,
      ]),
    ),
    sink,
  );
  const windows = createWindowControlPorts();
  const native = parentBinding({
    windowAction: windows.action,
    windowState: windows.windowState,
    title: windows.title,
  });
  const plan = validateScreenConfig(
    { ...config, presets: { ...presets, ...config.presets } },
    catalog,
    sink,
    native,
  );
  return {
    sink,
    plan,
    close() {
      plan.areas.forEach((item) => item.dispose());
      native.dispose();
    },
  };
}

test('real Library declarations discover three unique pairs with valid layout and ports', async () => {
  const fixture = await inspectApplication(library, libraryModules);
  try {
    assert.deepEqual(fixture.sink.getSnapshot(), []);
    assert.deepEqual(
      fixture.plan.areas.map((item) => item.config.id),
      ['libraryWindowsBar', 'librarySidebar', 'libraryBody'],
    );
    const sidebar = library.areas.find((item) => item.id === 'librarySidebar');
    const workspaces = library.areas.find((item) => item.id === 'libraryBody').children;
    assert.equal(sidebar.children[0].entries.length, 3);
    assert.deepEqual(
      sidebar.children[0].entries.map((item) => item.workspaceId),
      workspaces.map((item) => item.workspaceId),
    );
    assert.equal(new Set(workspaces.map((item) => item.componentId)).size, 3);
  } finally {
    fixture.close();
  }
});

test('Downloader keeps its static configuration and existing child registrations', async () => {
  const downloader = JSON.parse(
    await readFile(new URL('../screen/downloader/config.json', import.meta.url), 'utf8'),
  );
  const fixture = await inspectApplication(downloader, {
    './downloader/body/DownloaderBody.tsx': DownloaderBody,
    './downloader/windows-area/DownloaderWindowsArea.tsx': DownloaderHeader,
    './downloader/windows-area/DownloaderWindowsAreaControls.tsx': DownloaderControls,
    './downloader/windows-area/DownloaderWindowsAreaTitle.tsx': DownloaderTitle,
  });
  assert.deepEqual(fixture.sink.getSnapshot(), []);
  assert.ok(fixture.plan.areas.every((item) => item.layout === undefined));
  fixture.close();
});

test('navigation opens registered pairs, preserves selection on collapse and reselects idempotently', () => {
  const navigation = createNavigationState(['first', 'second', 'third']);
  navigation.register({ action: 'attach', id: 'second', owner: 'two' });
  assert.equal(
    navigation.getSnapshot().activeId,
    null,
    'do not pick a different startup workspace during registration',
  );
  navigation.register({ action: 'attach', id: 'first', owner: 'one' });
  navigation.register({ action: 'attach', id: 'third', owner: 'three' });
  assert.equal(navigation.getSnapshot().activeId, 'first');
  for (const id of ['third', 'second', 'first']) {
    assert.deepEqual(navigation.select(id), { ok: true });
    navigation.toggle();
    assert.equal(navigation.getSnapshot().activeId, id);
    const before = navigation.getSnapshot();
    navigation.select(id);
    assert.equal(navigation.getSnapshot(), before);
  }
});

test('unknown, missing and duplicate workspace registrations cannot steal selection', () => {
  const navigation = createNavigationState(['first', 'second']);
  navigation.register({ action: 'attach', id: 'first', owner: 'one' });
  for (const result of [
    navigation.select('unknown'),
    navigation.select('second'),
    navigation.register({ action: 'attach', id: 'unknown', owner: 'other' }),
    navigation.register({ action: 'attach', id: 'first', owner: 'duplicate' }),
    navigation.register({ action: 'attach', id: 'second', owner: 'one' }),
  ])
    assert.equal(result.ok, false);
  assert.equal(navigation.getSnapshot().activeId, 'first');
  assert.deepEqual(navigation.getSnapshot().availableIds, ['first']);
});

test('workspace cleanup removes availability and subscribers can detach', () => {
  const navigation = createNavigationState(['first', 'second']);
  let changed = 0;
  const unsubscribe = navigation.subscribe(() => changed++);
  navigation.register({ action: 'attach', id: 'first', owner: 'one' });
  navigation.register({ action: 'attach', id: 'second', owner: 'two' });
  navigation.select('second');
  navigation.register({ action: 'detach', id: 'second', owner: 'two' });
  assert.equal(navigation.getSnapshot().activeId, 'first');
  assert.equal(navigation.select('second').ok, false);
  const before = changed;
  unsubscribe();
  navigation.toggle();
  assert.equal(changed, before);
});

test('navigation config rejects duplicate pair identities and invalid entry bounds', async () => {
  const fixture = await inspectApplication(library, libraryModules);
  const node = fixture.plan.areas.find((item) => item.config.id === 'librarySidebar').config
    .children[0];
  const config = { ...node, visual: {}, parts: { entry: {} } };
  assert.equal(
    validateNavigation(config, () => {}),
    true,
  );
  const duplicate = structuredClone(config);
  duplicate.entries[1].workspaceId = duplicate.entries[0].workspaceId;
  assert.equal(
    validateNavigation(duplicate, () => {}),
    false,
  );
  const outside = structuredClone(config);
  outside.entries[0].bounds.width = 101;
  assert.equal(
    validateNavigation(outside, () => {}),
    false,
  );
  fixture.close();
});
