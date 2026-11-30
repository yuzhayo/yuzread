import { useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import type {
  GridCommand,
  GridSizing,
  GridSnapshot,
  GridPorts,
} from '../../shared/components/ThumbnailGridContract.ts';
import type { LibraryBodyWorkspace1RegionConfig } from '../LibraryBodyContract.ts';

// One model per workspace lifetime. The density reference is captured once per Auto Fill activation.
export function createThumbnailGrid(
  sizing: GridSizing,
  guide: { width: number; height: number },
  borderWidth: number,
) {
  const { spacingPx: gap, maxColumns } = sizing;
  const ratio = guide.width / guide.height;
  let width = 0,
    height = 0,
    manualColumns = sizing.initialColumns,
    autoFill = false;
  let referenceWidth = 0,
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

export interface GridOwnerInput {
  gridState: Pick<GridPorts['gridState'], 'publish' | 'getSnapshot' | 'subscribe'>;
  registerGridCommand: GridPorts['gridCommand']['register'];
}
export function useThumbnailGrid(
  config: LibraryBodyWorkspace1RegionConfig,
  { gridState, registerGridCommand }: GridOwnerInput,
) {
  const probe = useRef<HTMLDivElement>(null);
  const grid = useSyncExternalStore(gridState.subscribe, gridState.getSnapshot);
  useLayoutEffect(() => {
    const element = probe.current;
    if (!element) return;
    const { thumbnail } = config.parts;
    const model = createThumbnailGrid(
      config.gridSizing,
      thumbnail.size,
      thumbnail.visual.geometry.borderWidth,
    );
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      model.resize(width, height);
      gridState.publish(model.getSnapshot());
    };
    const release = registerGridCommand((command) => {
      const accepted = model.command(command);
      if (accepted) gridState.publish(model.getSnapshot());
      return accepted;
    });
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    measure();
    return () => {
      observer.disconnect();
      release();
      gridState.publish(null);
    };
  }, [config, gridState, registerGridCommand]);
  return { probe, grid };
}
