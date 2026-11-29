import { dialog } from 'electron';
import type { BrowserWindow } from 'electron';

export async function chooseLibraryFolder(window: BrowserWindow, current: string) {
  const selection = await dialog.showOpenDialog(window, {
    title: 'Choose Library folder',
    properties: ['openDirectory'],
    ...(current && { defaultPath: current }),
  });
  return selection.canceled ? null : (selection.filePaths[0] ?? null);
}
