// CONFIG AND CONTRACT — plain sandbox script: type queries emit no module imports.
// The typed require adapter is restricted to Electron's known, sandbox-provided API.
const { contextBridge, ipcRenderer, webUtils }: typeof import('electron') = require('electron');
type Wire = import('../ShellHost.js').InvokeChannels;
type Events = import('../ShellHost.js').EventChannels;
const preloadRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const preloadStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
const preloadCount = (v: unknown): v is number =>
  typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const preloadExternalRevision = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const preloadBudget = (v: unknown): v is import('../ShellHost.js').ReaderBudget =>
  preloadRecord(v) &&
  preloadCount(v.limitBytes) &&
  preloadCount(v.residentBytes) &&
  preloadCount(v.inFlightBytes) &&
  v.limitBytes <= 4096 * 1048576 &&
  v.residentBytes + v.inFlightBytes <= v.limitBytes &&
  preloadCount(v.activeJobs) &&
  v.activeJobs <= 1 &&
  preloadCount(v.queuedJobs) &&
  v.queuedJobs <= 64;
const preloadBudgetField = (v: Record<string, unknown>) =>
  v.budget === undefined || preloadBudget(v.budget);
const preloadHistoryReading = (v: unknown): v is import('../ShellHost.js').HistoryReading => {
  if (
    !preloadRecord(v) ||
    typeof v.token !== 'string' ||
    !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v.token)
  )
    return false;
  const p = v.position;
  return (
    p === null ||
    (preloadRecord(p) &&
      typeof p.sourceRevision === 'string' &&
      /^[a-f\d]{64}$/i.test(p.sourceRevision) &&
      typeof p.pageId === 'string' &&
      /^[a-f\d]{64}$/i.test(p.pageId) &&
      typeof p.zoom === 'number' &&
      p.zoom >= 0.25 &&
      p.zoom <= 8 &&
      [p.pageX, p.pageY, p.viewX, p.viewY].every((n) => typeof n === 'number' && n >= 0 && n <= 1))
  );
};
const preloadHistory = (v: unknown): v is import('../ShellHost.js').HistoryResult =>
  preloadFailure(v) ||
  (preloadRecord(v) &&
    v.ok === true &&
    preloadCount(v.revision) &&
    (v.notice === undefined || typeof v.notice === 'string') &&
    (v.noticeTitleId === undefined ||
      (typeof v.noticeTitleId === 'string' && typeof v.notice === 'string')) &&
    Array.isArray(v.titles) &&
    v.titles.every(
      (t: unknown) =>
        preloadRecord(t) &&
        typeof t.id === 'string' &&
        typeof t.name === 'string' &&
        typeof t.pinned === 'boolean',
    ));
const preloadFailure = (value: unknown): value is import('../ShellHost.js').Failure =>
  preloadRecord(value) &&
  value.ok === false &&
  typeof value.error === 'string' &&
  (value.code === undefined || value.code === 'deferred' || value.code === 'cancelled') &&
  preloadBudgetField(value);
const preloadResult = (value: unknown): value is import('../ShellHost.js').Result =>
  preloadFailure(value) || (preloadRecord(value) && value.ok === true);
const preloadWindowState = (value: unknown): value is import('../ShellHost.js').WindowState =>
  preloadRecord(value) &&
  typeof value.maximized === 'boolean' &&
  typeof value.minimized === 'boolean';
const preloadWindowResult = (
  value: unknown,
): value is import('../ShellHost.js').WindowActionResult =>
  preloadFailure(value) ||
  (preloadRecord(value) && value.ok === true && preloadWindowState(value.state));
const preloadPreferenceSnapshot = (
  value: unknown,
): value is import('../ShellHost.js').ReaderPreferenceSnapshot =>
  preloadRecord(value) &&
  value.version === 1 &&
  preloadRecord(value.values) &&
  Object.keys(value.values).length <= 64 &&
  Object.entries(value.values).every(
    ([id, item]) =>
      /^[a-z][A-Za-z0-9]{0,63}$/.test(id) &&
      typeof item === 'number' &&
      Number.isFinite(item) &&
      Math.abs(item) <= 1e9,
  );
const preloadScrollAnywhere = (
  value: unknown,
): value is import('../ShellHost.js').ReaderScrollAnywhereState =>
  preloadRecord(value) &&
  typeof value.enabled === 'boolean' &&
  typeof value.active === 'boolean' &&
  ['active', 'off', 'minimized', 'not-ready', 'failed'].includes(
    typeof value.reason === 'string' ? value.reason : '',
  ) &&
  (value.error === undefined ||
    (typeof value.error === 'string' && value.error.length <= 300 && !value.error.includes('\0')));
const preloadLibraryLayout = (
  value: unknown,
): value is import('../ShellHost.js').LibraryLayoutSnapshot =>
  preloadRecord(value) &&
  Object.keys(value).length === (value.thumbnailGrid === undefined ? 4 : 5) &&
  value.version === 1 &&
  (value.workspaceId === null ||
    (typeof value.workspaceId === 'string' && /^[A-Za-z][\w.-]{0,63}$/.test(value.workspaceId))) &&
  typeof value.collapsed === 'boolean' &&
  (value.sidebarWidth === null ||
    (typeof value.sidebarWidth === 'number' &&
      Number.isFinite(value.sidebarWidth) &&
      value.sidebarWidth >= 96 &&
      value.sidebarWidth <= 2000)) &&
  (value.thumbnailGrid === undefined ||
    (preloadRecord(value.thumbnailGrid) &&
      Object.keys(value.thumbnailGrid).length === 3 &&
      typeof value.thumbnailGrid.columns === 'number' &&
      Number.isInteger(value.thumbnailGrid.columns) &&
      value.thumbnailGrid.columns >= 1 &&
      value.thumbnailGrid.columns <= 128 &&
      typeof value.thumbnailGrid.autoFill === 'boolean' &&
      typeof value.thumbnailGrid.referenceWidth === 'number' &&
      Number.isFinite(value.thumbnailGrid.referenceWidth) &&
      value.thumbnailGrid.referenceWidth >= 0 &&
      value.thumbnailGrid.referenceWidth <= Number.MAX_SAFE_INTEGER));
const preloadDownloaderLayout = (
  value: unknown,
): value is import('../ShellHost.js').DownloaderLayoutSnapshot =>
  preloadRecord(value) &&
  Object.keys(value).length === 4 &&
  value.version === 1 &&
  (value.workspaceId === null ||
    (typeof value.workspaceId === 'string' && /^[A-Za-z][\w.-]{0,63}$/.test(value.workspaceId))) &&
  typeof value.collapsed === 'boolean' &&
  (value.sidebarWidth === null ||
    (typeof value.sidebarWidth === 'number' &&
      Number.isFinite(value.sidebarWidth) &&
      value.sidebarWidth >= 96 &&
      value.sidebarWidth <= 2000));
const preloadCollectionResult = (
  v: unknown,
): v is import('../ShellHost.js').LibraryCollectionResult => {
  if (preloadFailure(v)) return true;
  if (!preloadRecord(v) || v.ok !== true || !preloadRecord(v.collection)) return false;
  const c = v.collection;
  return (
    c.version === 1 &&
    (c.catalog === undefined ||
      (preloadRecord(c.catalog) &&
        typeof c.catalog.root === 'string' &&
        preloadCount(c.catalog.revision))) &&
    preloadCount(c.revision) &&
    typeof c.folder === 'string' &&
    Array.isArray(c.groups) &&
    c.groups.every(
      (g: unknown) => preloadRecord(g) && typeof g.id === 'string' && typeof g.name === 'string',
    ) &&
    Array.isArray(c.titles) &&
    c.titles.every(
      (t: unknown) =>
        preloadRecord(t) &&
        typeof t.id === 'string' &&
        (t.name === undefined || typeof t.name === 'string') &&
        preloadCount(t.addedOrder) &&
        (t.addedUtcNs === undefined ||
          (typeof t.addedUtcNs === 'string' && /^-?[1-9]\d{0,27}$/.test(t.addedUtcNs))) &&
        preloadStrings(t.groupIds),
    )
  );
};
const preloadTitleResult = (v: unknown): v is import('../ShellHost.js').LibraryTitleResult =>
  preloadFailure(v) ||
  (preloadRecord(v) &&
    v.ok === true &&
    typeof v.titleId === 'string' &&
    preloadCount(v.revision) &&
    (v.kind === 'releaseChapters' ||
      (v.kind === 'chapters' &&
        Array.isArray(v.chapters) &&
        v.chapters.length <= 10000 &&
        v.chapters.every(
          (row: unknown) =>
            preloadRecord(row) &&
            typeof row.id === 'string' &&
            /^[\w.-]{1,128}$/.test(row.id) &&
            typeof row.name === 'string' &&
            row.name.length <= 255,
        )) ||
      (v.kind === 'cover' &&
        (v.image === null ||
          (typeof v.image === 'string' &&
            v.image.length <= 350000 &&
            /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v.image))))));
const preloadAppearanceValues = (v: unknown): v is Record<string, string | number> =>
  preloadRecord(v) &&
  Object.values(v).every(
    (value) =>
      preloadCount(value) ||
      (typeof value === 'string' && /^#[\da-f]{6}(?:[\da-f]{2})?$/i.test(value)),
  );
const preloadAppearanceSnapshot = (
  v: unknown,
): v is import('../ShellHost.js').LibraryAppearanceSnapshot =>
  preloadRecord(v) &&
  preloadCount(v.revision) &&
  preloadAppearanceValues(v.values) &&
  typeof v.error === 'string';
const preloadAppearance = (v: unknown): v is import('../ShellHost.js').LibraryAppearanceData =>
  preloadRecord(v) &&
  preloadAppearanceSnapshot(v.snapshot) &&
  Array.isArray(v.roles) &&
  v.roles.every(
    (r: unknown) =>
      preloadRecord(r) &&
      typeof r.id === 'string' &&
      typeof r.label === 'string' &&
      typeof r.sample === 'string' &&
      typeof r.area === 'string' &&
      preloadCount(r.maxSize) &&
      preloadAppearanceValues(r.defaults),
  );
const preloadExternalWheel = (
  value: unknown,
): value is import('../ShellHost.js').ReaderExternalWheel =>
  preloadRecord(value) &&
  typeof value.delta === 'number' &&
  Number.isInteger(value.delta) &&
  value.delta !== 0 &&
  Math.abs(value.delta) <= 120 * 20 &&
  typeof value.lines === 'number' &&
  Number.isInteger(value.lines) &&
  value.lines >= -1 &&
  value.lines <= 100 &&
  typeof value.timestamp === 'number' &&
  Number.isFinite(value.timestamp) &&
  value.timestamp > 0;
const preloadBootstrap = (value: unknown): value is import('../ShellHost.js').BootstrapResult =>
  preloadFailure(value) ||
  (preloadRecord(value) &&
    preloadRecord(value.application) &&
    value.application.suiteName === 'Yuzread' &&
    typeof value.application.version === 'string' &&
    typeof value.application.id === 'string' &&
    /^[a-z][a-z0-9-]{0,31}$/.test(value.application.id) &&
    value.application.processName === `yuzread-${value.application.id}` &&
    typeof value.application.appId === 'string' &&
    preloadWindowState(value.windowState) &&
    preloadPreferenceSnapshot(value.readerPreferences) &&
    preloadLibraryLayout(value.libraryLayout) &&
    preloadDownloaderLayout(value.downloaderLayout) &&
    (value.libraryCollection === null || preloadCollectionResult(value.libraryCollection)) &&
    (value.libraryAppearance === null || preloadAppearance(value.libraryAppearance)) &&
    preloadScrollAnywhere(value.scrollAnywhere) &&
    preloadExternalRevision(value.externalOpenRevision) &&
    preloadStrings(value.hoveredSections) &&
    typeof value.logPath === 'string' &&
    typeof value.development === 'boolean' &&
    typeof value.qa === 'boolean' &&
    typeof value.inspectionRequested === 'boolean' &&
    'config' in value);
const preloadPositive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value > 0;
const preloadPage = (value: unknown): value is import('../ShellHost.js').PageMetadata =>
  preloadRecord(value) &&
  typeof value.id === 'string' &&
  typeof value.index === 'number' &&
  Number.isInteger(value.index) &&
  value.index >= 0 &&
  typeof value.name === 'string' &&
  preloadPositive(value.width) &&
  preloadPositive(value.height) &&
  preloadPositive(value.targetWidth) &&
  preloadPositive(value.targetHeight);
const preloadChapter = (chapter: unknown): chapter is import('../ShellHost.js').Chapter =>
  preloadRecord(chapter) &&
  typeof chapter.id === 'string' &&
  typeof chapter.catalogId === 'string' &&
  typeof chapter.entryId === 'string' &&
  typeof chapter.sourceRevision === 'string' &&
  typeof chapter.name === 'string' &&
  typeof chapter.estimatedBytes === 'number' &&
  Array.isArray(chapter.pages) &&
  chapter.pages.every(preloadPage);
const preloadCatalog = (value: unknown): value is import('../ShellHost.js').ReaderCatalog =>
  preloadRecord(value) &&
  typeof value.id === 'string' &&
  Array.isArray(value.chapters) &&
  value.chapters.length > 0 &&
  value.chapters.length <= 10000 &&
  value.chapters.every(
    (entry: unknown) =>
      preloadRecord(entry) && typeof entry.id === 'string' && typeof entry.name === 'string',
  );
const preloadChapterResult = (
  value: unknown,
): value is import('../ShellHost.js').ReaderChapterResult =>
  preloadFailure(value) ||
  (preloadRecord(value) &&
    value.ok === true &&
    preloadChapter(value.chapter) &&
    preloadBudgetField(value));
const preloadOpenResult = (value: unknown): value is import('../ShellHost.js').ReaderOpenResult => {
  if (preloadFailure(value)) return true;
  if (!preloadRecord(value) || value.ok !== true || !preloadBudgetField(value)) return false;
  if (value.canceled === true) return true;
  const chapter = value.chapter,
    catalog = value.catalog;
  return (
    preloadChapter(chapter) &&
    preloadCatalog(catalog) &&
    (value.history === undefined || preloadHistoryReading(value.history)) &&
    chapter.catalogId === catalog.id &&
    catalog.chapters.some((entry) => entry.id === chapter.entryId)
  );
};
const preloadPrepareResult = (
  value: unknown,
): value is import('../ShellHost.js').ReaderPrepareResult =>
  preloadFailure(value) ||
  (preloadRecord(value) &&
    value.ok === true &&
    preloadBudgetField(value) &&
    typeof value.url === 'string' &&
    typeof value.id === 'string' &&
    typeof value.pageId === 'string' &&
    typeof value.sourceRevision === 'string' &&
    typeof value.index === 'number' &&
    Number.isInteger(value.index) &&
    value.index >= 0 &&
    preloadPositive(value.requestedWidth) &&
    preloadPositive(value.width) &&
    preloadPositive(value.height) &&
    (value.tiles === undefined ||
      (Array.isArray(value.tiles) &&
        typeof value.catalogId === 'string' &&
        typeof value.entryId === 'string' &&
        value.tiles.length > 0 &&
        value.tiles.length <= 10000 &&
        value.tiles.every(
          (tile: unknown) =>
            preloadRecord(tile) &&
            typeof tile.index === 'number' &&
            Number.isSafeInteger(tile.index) &&
            tile.index >= 0 &&
            typeof tile.left === 'number' &&
            Number.isSafeInteger(tile.left) &&
            tile.left >= 0 &&
            typeof tile.top === 'number' &&
            Number.isSafeInteger(tile.top) &&
            tile.top >= 0 &&
            preloadPositive(tile.width) &&
            tile.width <= 1024 &&
            preloadPositive(tile.height) &&
            tile.height <= 1024 &&
            preloadPositive(tile.encodedWidth) &&
            tile.encodedWidth <= 1026 &&
            preloadPositive(tile.encodedHeight) &&
            tile.encodedHeight <= 1026 &&
            (tile.offsetX === 0 || tile.offsetX === 1) &&
            (tile.offsetY === 0 || tile.offsetY === 1) &&
            preloadPositive(tile.bytes) &&
            typeof tile.url === 'string',
        ))));

// LOGIC — bind each channel's arguments and decoded result to the same declaration.
async function preloadInvoke<C extends keyof Wire>(
  channel: C,
  args: Wire[C]['args'],
  accept: (value: unknown) => value is Wire[C]['result'],
): Promise<Wire[C]['result']> {
  const result: unknown = await ipcRenderer.invoke(channel, ...args);
  if (!accept(result)) throw new TypeError(`Invalid native reply: ${channel}`);
  return result;
}
function preloadSubscribe<C extends keyof Events>(
  channel: C,
  callback: (state: Events[C]) => void,
  accept: (value: unknown) => value is Events[C],
): () => void {
  if (typeof callback !== 'function') throw new TypeError('Expected a callback');
  const listener = (_event: import('electron').IpcRendererEvent, state: unknown) => {
    if (accept(state)) callback(state);
  };
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}

// STATE AND COORDINATION — retain the latest revision so bootstrap/subscription cannot race.
let externalOpenRevision = 0;
const externalOpenListeners = new Set<(revision: number) => void>();
ipcRenderer.on('reader:external-open-pending', (_event, revision: unknown) => {
  if (!preloadExternalRevision(revision) || revision <= externalOpenRevision) return;
  externalOpenRevision = revision;
  externalOpenListeners.forEach((listener) => listener(revision));
});

// LOGIC — named capabilities only; no Node, raw IPC, native object or file access.
const shellHost = {
  bootstrap: async () => {
    const result = await preloadInvoke('shell:bootstrap', [], preloadBootstrap);
    if (!('ok' in result))
      externalOpenRevision = Math.max(externalOpenRevision, result.externalOpenRevision);
    return result;
  },
  windowAction: (operation) =>
    preloadInvoke('shell:window-action', [operation], preloadWindowResult),
  diagnostics: (records) => preloadInvoke('shell:diagnostics', [records], preloadResult),
  startupError: (message) => preloadInvoke('shell:startup-error', [message], preloadResult),
  clearCache: (kind) => preloadInvoke('cache:clear', [kind], preloadResult),
  onWindowState: (callback) => preloadSubscribe('shell:window-state', callback, preloadWindowState),
  onSectionHover: (callback) => preloadSubscribe('shell:section-hover', callback, preloadStrings),
  library: {
    history: (command) => preloadInvoke('library:history', [command], preloadHistory),
    onHistory: (callback) => preloadSubscribe('library:history-changed', callback, preloadHistory),
    frameColorPicker: async () => {
      if (!document.activeElement?.matches('[data-editor="color"] input[type="color"]:open'))
        return { ok: false, error: 'No active Library color input.' };
      return preloadInvoke('library:frame-color-picker', [], preloadResult);
    },
    setAppearance: (change) =>
      preloadInvoke(
        'library:appearance',
        [change],
        (v): v is import('../ShellHost.js').LibraryAppearanceResult =>
          preloadFailure(v) ||
          (preloadRecord(v) && v.ok === true && preloadAppearanceSnapshot(v.snapshot)),
      ),
    changeCollection: (command) =>
      preloadInvoke('library:collection', [command], preloadCollectionResult),
    readTitle: (request) => preloadInvoke('library:title', [request], preloadTitleResult),
    openChapter: (request) => preloadInvoke('library:open-chapter', [request], preloadResult),
    openTitleFolder: (request) =>
      preloadInvoke('library:open-title-folder', [request], preloadResult),
    setLayout: (layout) => preloadInvoke('library:layout', [layout], preloadResult),
  },
  downloader: {
    setLayout: (layout) => preloadInvoke('downloader:layout', [layout], preloadResult),
  },
  reader: {
    saveHistoryPosition: (update) =>
      preloadInvoke('reader:history-position', [update], preloadResult),
    onHistoryFlush: (callback) =>
      preloadSubscribe(
        'reader:history-flush',
        (request) => {
          void callback()
            .then(() => preloadInvoke('reader:history-flushed', [request], preloadResult))
            .catch(() => {});
        },
        preloadPositive,
      ),
    open: (options) => preloadInvoke('reader:open', [options], preloadOpenResult),
    openExternal: (options) => preloadInvoke('reader:external-open', [options], preloadOpenResult),
    onExternalOpen: (callback) => {
      if (typeof callback !== 'function') throw new TypeError('Expected an external-open callback');
      externalOpenListeners.add(callback);
      callback(externalOpenRevision);
      return () => externalOpenListeners.delete(callback);
    },
    drop: async (file, options) => {
      try {
        const filePath = webUtils.getPathForFile(file);
        if (!filePath || !/\.cbz$/i.test(file.name))
          return { ok: false, error: 'Drop a CBZ file from disk' };
        return await preloadInvoke('reader:open-file', [filePath, options], preloadOpenResult);
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error.message : 'Dropped file is unavailable',
        };
      }
    },
    chapter: (catalogId, entryId, options, priority = 'background') =>
      preloadInvoke(
        'reader:chapter',
        [catalogId, entryId, options, priority],
        preloadChapterResult,
      ),
    prepare: (id, index, decodeWidth, priority = 'visible') =>
      preloadInvoke('reader:prepare', [id, index, decodeWidth, priority], preloadPrepareResult),
    release: (id) => preloadInvoke('reader:release', [id], preloadResult),
    diagnostics: (events) => preloadInvoke('reader:diagnostics', [events], preloadResult),
    reserveRender: (owner, bytes, limit) =>
      preloadInvoke('reader:render-reserve', [owner, bytes, limit], preloadResult),
    setPreference: (update) => preloadInvoke('reader:preference', [update], preloadResult),
    setScrollAnywhere: (enabled) =>
      preloadInvoke(
        'reader:scroll-anywhere',
        [enabled],
        (value) => preloadFailure(value) || preloadScrollAnywhere(value),
      ),
    setScrollAnywhereReady: (ready) =>
      preloadInvoke('reader:scroll-anywhere-ready', [ready], preloadResult),
    onScrollAnywhere: (callback) =>
      preloadSubscribe('reader:scroll-anywhere', callback, preloadScrollAnywhere),
    onScrollAnywhereWheel: (callback) =>
      preloadSubscribe('reader:scroll-anywhere-wheel', callback, preloadExternalWheel),
  },
} satisfies import('../ShellHost.js').ShellHost;
contextBridge.exposeInMainWorld('shellHost', shellHost);
