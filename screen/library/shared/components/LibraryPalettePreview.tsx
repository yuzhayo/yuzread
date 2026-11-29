import { useId } from 'react';
import { appearanceVariable } from './LibraryAppearanceValues.ts';
if (import.meta.env) void import('./LibraryAppearanceEditor.css');

// UI — a passive miniature of the Library using the same appearance variables and subject
// bindings as the live screen. The variables are scoped to this subtree so a generated theme
// can be judged before it is saved.
export default function LibraryPalettePreview({ values }: { values: Record<string, string> }) {
  const scopeId = useId(),
    scoped = `[data-palette-scope="${scopeId}"]{${Object.entries(values)
      .map(([id, value]) => `${appearanceVariable(id)}:${value}`)
      .join(';')}}`;
  return (
    <>
      <style>{scoped}</style>
      <div
        className="palette-preview"
        data-palette-preview
        data-palette-scope={scopeId}
        aria-label="Library theme preview"
        inert
      >
        <div className="palette-window" data-sample="window">
          <div className="palette-caption" data-sample="caption">
            <span data-sample="captionButton">☰ − □</span>
            <span data-sample="closeButton">×</span>
          </div>
          <div className="palette-layout">
            <div className="palette-sidebar" data-sample="sidebar">
              <span className="palette-nav" data-sample="nav" data-state="selected">
                LIBRARY
              </span>
              <span className="palette-nav" data-sample="nav">
                HISTORY
              </span>
              <span className="palette-nav" data-sample="nav">
                SETTING
              </span>
              <span className="palette-divider" data-sample="divider">
                <span className="palette-grip" data-sample="grip" />
              </span>
            </div>
            <div className="palette-main">
              <div className="palette-action" data-sample="actionBand">
                <span data-sample="selectedTitle">Manga title</span>
                <span className="palette-button" data-sample="actionButton">
                  FILTER
                </span>
                <span className="palette-button" data-sample="actionButton">
                  SORT
                </span>
              </div>
              <div className="palette-browse" data-sample="browseBody">
                <span className="palette-cover" data-sample="browseCover" data-state="selected" />
                <span className="palette-cover" data-sample="browseCover" />
                <span className="palette-cover" data-sample="browseCover" />
                <span className="palette-cover" data-sample="browseCover" />
              </div>
              <div className="palette-chapters" data-sample="chapterPanel">
                <span className="palette-row" data-sample="chapterHead">
                  Chapter name
                </span>
                <span className="palette-row" data-sample="chapterRow">
                  First Light
                </span>
                <span className="palette-row" data-sample="chapterRow chapterStripe">
                  The Map
                </span>
                <span className="palette-row" data-sample="chapterRow">
                  Night Train
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
