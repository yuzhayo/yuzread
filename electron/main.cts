import { app, dialog, ipcMain, shell } from 'electron';
import type { BrowserWindow, IpcMainInvokeEvent } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { errorText, isRecord, validateWindowConfig } from './WindowConfig.cjs';
import { createAppWindow, createNativeWindowActions } from './AppWindow.cjs';
import {
  discoverSuiteApplications,
  loadSuiteScreenConfiguration,
  selectSuiteApplication,
  suiteName,
} from './SuiteApplications.cjs';
import { createDiagnosticLog } from './DiagnosticLog.cjs';
import { planSuiteLaunch, launchSuiteApplication } from './SuiteLauncher.cjs';
import { createSectionHover } from './SectionHover.cjs';
import { registerReaderScheme, createCbzReader } from './reader/CbzArchive.cjs';
import { createReaderPreferences } from './reader/ReaderPreferences.cjs';
import { createReaderExternalOpenQueue } from './reader/ReaderExternalOpen.cjs';
import { createReaderGlobalWheel } from './reader/ReaderGlobalWheel.cjs';
import { readerGlobalWheelHelper } from './reader/ReaderGlobalWheelBuild.cjs';
import { createLibraryLayoutState, defaultLibraryLayout } from './library/LibraryLayoutState.cjs';
import {
  createDownloaderLayoutState,
  defaultDownloaderLayout,
} from './downloader/DownloaderLayoutState.cjs';
import { createLibraryCollectionState } from './library/LibraryCollectionState.cjs';
import { createLibraryHistoryState } from './library/LibraryHistoryState.cjs';
import { createReaderHistoryExchange } from './reader/ReaderHistoryExchange.cjs';
import { chooseLibraryFolder } from './library/LibraryFolderPicker.cjs';
import { loadLibraryAppearanceCatalog } from './library/LibraryPresentation.cjs';
import { createLibraryAppearanceState } from './library/LibraryAppearanceState.cjs';
import {
  assertPortableDependencies,
  detectPortableRuntime,
  portablePaths,
  preparePortablePrimaryRuntime,
} from './PortableRuntime.cjs';
import { applyPendingCacheCleanup, createCacheCleanup } from './CacheCleanup.cjs';
import type { CacheCleanupPaths } from './CacheCleanup.cjs';
import type {
  DiagnosticRecord,
  InvokeChannels,
  NativeHandlers,
  Result,
  DownloaderLayoutSnapshot,
} from '../ShellHost.js';

// CONFIG AND CONTRACT — incoming IPC is unknown; handlers satisfy the wire map.
function diagnosticRecord(value: unknown): value is DiagnosticRecord {
  return (
    isRecord(value) &&
    [
      'code',
      'componentId',
      'instanceId',
      'parentId',
      'filePath',
      'configPath',
      'expected',
      'actual',
      'key',
      'firstTimestamp',
      'lastTimestamp',
      'action',
      'message',
    ].every((key) => typeof value[key] === 'string') &&
    typeof value.count === 'number' &&
    Number.isInteger(value.count) &&
    value.count >= 1 &&
    JSON.stringify(value).length <= 40000
  );
}
const channels = [
  'shell:bootstrap',
  'shell:window-action',
  'shell:diagnostics',
  'shell:startup-error',
  'library:layout',
  'downloader:layout',
  'library:collection',
  'library:title',
  'library:open-chapter',
  'library:open-title-folder',
  'library:history',
  'reader:history-position',
  'reader:history-flushed',
  'library:appearance',
  'library:frame-color-picker',
  'cache:clear',
  'reader:open',
  'reader:external-open',
  'reader:open-file',
  'reader:chapter',
  'reader:prepare',
  'reader:release',
  'reader:diagnostics',
  'reader:render-reserve',
  'reader:preference',
  'reader:scroll-anywhere',
  'reader:scroll-anywhere-ready',
] as const satisfies readonly (keyof InvokeChannels)[];
const unavailableReader = (): { ok: false; error: string } => ({
  ok: false,
  error: 'Reader capability is unavailable in this application',
});

// LOGIC — emitted entry remains one level below the original application root.
const root = path.resolve(__dirname, '..');
const applications = discoverSuiteApplications(root);
const application = selectSuiteApplication(applications, process.execPath, process.argv);
const development = process.defaultApp === true || !app.isPackaged;
const portable = detectPortableRuntime(process.execPath, app.getVersion());
const qaRequested = process.argv.includes('--qa');
const qa = qaRequested && (development || portable !== null);
const qaProfileArgument = process.argv.find((value) => value.startsWith('--qa-profile='));
const qaProfileName = qaProfileArgument?.slice('--qa-profile='.length);
if (qa && qaProfileName && !/^[A-Za-z0-9-]{1,64}$/.test(qaProfileName))
  throw new Error('Invalid QA profile name');
if (portable && qa && !qaProfileName) throw new Error('Portable QA requires an isolated profile');
const portableStorage = portable
  ? portablePaths(portable, application.id, qa ? qaProfileName : undefined)
  : null;
const externalOpens = createReaderExternalOpenQueue(
  application.id === 'reader' ? process.argv : [],
);
if (application.id === 'reader') registerReaderScheme();
app.setName(application.processName);
if (process.platform === 'win32') app.setAppUserModelId(application.appId);
const profileFor = (role: typeof application) =>
  (portable
    ? portablePaths(portable, role.id, qa ? qaProfileName : undefined).userData
    : undefined) ??
  path.join(
    root,
    '.runtime',
    qa
      ? `qa-profile-${qaProfileName || process.pid}${role.id === 'reader' ? '' : `-${role.id}`}`
      : path.join('dev-userdata', role.userDataFolder),
  );
const userData = profileFor(application);
fs.mkdirSync(userData, { recursive: true });
app.setPath('userData', userData);
if (portableStorage) {
  assertPortableDependencies(root);
  for (const directory of [
    portableStorage.sessionData,
    portableStorage.logs,
    portableStorage.crashDumps,
    portableStorage.temp,
  ])
    fs.mkdirSync(directory, { recursive: true });
  app.setPath('sessionData', portableStorage.sessionData);
  app.setPath('crashDumps', portableStorage.crashDumps);
  app.setPath('temp', portableStorage.temp);
  app.setAppLogsPath(portableStorage.logs);
  process.env.TEMP = portableStorage.temp;
  process.env.TMP = portableStorage.temp;
}
const role: 'reader' | 'library' | 'downloader' =
  application.id === 'reader' || application.id === 'library' ? application.id : 'downloader';
const cachePaths: CacheCleanupPaths = {
  role,
  userData,
  pages:
    role === 'reader'
      ? (portableStorage?.readerCache ?? path.join(userData, 'reader-cache'))
      : undefined,
  covers:
    role === 'library'
      ? portableStorage
        ? path.join(portableStorage.readerCache, 'library-covers')
        : path.join(userData, 'cover-cache')
      : undefined,
  session: portableStorage?.sessionData,
  temp: portableStorage?.temp ?? path.join(userData, `${role}-temp`),
};
const cacheCleanup = createCacheCleanup(cachePaths);
const ownsLock = (qa && !process.argv.includes('--qa-lock')) || app.requestSingleInstanceLock();
function launchChapterInReader(file: string, token?: string) {
  const args = ['--app=reader', file];
  if (token) args.push(`--library-history=${token}`);
  if (qa) {
    args.push('--qa', `--qa-profile=${qaProfileName || process.pid}`);
    if (process.argv.includes('--qa-lock')) args.push('--qa-lock');
  }
  return launchSuiteApplication(planSuiteLaunch(root, args, portable?.root));
}
if (ownsLock && portableStorage) preparePortablePrimaryRuntime(portableStorage);
if (ownsLock) applyPendingCacheCleanup(cachePaths);
let window: BrowserWindow | undefined;
let log: ReturnType<typeof createDiagnosticLog> | undefined;
let reader: ReturnType<typeof createCbzReader> | undefined;
let preferences: ReturnType<typeof createReaderPreferences> | undefined;
let libraryLayout: ReturnType<typeof createLibraryLayoutState> | undefined;
let downloaderLayout: ReturnType<typeof createDownloaderLayoutState> | undefined;
let collectionStore: Awaited<ReturnType<typeof createLibraryCollectionState>> | undefined;
let appearanceStore: Awaited<ReturnType<typeof createLibraryAppearanceState>> | undefined;
let scrollAnywhere: ReturnType<typeof createReaderGlobalWheel> | undefined;
let quitting = false;
let historyDrain: Promise<void> | undefined;
let flushBeforeQuit: (() => boolean) | undefined;

if (!ownsLock) app.quit();
else {
  app.on('second-instance', (_event, commandLine) => {
    const previousRevision = externalOpens.revision();
    if (application.id === 'reader') externalOpens.enqueue(commandLine);
    if (window && !window.isDestroyed()) {
      if (window.isMinimized()) window.restore();
      window.show();
      window.focus();
      if (
        externalOpens.revision() !== previousRevision &&
        !window.webContents.isDestroyed() &&
        !window.webContents.isLoadingMainFrame()
      )
        window.webContents.send('reader:external-open-pending', externalOpens.revision());
    }
  });
  app
    .whenReady()
    .then(async () => {
      const screenConfig = loadSuiteScreenConfiguration(root, application);
      const nativeConfig: unknown = JSON.parse(
        fs.readFileSync(path.join(root, application.windowConfig), 'utf8'),
      );
      const config = { ...screenConfig, window: validateWindowConfig(nativeConfig) };
      const entry = path.join(root, 'screen-built', 'index.html');
      if (!fs.existsSync(entry))
        throw new Error('UI build is missing. Run npm run build or start.cmd.');
      const currentLog = portableStorage
        ? createDiagnosticLog(portableStorage.logs, 'shell.ndjson')
        : createDiagnosticLog(app.getPath('userData'));
      log = currentLog;
      const currentPreferences =
        application.id === 'reader'
          ? createReaderPreferences(app.getPath('userData'), screenConfig)
          : undefined;
      preferences = currentPreferences;
      // STATE AND COORDINATION — Library memory is its own file, never shared with Reader.
      const currentLibraryLayout =
        application.id === 'library'
          ? createLibraryLayoutState(app.getPath('userData'), screenConfig)
          : undefined;
      libraryLayout = currentLibraryLayout;
      // STATE AND COORDINATION — Downloader memory is its own file, never shared with others.
      const currentDownloaderLayout =
        application.id === 'downloader'
          ? createDownloaderLayoutState(app.getPath('userData'), screenConfig)
          : undefined;
      downloaderLayout = currentDownloaderLayout;
      collectionStore =
        application.id === 'library'
          ? await createLibraryCollectionState(
              app.getPath('userData'),
              portableStorage
                ? path.join(portableStorage.readerCache, 'library-covers')
                : undefined,
            )
          : undefined;
      const roles = application.id === 'library' ? loadLibraryAppearanceCatalog(root, config) : [];
      appearanceStore =
        application.id === 'library'
          ? await createLibraryAppearanceState(app.getPath('userData'), roles)
          : undefined;
      const appearance = appearanceStore;
      const startupFill = appearance?.snapshot().values['window.fill'];
      const currentWindow = createAppWindow(
        root,
        typeof startupFill === 'string'
          ? { ...config.window, background: startupFill }
          : config.window,
        application,
        portable === null,
      );
      window = currentWindow;
      const history =
        application.id === 'library'
          ? createLibraryHistoryState(userData, (snapshot) => {
              if (!currentWindow.isDestroyed() && !currentWindow.webContents.isDestroyed())
                currentWindow.webContents.send('library:history-changed', snapshot);
            })
          : undefined;
      const libraryRole = applications.find((role) => role.id === 'library');
      const historyReader =
        application.id === 'reader' && libraryRole
          ? createReaderHistoryExchange(profileFor(libraryRole))
          : undefined;
      let closeAllowed = false,
        closeRequest = 0;
      let closeTimeout: ReturnType<typeof setTimeout> | undefined;
      const finishClose = () => {
        clearTimeout(closeTimeout);
        closeAllowed = true;
        if (!currentWindow.isDestroyed()) currentWindow.close();
      };
      flushBeforeQuit = () =>
        !!historyReader?.active() && !closeAllowed && !currentWindow.isDestroyed();
      currentWindow.on('close', (event) => {
        if (
          !flushBeforeQuit?.() ||
          currentWindow.webContents.isDestroyed() ||
          currentWindow.webContents.isCrashed()
        )
          return;
        event.preventDefault();
        if (closeTimeout) return;
        closeTimeout = setTimeout(finishClose, 2500);
        currentWindow.webContents.send('reader:history-flush', ++closeRequest);
      });
      const archive =
        application.id === 'reader'
          ? createCbzReader(
              currentWindow,
              portableStorage?.readerCache ?? path.join(userData, 'reader-cache'),
              screenConfig,
              portableStorage
                ? {
                    stateDirectory: portableStorage.userData,
                    diagnosticDirectory: portableStorage.logs,
                  }
                : undefined,
            )
          : undefined;
      reader = archive;
      const native = createNativeWindowActions(currentWindow, config.window);
      const sectionHover = createSectionHover(currentWindow, screenConfig.areas);
      const currentScrollAnywhere =
        application.id === 'reader'
          ? createReaderGlobalWheel({
              window: currentWindow,
              helperPath: readerGlobalWheelHelper,
              onWheel: (event) => {
                if (!currentWindow.isDestroyed() && !currentWindow.webContents.isDestroyed())
                  currentWindow.webContents.send('reader:scroll-anywhere-wheel', event);
              },
              onState: (state) => {
                if (!currentWindow.isDestroyed() && !currentWindow.webContents.isDestroyed())
                  currentWindow.webContents.send('reader:scroll-anywhere', state);
              },
            })
          : undefined;
      scrollAnywhere = currentScrollAnywhere;
      const trusted = (event: IpcMainInvokeEvent) =>
        !currentWindow.isDestroyed() &&
        event.sender === currentWindow.webContents &&
        event.senderFrame === currentWindow.webContents.mainFrame &&
        event.senderFrame?.url === pathToFileURL(entry).href;
      const handlers = {
        'shell:bootstrap': () => ({
          application: {
            suiteName,
            version: app.getVersion(),
            id: application.id,
            processName: application.processName,
            appId: application.appId,
          },
          config,
          readerPreferences: currentPreferences?.snapshot() ?? { version: 1, values: {} },
          libraryLayout: currentLibraryLayout?.snapshot() ?? defaultLibraryLayout,
          downloaderLayout: currentDownloaderLayout?.snapshot() ?? defaultDownloaderLayout,
          libraryCollection: collectionStore?.snapshot() ?? null,
          libraryAppearance: appearance ? { roles, snapshot: appearance.snapshot() } : null,
          scrollAnywhere: currentScrollAnywhere?.snapshot() ?? {
            enabled: false,
            active: false,
            reason: 'off',
          },
          externalOpenRevision: externalOpens.revision(),
          windowState: native.snapshot(),
          hoveredSections: sectionHover.snapshot(),
          logPath: currentLog.filePath,
          development,
          qa,
          inspectionRequested: development && process.argv.includes('--inspect-layout'),
        }),
        'shell:window-action': (operation: unknown) => native.activate(operation),
        'cache:clear': (kind: unknown) => cacheCleanup.clear(kind),
        'library:frame-color-picker': async (...args: unknown[]): Promise<Result> => {
          if (application.id !== 'library' || args.length)
            return { ok: false, error: 'Expected an open Library color picker.' };
          try {
            const { frameLibraryColorPicker } =
              await import('./library/LibraryColorPickerFrame.cjs');
            return frameLibraryColorPicker(currentWindow);
          } catch {
            return { ok: false, error: 'The Library color picker drag support is unavailable.' };
          }
        },
        'library:appearance': async (change: unknown) => {
          if (!appearance) return { ok: false, error: 'Appearance is available only in Library' };
          const reply = await appearance.change(change);
          const touchesWindowFill =
            isRecord(change) &&
            ('values' in change
              ? isRecord(change.values) && Object.hasOwn(change.values, 'window.fill')
              : change.id === 'window.fill');
          if (reply.ok && touchesWindowFill && !currentWindow.isDestroyed()) {
            const background = reply.snapshot.values['window.fill'];
            currentWindow.setBackgroundColor(
              typeof background === 'string' ? background : config.window.background,
            );
          }
          return reply;
        },
        'library:collection': (cmd: unknown) =>
          collectionStore?.change(cmd, (folder) => chooseLibraryFolder(currentWindow, folder)) ?? {
            ok: false,
            error: 'Library collection is unavailable',
          },
        'library:title': (request: unknown) =>
          collectionStore?.readTitle(request) ?? {
            ok: false,
            error: 'Library title is unavailable',
          },
        'library:open-title-folder': (request: unknown) =>
          collectionStore?.openTitleFolder(request, (directory) =>
            shell.openPath(directory + path.sep),
          ) ?? {
            ok: false,
            error: 'Opening a title folder is available only in Library.',
          },
        'library:history': (command: unknown) => {
          const collection = collectionStore;
          return history && collection
            ? history.command(command, collection.resolveHistoryChapter, launchChapterInReader)
            : { ok: false, error: 'History is unavailable.' };
        },
        'library:open-chapter': (request: unknown) =>
          (history &&
            collectionStore?.openChapter(request, (file, source) =>
              history.issue(source, file, launchChapterInReader),
            )) ?? {
            ok: false,
            error: 'Opening a Library chapter is unavailable in this application.',
          },
        'library:layout': (value: unknown) =>
          currentLibraryLayout?.update(value) ?? {
            ok: false,
            error: 'Library layout is unavailable in this application',
          },
        'downloader:layout': (value: unknown) =>
          currentDownloaderLayout?.update(value) ?? {
            ok: false,
            error: 'Downloader layout is unavailable in this application',
          },
        'reader:open': (options: unknown) => archive?.open(options) ?? unavailableReader(),
        'reader:history-position': (update: unknown) =>
          historyReader?.save(update) ?? unavailableReader(),
        'reader:history-flushed': (request: unknown) => {
          if (!historyReader || !closeTimeout || request !== closeRequest)
            return { ok: false, error: 'No matching close request.' };
          setImmediate(finishClose);
          return { ok: true };
        },
        'reader:external-open': async (options: unknown) => {
          const next = externalOpens.take();
          if (!next || !archive) return { ok: false, error: 'No external CBZ is pending' };
          if (typeof next === 'string') return archive.open(options, next);
          if (!historyReader) return unavailableReader();
          try {
            const reading = historyReader.claim(next.token, next.file);
            const result = await archive.open(options, next.file);
            if (!result.ok || !('chapter' in result)) {
              await historyReader.finish(next.token);
              return result;
            }
            historyReader.bind(next.token, result.chapter);
            return { ...result, history: reading };
          } catch {
            return {
              ok: false,
              error: 'The History request expired or its chapter is unavailable.',
            };
          }
        },
        'reader:open-file': (filePath: unknown, options: unknown) =>
          typeof filePath === 'string'
            ? (archive?.open(options, filePath) ?? unavailableReader())
            : { ok: false, error: 'Invalid dropped CBZ path' },
        'reader:chapter': (
          catalogId: unknown,
          entryId: unknown,
          options: unknown,
          priority?: unknown,
        ) => archive?.chapter(catalogId, entryId, options, priority) ?? unavailableReader(),
        'reader:prepare': (id: unknown, index: unknown, decodeWidth: unknown, priority?: unknown) =>
          archive?.prepare(id, index, decodeWidth, priority) ?? unavailableReader(),
        'reader:release': async (id: unknown) => {
          if (typeof id === 'string') await historyReader?.release(id);
          return archive?.release(id) ?? unavailableReader();
        },
        'reader:diagnostics': (events: unknown) =>
          archive?.diagnostics(events) ?? unavailableReader(),
        'reader:render-reserve': (owner: unknown, bytes: unknown, limit: unknown) =>
          archive?.reserveRender(owner, bytes, limit) ?? unavailableReader(),
        'reader:preference': (update: unknown) =>
          currentPreferences?.update(update) ?? unavailableReader(),
        'reader:scroll-anywhere': (enabled: unknown) => {
          if (typeof enabled !== 'boolean')
            return { ok: false, error: 'Invalid Scroll Anywhere request' };
          return currentScrollAnywhere?.setEnabled(enabled) ?? unavailableReader();
        },
        'reader:scroll-anywhere-ready': (ready: unknown) => {
          if (typeof ready !== 'boolean') return { ok: false, error: 'Invalid readiness value' };
          currentScrollAnywhere?.setReady(ready);
          return { ok: true };
        },
        'shell:diagnostics': (records: unknown): Result | Promise<Result> => {
          if (!Array.isArray(records) || records.length > 200 || !records.every(diagnosticRecord))
            return { ok: false, error: 'Invalid diagnostic batch' };
          return records.length ? currentLog.write(records) : { ok: true };
        },
        'shell:startup-error': (message: unknown): Result => {
          dialog.showErrorBox(config.window.title, String(message).slice(0, 2000));
          return { ok: true };
        },
      } satisfies NativeHandlers;
      const handle = (channel: keyof InvokeChannels, handler: (...args: unknown[]) => unknown) =>
        ipcMain.handle(channel, (event, ...args: unknown[]) =>
          trusted(event) ? handler(...args) : { ok: false, error: 'Untrusted sender' },
        );
      for (const channel of channels) handle(channel, handlers[channel]);
      currentWindow.once('closed', () => {
        historyDrain = historyReader?.close();
        clearTimeout(closeTimeout);
        flushBeforeQuit = undefined;
        history?.close();
        native.dispose();
        sectionHover.dispose();
        void currentScrollAnywhere?.dispose();
        channels.forEach((channel) => ipcMain.removeHandler(channel));
      });
      await currentWindow.loadFile(entry);
    })
    .catch((error: unknown) => {
      console.error(error);
      dialog.showErrorBox(`${application.processName} could not start`, errorText(error));
      app.quit();
    });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (event) => {
    if (flushBeforeQuit?.()) {
      event.preventDefault();
      window?.close();
      return;
    }
    if (
      (log || reader || preferences || scrollAnywhere || libraryLayout || historyDrain) &&
      !quitting
    ) {
      event.preventDefault();
      quitting = true;
      void Promise.allSettled([
        reader?.dispose(),
        historyDrain,
        log?.flush(),
        preferences?.flush(),
        libraryLayout?.flush(),
        downloaderLayout?.flush(),
        collectionStore?.close(),
        appearanceStore?.close(),
        scrollAnywhere?.dispose(),
      ]).finally(() => app.quit());
    }
  });
}
