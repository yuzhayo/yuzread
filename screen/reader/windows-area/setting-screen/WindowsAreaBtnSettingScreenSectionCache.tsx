import { useId, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import ActionButton from '@ui/ActionButton.tsx';
import SettingScreenSectionCard from '@ui/SettingScreenSectionCard.tsx';
import ConfiguredRow from '@ui/ConfiguredRow.tsx';
import { configuredSx } from '@logic/Appearance.ts';
import { errorText, finite } from '@logic/VisualConfig.ts';
import { isCacheLabels, isCacheRows } from '@logic/CacheKinds.ts';
import type { CacheLabels, CacheRow } from '@logic/CacheKinds.ts';
import type { ConfigReport } from '@logic/AreaDiscovery.ts';
import type { ResolvedConfig, ResolvedPart } from '@logic/ConfigValidation.ts';
import type { CacheKind, Result } from '../../../../ShellHost.js';
import type { SettingScreenSectionCardParts } from '@ui/SettingScreenSectionCard.tsx';

// CONFIG AND CONTRACT — JSON owns the card, row order, gap, height, rows and labels.
const parts = ['name', 'info', 'clear'] as const;
type CachePart = (typeof parts)[number];
const sectionKeys = [
  'id',
  'componentId',
  'label',
  'expanded',
  'order',
  'gap',
  'rowHeight',
  'rows',
  'labels',
];
interface ReaderCacheSection {
  id: string;
  componentId: string;
  label: string;
  expanded: boolean;
  order: CachePart[];
  gap: number;
  rowHeight: number;
  rows: CacheRow[];
  labels: CacheLabels;
  [key: string]: unknown;
}
interface ReaderCacheContext {
  owner: ResolvedConfig;
  cardParts: SettingScreenSectionCardParts;
  cacheParts: Record<CachePart, ResolvedPart>;
  clearCache(kind: CacheKind): Promise<Result>;
}
function accepts(section: ReaderCacheSection): section is ReaderCacheSection {
  return (
    Array.isArray(section.order) &&
    section.order.length === parts.length &&
    new Set(section.order).size === parts.length &&
    section.order.every((name) => parts.includes(name)) &&
    finite(section.gap, 0, 20) &&
    finite(section.rowHeight, 28, 80) &&
    isCacheRows(section.rows, 'reader') &&
    isCacheLabels(section.labels) &&
    Object.keys(section).every((key) => sectionKeys.includes(key))
  );
}
const validate = (section: ReaderCacheSection, report: ConfigReport): boolean => {
  if (accepts(section)) return true;
  report('sections', 'configured Reader cache rows, order, metrics and labels', section);
  return false;
};

// STATE AND COORDINATION — each row owns only its own expanded and busy state.
function WindowsAreaSettingScreenCache({
  section,
  context,
}: {
  section: ReaderCacheSection;
  context: ReaderCacheContext;
}) {
  const prefix = useId();
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [status, setStatus] = useState<{ id: string; text: string; error: boolean } | null>(null);
  const remove = async (row: CacheRow) => {
    if (busy !== null) return;
    setBusy(row.id);
    setStatus(null);
    try {
      const reply = await context.clearCache(row.kind);
      setStatus({
        id: row.id,
        text: reply.ok ? section.labels.cleared : reply.error,
        error: !reply.ok,
      });
    } catch (error) {
      setStatus({
        id: row.id,
        text: `${section.labels.error}: ${errorText(error)}`,
        error: true,
      });
    } finally {
      setBusy(null);
    }
  };

  // UI AND LOCAL EVENTS — one ConfiguredRow per cache, then its revealed note or status.
  return (
    <SettingScreenSectionCard config={section} parts={context.cardParts}>
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'stretch',
          gap: `${section.gap}px`,
          width: '100%',
        }}
      >
        {section.rows.map((row) => {
          const descriptionId = `${prefix}-${row.id}`;
          return (
            <Box
              key={row.id}
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: `${section.gap}px`,
                minWidth: 0,
              }}
            >
              <Box sx={{ width: '100%', height: `${section.rowHeight}px`, flexShrink: 0 }}>
                <ConfiguredRow
                  config={{
                    ...context.owner,
                    id: `${section.id}-${row.id}`,
                    label: row.label,
                    order: section.order,
                    gap: section.gap,
                    parts: context.cacheParts,
                  }}
                  renderPart={(name, part) => {
                    if (name === 'name')
                      return (
                        <Box
                          className="fill"
                          sx={{
                            ...configuredSx(part),
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {row.label}
                        </Box>
                      );
                    if (name === 'info')
                      return (
                        <ActionButton
                          config={part}
                          icon="info"
                          label={`${section.labels.info}: ${row.label}`}
                          expanded={open === row.id}
                          controls={descriptionId}
                          onClick={() => setOpen(open === row.id ? null : row.id)}
                        />
                      );
                    return (
                      <Button
                        className="fill"
                        aria-label={`${section.labels.clear}: ${row.label}`}
                        disableRipple
                        disabled={busy !== null}
                        onClick={() => void remove(row)}
                        sx={{ ...configuredSx(part), minWidth: 0, textTransform: 'none' }}
                      >
                        {section.labels.clear}
                      </Button>
                    );
                  }}
                />
              </Box>
              {open === row.id && (
                <Box
                  id={descriptionId}
                  role="note"
                  sx={{
                    ...configuredSx(context.cacheParts.name),
                    minWidth: 0,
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
                    ...configuredSx(context.cacheParts.name),
                    minWidth: 0,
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
    </SettingScreenSectionCard>
  );
}

export const settingSection = {
  componentId: 'reader.cache',
  validate,
  render: (section: ReaderCacheSection, context: ReaderCacheContext) =>
    accepts(section) ? <WindowsAreaSettingScreenCache section={section} context={context} /> : null,
};
