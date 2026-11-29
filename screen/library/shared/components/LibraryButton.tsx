import ButtonBase from '@mui/material/ButtonBase';
import { configuredSx } from '@logic/Appearance.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';

// A Library view supplies the visible label, appearance and action when it places the button.
export default function LibraryButton({
  label,
  part,
  onClick,
  disabled = false,
  pressed,
}: {
  label: string;
  part: ResolvedPart;
  onClick?(): void;
  disabled?: boolean;
  pressed?: boolean;
}) {
  return (
    <ButtonBase
      type="button"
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
