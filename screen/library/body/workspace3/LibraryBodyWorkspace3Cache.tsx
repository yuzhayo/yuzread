import { useId, useState } from 'react';
import Box from '@mui/material/Box';
import ActionButton from '@ui/ActionButton.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import { libraryLabelStyle } from '../../shared/components/LibraryNumberRow.tsx';
import { errorText, finite, isColor, isObject } from '@logic/VisualConfig.ts';
import { isCacheLabels, isCacheRows } from '@logic/CacheKinds.ts';
import type { CacheLabels, CacheRow } from '@logic/CacheKinds.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { CacheKind, Result } from '../../../../ShellHost.js';
import type { LibrarySettingsSectionDefinition } from '../LibraryBodyContract.ts';

// CONFIG AND CONTRACT — the same label outline, labels and rows GRID THUMBNAIL uses.
const optionKeys = ['labelOutline', 'rows', 'labels'] as const;
interface CacheOptions {
  labelOutline?: { color: string; widthPx: number };
  rows: CacheRow[];
  labels: CacheLabels;
}
const isCacheOptions = (value: unknown): value is CacheOptions =>
  isObject(value) &&
  Object.keys(value).every((key) => optionKeys.some((name) => name === key)) &&
  (value.labelOutline === undefined ||
    (isObject(value.labelOutline) &&
      isColor(value.labelOutline.color) &&
      finite(value.labelOutline.widthPx, 0, 4))) &&
  isCacheRows(value.rows, 'library') &&
  isCacheLabels(value.labels);

// STATE AND COORDINATION — each row owns only its own expanded and busy state.
function LibraryBodyWorkspace3Cache({
  options,
  part,
  row,
  clear,
}: {
  options: CacheOptions;
  part: ResolvedPart;
  row: { heightPx: number; gapPx: number };
  clear(kind: CacheKind): Promise<Result>;
}) {
  const prefix = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<{ id: string; text: string; error: boolean } | null>(null);
  const { labelOutline, labels } = options;
  const { heightPx, gapPx } = row;
  const radius = part.visual.geometry.radius;
  const labelStyle = libraryLabelStyle(labelOutline, radius);
  const noteStyle = {
    ...libraryLabelStyle(labelOutline, radius),
    placeItems: 'start',
    textAlign: 'left' as const,
    padding: `${gapPx}px`,
  };
  const remove = async (cacheRow: CacheRow) => {
    if (busy !== null) return;
    setBusy(cacheRow.id);
    setStatus(null);
    try {
      const reply = await clear(cacheRow.kind);
      setStatus({
        id: cacheRow.id,
        text: reply.ok ? labels.cleared : reply.error,
        error: !reply.ok,
      });
    } catch (error) {
      setStatus({ id: cacheRow.id, text: `${labels.error}: ${errorText(error)}`, error: true });
    } finally {
      setBusy(null);
    }
  };

  // UI AND LOCAL EVENTS — the Settings workspace row: two label columns, info, then Delete.
  return (
    <div style={{ display: 'grid', gap: gapPx, width: '100%' }}>
      {options.rows.map((cacheRow) => {
        const descriptionId = `${prefix}-${cacheRow.id}`;
        return (
          <div key={cacheRow.id} style={{ display: 'grid', gap: gapPx, minWidth: 0 }}>
            <div
              role="group"
              aria-label={cacheRow.label}
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                gridAutoRows: '1fr',
                gap: gapPx,
                minHeight: heightPx,
              }}
            >
              <span style={{ ...labelStyle, gridColumn: 'span 2' }}>{cacheRow.label}</span>
              <div style={{ containerType: 'size' }}>
                <ActionButton
                  config={part}
                  icon="info"
                  label={`${labels.info}: ${cacheRow.label}`}
                  expanded={open === cacheRow.id}
                  controls={descriptionId}
                  onClick={() => setOpen(open === cacheRow.id ? null : cacheRow.id)}
                />
              </div>
              <LibraryButton
                part={part}
                label={labels.clear}
                onClick={() => void remove(cacheRow)}
                disabled={busy !== null}
              />
            </div>
            {open === cacheRow.id && (
              <Box id={descriptionId} role="note" sx={noteStyle}>
                {cacheRow.description}
              </Box>
            )}
            {status?.id === cacheRow.id && (
              <Box role={status.error ? 'alert' : 'status'} sx={noteStyle}>
                {status.text}
              </Box>
            )}
          </div>
        );
      })}
    </div>
  );
}
const partKeys = ['gridButton'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'cache',
  partKeys,
  bind(options, host) {
    if (!isCacheOptions(options) || !hasParts(host, partKeys)) return null;
    return (context) => (
      <LibraryBodyWorkspace3Cache
        options={options}
        part={host.parts.gridButton}
        row={context.row}
        clear={context.clearCache}
      />
    );
  },
};
