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
  const { spacingPx: gap, maxColumns, maxRows } = sizing;
  const ratio = guide.width / guide.height;
  let width = 0,
    height = 0,
    manualColumns = 0,
    manualRows = 0,
    autoFill = false;
  let referenceWidth = 0,
    snapshot: GridSnapshot | null = null;
  const fitCount = (extent: number, cover: number, maximum: number) =>
    Math.max(1, Math.min(maximum, Math.floor((extent - gap) / (cover + gap) + 1e-9)));
  function calculate() {
    const innerWidth = width - 2 * gap,
      innerHeight = height - 2 * gap;
    const fittedWidth = (columns: number, rows: number) =>
      Math.min(
        (innerWidth - (columns - 1) * gap) / columns,
        ((innerHeight - (rows - 1) * gap) / rows) * ratio,
      );
    const seed = Math.min(
      (innerWidth * guide.width) / 100,
      ((innerHeight * guide.height) / 100) * ratio,
    );
    if (Math.min(innerWidth, innerHeight * ratio) <= 2 * borderWidth) return null;
    if (!manualColumns) {
      manualColumns = fitCount(width, seed, maxColumns);
      manualRows = fitCount(height, seed / ratio, maxRows);
    }
    if (autoFill && !referenceWidth) referenceWidth = fittedWidth(manualColumns, manualRows);
    if (autoFill && referenceWidth <= 0) {
      referenceWidth = 0;
      return null;
    }
    const columns = autoFill ? fitCount(width, referenceWidth, maxColumns) : manualColumns;
    const rows = autoFill ? fitCount(height, referenceWidth / ratio, maxRows) : manualRows;
    const coverWidth = fittedWidth(columns, rows);
    const coverHeight = coverWidth / ratio;
    if (Math.min(coverWidth, coverHeight) <= 2 * borderWidth) return null;
    return {
      ...sizing,
      width,
      height,
      columns,
      rows,
      coverWidth,
      coverHeight,
      manualColumns,
      manualRows,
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
        let columns = manualColumns,
          rows = manualRows;
        switch (command) {
          case 'addColumn':
            columns++;
            break;
          case 'removeColumn':
            columns--;
            break;
          case 'addRow':
            rows++;
            break;
          case 'removeRow':
            rows--;
            break;
        }
        if (columns < 1 || columns > maxColumns || rows < 1 || rows > maxRows) return false;
        manualColumns = columns;
        manualRows = rows;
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
