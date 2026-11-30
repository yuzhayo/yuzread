import { useState } from 'react';
import Box from '@mui/material/Box';
import DeleteOutline from '@mui/icons-material/DeleteOutlineOutlined';
import { configuredSx } from '@logic/Appearance.ts';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import type {
  LibraryCollectionSettingsProps,
  LibrarySettingsSectionDefinition,
} from '../LibraryBodyContract.ts';
import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
import { isObject, finite } from '@logic/VisualConfig.ts';
const groupLabels = ['add', 'remove', 'name', 'save', 'cancel', 'empty'] as const;
type GroupLabels = Record<(typeof groupLabels)[number], string>;
import type { LibraryCollectionCommand } from '../../../../ShellHost.js';

export default function LibraryBodyWorkspace3Groups({
  collection,
  change,
  labels,
  parts,
  buttonWidthPx,
  gapPx,
}: LibraryCollectionSettingsProps<GroupLabels> & { buttonWidthPx: number; gapPx: number }) {
  const [mode, setMode] = useState<'add' | 'remove' | null>(null),
    [draft, setDraft] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const finish = () => {
    setMode(null);
    setDraft('');
    setError('');
  };
  const submit = async (command: LibraryCollectionCommand) => {
    if (busy) return;
    setError('');
    setBusy(true);
    try {
      const result = await change(command);
      if (!result.ok) setError(result.error);
      else if (command.action === 'addGroup') finish();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      style={{
        display: 'grid',
        width: '100%',
        gridTemplateColumns: 'minmax(66px,1fr) minmax(0,3fr)',
        gap: gapPx,
        alignItems: 'start',
      }}
    >
      <div style={{ display: 'grid', gap: gapPx, gridAutoRows: 'minmax(40px,auto)' }}>
        <LibraryButton
          part={parts.gridButton}
          label={labels.add}
          disabled={!collection || busy}
          onClick={() => {
            finish();
            setMode('add');
          }}
        />
        <LibraryButton
          part={parts.gridButton}
          label={labels.remove}
          disabled={!collection || busy}
          pressed={mode === 'remove'}
          onClick={() => {
            finish();
            if (mode !== 'remove') setMode('remove');
          }}
        />
      </div>
      <div style={{ minWidth: 0 }}>
        {mode === 'add' && (
          <form
            style={{ display: 'flex', flexWrap: 'wrap', gap: gapPx, marginBottom: gapPx }}
            onSubmit={(e) => {
              e.preventDefault();
              void submit({ action: 'addGroup', name: draft });
            }}
          >
            <Box
              component="input"
              autoFocus
              aria-label={labels.name}
              maxLength={256}
              value={draft}
              disabled={busy}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') finish();
              }}
              sx={{
                ...configuredSx(parts.gridValue),
                minHeight: '36px',
                flex: '1 1 120px',
                minWidth: 0,
                paddingInline: '6px',
              }}
            />
            <div
              style={{
                display: 'grid',
                width: 2 * buttonWidthPx + gapPx,
                maxWidth: '100%',
                gridTemplateColumns: 'repeat(2,minmax(0,1fr))',
                gap: gapPx,
                minHeight: 36,
              }}
            >
              <Box
                component="button"
                type="submit"
                disabled={busy}
                sx={configuredSx(parts.gridButton)}
              >
                {labels.save}
              </Box>
              <LibraryButton
                label={labels.cancel}
                part={parts.gridButton}
                disabled={busy}
                onClick={finish}
              />
            </div>
          </form>
        )}
        {error && <div role="alert">{error}</div>}
        <table
          aria-label={labels.name}
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            textAlign: 'left',
            tableLayout: 'fixed',
          }}
        >
          <thead>
            <tr>
              <th scope="col">{labels.name}</th>
              {mode === 'remove' && (
                <th scope="col" style={{ width: 64 }}>
                  {labels.remove}
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {collection?.groups.map((g) => (
              <tr key={g.id}>
                <td style={{ overflowWrap: 'anywhere', height: 36 }}>{g.name}</td>
                {mode === 'remove' && (
                  <td>
                    <Box
                      component="button"
                      type="button"
                      aria-label={`${labels.remove} ${g.name}`}
                      disabled={busy}
                      onClick={() => void submit({ action: 'removeGroup', groupId: g.id })}
                      sx={{ ...configuredSx(parts.gridButton), minHeight: '32px', width: '100%' }}
                    >
                      <DeleteOutline fontSize="small" />
                    </Box>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!collection?.groups.length && <span data-empty-message>{labels.empty}</span>}
      </div>
    </div>
  );
}
const partKeys = ['gridButton', 'gridValue'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'groups',
  partKeys,
  bind(options, host) {
    if (!hasParts(host, partKeys) || !isObject(options) || Object.keys(options).length !== 2)
      return null;
    const { labels, buttonWidthPx } = options;
    if (
      !finite(buttonWidthPx, 48, 240) ||
      !isNamedRecord(
        labels,
        groupLabels,
        (v: unknown): v is string => typeof v === 'string' && !!v.trim(),
      )
    )
      return null;
    return (ctx) => (
      <LibraryBodyWorkspace3Groups
        collection={ctx.collection}
        change={ctx.changeCollection}
        labels={labels}
        parts={host.parts}
        buttonWidthPx={buttonWidthPx}
        gapPx={ctx.row.gapPx}
      />
    );
  },
};
