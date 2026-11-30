import { useEffect, useRef, useState } from 'react';
import type { LibraryCollectionPorts } from '@logic/LibraryCollectionPorts.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import { errorText } from '@logic/VisualConfig.ts';
import LibraryButton from './LibraryButton.tsx';

// The setup prompt and Settings use the same picker, pending state and error handling.
export default function LibraryChooseFolderButton({
  label,
  part,
  change,
  disabled = false,
  focusOnReady = false,
}: {
  label: string;
  part: ResolvedPart;
  change: LibraryCollectionPorts['changeCollection']['request'];
  disabled?: boolean;
  focusOnReady?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusOnReady && !disabled && !busy) button.current?.focus();
  }, [focusOnReady, disabled, busy]);
  async function choose() {
    setBusy(true);
    setError('');
    try {
      const result = await change({ action: 'chooseFolder' });
      if (!result.ok) setError(result.error);
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <LibraryButton
        buttonRef={button}
        part={part}
        label={label}
        disabled={disabled || busy}
        onClick={() => void choose()}
      />
      {error && (
        <span role="alert" style={{ gridColumn: '1 / -1' }}>
          {error}
        </span>
      )}
    </>
  );
}
