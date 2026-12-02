// CONFIG AND CONTRACT — type-only wire/capability declarations. File handles stay in
// the renderer/preload boundary; native IPC receives only a resolved path and options.
export interface Failure {
  ok: false;
  error: string;
  code?: 'deferred' | 'cancelled';
  budget?: ReaderBudget;
}
export type ReaderWorkPriority = 'demand' | 'visible' | 'background';
export interface ReaderBudget {
  limitBytes: number;
  residentBytes: number;
  inFlightBytes: number;
  activeJobs: number;
  queuedJobs: number;
}
export type ReaderMetricValue = string | number | boolean;
export interface ReaderMetricEvent {
  kind: 'image' | 'attach' | 'frame-gap' | 'frame-summary' | 'long-task' | 'scroll-jump' | 'motion';
  clockMs: number;
  values: Record<string, ReaderMetricValue>;
}
export type Result = { ok: true } | Failure;
export type ReaderCacheKind = 'reader-pages' | 'reader-chromium' | 'reader-temp';
export type LibraryCacheKind = 'library-covers' | 'library-chromium' | 'library-temp';
export type CacheKind = ReaderCacheKind | LibraryCacheKind;
export interface ReadingPosition {
  sourceRevision: string;
  pageId: string;
  zoom: number;
  pageX: number;
  pageY: number;
  viewX: number;
  viewY: number;
}
export interface HistoryReading {
  token: string;
  position: ReadingPosition | null;
}
export type HistoryCommand =
  { action: 'read' | 'clear' } | { action: 'pin' | 'unpin' | 'delete' | 'open'; titleId: string };
export interface HistoryTitle {
  id: string;
  name: string;
  pinned: boolean;
}
export type HistoryResult =
  | { ok: true; revision: number; titles: HistoryTitle[]; notice?: string; noticeTitleId?: string }
  | Failure;
// Scroll Anywhere is session-only: it is never written to preferences.
export type ReaderScrollAnywhereReason = 'active' | 'off' | 'minimized' | 'not-ready' | 'failed';
export interface ReaderScrollAnywhereState {
  enabled: boolean;
  active: boolean;
  reason: ReaderScrollAnywhereReason;
  error?: string;
}
export interface ReaderExternalWheel {
  /** Browser wheel convention: positive means wheel-toward-user (scroll down). */
  delta: number;
  lines: number;
  timestamp: number;
}
export interface NumberPreferenceDefinition {
  id: string;
  kind: 'number';
  default: number;
  min: number;
  max: number;
  step: number;
}
export interface ReaderPreferenceSnapshot {
  version: 1;
  values: Record<string, number>;
}
export interface ReaderPreferenceUpdate {
  id: string;
  value: number | null;
}
export interface ReaderNumberSettingChange {
  value: number;
  reset?: boolean;
}
export interface LibraryThumbnailGridSettings {
  columns: number;
  autoFill: boolean;
  referenceWidth: number;
}
/** Library-only dashboard memory, including optional thumbnail preferences. */
export interface LibraryLayoutSnapshot {
  version: 1;
  workspaceId: string | null;
  collapsed: boolean;
  /** Expanded sidebar width in CSS pixels; null means "use the configured initial". */
  sidebarWidth: number | null;
  thumbnailGrid?: LibraryThumbnailGridSettings;
}
export type LibraryLayoutChange =
  LibraryLayoutSnapshot | { thumbnailGrid: LibraryThumbnailGridSettings };
/** Downloader-only dashboard memory: chosen workspace, collapse and divider width. */
export interface DownloaderLayoutSnapshot {
  version: 1;
  workspaceId: string | null;
  collapsed: boolean;
  /** Expanded sidebar width in CSS pixels; null means "use the configured initial". */
  sidebarWidth: number | null;
}
export interface WindowState {
  maximized: boolean;
  minimized: boolean;
}
export interface LibraryTitleRecord {
  id: string;
  name?: string;
  addedOrder: number;
  /** Folder creation time, in exact Unix nanoseconds. Omitted when unknown. */
  addedUtcNs?: string;
  /** Readable chapters the last scan found in this title's folder. Omitted when never scanned. */
  chapterCount?: number;
  groupIds: string[];
}
export interface LibraryCollection {
  version: 1;
  catalog?: { root: string; revision: number };
  revision: number;
  folder: string;
  groups: { id: string; name: string }[];
  titles: LibraryTitleRecord[];
}
export type LibraryCollectionCommand =
  | { action: 'chooseFolder' }
  | { action: 'scan' }
  | { action: 'addGroup'; name: string }
  | { action: 'removeGroup'; groupId: string }
  | { action: 'membership'; titleId: string; groupId: string; included: boolean };
export type LibraryCollectionResult = { ok: true; collection: LibraryCollection } | Failure;
export interface LibraryTitleReference {
  titleId: string;
  revision: number;
}
export type LibraryTitleRequest = LibraryTitleReference &
  ({ kind: 'cover' } | { kind: 'chapters' | 'releaseChapters'; listId: string });
export interface LibraryChapterRow {
  id: string;
  name: string;
}
export interface LibraryChapterOpen extends LibraryTitleReference {
  chapterId: string;
}
export type LibraryTitleResult =
  | Failure
  | ({ ok: true; titleId: string; revision: number } & (
      | { kind: 'chapters'; chapters: LibraryChapterRow[] }
      | { kind: 'cover'; image: string | null }
      | { kind: 'releaseChapters' }
    ));
export interface LibraryAppearanceRole {
  id: string;
  area: string;
  label: string;
  sample: string;
  maxSize: number;
  defaults: Record<string, string | number>;
}
export interface LibraryAppearanceSnapshot {
  revision: number;
  values: Record<string, string | number>;
  error: string;
}
export interface LibraryAppearanceData {
  roles: LibraryAppearanceRole[];
  snapshot: LibraryAppearanceSnapshot;
}
export type LibraryAppearanceChange =
  | { id: string; value: string | number | null }
  | { id: string; step: 1 | -1 }
  | { id: string; rgb: string }
  | { id: string; alpha: number }
  | { values: Record<string, string | number | null> };
export type LibraryAppearanceResult = { ok: true; snapshot: LibraryAppearanceSnapshot } | Failure;
export type WindowOperation = 'minimize' | 'restoreDefault' | 'toggleMaximize' | 'close';
export type WindowActionResult = { ok: true; state: WindowState } | Failure;
export interface PageMetadata {
  id: string;
  index: number;
  name: string;
  width: number;
  height: number;
  targetWidth: number;
  targetHeight: number;
}
export interface ChapterManifest {
  sourceRevision: string;
  name: string;
  pages: PageMetadata[];
  estimatedBytes: number;
}
export interface Chapter extends ChapterManifest {
  id: string;
  catalogId: string;
  entryId: string;
}
export interface ReaderCatalog {
  id: string;
  chapters: { id: string; name: string }[];
}
export interface ReaderNavigationState {
  catalogId: string;
  currentId: string;
  chapters: { id: string; name: string }[];
  busy: boolean;
}
export type ReaderNavigationRequest =
  | { catalogId: string; action: 'previous' | 'next' }
  | { catalogId: string; action: 'select'; entryId: string };
export interface ReaderPickerSettings {
  folderPath?: string;
  rememberFolder?: boolean;
}
export interface ReaderOpenOptions {
  renderWidth: number;
  maxDecodeWidth: number;
  maxDecodedMB: number;
  picker?: ReaderPickerSettings;
  tileCache?: boolean;
}
export type ReaderDropRequest = [file: File, options: ReaderOpenOptions];
export type ReaderOpenResult =
  | { ok: true; canceled: true }
  | {
      ok: true;
      chapter: Chapter;
      catalog: ReaderCatalog;
      budget?: ReaderBudget;
      history?: HistoryReading;
    }
  | Failure;
export type ReaderChapterRequest = [
  catalogId: string,
  entryId: string,
  options: ReaderOpenOptions,
  priority?: ReaderWorkPriority,
];
export type ReaderChapterResult = { ok: true; chapter: Chapter; budget?: ReaderBudget } | Failure;
export type ReaderPrepareRequest = [
  id: string,
  index: number,
  decodeWidth: number,
  priority?: ReaderWorkPriority,
];
export interface ReaderPreparedTile {
  index: number;
  left: number;
  top: number;
  width: number;
  height: number;
  encodedWidth: number;
  encodedHeight: number;
  offsetX: number;
  offsetY: number;
  bytes: number;
  url: string;
}
export interface ReaderPreparedPage {
  ok: true;
  id: string;
  catalogId?: string;
  entryId?: string;
  index: number;
  pageId: string;
  sourceRevision: string;
  requestedWidth: number;
  width: number;
  height: number;
  url: string;
  budget?: ReaderBudget;
  tiles?: ReaderPreparedTile[];
}
export type ReaderPrepareResult = ReaderPreparedPage | Failure;
export type ReaderRenderReserveRequest = [owner: string, bytes: number, maxDecodedMB: number];
export interface DiagnosticRecord {
  code: string;
  componentId: string;
  instanceId: string;
  parentId: string;
  filePath: string;
  configPath: string;
  expected: string;
  actual: string;
  key: string;
  count: number;
  firstTimestamp: string;
  lastTimestamp: string;
  action: string;
  message: string;
}
export interface BootstrapData {
  application: {
    suiteName: string;
    version: string;
    id: string;
    processName: string;
    appId: string;
  };
  config: unknown;
  readerPreferences: ReaderPreferenceSnapshot;
  libraryLayout: LibraryLayoutSnapshot;
  downloaderLayout: DownloaderLayoutSnapshot;
  libraryCollection: LibraryCollectionResult | null;
  libraryAppearance: LibraryAppearanceData | null;
  scrollAnywhere: ReaderScrollAnywhereState;
  externalOpenRevision: number;
  windowState: WindowState;
  hoveredSections: string[];
  logPath: string;
  development: boolean;
  qa: boolean;
  inspectionRequested: boolean;
}
export type BootstrapResult = BootstrapData | Failure;
export interface InvokeChannels {
  'library:history': { args: [command: HistoryCommand]; result: HistoryResult };
  'reader:history-position': { args: [update: HistoryReading]; result: Result };
  'reader:history-flushed': { args: [request: number]; result: Result };
  'library:frame-color-picker': { args: []; result: Result };
  'library:appearance': {
    args: [change: LibraryAppearanceChange];
    result: LibraryAppearanceResult;
  };
  'shell:bootstrap': { args: []; result: BootstrapResult };
  'shell:window-action': { args: [operation: WindowOperation]; result: WindowActionResult };
  'shell:diagnostics': { args: [records: DiagnosticRecord[]]; result: Result };
  'shell:startup-error': { args: [message: string]; result: Result };
  'cache:clear': { args: [kind: CacheKind]; result: Result };
  'library:layout': { args: [layout: LibraryLayoutChange]; result: Result };
  'downloader:layout': { args: [layout: DownloaderLayoutSnapshot]; result: Result };
  'library:title': { args: [request: LibraryTitleRequest]; result: LibraryTitleResult };
  'library:open-chapter': { args: [request: LibraryChapterOpen]; result: Result };
  'library:open-title-folder': { args: [request: LibraryTitleReference]; result: Result };
  'library:collection': {
    args: [command: LibraryCollectionCommand];
    result: LibraryCollectionResult;
  };
  'reader:open': { args: [options: ReaderOpenOptions]; result: ReaderOpenResult };
  'reader:external-open': { args: [options: ReaderOpenOptions]; result: ReaderOpenResult };
  'reader:open-file': {
    args: [filePath: string, options: ReaderOpenOptions];
    result: ReaderOpenResult;
  };
  'reader:chapter': { args: ReaderChapterRequest; result: ReaderChapterResult };
  'reader:prepare': { args: ReaderPrepareRequest; result: ReaderPrepareResult };
  'reader:release': { args: [id: string]; result: Result };
  'reader:diagnostics': { args: [events: ReaderMetricEvent[]]; result: Result };
  'reader:render-reserve': { args: ReaderRenderReserveRequest; result: Result };
  'reader:preference': { args: [update: ReaderPreferenceUpdate]; result: Result };
  'reader:scroll-anywhere': {
    args: [enabled: boolean];
    result: ReaderScrollAnywhereState | Failure;
  };
  'reader:scroll-anywhere-ready': { args: [ready: boolean]; result: Result };
}
export interface EventChannels {
  'library:history-changed': HistoryResult;
  'reader:history-flush': number;
  'shell:window-state': WindowState;
  'shell:section-hover': string[];
  'reader:external-open-pending': number;
  'reader:scroll-anywhere': ReaderScrollAnywhereState;
  'reader:scroll-anywhere-wheel': ReaderExternalWheel;
}
export type NativeHandlers = {
  [C in keyof InvokeChannels]: (
    ...args: InvokeChannels[C]['args']
  ) => InvokeChannels[C]['result'] | Promise<InvokeChannels[C]['result']>;
};
export interface ShellHost {
  bootstrap(): Promise<BootstrapResult>;
  windowAction(operation: WindowOperation): Promise<WindowActionResult>;
  diagnostics(records: DiagnosticRecord[]): Promise<Result>;
  startupError(message: string): Promise<Result>;
  clearCache(kind: CacheKind): Promise<Result>;
  onWindowState(callback: (state: WindowState) => void): () => void;
  onSectionHover(callback: (sections: string[]) => void): () => void;
  library: {
    history(command: HistoryCommand): Promise<HistoryResult>;
    onHistory(callback: (snapshot: HistoryResult) => void): () => void;
    frameColorPicker(): Promise<Result>;
    setAppearance(change: LibraryAppearanceChange): Promise<LibraryAppearanceResult>;
    setLayout(layout: LibraryLayoutChange): Promise<Result>;
    changeCollection(command: LibraryCollectionCommand): Promise<LibraryCollectionResult>;
    readTitle(request: LibraryTitleRequest): Promise<LibraryTitleResult>;
    openChapter(request: LibraryChapterOpen): Promise<Result>;
    openTitleFolder(request: LibraryTitleReference): Promise<Result>;
  };
  downloader: {
    setLayout(layout: DownloaderLayoutSnapshot): Promise<Result>;
  };
  reader: {
    saveHistoryPosition(update: HistoryReading): Promise<Result>;
    onHistoryFlush(callback: () => Promise<Result>): () => void;
    open(options: ReaderOpenOptions): Promise<ReaderOpenResult>;
    openExternal(options: ReaderOpenOptions): Promise<ReaderOpenResult>;
    onExternalOpen(callback: (revision: number) => void): () => void;
    drop(...request: ReaderDropRequest): Promise<ReaderOpenResult>;
    chapter(...request: ReaderChapterRequest): Promise<ReaderChapterResult>;
    prepare(...request: ReaderPrepareRequest): Promise<ReaderPrepareResult>;
    release(id: string): Promise<Result>;
    diagnostics(events: ReaderMetricEvent[]): Promise<Result>;
    reserveRender(...request: ReaderRenderReserveRequest): Promise<Result>;
    setPreference(update: ReaderPreferenceUpdate): Promise<Result>;
    setScrollAnywhere(enabled: boolean): Promise<ReaderScrollAnywhereState | Failure>;
    setScrollAnywhereReady(ready: boolean): Promise<Result>;
    onScrollAnywhere(callback: (state: ReaderScrollAnywhereState) => void): () => void;
    onScrollAnywhereWheel(callback: (event: ReaderExternalWheel) => void): () => void;
  };
}
