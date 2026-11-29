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
import type { LibrarySettingsSectionDefinition } from '../LibraryBodyContract.ts';
import { hasParts } from '@logic/ConfigValidation.ts';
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
    [error, setError] = useState('');
  const rows = data.roles.flatMap((role) =>
    Object.entries(role.defaults)
      .filter(([, initial]) => (kind === 'font') === (typeof initial === 'number'))
      .map(([field, initial]) => {
        const id = `${role.id}.${field}`;
        return {
          id,
          role,
          field,
          value: data.snapshot.values[id] ?? initial,
          label: field === 'size' ? role.label : `${role.label} · ${appearanceFields[field]}`,
        };
      }),
  );
  const selected = rows.find((row) => row.id === picked) ?? rows[0];
  if (!selected) return null;
  const blocked = Boolean(data.snapshot.error);
  const update = async (edit: LibraryAppearanceChange) => {
    const result = await change(edit);
    setError(result.ok ? '' : result.error);
  };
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
  return (
    <div className="library-appearance-editor" data-editor={kind} style={{ gap }}>
      <div className="appearance-controls" style={{ gap }}>
        {rows.map((row, i) => (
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
                disabled={blocked}
                valueFirst
                current={row.id === selected.id}
                onPreview={() => setPicked(row.id)}
                onStep={(step) => void update({ id: row.id, step })}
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
                  {row.value.toUpperCase()}
                </output>
                <label data-swatch title={`${row.label} color`}>
                  <span style={{ backgroundColor: row.value }} />
                  <input
                    type="color"
                    aria-label={`${row.label} color`}
                    value={row.value.slice(0, 7)}
                    disabled={blocked}
                    onChange={(e) => void update({ id: row.id, rgb: e.target.value })}
                  />
                </label>
              </div>
            )}
          </Fragment>
        ))}
      </div>
      <div className="appearance-example">
        <LibraryAppearancePreview role={selected.role} field={selected.field} />
        {typeof selected.value === 'string' && selected.id !== 'window.fill' && (
          <label className="appearance-opacity">
            Opacity{' '}
            <input
              type="range"
              min={0}
              max={255}
              value={alpha}
              disabled={blocked}
              onChange={(e) => void update({ id: selected.id, alpha: e.target.valueAsNumber })}
            />{' '}
            <output>{Math.round((alpha * 100) / 255)}%</output>
          </label>
        )}
        <LibraryButton
          label="Use default"
          part={parts.gridButton}
          disabled={blocked || !Object.hasOwn(data.snapshot.values, selected.id)}
          onClick={() => void update({ id: selected.id, value: null })}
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
