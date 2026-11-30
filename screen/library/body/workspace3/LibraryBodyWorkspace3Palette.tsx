import { useState } from 'react';
import type {
  LibraryAppearanceChange,
  LibraryAppearanceData,
  Result,
} from '../../../../ShellHost.js';
import { hasParts, isNamedRecord } from '@logic/ConfigValidation.ts';
import { isObject } from '@logic/VisualConfig.ts';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import LibraryColorPicker from '../../shared/components/LibraryColorPicker.tsx';
import LibraryPalettePreview from '../../shared/components/LibraryPalettePreview.tsx';
import { resolveAppearanceValue } from '../../shared/components/LibraryAppearanceValues.ts';
import { generateLibraryPalette } from './LibraryBodyWorkspace3PaletteGenerate.ts';
import type { LibraryPaletteGeneration } from './LibraryBodyWorkspace3PaletteGenerate.ts';
import type { LibrarySettingsSectionDefinition } from '../LibraryBodyContract.ts';

const labelKeys = [
  'add',
  'generate',
  'save',
  'preview',
  'empty',
  'remove',
  'saved',
  'ready',
  'colors',
  'swatch',
  'swatchValue',
] as const;
type PaletteLabels = Record<(typeof labelKeys)[number], string>;
interface PaletteConfig {
  labels: PaletteLabels;
}
const isPaletteConfig = (value: unknown): value is PaletteConfig =>
  isObject(value) &&
  Object.keys(value).every((key) => key === 'labels') &&
  isNamedRecord(
    value.labels,
    labelKeys,
    (text: unknown): text is string => typeof text === 'string' && Boolean(text.trim()),
  );

function currentColorValues(data: LibraryAppearanceData): Record<string, string> {
  const values: Record<string, string> = {};
  for (const role of data.roles)
    for (const [field, initial] of Object.entries(role.defaults)) {
      if (typeof initial !== 'string') continue;
      const id = `${role.id}.${field}`,
        value = resolveAppearanceValue(data, id, initial);
      values[id] = typeof value === 'string' ? value : initial;
    }
  return values;
}

// UI AND LOCAL EVENTS — swatches, generated preview and Save belong to this card. The generator
// owns the color math; the appearance port owns validation and the single persisted batch.
export default function LibraryBodyWorkspace3Palette({
  labels,
  data,
  change,
  frameColorPicker,
  parts,
  gap,
}: {
  labels: PaletteLabels;
  data: LibraryAppearanceData;
  change(edit: LibraryAppearanceChange): Promise<Result>;
  frameColorPicker(): Promise<Result>;
  parts: Record<'gridButton', ResolvedPart>;
  gap: number;
}) {
  const [swatches, setSwatches] = useState<string[]>([]),
    [pendingColor, setPendingColor] = useState('#22c7b8'),
    [generated, setGenerated] = useState<(LibraryPaletteGeneration & { variation: number }) | null>(
      null,
    ),
    [message, setMessage] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const blocked = Boolean(data.snapshot.error),
    current = currentColorValues(data),
    preview = generated && !generated.errors.length ? generated.values : current;
  const replaceSwatches = (next: string[]) => {
    setSwatches(next);
    setGenerated(null);
    setMessage('');
    setError('');
  };
  const edit = (index: number, color: string) =>
    replaceSwatches(swatches.map((swatch, i) => (i === index ? color.toLowerCase() : swatch)));
  const remove = (index: number) => replaceSwatches(swatches.filter((_, i) => i !== index));
  const generate = () => {
    const variation = generated ? generated.variation + 1 : 0;
    const result = generateLibraryPalette(swatches, data.roles, variation);
    setGenerated({ ...result, variation });
    setError('');
    setMessage(result.errors.length ? '' : `${labels.ready} · ${variation + 1}`);
  };
  const save = async () => {
    if (busy || blocked || !generated || generated.errors.length) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await change({ values: generated.values });
      if (result.ok) setMessage(labels.saved);
      else setError(result.error);
    } finally {
      setBusy(false);
    }
  };
  const problems = [data.snapshot.error, error, generated?.errors.join(' ')].filter(Boolean);
  return (
    <div className="library-palette-editor" data-palette style={{ gap }}>
      <div className="palette-controls" style={{ gap }}>
        <div className="palette-add" data-palette-add>
          <LibraryColorPicker
            label={labels.swatch}
            value={pendingColor}
            disabled={busy}
            frameColorPicker={frameColorPicker}
            onChange={setPendingColor}
            onError={setError}
          />
          <LibraryButton
            label={labels.add}
            part={parts.gridButton}
            disabled={busy}
            onClick={() => replaceSwatches([...swatches, pendingColor])}
          />
        </div>
        <div className="palette-swatches" role="list" aria-label={labels.colors}>
          {swatches.map((color, index) => (
            <div className="palette-swatch" role="listitem" data-palette-swatch key={index}>
              <LibraryColorPicker
                label={`${labels.swatch} ${index + 1}`}
                value={color}
                disabled={busy}
                frameColorPicker={frameColorPicker}
                onChange={(value) => edit(index, value)}
                onError={setError}
              />
              <output aria-label={`${labels.swatch} ${index + 1} ${labels.swatchValue}`}>
                {color.toUpperCase()}
              </output>
              <button
                type="button"
                aria-label={`${labels.remove} ${index + 1}`}
                disabled={busy}
                onClick={() => remove(index)}
              >
                ×
              </button>
            </div>
          ))}
          {!swatches.length && <span data-palette-empty>{labels.empty}</span>}
        </div>
        <div className="palette-actions">
          <LibraryButton
            label={labels.generate}
            part={parts.gridButton}
            disabled={!swatches.length || busy}
            onClick={generate}
          />
          <LibraryButton
            label={labels.save}
            part={parts.gridButton}
            disabled={!generated || generated.errors.length > 0 || busy || blocked}
            onClick={() => void save()}
          />
        </div>
        {message && (
          <div role="status" data-palette-status>
            {message}
          </div>
        )}
        {problems.length > 0 && <div role="alert">{problems.join(' ')}</div>}
      </div>
      <div className="palette-preview-column">
        <strong>{labels.preview}</strong>
        <LibraryPalettePreview values={preview} />
      </div>
    </div>
  );
}
const partKeys = ['gridButton'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'palette',
  partKeys,
  lazy: true,
  bind(options, host) {
    if (!isPaletteConfig(options) || !hasParts(host, partKeys)) return null;
    return (ctx) =>
      ctx.appearance ? (
        <LibraryBodyWorkspace3Palette
          labels={options.labels}
          data={ctx.appearance}
          change={ctx.changeAppearance}
          frameColorPicker={ctx.frameColorPicker}
          parts={host.parts}
          gap={ctx.row.gapPx}
        />
      ) : (
        <span role="alert">Library appearance unavailable</span>
      );
  },
};
