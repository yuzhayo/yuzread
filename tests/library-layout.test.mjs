import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolveLibraryScreenLayout } from '../electron-built/library/LibraryPresentation.cjs';
import test from 'node:test';
import { bindArea, discoverAreas } from '../screen/shared/logic/AreaDiscovery.ts';
import {
  createLibraryLayoutPort,
  createSaveLibraryLayoutPort,
} from '../screen/shared/logic/SidebarSizePorts.ts';
import { createDiagnostics } from '../screen/shared/logic/Diagnostics.ts';
import { validateScreenConfig } from '../screen/shared/logic/ConfigValidation.ts';
import {
  bindAreaFlow,
  createLayoutModePort,
  isAreaFlowConfig,
} from '../screen/shared/logic/AreaLayoutState.ts';
import { clampSidebarWidth } from '../screen/shared/logic/SidebarSizePorts.ts';
import {
  connectParents,
  contract,
  createState,
  parentBinding,
} from '../screen/shared/logic/ParentConnections.ts';
import { createWindowControlPorts } from '../screen/shared/logic/WindowControlPorts.ts';
import {
  createLibraryCollectionPorts,
  createOpenChapterPort,
  createOpenTitleFolderPort,
} from '../screen/shared/logic/LibraryCollectionPorts.ts';
import { createAppearancePorts } from '../screen/shared/logic/LibraryAppearancePorts.ts';
import { createLibraryBodyPorts } from '../screen/library/body/LibraryBodyContract.ts';
import { createHistoryPorts } from '../screen/shared/logic/HistoryPorts.ts';
import { titleResumeAction } from '../screen/library/body/workspace1/LibraryBodyWorkspace1View.tsx';
import {
  createNavigationState,
  validateNavigation,
} from '../screen/library/sidebar/LibrarySidebarNavigation.tsx';
import * as Sidebar from '../screen/library/sidebar/LibrarySidebar.tsx';
import * as Navigation from '../screen/library/sidebar/LibrarySidebarNavigation.tsx';
import * as Handle from '../screen/library/sidebar/LibrarySidebarResizeHandle.tsx';
import * as Body from '../screen/library/body/LibraryBody.tsx';
import * as FolderSetup from '../screen/library/body/LibraryBodyFolderSetup.tsx';
import * as Workspace1 from '../screen/library/body/LibraryBodyWorkspace1.tsx';
import {
  discoverTitleSections,
  isTitleScreenConfig,
} from '../screen/shared/components/screen/TitleScreen.tsx';
import * as Section1 from '../screen/shared/components/screen/title-screen/TitleScreenSection1.tsx';
import * as Section2 from '../screen/shared/components/screen/title-screen/TitleScreenSection2.tsx';
import * as Section3 from '../screen/shared/components/screen/title-screen/TitleScreenSection3.tsx';
import { discoverWorkspaceRegions } from '../screen/library/body/workspace1/LibraryBodyWorkspace1Regions.ts';
import * as Workspace2 from '../screen/library/body/LibraryBodyWorkspace2.tsx';
import * as Workspace3 from '../screen/library/body/LibraryBodyWorkspace3.tsx';
import {
  discoverLibrarySettingsSections,
  bindLibrarySettingsSections,
} from '../screen/library/body/workspace3/LibraryBodyWorkspace3Sections.ts';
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

const layout = JSON.parse(
  await readFile(new URL('../screen/library/config.json', import.meta.url), 'utf8'),
);
const library = resolveLibraryScreenLayout({
  ...layout,
  presets: { ...presets, ...layout.presets },
});
const folder = new URL('../screen/library/body/workspace3/', import.meta.url);
const sectionModules = Object.fromEntries(
  await Promise.all(
    (await readdir(folder))
      .filter((file) => /^LibraryBodyWorkspace3.*\.tsx$/.test(file))
      .map(async (file) => {
        const m = await import(new URL(file, folder));
        return [file, m['module.exports'] ?? m];
      }),
  ),
);
const libraryModules = {
  './library/sidebar/LibrarySidebar.tsx': Sidebar,
  './library/sidebar/LibrarySidebarNavigation.tsx': Navigation,
  './library/sidebar/LibrarySidebarResizeHandle.tsx': Handle,
  './library/body/LibraryBody.tsx': Body,
  './library/body/LibraryBodyFolderSetup.tsx': FolderSetup,
  './library/body/LibraryBodyWorkspace1.tsx': Workspace1,
  './library/body/LibraryBodyWorkspace2.tsx': Workspace2,
  './library/body/LibraryBodyWorkspace3.tsx': {
    child: Workspace3.createLibrarySettingsChild(sectionModules),
  },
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
  const openChapter = createOpenChapterPort();
  const openTitleFolder = createOpenTitleFolderPort();
  const history = createHistoryPorts();
  const libraryLayout = createLibraryLayoutPort({
    version: 1,
    workspaceId: null,
    collapsed: false,
    sidebarWidth: null,
  });
  const saveLibraryLayout = createSaveLibraryLayoutPort();
  const native = parentBinding({
    openChapter,
    openTitleFolder,
    ...history,
    windowAction: windows.action,
    windowState: windows.windowState,
    title: windows.title,
    libraryLayout,
    saveLibraryLayout,
    ...createLibraryCollectionPorts(),
    ...createAppearancePorts(),
    clearCache: createLibraryBodyPorts().clearCache,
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
    native,
    openChapter,
    openTitleFolder,
    history,
    libraryLayout,
    saveLibraryLayout,
    close() {
      plan.areas.forEach((item) => item.dispose());
      native.dispose();
    },
  };
}

test('Section 3 can send its chapter identity through the actual Library body-to-native connection', async () => {
  const f = await inspectApplication(library, libraryModules);
  const parents = new Map(f.plan.areas.map((area) => [area.config.id, area]));
  parents.set('native', f.native);
  const disconnect = connectParents(f.plan.connections, parents);
  const received = [];
  f.openChapter.register((request) => {
    received.push(request);
    return { ok: true };
  });
  try {
    const endpoint = parents.get('libraryBody').endpoints.openChapter;
    const request = { titleId: 'title', revision: 1, chapterId: 'chapter' };
    assert.deepEqual(await endpoint.invoke(request), { ok: true });
    await assert.rejects(endpoint.invoke({ ...request, chapterId: '' }), /Invalid parent input/);
    assert.deepEqual(received, [request]);
  } finally {
    disconnect();
    f.close();
  }
});

test('thumbnail settings reach Workspace 1 and save through its actual native connection', async () => {
  const fixture = await inspectApplication(library, libraryModules);
  const parents = new Map(fixture.plan.areas.map((area) => [area.config.id, area]));
  parents.set('native', fixture.native);
  const disconnect = connectParents(fixture.plan.connections, parents);
  const received = [];
  fixture.saveLibraryLayout.register((request) => {
    received.push(request);
    return { ok: true };
  });
  try {
    const body = parents.get('libraryBody').render().props;
    const workspace = body.config.nodes.find((node) => node.config.workspaceId === 'workspace1');
    const input = workspace.render(body.ports).props.input;
    const thumbnailGrid = { columns: 6, autoFill: false, referenceWidth: 0 };
    fixture.libraryLayout.publish({ ...fixture.libraryLayout.getSnapshot(), thumbnailGrid });
    assert.deepEqual(input.libraryLayout.getSnapshot().thumbnailGrid, thumbnailGrid);
    assert.deepEqual(received, [], 'restoring preferences must not save default settings');
    assert.deepEqual(await input.saveLayout.request({ thumbnailGrid }), { ok: true });
    assert.deepEqual(received, [{ thumbnailGrid }]);
    await assert.rejects(
      input.saveLayout.request({ thumbnailGrid: { ...thumbnailGrid, columns: 0 } }),
      /Invalid parent input/,
    );
  } finally {
    disconnect();
    fixture.close();
  }
});

test('Open folder routes only a scanned title reference from Workspace 1 to native Library', async () => {
  const fixture = await inspectApplication(library, libraryModules);
  const parents = new Map(fixture.plan.areas.map((area) => [area.config.id, area]));
  parents.set('native', fixture.native);
  const disconnect = connectParents(fixture.plan.connections, parents);
  const received = [];
  fixture.openTitleFolder.register((request) => {
    received.push(request);
    return { ok: true };
  });
  try {
    const body = parents.get('libraryBody').render().props;
    const workspace = body.config.nodes.find((node) => node.config.workspaceId === 'workspace1');
    const open = workspace.render(body.ports).props.input.openTitleFolder.request;
    const reference = { titleId: 'current-title', revision: 3 };
    assert.deepEqual(await open(reference), { ok: true });
    await assert.rejects(open({ ...reference, path: 'C:\\' }), /Invalid parent input/);
    assert.deepEqual(received, [reference]);
  } finally {
    disconnect();
    fixture.close();
  }
});

test('title Resume follows the displayed title through the History connection', async () => {
  const fixture = await inspectApplication(library, libraryModules);
  const parents = new Map(fixture.plan.areas.map((area) => [area.config.id, area]));
  parents.set('native', fixture.native);
  const disconnect = connectParents(fixture.plan.connections, parents);
  try {
    const body = parents.get('libraryBody').render().props;
    const workspace = body.config.nodes.find((node) => node.config.workspaceId === 'workspace1');
    const { history, changeHistory } = workspace.render(body.ports).props.input;
    const resume = (id) => titleResumeAction(id, history.getSnapshot(), changeHistory.request);
    const received = [];
    const failure = { ok: false, error: 'The saved chapter is unavailable.' };
    fixture.history.changeHistory.register((command) => {
      received.push(command);
      return failure;
    });
    const pinned = { id: 'first', name: 'Same name', pinned: true };
    const other = { id: 'second', name: 'Same name', pinned: false };
    const publish = (revision, titles) =>
      fixture.history.history.publish({ ok: true, revision, titles });

    assert.equal(resume(other.id), undefined);
    publish(1, [pinned, other]);
    assert.deepEqual(await resume(other.id)(), failure);
    assert.deepEqual(received, [{ action: 'open', titleId: other.id }]);
    publish(2, [pinned]);
    assert.equal(resume(other.id), undefined);
    assert.deepEqual(await resume(pinned.id)(), failure);
    assert.deepEqual(received[1], { action: 'open', titleId: pinned.id });
    fixture.history.history.publish({ ok: false, error: 'History unavailable' });
    assert.equal(resume(pinned.id), undefined);
  } finally {
    disconnect();
    fixture.close();
  }
});

test('real Library declarations discover three unique pairs with valid layout and ports', async () => {
  const fixture = await inspectApplication(library, libraryModules);
  try {
    assert.deepEqual(fixture.sink.getSnapshot(), []);
    assert.deepEqual(
      fixture.plan.areas.map((item) => item.config.id),
      ['libraryWindowsBar', 'librarySidebar', 'libraryBody'],
    );
    const sidebar = library.areas.find((item) => item.id === 'librarySidebar');
    const children = library.areas.find((item) => item.id === 'libraryBody').children;
    assert.deepEqual(
      children.filter((item) => item.duringFolderSetup).map((item) => item.componentId),
      ['library.folderSetup'],
    );
    const workspaces = children.filter((item) => item.workspaceId);
    assert.equal(sidebar.children[0].entries.length, 3);
    assert.deepEqual(
      sidebar.children[0].entries.map((item) => item.workspaceId),
      workspaces.map((item) => item.workspaceId),
    );
    assert.equal(new Set(workspaces.map((item) => item.componentId)).size, 3);
    assert.deepEqual(
      sidebar.children[0].entries.map((entry) => entry.label),
      ['LIBRARY', 'HISTORY', 'SETTING'],
    );
    assert.equal(sidebar.children[0].rowHeightPercent, 4);
    assert.equal(sidebar.children[0].spacingPx, layout.layoutGapPx);
    const action = workspaces.find((item) => item.workspaceId === 'workspace1');
    assert.deepEqual(Object.keys(action.parts).sort(), [
      'action',
      'body',
      'thumbnail',
      'titleButton',
      'titleHeading',
    ]);
    assert.equal(action.parts.action.size.height + action.parts.body.size.height, 100);
    assert.equal(action.actionRow.gapPx, layout.layoutGapPx);
    assert.equal(action.gridSizing.spacingPx, layout.layoutGapPx);
    assert.equal(
      action.parts.thumbnail.size.width / action.parts.thumbnail.size.height,
      2 / 3,
      'the thumbnail declaration must keep the fixed 2:3 shape',
    );
    assert.deepEqual(Object.keys(workspaces[1].parts).sort(), [
      'action',
      'body',
      'button',
      'thumbnail',
    ]);
    const settingEntry = sidebar.children[0].entries[2];
    assert.equal(settingEntry.workspaceId, 'workspace3');
    assert.equal(sidebar.children[0].startupWorkspaceId, 'workspace1');
    const settings = workspaces.find((item) => item.workspaceId === settingEntry.workspaceId);
    assert.equal(settings.label, 'Workspace 3');
    assert.deepEqual(Object.keys(settings.parts).sort(), [
      'body',
      'card',
      'gridButton',
      'gridCover',
      'gridSurface',
      'gridValue',
      'header',
    ]);
    assert.equal(settings.cardArea, undefined);
    assert.equal(settings.controlRow.gapPx, layout.layoutGapPx);
    assert.deepEqual(
      settings.sections.map((s) => s.label),
      ['GRID THUMBNAIL', 'PATH', 'GROUP', 'FONT SIZE', 'COLORS', 'AUTO PALETTE', 'CACHE'],
    );
    assert.ok(settings.sections.every((s) => s.expanded === false));
  } finally {
    fixture.close();
  }
});

test('Settings discovers compatible sections, preserves instance order and rejects invalid bindings', async () => {
  const module = {
    settingSection: {
      componentId: 'testCard',
      partKeys: ['testPart'],
      bind(options, host) {
        return typeof options === 'string' && host.parts.testPart ? () => options : null;
      },
    },
  };
  const modules = { ...sectionModules, './LibraryBodyWorkspace3Example.tsx': module };
  const registry = discoverLibrarySettingsSections(modules);
  assert.throws(
    () => discoverLibrarySettingsSections({ ...modules, duplicate: module }),
    /Duplicate/,
  );
  assert.throws(
    () => discoverLibrarySettingsSections({ broken: { settingSection: { componentId: 'bad' } } }),
    /Invalid/,
  );
  const appModules = {
    ...libraryModules,
    './library/body/LibraryBodyWorkspace3.tsx': {
      child: Workspace3.createLibrarySettingsChild(modules),
    },
  };
  // Merely installing a section must not require its optional part on existing workspaces.
  const unchanged = await inspectApplication(library, appModules);
  try {
    assert.deepEqual(unchanged.sink.getSnapshot(), []);
  } finally {
    unchanged.close();
  }
  const variant = structuredClone(library);
  const workspace = variant.areas
    .find((a) => a.id === 'libraryBody')
    .children.find((c) => c.workspaceId === 'workspace3');
  const first = {
    id: 'example',
    label: 'Example',
    componentId: 'testCard',
    expanded: false,
    options: 'first',
  };
  workspace.parts.testPart = workspace.parts.gridValue;
  workspace.sections = [first, workspace.sections[4], workspace.sections[0]];
  const fixture = await inspectApplication(variant, appModules);
  try {
    assert.deepEqual(fixture.sink.getSnapshot(), []);
  } finally {
    fixture.close();
  }
  const report = () => assert.fail('valid section rejected');
  const ordered = bindLibrarySettingsSections(
    { ...workspace, sections: [{ ...first, id: 'other', options: 'second' }, first] },
    registry,
    report,
  );
  assert.deepEqual(
    ordered.map((s) => s.render({})),
    ['second', 'first'],
  );
  for (const invalid of [
    [first, first],
    [{ ...first, componentId: 'unknown' }],
    [{ ...first, options: 42 }],
    [{ ...first, id: '' }],
    [{ ...first, expanded: 'yes' }],
  ]) {
    const errors = [];
    assert.equal(
      bindLibrarySettingsSections({ ...workspace, sections: invalid }, registry, (...args) =>
        errors.push(args),
      ),
      null,
    );
    assert.equal(errors.length, 1);
  }
  delete workspace.parts.testPart;
  const missing = await inspectApplication(variant, appModules);
  try {
    assert.ok(
      missing.sink
        .getSnapshot()
        .some((issue) => issue.configPath.includes('sections[0].parts.testPart')),
    );
  } finally {
    missing.close();
  }
  workspace.sections = workspace.sections.filter((section) => section.componentId === 'appearance');
  delete workspace.parts.gridCover;
  delete workspace.parts.gridSurface;
  const appearanceOnly = await inspectApplication(variant, appModules);
  try {
    assert.deepEqual(appearanceOnly.sink.getSnapshot(), []);
  } finally {
    appearanceOnly.close();
  }
});

test('Workspace 1 discovers only its own declared bands and rejects duplicates', () => {
  const render = () => null;
  const modules = {
    './workspace1/action.tsx': { workspaceRegion: { region: 'action', render } },
    './workspace1/body.tsx': { workspaceRegion: { region: 'body', render } },
    './workspace1/notes.ts': { note: true },
    './workspace1/other.tsx': { workspaceRegion: { region: 'divider', render } },
  };
  assert.deepEqual([...discoverWorkspaceRegions(modules).keys()], ['action', 'body']);
  assert.equal(discoverWorkspaceRegions(modules).get('body').render, render);
  assert.throws(
    () =>
      discoverWorkspaceRegions({
        './workspace1/a.tsx': { workspaceRegion: { region: 'action', render } },
        './workspace1/b.tsx': { workspaceRegion: { region: 'action', render } },
      }),
    /Duplicate Workspace 1 region: action/,
  );
});

test('entry strip is optional and must fit within a static hover overlay', () => {
  const caption = {
    ...area('caption', { x: 0, y: 0, width: 100, height: 8 }),
    overlay: true,
    zIndex: 1,
    hoverPreset: 'titleBar',
  };
  for (const [override, valid] of [
    [{}, true],
    [{ revealEdgeHeight: 1 }, true],
    [{ revealEdgeHeight: 0 }, false],
    [{ revealEdgeHeight: 9 }, false],
    [{ revealEdgeHeight: '1' }, false],
    [{ revealEdgeHeight: 1, overlay: false }, false],
  ]) {
    const fixture = inspect([{ ...caption, ...override }], []);
    try {
      assert.equal(fixture.plan.areas.length, valid ? 1 : 0);
      assert.equal(
        fixture.diagnostics.getSnapshot().some((item) => item.code === 'INVALID_REVEAL_EDGE'),
        !valid,
      );
    } finally {
      fixture.close();
    }
  }
});

test('title sections match the three local children with valid, nonoverlapping colored bounds', () => {
  const [first, second, third] = [Section1, Section2, Section3].map(
    (module) => module['module.exports'] ?? module,
  );
  const modules = { first, second, third };
  const registry = discoverTitleSections(modules);
  const config = library.areas.find((item) => item.id === 'libraryBody').children[0].titleScreen;
  assert.equal(isTitleScreenConfig(config, registry), true);
  const [layout] = config.sections;
  assert.deepEqual(layout.bounds, { x: 0, y: 0, width: 100, height: 100 });
  const { top, remainder } = layout.stack;
  const {
    fill: right,
    preferredWidthPx,
    maxWidthPercent,
    minRemainderPercent,
  } = layout.columnSplit;
  assert.deepEqual([preferredWidthPx, maxWidthPercent, minRemainderPercent], [undefined, 50, 20]);
  assert.equal(top.aspectRatio, 2 / 3);
  assert.equal(top.backLabel, 'Return to Library');
  assert.deepEqual(
    remainder.details.buttons.map((button) => button.id),
    ['openFolder', 'checkUpdates', 'group', 'resume'],
  );
  assert.equal(
    config.spacingPx,
    library.areas.find((a) => a.id === 'librarySidebar').children[0].spacingPx,
  );
  assert.equal(top.insetPercent, undefined);
  assert.deepEqual([top.id, remainder.id, right.id], ['section1', 'section2', 'section3']);
  assert.equal(new Set([top.background, remainder.background, right.background]).size, 3);
  for (const aspectRatio of [0, -1, Infinity, NaN, '3:4', null, undefined]) {
    const invalid = structuredClone(config);
    invalid.sections[0].stack.top.aspectRatio = aspectRatio;
    assert.equal(isTitleScreenConfig(invalid, registry), false);
  }
  assert.throws(
    () => discoverTitleSections({ ...modules, duplicate: first }),
    /Duplicate title section/,
  );
  assert.equal(isTitleScreenConfig(config, discoverTitleSections({ first, third })), false);
  for (const change of [
    (c) => c.sections.pop(),
    (c) => (c.sections[0].stack.remainder.id = 'section3'),
    (c) => delete c.sections[0].stack.remainder,
    (c) => (c.sections[0].stack.top.insetPercent = 50),
    (c) => (c.sections[0].stack.top.backLabel = ' '),
    (c) => c.sections[0].stack.remainder.details.buttons.pop(),
    (c) => (c.sections[0].stack.remainder.details.title = ''),
    (c) => (c.spacingPx = -1),
    (c) => c.sections[0].columnSplit.fill.table.rows[0].pop(),
    (c) => c.sections.push({ ...right, bounds: layout.bounds }),
    (c) => c.sections[0].bounds.width++,
    (c) => (c.sections[0].columnSplit.preferredWidthPx = 0),
    (c) => (c.sections[0].columnSplit.maxWidthPercent = 101),
    (c) => (c.sections[0].columnSplit.minRemainderPercent = 0),
    (c) => delete c.sections[0].columnSplit.fill,
    (c) => (c.sections[0].stack.top.background = 'no-color'),
  ]) {
    const invalid = structuredClone(config);
    change(invalid);
    assert.equal(isTitleScreenConfig(invalid, registry), false);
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

test('navigation registers unique pairs and rejects unavailable or duplicate registrations', () => {
  const navigation = createNavigationState(['first', 'second']);
  assert.deepEqual(navigation.getSnapshot(), []);
  navigation.register({ action: 'attach', id: 'first', owner: 'one' });
  assert.deepEqual(navigation.getSnapshot(), ['first']);
  assert.equal(navigation.select('first').ok, true);
  for (const result of [
    navigation.select('unknown'),
    navigation.select('second'),
    navigation.register({ action: 'attach', id: 'unknown', owner: 'other' }),
    navigation.register({ action: 'attach', id: 'first', owner: 'duplicate' }),
    navigation.register({ action: 'attach', id: 'second', owner: 'one' }),
  ])
    assert.equal(result.ok, false);
  assert.deepEqual(navigation.getSnapshot(), ['first']);
});

test('registration cleanup removes availability and subscribers can detach', () => {
  const navigation = createNavigationState(['first', 'second']);
  let changed = 0;
  const unsubscribe = navigation.subscribe(() => changed++);
  navigation.register({ action: 'attach', id: 'first', owner: 'one' });
  navigation.register({ action: 'attach', id: 'second', owner: 'two' });
  assert.deepEqual(navigation.getSnapshot(), ['first', 'second']);
  navigation.register({ action: 'detach', id: 'second', owner: 'two' });
  assert.deepEqual(navigation.getSnapshot(), ['first']);
  assert.equal(navigation.select('second').ok, false);
  const before = changed;
  unsubscribe();
  navigation.register({ action: 'detach', id: 'first', owner: 'one' });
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
  assert.equal(
    validateNavigation({ ...config, startupWorkspaceId: 'missing' }, () => {}),
    false,
  );
  duplicate.entries[1].workspaceId = duplicate.entries[0].workspaceId;
  assert.equal(
    validateNavigation(duplicate, () => {}),
    false,
  );
  const outside = structuredClone(config);
  outside.entries[0].bounds = { x: 0, y: 0, width: 101, height: 4 };
  assert.equal(
    validateNavigation(outside, () => {}),
    false,
  );
  fixture.close();
});

// LOGIC — fixed pane geometry follows its own width port and collapses to the rail.
test('flow binding keeps a fixed pane at its chosen width and fills the rest', () => {
  const width = createState(
    contract('ui.sidebar.width', (value) => typeof value === 'number'),
    284,
  );
  const mode = createLayoutModePort();
  const fixed = bindAreaFlow(
    { row: 'dashboard', order: 0, grow: 0, port: 'width', rail: 56, mode: 'mode' },
    { width, mode },
  );
  const fill = bindAreaFlow({ row: 'dashboard', order: 1, grow: 1 }, { width, mode });
  assert.equal(fixed.getBasis(), 284);
  assert.equal(fill.getBasis(), 0);
  let changes = 0;
  const unsubscribe = fixed.subscribe(() => changes++);
  width.publish(360);
  assert.equal(fixed.getBasis(), 360);
  assert.equal(changes, 1);
  mode.publish('collapsed');
  assert.equal(fixed.getBasis(), 56);
  assert.equal(changes, 2);
  width.publish(400);
  assert.equal(fixed.getBasis(), 56, 'a collapsed pane never follows a drag');
  assert.equal(changes, 3, 'a width publication notifies subscribers even while collapsed');
  mode.publish('expanded');
  assert.equal(fixed.getBasis(), 400, 'expand restores the last chosen width');
  unsubscribe();
  mode.publish('collapsed');
  assert.equal(changes, 4);
  fixed.dispose();
  fill.dispose();
  width.dispose();
  mode.dispose();
});

test('flow config rejects mixed definitions and invalid rails', () => {
  assert.equal(
    isAreaFlowConfig({
      row: 'dashboard',
      order: 0,
      grow: 0,
      port: 'width',
      rail: 56,
      mode: 'mode',
    }),
    true,
  );
  assert.equal(isAreaFlowConfig({ row: 'dashboard', order: 1, grow: 1 }), true);
  assert.equal(
    isAreaFlowConfig({ row: 'dashboard', order: 0, grow: 0, port: 'width', rail: 56 }),
    false,
  );
  assert.equal(
    isAreaFlowConfig({ row: 'dashboard', order: 0, grow: 0, port: 'width', rail: 8, mode: 'mode' }),
    false,
  );
  assert.equal(isAreaFlowConfig({ row: 'dashboard', order: 1, grow: 1, port: 'width' }), false);
});

test('clamping keeps the chosen width inside declared limits', () => {
  const limits = { initial: 284, min: 200, max: 420 };
  assert.equal(clampSidebarWidth(100, limits), 200);
  assert.equal(clampSidebarWidth(500, limits), 420);
  assert.equal(clampSidebarWidth(317.6, limits), 318);
});

test('real Library flow declares one gauge pane, one filling pane and a matching handle', () => {
  const sidebar = library.areas.find((item) => item.id === 'librarySidebar');
  const body = library.areas.find((item) => item.id === 'libraryBody');
  assert.deepEqual(sidebar.flow, {
    row: 'libraryDashboard',
    order: 0,
    grow: 0,
    port: 'sidebarWidth',
    rail: 56,
    mode: 'layoutMode',
  });
  assert.deepEqual(body.flow, { row: 'libraryDashboard', order: 1, grow: 1 });
  assert.deepEqual(sidebar.handles.sidebar, {
    port: 'sidebarWidth',
    initial: 200,
    min: 200,
    max: 420,
  });
  assert.deepEqual(
    sidebar.children.find((item) => item.componentId === 'library.sidebarHandle').sidebar,
    sidebar.handles.sidebar,
  );
});
