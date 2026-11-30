import { Fragment, useState } from 'react';
import type {
  LibraryAppearanceChange,
  LibraryAppearanceData,
  Result,
} from '../../../../ShellHost.js';
import type { ResolvedPart } from '@logic/ConfigValidation.ts';
import LibraryNumberRow from '../../shared/components/LibraryNumberRow.tsx';
import LibraryButton from '../../shared/components/LibraryButton.tsx';
import LibraryAppearancePreview from '../../shared/components/LibraryAppearancePreview.tsx';
import { appearanceFields } from '../../shared/components/LibraryAppearanceSheet.tsx';
import {
  appearanceCssValue,
  appearanceVariable,
  resolveAppearanceValue,
} from '../../shared/components/LibraryAppearanceValues.ts';
import type { LibrarySettingsSectionDefinition } from '../LibraryBodyContract.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
if (import.meta.env) void import('../../shared/components/LibraryAppearanceEditor.css');

interface Props {
  kind: 'font' | 'color';
  data: LibraryAppearanceData;
  change(edit: LibraryAppearanceChange): Promise<Result>;
  frameColorPicker(): Promise<Result>;
  parts: Record<'gridButton' | 'gridValue', ResolvedPart>;
  height: number;
  gap: number;
}
export default function LibraryBodyWorkspace3Appearance({
  kind,
  data,
  change,
  frameColorPicker,
  parts,
  height,
  gap,
}: Props) {
  const [picked, setPicked] = useState(''),
    [error, setError] = useState(''),
    [draft, setDraft] = useState<Record<string, string | number | null>>({}),
    [busy, setBusy] = useState(false);
  const [beforePicker, setBeforePicker] = useState<{
    id: string;
    value: string | number | null | undefined;
  } | null>(null);
  const rows = data.roles.flatMap((role) =>
    Object.entries(role.defaults)
      .filter(([, initial]) => (kind === 'font') === (typeof initial === 'number'))
      .map(([field, fallback]) => {
        const id = `${role.id}.${field}`,
          initial = resolveAppearanceValue(data, id, fallback);
        return {
          id,
          role,
          field,
          fallback,
          initial,
          value: Object.hasOwn(draft, id) ? (draft[id] ?? fallback) : initial,
          label: field === 'size' ? role.label : `${role.label} · ${appearanceFields[field]}`,
        };
      }),
  );
  const selected = rows.find((row) => row.id === picked) ?? rows[0];
  if (!selected) return null;
  const blocked = Boolean(data.snapshot.error);
  const commit = async (edit: LibraryAppearanceChange) => {
    const result = await change(edit);
    setError(result.ok ? '' : result.error);
  };
  const stage = (id: string, value: string | number | null) => {
    const row = rows.find((entry) => entry.id === id);
    if (!row) return;
    const target = value === null ? row.fallback : value;
    setDraft((current) => {
      const next = { ...current };
      if (target === row.initial) delete next[id];
      else next[id] = value;
      return next;
    });
  };
  const frameOpenPicker = async (input: HTMLInputElement) => {
    // The input's default activation opens Chromium's popup asynchronously. Retry
    // only while this very swatch is still open, never across a dismissal.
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
    if (input.matches(':open')) setError(failure);
  };
  const cancelColor = () => {
    if (!beforePicker) return;
    setDraft((current) => {
      const next = { ...current };
      if (beforePicker.value === undefined) delete next[beforePicker.id];
      else next[beforePicker.id] = beforePicker.value;
      return next;
    });
    setBeforePicker(null);
  };
  const save = async () => {
    if (busy || blocked || !Object.keys(draft).length) return;
    setBusy(true);
    setError('');
    try {
      const result = await change({ values: draft });
      if (result.ok) {
        setDraft({});
        setBeforePicker(null);
      } else setError(result.error);
    } finally {
      setBusy(false);
    }
  };
  const previewVariables = Object.fromEntries(
    rows.map((row) => [appearanceVariable(row.id), appearanceCssValue(row.value)]),
  );
  const labelStyle = {
    display: 'grid',
    placeItems: 'center',
    textAlign: 'center',
    overflowWrap: 'anywhere',
    border: '1px solid',
    borderRadius: parts.gridButton.visual.geometry.radius,
  } as const;
  const alpha =
    typeof selected.value === 'string' && selected.value.length === 9
      ? parseInt(selected.value.slice(7), 16)
      : 255;
  const stageAlpha = (next: number) => {
    if (typeof selected.value !== 'string') return;
    setBeforePicker(null);
    stage(
      selected.id,
      selected.value.slice(0, 7) + (next === 255 ? '' : next.toString(16).padStart(2, '0')),
    );
  };
  const canDefault =
    Object.hasOwn(draft, selected.id) || Object.hasOwn(data.snapshot.values, selected.id);
  return (
    <div className="library-appearance-editor" data-editor={kind} style={{ gap }}>
      <div className="appearance-controls" style={{ gap }}>
        {rows.map((row, i) => {
          const color = typeof row.value === 'string' ? row.value : '';
          return (
            <Fragment key={row.id}>
              {rows[i - 1]?.role.area !== row.role.area && (
                <strong data-appearance-heading>{row.role.area.toUpperCase()}</strong>
              )}
              {typeof row.value === 'number' ? (
                <LibraryNumberRow
                  label={row.label}
                  value={`${row.value} px`}
                  minHeight={height}
                  labelStyle={labelStyle}
                  parts={parts}
                  decrease="Decrease"
                  increase="Increase"
                  atMin={row.value <= 10}
                  atMax={row.value >= row.role.maxSize}
                  disabled={blocked || busy}
                  valueFirst
                  current={row.id === selected.id}
                  onPreview={() => setPicked(row.id)}
                  onStep={(step) => void commit({ id: row.id, step })}
                />
              ) : (
                <div
                  className="appearance-color-row"
                  data-edit-key={row.id}
                  data-edit-row
                  data-current={row.id === selected.id}
                  onClick={() => setPicked(row.id)}
                  onFocus={() => setPicked(row.id)}
                  style={{ minHeight: height }}
                >
                  <span data-step-label style={labelStyle}>
                    {row.label}
                  </span>
                  <output aria-label={row.label} tabIndex={0}>
                    {color.toUpperCase()}
                  </output>
                  <label data-swatch title={`${row.label} color`}>
                    <span style={{ backgroundColor: color }} />
                    <input
                      type="color"
                      aria-label={`${row.label} color`}
                      value={color.slice(0, 7)}
                      disabled={blocked || busy}
                      onClick={(event) => {
                        setError('');
                        setBeforePicker({ id: row.id, value: draft[row.id] });
                        void frameOpenPicker(event.currentTarget);
                      }}
                      onChange={(event) =>
                        stage(row.id, event.currentTarget.value + color.slice(7))
                      }
                    />
                  </label>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      <div className="appearance-example">
        <LibraryAppearancePreview
          role={selected.role}
          field={selected.field}
          variables={previewVariables}
        />
        {typeof selected.value === 'string' && selected.id !== 'window.fill' && (
          <label className="appearance-opacity">
            Opacity{' '}
            <input
              type="range"
              min={0}
              max={255}
              value={alpha}
              disabled={blocked || busy}
              onChange={(e) => stageAlpha(e.target.valueAsNumber)}
            />{' '}
            <output>{Math.round((alpha * 100) / 255)}%</output>
          </label>
        )}
        {kind === 'color' && (
          <>
            {Object.keys(draft).length > 0 && <span data-appearance-pending>Unsaved changes</span>}
            {beforePicker?.id === selected.id && draft[selected.id] !== beforePicker.value && (
              <LibraryButton
                label="Cancel color edit"
                part={parts.gridButton}
                disabled={blocked || busy}
                onClick={cancelColor}
              />
            )}
            <LibraryButton
              label="Save"
              part={parts.gridButton}
              disabled={blocked || busy || !Object.keys(draft).length}
              onClick={() => void save()}
            />
          </>
        )}
        <LibraryButton
          label="Use default"
          part={parts.gridButton}
          disabled={blocked || busy || !canDefault}
          onClick={() => {
            if (kind === 'font') {
              void commit({ id: selected.id, value: null });
              return;
            }
            setBeforePicker(null);
            stage(selected.id, null);
          }}
        />
        {(data.snapshot.error || error) && <div role="alert">{data.snapshot.error || error}</div>}
      </div>
    </div>
  );
}
const partKeys = ['gridButton', 'gridValue'] as const;
export const settingSection: LibrarySettingsSectionDefinition = {
  componentId: 'appearance',
  partKeys,
  lazy: true,
  bind(kind, host) {
    if ((kind !== 'font' && kind !== 'color') || !hasParts(host, partKeys)) return null;
    return (ctx) =>
      ctx.appearance ? (
        <LibraryBodyWorkspace3Appearance
          kind={kind}
          data={ctx.appearance}
          change={ctx.changeAppearance}
          frameColorPicker={ctx.frameColorPicker}
          parts={host.parts}
          height={ctx.row.heightPx}
          gap={ctx.row.gapPx}
        />
      ) : (
        <span role="alert">Library appearance unavailable</span>
      );
  },
};
