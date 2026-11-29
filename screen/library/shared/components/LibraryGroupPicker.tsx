import { useId, useLayoutEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import { appearance } from '@logic/Appearance.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import type { LibraryCollection, Result } from '../../../../ShellHost.js';
import LibraryButton from './LibraryButton.tsx';

type Choice =
  | { mode: 'filter'; current: string | null; all: string; choose(id: string | null): void }
  | {
      mode: 'membership';
      included: readonly string[];
      set(id: string, included: boolean): Promise<Result>;
    };
export default function LibraryGroupPicker({
  label,
  groups,
  choice,
  part,
  empty,
  closeLabel,
}: {
  label: string;
  groups: LibraryCollection['groups'];
  choice: Choice;
  part: ResolvedPart;
  empty: string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const ref = useRef<HTMLDialogElement>(null),
    opener = useRef<HTMLButtonElement>(null),
    heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);
  const dismiss = () => {
    ref.current?.close();
    setOpen(false);
    opener.current?.focus({ preventScroll: true });
  };
  const choose = (id: string | null) => {
    if (choice.mode === 'filter') {
      choice.choose(id);
      dismiss();
    }
  };
  const toggle = async (id: string, included: boolean) => {
    if (choice.mode !== 'membership') return;
    setBusy(true);
    setError('');
    try {
      const result = await choice.set(id, included);
      if (!result.ok) setError(result.error);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <LibraryButton
        label={label}
        buttonRef={opener}
        opensDialog
        part={part}
        onClick={() => {
          setError('');
          setOpen(true);
        }}
      />
      {open && (
        <Box
          component="dialog"
          ref={ref}
          aria-labelledby={heading}
          onCancel={(event) => {
            event.preventDefault();
            dismiss();
          }}
          sx={{
            ...appearance(part.visual),
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'stretch',
            justifyContent: 'flex-start',
            gap: '8px',
            padding: '16px',
            width: 'min(340px,90vw)',
            maxHeight: '80vh',
            overflowY: 'auto',
            margin: 'auto',
            boxShadow: '0 8px 28px #0008',
            '& > *': { flexShrink: 0 },
            '& > button, & > label': { minHeight: '34px', overflowWrap: 'anywhere' },
            '& > label': { display: 'flex', alignItems: 'center', gap: '6px' },
            '&::backdrop': { background: 'rgba(0,0,0,.45)' },
          }}
        >
          <strong id={heading}>{label}</strong>
          {choice.mode === 'filter' && (
            <LibraryButton
              label={choice.all}
              part={part}
              pressed={choice.current === null}
              onClick={() => choose(null)}
            />
          )}
          {!groups.length && <span>{empty}</span>}
          {groups.map((group) =>
            choice.mode === 'filter' ? (
              <LibraryButton
                key={group.id}
                part={part}
                label={group.name}
                pressed={choice.current === group.id}
                onClick={() => choose(group.id)}
              />
            ) : (
              <label key={group.id} style={{ textAlign: 'left', overflowWrap: 'anywhere' }}>
                <input
                  type="checkbox"
                  checked={choice.included.includes(group.id)}
                  disabled={busy}
                  onChange={(e) => void toggle(group.id, e.target.checked)}
                />{' '}
                {group.name}
              </label>
            ),
          )}
          {error && <span role="alert">{error}</span>}
          <LibraryButton part={part} label={closeLabel} onClick={dismiss} />
        </Box>
      )}
    </>
  );
}
