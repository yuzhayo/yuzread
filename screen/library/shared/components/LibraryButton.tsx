import ButtonBase from '@mui/material/ButtonBase';
import type { Ref } from 'react';
import { configuredSx } from '@logic/Appearance.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';

// A Library view supplies the visible label, appearance and action when it places the button.
export default function LibraryButton({
  label,
  labelledBy,
  part,
  onClick,
  disabled = false,
  pressed,
  buttonRef,
  opensDialog,
}: {
  label: string;
  labelledBy?: string;
  part: ResolvedPart;
  onClick?(): void;
  disabled?: boolean;
  pressed?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  opensDialog?: boolean;
}) {
  return (
    <ButtonBase
      type="button"
      ref={buttonRef}
      aria-haspopup={opensDialog ? 'dialog' : undefined}
      aria-labelledby={labelledBy}
      disabled={disabled}
      aria-pressed={pressed}
      aria-hidden={disabled && !label ? true : undefined}
      onClick={onClick}
      sx={configuredSx(part, pressed ? 'active' : undefined)}
    >
      {label}
    </ButtonBase>
  );
}
