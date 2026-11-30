import type { BrowserWindow } from 'electron';
import type { Result } from '../../ShellHost.js';
import attach = require('./LibraryColorPickerFrame.node');

// Only main supplies the owning Library HWND. No window identity crosses the sandbox.
export function frameLibraryColorPicker(window: BrowserWindow): Result {
  if (!window.isDestroyed() && attach(window.getNativeWindowHandle())) return { ok: true };
  return { ok: false, error: 'The open Library color picker could not be located.' };
}
