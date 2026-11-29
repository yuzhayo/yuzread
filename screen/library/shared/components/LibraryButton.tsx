import ButtonBase from '@mui/material/ButtonBase';
import { configuredSx } from '@logic/Appearance.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';

// A Library view supplies the visible label, appearance and action when it places the button.
export default function LibraryButton({
  label,
  part,
  onClick,
  disabled = false,
}: {
  label: string;
  part: ResolvedPart;
  onClick(): void;
  disabled?: boolean;
}) {
  return (
    <ButtonBase type="button" disabled={disabled} onClick={onClick} sx={configuredSx(part)}>
      {label}
    </ButtonBase>
  );
}
