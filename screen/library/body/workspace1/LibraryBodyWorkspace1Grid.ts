import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type {
  GridCommand,
  GridSizing,
  GridSnapshot,
  GridPorts,
} from '../../shared/components/ThumbnailGridContract.ts';
import type { LibraryBodyWorkspace1RegionConfig } from '../LibraryBodyContract.ts';
import type { LibraryBodyPorts } from '../LibraryBodyContract.ts';
import type { LibraryThumbnailGridSettings } from '../../../../ShellHost.js';
import type { IssueReport } from '@logic/AreaDiscovery.ts';

// One model per workspace lifetime. The density reference is captured once per Auto Fill activation.
export function createThumbnailGrid(
  sizing: GridSizing,
  guide: { width: number; height: number },
  borderWidth: number,
  saved?: LibraryThumbnailGridSettings,
) {
  const { spacingPx: gap, maxColumns } = sizing;
  const ratio = guide.width / guide.height;
  let width = 0,
    height = 0,
    manualColumns = Math.max(1, Math.min(maxColumns, saved?.columns ?? sizing.initialColumns)),
    autoFill = saved?.autoFill ?? false;
  let referenceWidth = autoFill ? (saved?.referenceWidth ?? 0) : 0,
    snapshot: GridSnapshot | null = null;
  function calculate() {
    // Each column owns one cover and one gap; the remaining gap is the left inset.
    const rowWidth = width - gap;
    if (autoFill && !referenceWidth) {
      const manualWidth = rowWidth / manualColumns - gap;
      if (Math.min(manualWidth, manualWidth / ratio) <= 2 * borderWidth) return null;
      referenceWidth = manualWidth;
    }
    const columns = autoFill
      ? Math.max(1, Math.min(maxColumns, Math.round(rowWidth / (referenceWidth + gap))))
      : manualColumns;
    const coverWidth = rowWidth / columns - gap;
    const coverHeight = coverWidth / ratio;
    if (Math.min(coverWidth, coverHeight) <= 2 * borderWidth) return null;
    return {
      ...sizing,
      width,
      height,
      columns,
      coverWidth,
      coverHeight,
      autoFill,
    };
  }
  return {
    getSnapshot: () => snapshot,
    preferences: (): LibraryThumbnailGridSettings => ({
      columns: manualColumns,
      autoFill,
      referenceWidth,
    }),
    restore(preferences: LibraryThumbnailGridSettings) {
      manualColumns = Math.max(1, Math.min(maxColumns, preferences.columns));
      autoFill = preferences.autoFill;
      referenceWidth = autoFill ? preferences.referenceWidth : 0;
      snapshot = width > 0 && height > 0 ? calculate() : null;
    },
    resize(w: number, h: number) {
      if (
        !Number.isFinite(w) ||
        !Number.isFinite(h) ||
        w <= 0 ||
        h <= 0 ||
        (w === width && h === height)
      )
        return;
      width = w;
      height = h;
      snapshot = calculate();
    },
    command(command: GridCommand): boolean {
      if (command === 'toggleAuto') {
        autoFill = !autoFill;
        referenceWidth = autoFill ? (snapshot?.coverWidth ?? 0) : 0;
      } else {
        if (autoFill || !snapshot) return false;
        const columns = manualColumns + (command === 'addColumn' ? 1 : -1);
        if (columns < 1 || columns > maxColumns) return false;
        manualColumns = columns;
      }
      snapshot = calculate();
      return true;
    },
  };
}

export interface GridOwnerInput extends Pick<LibraryBodyPorts, 'libraryLayout' | 'saveLayout'> {
  gridState: Pick<GridPorts['gridState'], 'publish' | 'getSnapshot' | 'subscribe'>;
  registerGridCommand: GridPorts['gridCommand']['register'];
  report: IssueReport;
}
export function useThumbnailGrid(
  config: LibraryBodyWorkspace1RegionConfig,
  { gridState, registerGridCommand, libraryLayout, saveLayout, report }: GridOwnerInput,
) {
  const probe = useRef<HTMLDivElement>(null);
  const grid = useSyncExternalStore(gridState.subscribe, gridState.getSnapshot);
  useLayoutEffect(() => {
    const element = probe.current;
    if (!element) return;
    const { thumbnail } = config.parts;
    const saved = libraryLayout.getSnapshot().thumbnailGrid;
    let restored = saved !== undefined,
      edited = false;
    const model = createThumbnailGrid(
      config.gridSizing,
      thumbnail.size,
      thumbnail.visual.geometry.borderWidth,
      saved,
    );
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      model.resize(width, height);
      gridState.publish(model.getSnapshot());
    };
    const detachLayout = libraryLayout.subscribe(() => {
      const preferences = libraryLayout.getSnapshot().thumbnailGrid;
      if (restored || edited || !preferences) return;
      restored = true;
      model.restore(preferences);
      measure();
    });
    const release = registerGridCommand((command) => {
      const accepted = model.command(command);
      if (accepted) {
        edited = true;
        gridState.publish(model.getSnapshot());
        void saveLayout.request({ thumbnailGrid: model.preferences() }).then((result) => {
          if (!result.ok)
            report({
              code: 'LIBRARY_GRID_SAVE_FAILED',
              expected: 'writable Library thumbnail settings',
              actual: result.error,
            });
        });
      }
      return accepted;
    });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => {
      observer.disconnect();
      detachLayout();
      release();
      gridState.publish(null);
    };
  }, [config, gridState, registerGridCommand, libraryLayout, saveLayout, report]);
  return { probe, grid };
}
