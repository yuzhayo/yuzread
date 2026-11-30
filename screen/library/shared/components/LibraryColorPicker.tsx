import type { Result } from '../../../../ShellHost.js';

interface Props {
  label: string;
  value: string;
  disabled: boolean;
  frameColorPicker(): Promise<Result>;
  onChange(value: string): void;
  onError(message: string): void;
  onOpen?(): void;
}

export default function LibraryColorPicker({
  label,
  value,
  disabled,
  frameColorPicker,
  onChange,
  onError,
  onOpen,
}: Props) {
  async function open(input: HTMLInputElement) {
    onError('');
    onOpen?.();
    // Default input activation opens the original popup. Attach its grip only while it is open.
    let failure = '';
    try {
      for (let attempt = 0; attempt < 6; attempt++) {
        await new Promise<void>((done) => requestAnimationFrame(() => done()));
        if (!input.isConnected || !input.matches(':open')) return;
        const result = await frameColorPicker();
        if (result.ok) return;
        failure = result.error;
      }
    } catch {
      failure = 'Cannot attach the color picker drag handle.';
    }
    if (input.isConnected && input.matches(':open')) onError(failure);
  }

  return (
    <label className="library-color-picker" data-swatch title={label}>
      <span style={{ backgroundColor: value }} />
      <input
        type="color"
        aria-label={label}
        value={value.slice(0, 7)}
        disabled={disabled}
        onClick={(event) => void open(event.currentTarget)}
        onChange={(event) => onChange(event.currentTarget.value + value.slice(7))}
      />
    </label>
  );
}
