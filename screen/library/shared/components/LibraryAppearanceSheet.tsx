import { useMemo, useSyncExternalStore } from 'react';
import type { LibraryAppearanceData, LibraryAppearanceRole } from '../../../../ShellHost.js';
import type { AppearancePorts } from '@logic/LibraryAppearancePorts.ts';
import {
  appearanceCssValue,
  appearanceVariable,
  resolveAppearanceValue,
} from './LibraryAppearanceValues.ts';

// Trusted rendering targets, separate from the editable values on disk. Selectors are scoped
// to the Library root; samples receive the very same property and interaction-state rules.
const targets: Record<string, string> = {
  window: 'main.shell-root',
  caption: '#libraryWindowsBar',
  captionButton:
    '[data-instance="librarySidebarToggle"] button,[data-instance="libraryWindowControls"] [data-part]:not([data-part="close"]) button',
  closeButton: '[data-instance="libraryWindowControls"] [data-part="close"] button',
  sidebar: '#librarySidebar',
  nav: '#librarySidebar nav button',
  divider: '#librarySidebar [role="separator"]',
  grip: '#librarySidebar [role="separator"] > [aria-hidden]',
  actionBand: '[data-workspace-region="action"]',
  selectedTitle: '[data-workspace-region="action"] > output',
  actionButton:
    '[data-workspace-region="action"] > button,[data-workspace-region="action"] > label',
  sortOption: '[data-workspace-region="action"] option',
  browseBody: '[data-workspace-region="body"],[data-thumbnail-grid]',
  browseCover: '[data-thumbnail-grid] [data-thumbnail]',
  history: '#workspace2',
  historyTitle: '#workspace2 h1',
  coverPanel: '[data-title-section="section1"]',
  titleCover: '[data-title-content="section1"] [data-thumbnail]',
  detailPanel: '[data-title-section="section2"]',
  mangaTitle: '[data-title-content="section2"] h2',
  titleButton: '[data-title-content="section2"] button:not(dialog *)',
  chapterPanel: '[data-title-section="section3"]',
  chapterHead: '[data-table-scroll] th,[data-table-scroll] th button',
  chapterRow: '[data-table-scroll],[data-table-scroll] tbody tr',
  chapterStripe: '[data-table-scroll] tbody tr:nth-child(even)',
  chapterScroll: '[data-table-scroll] [role="scrollbar"]',
  settings: '#workspace3',
  card: '[data-setting-section]',
  cardHeader: '[data-setting-section-header]',
  cardBody: '[data-setting-section-body]',
  fieldLabel: '[data-step-label]',
  fieldValue: '[data-setting-section-body] output',
  settingsButton: '[data-setting-section-body] button:not([data-swatch])',
  settingsInput: '[data-setting-section-body] input:not([type="color"],[type="range"])',
  groupHeading: '[data-setting-section="groups"] th',
  groupNames: '[data-setting-section="groups"] td',
  emptyMessage: '[data-empty-message]',
  errorMessage: '[role="alert"]',
  dialog: 'dialog',
  dialogHeading: 'dialog strong',
  dialogChoice: 'dialog label',
  dialogButton: 'dialog button',
  editorHeading: '[data-appearance-heading]',
  previewSurface: '[data-appearance-preview]',
  editSelection: '[data-edit-row]',
  swatch: '[data-swatch]',
  opacityControl: '.appearance-opacity',
  scrollbar: '#workspace3 > div,.appearance-controls,dialog',
};
export const appearanceFields: Record<string, string> = {
  size: 'Font size',
  text: 'Text / icon',
  fill: 'Background',
  border: 'Border',
  hoverFill: 'Hover background',
  hoverText: 'Hover text / icon',
  activeFill: 'Active background',
  activeText: 'Active text',
  focus: 'Focus outline',
  disabledText: 'Disabled text',
  disabledFill: 'Disabled background',
  ring: 'Selection outline',
  backdrop: 'Backdrop',
  shadow: 'Shadow',
  accent: 'Accent',
  track: 'Track',
  thumb: 'Thumb',
};
function cssValue(role: string, field: string) {
  return `var(--yr-${role}-${field})`;
}
export function sampleState(field: string) {
  if (field.startsWith('hover')) return 'hover';
  if (field.startsWith('active') || field === 'ring') return 'selected';
  if (field.startsWith('disabled')) return 'disabled';
  return field === 'focus' ? 'focus' : '';
}
const scope = '#root[data-appearance="library"]';
function rules(roles: LibraryAppearanceRole[]) {
  const result: string[] = [];
  for (const role of roles) {
    const target = targets[role.id];
    if (!target) throw new Error(`Missing Library appearance target: ${role.id}`);
    const base = `${scope} :is(${target},[data-sample~="${role.id}"])`;
    for (const field of Object.keys(role.defaults)) {
      const v = cssValue(role.id, field);
      let selector = base,
        style: string;
      switch (field) {
        case 'size':
          style = `font-size:${v}`;
          break;
        case 'fill':
          style = `background-color:${v}`;
          break;
        case 'text':
          style = `color:${v}`;
          break;
        case 'border':
          style = `border-color:${v}`;
          break;
        case 'accent':
          selector = `${base} input,${base}[data-sample]`;
          style = `accent-color:${v}`;
          break;
        case 'track':
        case 'thumb':
          style = `scrollbar-color:${cssValue(role.id, 'thumb')} ${cssValue(role.id, 'track')}`;
          break;
        case 'hoverText':
        case 'hoverFill':
          selector += `:is(:hover,[data-state=hover]):not(:disabled)`;
          style = `${field === 'hoverText' ? 'color' : 'background-color'}:${v}`;
          break;
        case 'activeText':
        case 'activeFill':
          selector +=
            ':is(:active,[aria-pressed=true],[data-resizing=true],:checked,[data-state=selected])';
          style = `${field === 'activeText' ? 'color' : 'background-color'}:${v}`;
          break;
        case 'focus':
          selector += ':is(:focus-visible,:has(> :focus-visible),[data-state=focus])';
          if (role.id === 'titleCover')
            selector += `,${scope} [data-title-content=section1] button:focus-visible`;
          style = `outline:2px solid ${v}`;
          break;
        case 'disabledText':
        case 'disabledFill':
          selector += ':is(:disabled,[aria-disabled=true],[data-state=disabled])';
          style = `${field === 'disabledText' ? 'color' : 'background-color'}:${v}`;
          break;
        case 'ring':
          selector +=
            ':is([aria-pressed=true],[data-selected=true],[data-current=true],[data-state=selected])';
          style =
            role.id === 'editSelection'
              ? `outline:1px solid ${v}`
              : `box-shadow:inset 0 0 0 3px ${v}`;
          break;
        case 'shadow':
          style = `box-shadow:0 8px 28px ${v}`;
          break;
        case 'backdrop':
          selector = `${base}:not(.library-color-picker)::backdrop,${scope} [data-sample-backdrop]`;
          style = `background-color:${v}`;
          break;
        default:
          throw new Error(`Unbound Library appearance property: ${field}`);
      }
      result.push(`${selector}{${style} !important}`);
    }
  }
  return result.join('\n');
}
function AppearanceRules({ data }: { data: LibraryAppearanceData }) {
  const bindings = useMemo(() => rules(data.roles), [data.roles]);
  const variables = data.roles.flatMap((role) =>
    Object.entries(role.defaults).map(([field, initial]) => {
      const id = `${role.id}.${field}`,
        value = resolveAppearanceValue(data, id, initial);
      return `${appearanceVariable(id)}:${appearanceCssValue(value)}`;
    }),
  );
  return <style>{`${scope}{${variables.join(';')}}\n${bindings}`}</style>;
}
export default function LibraryAppearanceSheet({
  source,
}: {
  source: Pick<AppearancePorts['appearance'], 'subscribe' | 'getSnapshot'>;
}) {
  const data = useSyncExternalStore(source.subscribe, source.getSnapshot);
  return data ? <AppearanceRules data={data} /> : null;
}
