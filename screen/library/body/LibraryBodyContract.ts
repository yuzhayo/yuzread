import type { ReactNode } from 'react';
import type {
  LibraryCollection,
  LibraryTitleRecord,
  LibraryCollectionCommand,
  LibraryTitleRequest,
  LibraryChapterOpen,
  LibraryTitleReference,
  LibraryTitleResult,
  LibraryAppearanceData,
  LibraryAppearanceChange,
  Result,
  HistoryCommand,
  HistoryResult,
  CacheKind,
} from '../../../ShellHost.js';
import type { TitleScreenConfig } from '@ui/screen/TitleScreen.tsx';
import type { WorkspaceScreenNavigation } from '@ui/WorkspaceFrame.tsx';
import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import {
  createLibraryCollectionPorts,
  createOpenChapterPort,
  createOpenTitleFolderPort,
} from '@logic/LibraryCollectionPorts.ts';
import { createAppearancePorts } from '@logic/LibraryAppearancePorts.ts';
import { createHistoryPorts } from '@logic/HistoryPorts.ts';
import { contract, createRequest, createState } from '@logic/ParentConnections.ts';
import { isCacheKind } from '@logic/CacheKinds.ts';
import { isObject } from '@logic/VisualConfig.ts';
import {
  createLibraryLayoutPort,
  createSaveLibraryLayoutPort,
  emptyLibraryLayout,
} from '@logic/SidebarSizePorts.ts';
import {
  gridCommandContract,
  gridResultContract,
  gridStateContract,
  previewContract,
} from '../shared/components/ThumbnailGridContract.ts';
import type {
  GridSizing,
  GridSnapshot,
  GridPorts,
} from '../shared/components/ThumbnailGridContract.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import {
  createActiveWorkspacePort,
  createWorkspaceHomePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — workspace identity and placement relays, without selection policy.
export const createLibraryBodyPorts = () => ({
  ...createLibraryCollectionPorts(),
  openChapter: createOpenChapterPort(),
  openTitleFolder: createOpenTitleFolderPort(),
  ...createAppearancePorts(),
  ...createHistoryPorts(),
  layoutMode: createLayoutModePort(),
  libraryLayout: createLibraryLayoutPort(emptyLibraryLayout),
  saveLayout: createSaveLibraryLayoutPort(),
  activeWorkspace: createActiveWorkspacePort(),
  openWorkspaceHome: createWorkspaceHomePort(),
  registerWorkspace: createWorkspaceRegistrationPort(),
  gridState: createState(gridStateContract, null),
  gridPreview: createState(previewContract, {
    count: 0,
    selectedIndex: -1,
    scrollTop: 0,
  }),
  gridCommand: createRequest(gridCommandContract, gridResultContract, false),
  clearCache: createRequest(
    contract('native.cache.clear.input', isCacheKind),
    contract(
      'ui.result',
      (v: unknown): v is Result =>
        isObject(v) && (v.ok === true || (v.ok === false && typeof v.error === 'string')),
    ),
    { ok: false, error: 'Cache cleanup is unavailable' },
  ),
});
export type LibraryBodyPorts = ReturnType<typeof createLibraryBodyPorts>;
export interface LibraryCollectionSettingsProps<Labels> {
  collection: LibraryCollection | null;
  change(command: LibraryCollectionCommand): Promise<Result>;
  labels: Labels;
  parts: Record<'gridButton' | 'gridValue', ResolvedPart>;
}

// Settings children bind their own options and visual parts once. The workspace supplies only
// the read models and named commands; children never receive another section's configuration.
export interface LibrarySettingsContext {
  row: { heightPx: number; gapPx: number };
  gridState: Pick<GridPorts['gridState'], 'subscribe' | 'getSnapshot'>;
  gridPreview: Pick<GridPorts['gridPreview'], 'subscribe' | 'getSnapshot'>;
  send: GridPorts['gridCommand']['request'];
  collection: LibraryCollection | null;
  changeCollection(command: LibraryCollectionCommand): Promise<Result>;
  appearance: LibraryAppearanceData | null;
  changeAppearance(command: LibraryAppearanceChange): Promise<Result>;
  frameColorPicker(): Promise<Result>;
  clearCache(kind: CacheKind): Promise<Result>;
}
export type LibrarySettingsBody = (context: LibrarySettingsContext) => ReactNode;
export interface LibrarySettingsSectionDefinition {
  componentId: string;
  partKeys: readonly string[];
  lazy?: boolean;
  bind(options: unknown, host: Pick<ResolvedConfig, 'parts'>): LibrarySettingsBody | null;
}

// CONFIG AND CONTRACT — Workspace 1 declares the two bands it composes from its own folder.
export type LibraryBodyWorkspace1Region = 'action' | 'body';
export type BrowseSort = 'newest' | 'oldest' | 'ascending' | 'descending';
export type BrowseLabels = Record<
  | BrowseSort
  | 'selectedTitle'
  | 'filter'
  | 'scan'
  | 'sort'
  | 'all'
  | 'empty'
  | 'close'
  | 'chapter'
  | 'chapterUnknown',
  string
>;
export interface LibraryBrowse {
  visible: readonly LibraryTitleRecord[];
  catalogRevision: number | undefined;
  readTitle(request: LibraryTitleRequest): Promise<LibraryTitleResult>;
  scan(): void;
  canScan: boolean;
  scanning: boolean;
  status: string;
  scrollTop: number;
  setScrollTop(value: number): void;
  groups: LibraryCollection['groups'];
  selected: LibraryTitleRecord | null;
  filter: string | null;
  sort: BrowseSort;
  setSort(sort: BrowseSort): void;
  select(id: string): void;
  setFilter(id: string | null): void;
  placeholder: string;
  error: string;
}
export interface LibraryBodyWorkspace1RegionConfig extends ResolvedConfig {
  workspaceId: string;
  openTitleLabel: string;
  browseLabels: BrowseLabels;
  actionRow: {
    titleWeight: number;
    gapPx: number;
    minControlWidthPx: number;
  };
  gridSizing: GridSizing;
  titleScreen: TitleScreenConfig;
  parts: Record<'action' | 'body' | 'thumbnail' | 'titleHeading' | 'titleButton', ResolvedPart>;
}
export interface LibraryBodyWorkspace1RegionContext {
  config: LibraryBodyWorkspace1RegionConfig;
  grid: GridSnapshot | null;
  browse: LibraryBrowse;
  openTitle(titleId: string): void;
}
export interface LibraryBodyWorkspace1Screen {
  screenId: 'title';
  titleId: string;
}
export interface LibraryBodyWorkspace1ViewProps {
  openChapter(request: LibraryChapterOpen): Promise<Result>;
  openTitleFolder(request: LibraryTitleReference): Promise<Result>;
  history: HistoryResult;
  changeHistory(command: HistoryCommand): Promise<Result>;
  navigation: WorkspaceScreenNavigation<LibraryBodyWorkspace1Screen>;
  titles: readonly LibraryTitleRecord[];
  browse: LibraryBrowse;
  labels: BrowseLabels;
  changeCollection(command: LibraryCollectionCommand): Promise<Result>;
  titleScreen: TitleScreenConfig;
  parts: Pick<
    LibraryBodyWorkspace1RegionConfig['parts'],
    'thumbnail' | 'titleHeading' | 'titleButton'
  >;
  renderBrowse(openTitle: (titleId: string) => void): ReactNode;
}
export interface LibraryBodyWorkspace1RegionDefinition {
  region: LibraryBodyWorkspace1Region;
  render(context: LibraryBodyWorkspace1RegionContext): ReactNode;
}
