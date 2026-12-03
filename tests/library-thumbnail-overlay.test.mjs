import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { resolveLibraryScreenLayout } from '../electron-built/library/LibraryPresentation.cjs';
import { createThumbnailGrid } from '../screen/library/body/workspace1/LibraryBodyWorkspace1Grid.ts';
import * as GridModule from '../screen/library/shared/components/ThumbnailGrid.tsx';

// The component is a default export; unwrap the interop object when the loader nests it.
const ThumbnailGrid = GridModule.default.default ?? GridModule.default;
const load = async (p) => JSON.parse(await readFile(new URL(p, import.meta.url), 'utf8'));

// Render the real grid with the real thumbnail preset, then read the produced HTML.
async function renderCoverPlates() {
  const config = resolveLibraryScreenLayout(await load('../screen/library/config.json'));
  const workspace = config.areas.find((area) => area.id === 'libraryBody').children[0];
  const preset = config.presets.thumbnail;
  const part = {
    size: workspace.parts.thumbnail.size,
    configPath: 'libraryBody/workspace1/thumbnail',
    visual: {
      colors: preset.colors,
      ...(preset.geometry && { geometry: preset.geometry }),
      ...(preset.content && { content: preset.content }),
      ...(preset.states && { states: preset.states }),
    },
  };
  const model = createThumbnailGrid(
    workspace.gridSizing,
    workspace.parts.thumbnail.size,
    preset.geometry.borderWidth,
  );
  model.resize(1500, 1000);
  const markup = renderToStaticMarkup(
    createElement(ThumbnailGrid, {
      grid: model.getSnapshot(),
      part,
      background: '#101010',
      browse: {
        titles: [
          {
            id: 'long',
            name: 'A Very Long Manga Title That Must Wrap Onto Two Lines',
            chapterCount: 12,
          },
          { id: 'zero', name: 'Short', chapterCount: 0 },
          { id: 'unknown', name: 'Unscanned' },
          { id: 'unnamed', chapterCount: 3 },
        ],
        selectedId: null,
        select() {},
        label: 'Rescan',
        openTitle() {},
        images: new Map(),
        chapterUnknown: workspace.browseLabels.chapterUnknown,
        scrollTop: 0,
        setScrollTop() {},
      },
    }),
  );
  return { markup, labels: workspace.browseLabels };
}

test('browse covers draw a two-line title plate and a chapter plate behind sharp text', async () => {
  const { markup } = await renderCoverPlates();
  assert.equal(markup.match(/data-thumbnail-title="true"/g)?.length, 3);
  assert.equal(markup.match(/data-thumbnail-chapter="true"/g)?.length, 4);
  assert.match(markup, /-webkit-line-clamp:2/);
  assert.match(markup, /overflow-wrap:anywhere/);
  assert.match(markup, /background-color:rgba\(0, 0, 0, 0\.55\)/);
  assert.match(markup, /backdrop-filter:blur\(4px\)/);
  assert.ok(
    markup.includes('A Very Long Manga Title That Must Wrap Onto Two Lines'),
    'the full title is present so the plate can wrap it',
  );
  assert.equal(markup.match(/pointer-events:none/g)?.length, 8);
});

test('the chapter plate shows only the scanned number and the configured mark when unknown', async () => {
  const { markup } = await renderCoverPlates();
  assert.ok(markup.includes('>12<'));
  assert.ok(markup.includes('>0<'));
  assert.ok(markup.includes('>—<'), 'an unscanned title shows the unknown mark, not a number');
  assert.ok(!markup.includes('>CH '), 'the chapter plate carries no text label');
});

test('the title plate fills the cover width, aligns left and sits 2% above the bottom', async () => {
  const { markup } = await renderCoverPlates();
  assert.match(markup, /bottom:2%/);
  assert.match(markup, /justify-content:flex-start/);
  assert.match(markup, /text-align:left/);
  assert.match(markup, /width:100%/);
});

test('the chapter plate uses the larger bold number scale', async () => {
  const { markup } = await renderCoverPlates();
  assert.match(markup, /font-size:clamp\(14px, 9\.5cqw, 24px\)/);
  assert.match(markup, /font-weight:700/);
});

test('the title plate is large enough for a long name to reach the second row', async () => {
  const { markup } = await renderCoverPlates();
  assert.match(markup, /font-size:clamp\(11px, 8\.5cqw, 20px\)/);
  assert.match(markup, /-webkit-line-clamp:2/);
  assert.match(markup, /overflow-wrap:anywhere/);
  // The cover's visual preset inherits nowrap; the plate itself must allow wrapping.
  assert.match(markup, /white-space:normal/);
});

test('cover plates stay transparent to the selection and open actions', async () => {
  const { markup } = await renderCoverPlates();
  // One real button per tile; the plates add no focusable or clickable elements of their own.
  assert.equal(markup.match(/<button/g)?.length, 4);
  assert.equal(markup.match(/tabindex=/g), null);
  assert.equal(markup.match(/<a /g), null);
  assert.equal(markup.match(/role="button"/g), null);
});
