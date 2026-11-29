import type { ReactNode } from 'react';
import type { TitleScreenConfig } from '@ui/screen/TitleScreen.tsx';
import type { WorkspaceScreenNavigation } from '@ui/WorkspaceFrame.tsx';
import { createLayoutModePort } from '@logic/AreaLayoutState.ts';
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
});
export type LibraryBodyPorts = ReturnType<typeof createLibraryBodyPorts>;

// CONFIG AND CONTRACT — Workspace 1 declares the two bands it composes from its own folder.
export type LibraryBodyWorkspace1Region = 'action' | 'body';
export interface LibraryBodyWorkspace1RegionConfig extends ResolvedConfig {
  workspaceId: string;
  openTitleLabel: string;
  titleScreen: TitleScreenConfig;
  parts: Record<'action' | 'body' | 'thumbnail' | 'titleHeading' | 'titleButton', ResolvedPart>;
}
export interface LibraryBodyWorkspace1RegionContext {
  config: LibraryBodyWorkspace1RegionConfig;
  openTitle(): void;
}
export interface LibraryBodyWorkspace1ViewProps {
  navigation: WorkspaceScreenNavigation;
  titleScreen: TitleScreenConfig;
  parts: Pick<
    LibraryBodyWorkspace1RegionConfig['parts'],
    'thumbnail' | 'titleHeading' | 'titleButton'
  >;
  renderBrowse(openTitle: () => void): ReactNode;
}
export interface LibraryBodyWorkspace1RegionDefinition {
  region: LibraryBodyWorkspace1Region;
  render(context: LibraryBodyWorkspace1RegionContext): ReactNode;
}
