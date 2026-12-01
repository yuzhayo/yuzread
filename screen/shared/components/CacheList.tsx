import { useId, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ActionButton from './ActionButton.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import { errorText, finite, isObject } from '@logic/VisualConfig.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { CacheKind, Result } from '../../../ShellHost.js';
import { isCacheKind } from '@logic/CacheKinds.ts';

// CONFIG AND CONTRACT — one reusable body for both applications' actionable cache rows.
export interface CacheListRow {
  id: string;
  label: string;
  description: string;
  kind: CacheKind;
}
export interface CacheListConfig {
  rows: CacheListRow[];
  gapPx: number;
  rowHeightPx: number;
  infoPx: number;
  labels: {
    info: string;
    clear: string;
    cleared: string;
    error: string;
  };
}
const labelKeys = ['info', 'clear', 'cleared', 'error'] as const;
const configKeys = [
  'id',
  'componentId',
  'label',
  'expanded',
  'rows',
  'gapPx',
  'rowHeightPx',
  'infoPx',
  'labels',
];
export function isCacheListConfig(
  value: unknown,
  role: 'reader' | 'library',
): value is CacheListConfig {
  if (!isObject(value) || Object.keys(value).some((key) => !configKeys.some((n) => n === key)))
    return false;
  if (
    !Array.isArray(value.rows) ||
    value.rows.length === 0 ||
    !finite(value.gapPx, 0, 16) ||
    !finite(value.rowHeightPx, 18, 64) ||
    !finite(value.infoPx, 12, 48)
  )
    return false;
  const ids = new Set<string>(),
    kinds = new Set<string>();
  for (const row of value.rows) {
    if (
      !isObject(row) ||
      typeof row.id !== 'string' ||
      !/^[a-z][a-zA-Z0-9]{0,31}$/.test(row.id) ||
      ids.has(row.id) ||
      typeof row.label !== 'string' ||
      !row.label.trim() ||
      typeof row.description !== 'string' ||
      !row.description.trim() ||
      !isCacheKind(row.kind) ||
      !row.kind.startsWith(`${role}-`) ||
      kinds.has(row.kind)
    )
      return false;
    ids.add(row.id);
    kinds.add(row.kind);
  }
  const labels = value.labels;
  return (
    isObject(labels) &&
    labelKeys.every((key) => typeof labels[key] === 'string' && Boolean(labels[key].trim())) &&
    Object.keys(labels).every((key) => labelKeys.some((name) => name === key))
  );
}
export interface CacheListParts {
  row: ResolvedPart;
  name: ResolvedPart;
  info: ResolvedPart;
  clear: ResolvedPart;
}

// UI AND LOCAL EVENTS — each row owns only its own expanded and busy state.
export default function CacheList({
  config,
  parts,
  clear,
}: {
  config: CacheListConfig;
  parts: CacheListParts;
  clear(kind: CacheKind): Promise<Result>;
}) {
  const prefix = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<{ id: string; text: string; error: boolean } | null>(null);
  const remove = async (row: CacheListRow) => {
    if (busy !== null) return;
    setBusy(row.id);
    setStatus(null);
    try {
      const reply = await clear(row.kind);
      setStatus({
        id: row.id,
        text: reply.ok ? config.labels.cleared : reply.error,
        error: !reply.ok,
      });
    } catch (error) {
      setStatus({
        id: row.id,
        text: `${config.labels.error}: ${errorText(error)}`,
        error: true,
      });
    } finally {
      setBusy(null);
    }
  };
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'stretch',
        gap: `${config.gapPx}px`,
        width: '100%',
      }}
    >
      {config.rows.map((row) => {
        const descriptionId = `${prefix}-${row.id}`;
        return (
          <Box key={row.id} sx={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
            <Box
              sx={{
                ...configuredSx(parts.row),
                flexDirection: 'row',
                alignItems: 'center',
                gap: `${config.gapPx}px`,
                height: `${config.rowHeightPx}px`,
                width: '100%',
                containerType: 'size',
              }}
            >
              <Box
                sx={{
                  ...configuredSx(parts.name),
                  flex: '1 1 auto',
                  minWidth: 0,
                  overflow: 'hidden',
                  whiteSpace: 'nowrap',
                  textOverflow: 'ellipsis',
                }}
              >
                {row.label}
              </Box>
              <Box
                sx={{
                  flex: '0 0 auto',
                  width: `${config.infoPx}px`,
                  height: `${config.infoPx}px`,
                  containerType: 'size',
                }}
              >
                <ActionButton
                  config={{ visual: parts.info.visual }}
                  icon="info"
                  label={config.labels.info}
                  expanded={open === row.id}
                  controls={descriptionId}
                  onClick={() => setOpen(open === row.id ? null : row.id)}
                />
              </Box>
              <Button
                aria-label={`${config.labels.clear}: ${row.label}`}
                disableRipple
                disabled={busy !== null}
                onClick={() => void remove(row)}
                sx={{
                  ...configuredSx(parts.clear),
                  flex: '0 0 auto',
                  minWidth: 0,
                  textTransform: 'none',
                }}
              >
                {config.labels.clear}
              </Button>
            </Box>
            {open === row.id && (
              <Box
                id={descriptionId}
                role="note"
                sx={{
                  ...configuredSx(parts.name),
                  paddingTop: `${config.gapPx}px`,
                  whiteSpace: 'normal',
                }}
              >
                {row.description}
              </Box>
            )}
            {status?.id === row.id && (
              <Box
                role={status.error ? 'alert' : 'status'}
                sx={{
                  ...configuredSx(parts.name),
                  paddingTop: `${config.gapPx}px`,
                  whiteSpace: 'normal',
                }}
              >
                {status.text}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
}
