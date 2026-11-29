import { useId } from 'react';
import type { ReactNode } from 'react';
import type { LibraryAppearanceRole } from '../../../../ShellHost.js';
import { appearanceFields, sampleState } from './LibraryAppearanceSheet.tsx';
import LibrarySidebarBadge from './LibrarySidebarBadge.tsx';

// A scene is passive markup using the same subject bindings as its live counterpart.
// Show neighboring parts as context and force transient states only on the edited subject.
export default function LibraryAppearancePreview({
  role,
  field,
  variables,
}: {
  role: LibraryAppearanceRole;
  field: string;
  variables?: Record<string, string>;
}) {
  const scopeId = useId(),
    state = sampleState(field);
  const part = (id: string, content: ReactNode, style = 'sample-control') => (
    <span className={style} data-sample={id} data-state={role.id === id ? state : undefined}>
      {content}
    </span>
  );
  function scene(): ReactNode {
    switch (role.area) {
      case 'Window':
      case 'Sidebar':
        return part(
          'window',
          <>
            {part(
              'caption',
              <>
                {part('captionButton', '☰   −   □')}
                {part('closeButton', '×')}
              </>,
              'sample-band',
            )}
            {part(
              'sidebar',
              <>
                {part(
                  'nav',
                  <>
                    <span className="sample-badge">
                      <LibrarySidebarBadge icon="library" />
                    </span>
                    LIBRARY
                  </>,
                  'sample-nav',
                )}
                {part('divider', part('grip', '', 'sample-grip'), 'sample-divider')}
              </>,
              'sample-band',
            )}
          </>,
          'sample-stack',
        );
      case 'Browse':
        return (
          <>
            {part(
              'actionBand',
              <>
                {part('selectedTitle', 'Manga title', 'sample-heading')}
                {part('actionButton', 'FILTER')}
              </>,
              'sample-band',
            )}
            {role.id === 'sortOption' && part('sortOption', role.sample)}
            {part('browseBody', part('browseCover', '', 'sample-cover'), 'sample-band')}
          </>
        );
      case 'History':
        return part(
          'history',
          part('historyTitle', 'Workspace 2', 'sample-heading'),
          'sample-band',
        );
      case 'Title screen':
        return (
          <>
            {part('coverPanel', part('titleCover', '', 'sample-cover'), 'sample-band')}
            {part(
              'detailPanel',
              <>
                {part('mangaTitle', 'Manga title', 'sample-heading')}
                {part('titleButton', 'Open folder')}
              </>,
              'sample-stack',
            )}
          </>
        );
      case 'Chapters':
        return part(
          'chapterPanel',
          <div className="sample-table">
            {part('chapterHead', 'Chapter name', 'sample-heading')}
            {part('chapterRow', 'First Light', 'sample-line')}
            {part('chapterRow chapterStripe', 'The Map', 'sample-line')}
            {part('chapterScroll', '', 'sample-scroll')}
          </div>,
          'sample-stack',
        );
      case 'Popups':
        return (
          <div className="sample-backdrop" data-sample-backdrop>
            {part(
              'dialog',
              <>
                {part('dialogHeading', 'Group', 'sample-heading')}
                {part(
                  'dialogChoice',
                  <>
                    <input type="checkbox" checked readOnly tabIndex={-1} /> Favorites
                  </>,
                )}
                {part('dialogButton', 'Close')}
              </>,
              'sample-dialog',
            )}
          </div>
        );
      case 'Messages':
        return part('cardBody', part(role.id, role.sample, 'sample-line'), 'sample-stack');
      default: {
        if (role.id === 'opacityControl')
          return part(
            role.id,
            <>
              Opacity <input type="range" value={60} readOnly tabIndex={-1} />
            </>,
          );
        if (role.id === 'scrollbar')
          return part(
            role.id,
            <span style={{ display: 'block', height: 100 }}>
              Groups
              <br />
              Favorites
              <br />
              Reading
            </span>,
            'sample-scroller',
          );
        const sample =
          role.id === 'previewSurface'
            ? part(role.id, role.sample, 'sample-panel')
            : role.id === 'editSelection'
              ? part(role.id, part('fieldLabel', role.sample), 'sample-line')
              : role.id === 'swatch'
                ? part('swatch', '', 'sample-swatch')
                : part(
                    role.id,
                    role.sample,
                    role.id === 'groupHeading' || role.id === 'editorHeading'
                      ? 'sample-heading'
                      : 'sample-control',
                  );
        return part(
          'settings',
          part(
            'card',
            <>
              {part('cardHeader', 'GRID THUMBNAIL', 'sample-line')}
              {part(
                'cardBody',
                ['settings', 'card', 'cardHeader', 'cardBody'].includes(role.id)
                  ? part('fieldLabel', 'HORIZONTAL')
                  : sample,
                'sample-stack',
              )}
            </>,
            'sample-panel',
          ),
          'sample-stack',
        );
      }
    }
  }
  const scoped = variables
    ? `[data-preview-scope="${scopeId}"]{${Object.entries(variables)
        .map(([name, value]) => `${name}:${value}`)
        .join(';')}}`
    : '';
  return (
    <>
      {scoped && <style>{scoped}</style>}
      <div data-appearance-preview data-preview-scope={scopeId}>
        <strong>LIVE PREVIEW</strong>
        <p>
          {role.label}
          {field === 'size' ? '' : ` · ${appearanceFields[field]}`}
        </p>
        <div className="sample-stage" data-preview-for={`${role.id}.${field}`} inert>
          {scene()}
        </div>
      </div>
    </>
  );
}
