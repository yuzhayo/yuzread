import { Fragment, useCallback, useRef, useState } from 'react';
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
import LibraryBodyWorkspace3AppearancePickerScreen from './LibraryBodyWorkspace3AppearancePickerScreen.tsx';
if (import.meta.env) void import('../../shared/components/LibraryAppearanceEditor.css');

interface Props {
  kind: 'font' | 'color';
  data: LibraryAppearanceData;
  change(edit: LibraryAppearanceChange): Promise<Result>;
  parts: Record<'gridButton' | 'gridValue', ResolvedPart>;
  height: number;
  gap: number;
}
export default function LibraryBodyWorkspace3Appearance({
  kind,
  data,
  change,
  parts,
  height,
  gap,
}: Props) {
  const [picked, setPicked] = useState(''),
    [error, setError] = useState(''),
    [draft, setDraft] = useState<Record<string, string | number | null>>({}),
    [busy, setBusy] = useState(false);
  const [picker, setPicker] = useState<{
    id: string;
    anchor: HTMLButtonElement;
    rgb: string;
  } | null>(null);
  const nativePicker = useRef<HTMLInputElement>(null);
  const openPicker = useCallback(() => {
    const input = nativePicker.current;
    if (!input || !navigator.userActivation.isActive) return;
    input.focus({ preventScroll: true });
    input.showPicker();
  }, []);
  const rows = data.roles.flatMap((role) =>
    Object.entries(role.defaults)
      .filter(([, initial]) => (kind === 'font') === (typeof initial === 'number'))
      .map(([field, fallback]) => {
        const id = `${role.id}.${field}`,
          initial = resolveAppearanceValue(data, id, fallback);
        const staged = Object.hasOwn(draft, id) ? (draft[id] ?? fallback) : initial;
        return {
          id,
          role,
          field,
          fallback,
          initial,
          staged,
          value:
            picker?.id === id && typeof staged === 'string' ? picker.rgb + staged.slice(7) : staged,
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
  const save = async () => {
    if (busy || blocked || !Object.keys(draft).length) return;
    setBusy(true);
    setError('');
    try {
      const result = await change({ values: draft });
      if (result.ok) setDraft({});
      else setError(result.error);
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
                  <button
                    type="button"
                    data-swatch
                    title={`${row.label} color`}
                    aria-label={`${row.label} color`}
                    aria-haspopup="dialog"
                    disabled={blocked || busy}
                    onClick={(event) =>
                      setPicker({ id: row.id, anchor: event.currentTarget, rgb: color.slice(0, 7) })
                    }
                  >
                    <span style={{ backgroundColor: color }} />
                  </button>
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
      {picker && selected.id === picker.id && !blocked && !busy && (
        <LibraryBodyWorkspace3AppearancePickerScreen
          key={picker.id}
          anchor={picker.anchor}
          label={selected.label}
          openPicker={openPicker}
          dismiss={(accept) => {
            if (accept && selected.staged !== selected.value) stage(selected.id, selected.value);
            setPicker(null);
          }}
        >
          <input
            ref={nativePicker}
            type="color"
            aria-label={`${selected.label} value`}
            value={picker.rgb}
            onChange={(event) => {
              const rgb = event.currentTarget.value;
              setPicker((current) => current && { ...current, rgb });
            }}
          />
        </LibraryBodyWorkspace3AppearancePickerScreen>
      )}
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
          onClick={() =>
            kind === 'color'
              ? stage(selected.id, null)
              : void commit({ id: selected.id, value: null })
          }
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
          parts={host.parts}
          height={ctx.row.heightPx}
          gap={ctx.row.gapPx}
        />
      ) : (
        <span role="alert">Library appearance unavailable</span>
      );
  },
};
