import { isRecord } from '../WindowConfig.cjs';

// Resolve Downloader-owned spacing references before shared screen validation.
function resolveLayoutValue(value: unknown, gap: unknown): unknown {
  if (value === '$layoutGapPx') {
    if (typeof gap !== 'number' || !Number.isInteger(gap) || gap < 1 || gap > 16)
      throw new Error('Downloader layoutGapPx must be a whole number from 1 to 16');
    return gap;
  }
  if (Array.isArray(value)) return value.map((item: unknown) => resolveLayoutValue(item, gap));
  if (!isRecord(value)) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, resolveLayoutValue(item, gap)]),
  );
}

export function resolveDownloaderScreenLayout(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const { layoutGapPx, ...screen } = config;
  return { ...screen, areas: resolveLayoutValue(config.areas, layoutGapPx) };
}
