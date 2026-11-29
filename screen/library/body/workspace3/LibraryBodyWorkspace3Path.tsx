import { useState } from 'react';
import Box from '@mui/material/Box';
import { configuredSx } from '@logic/Appearance.ts';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import type { LibraryCollectionSettingsProps } from '../LibraryBodyContract.ts';

export default function LibraryBodyWorkspace3Path({
  collection,
  change,
  labels,
  parts,
}: LibraryCollectionSettingsProps) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const choose = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await change({ action: 'chooseFolder' });
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div
      style={{
        display: 'grid',
        width: '100%',
        gridTemplateColumns: 'minmax(0,1fr) minmax(82px,auto)',
        gap: 8,
        minHeight: 46,
      }}
    >
      <Box
        component="input"
        aria-label={labels.folder}
        readOnly
        value={collection?.folder ?? ''}
        title={collection?.folder}
        sx={{
          ...configuredSx(parts.gridValue),
          minWidth: 0,
          paddingInline: '8px',
          textAlign: 'left',
        }}
      />
      <LibraryButton
        part={parts.gridButton}
        label={labels.browse}
        disabled={busy || !collection}
        onClick={() => void choose()}
      />
      {error && (
        <span role="alert" style={{ gridColumn: '1 / -1' }}>
          {error}
        </span>
      )}
    </div>
  );
}
