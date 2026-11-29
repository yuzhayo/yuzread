import type { ReactNode } from 'react';
import type { TitleScreenConfig, TitleScreenItem } from '@ui/screen/TitleScreen.tsx';
import type { WorkspaceScreenNavigation } from '@ui/WorkspaceFrame.tsx';
import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
import { createRequest, createState } from '@logic/ParentConnections.ts';
import {
  gridCommandContract,
  gridResultContract,
  gridStateContract,
} from '../shared/components/ThumbnailGridContract.ts';
import type { GridSizing, GridSnapshot } from '../shared/components/ThumbnailGridContract.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import {
  createActiveWorkspacePort,
  createWorkspaceHomePort,
  createWorkspaceRegistrationPort,
} from '@logic/WorkspacePorts.ts';

// CONFIG AND CONTRACT — workspace identity and placement relays, without selection policy.
export const createLibraryBodyPorts = () => ({
  layoutMode: createLayoutModePort(),
  activeWorkspace: createActiveWorkspacePort(),
  openWorkspaceHome: createWorkspaceHomePort(),
  registerWorkspace: createWorkspaceRegistrationPort(),
  gridState: createState(gridStateContract, null),
  gridCommand: createRequest(gridCommandContract, gridResultContract, false),
});
export type LibraryBodyPorts = ReturnType<typeof createLibraryBodyPorts>;

// CONFIG AND CONTRACT — Workspace 1 declares the two bands it composes from its own folder.
export type LibraryBodyWorkspace1Region = 'action' | 'body';
export interface LibraryBodyWorkspace1RegionConfig extends ResolvedConfig {
  workspaceId: string;
  openTitleLabel: string;
  gridSizing: GridSizing;
  titleScreen: TitleScreenConfig;
  parts: Record<'action' | 'body' | 'thumbnail' | 'titleHeading' | 'titleButton', ResolvedPart>;
}
export interface LibraryBodyWorkspace1RegionContext {
  config: LibraryBodyWorkspace1RegionConfig;
  grid: GridSnapshot | null;
  titles: readonly TitleScreenItem[];
  openTitle(titleId: string): void;
}
export interface LibraryBodyWorkspace1Screen {
  screenId: 'title';
  titleId: string;
}
export interface LibraryBodyWorkspace1ViewProps {
  navigation: WorkspaceScreenNavigation<LibraryBodyWorkspace1Screen>;
  titles: readonly TitleScreenItem[];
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
