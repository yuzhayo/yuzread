import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { loadLibraryAppearanceCatalog } from '../electron-built/library/LibraryPresentation.cjs';
import {
  contrastRatio,
  generateLibraryPalette,
} from '../screen/library/body/workspace3/LibraryBodyWorkspace3PaletteGenerate.ts';

const read = async (path) => JSON.parse(await fs.readFile(new URL(path, import.meta.url), 'utf8')),
  config = await read('../screen/library/config.json');
config.presets = { ...(await read('../screen/config.json')).presets, ...config.presets };
config.window = await read('../electron/library/config.json');
const roles = loadLibraryAppearanceCatalog(process.cwd(), config),
  colorIds = roles.flatMap((role) =>
    Object.entries(role.defaults)
      .filter(([, value]) => typeof value === 'string')
      .map(([field]) => `${role.id}.${field}`),
  ),
  swatches = ['#22c7b8', '#b545e1', '#f2a900'];

test('palette generation assigns every Library color deterministically', () => {
  assert.equal(colorIds.length, 132);
  const first = generateLibraryPalette(swatches, roles),
    second = generateLibraryPalette(swatches, roles);
  assert.deepEqual(first.errors, []);
  assert.deepEqual(second, first);
  assert.deepEqual(Object.keys(first.values).sort(), [...colorIds].sort());
  for (const [id, value] of Object.entries(first.values)) {
    assert.match(value, /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/, id);
    assert.equal(value, value.toLowerCase());
    assert.equal(id.endsWith('.size'), false);
  }
});

test('chosen accent stays while text and non-text cues meet their gates', () => {
  const result = generateLibraryPalette(swatches, roles),
    value = (id) => {
      const color = result.values[id];
      assert.ok(color, id);
      return color;
    };
  assert.deepEqual(result.errors, []);
  assert.equal(value('nav.activeFill'), '#22c7b8');
  assert.ok(contrastRatio(value('nav.activeText'), value('nav.activeFill')) >= 4.5);
  assert.notEqual(value('nav.activeText'), '#ffffff');
  for (const [foreground, background] of [
    ['nav.text', 'sidebar.fill'],
    ['settingsButton.text', 'settingsButton.fill'],
    ['chapterRow.text', 'chapterStripe.fill'],
    ['errorMessage.text', 'cardBody.fill'],
    ['dialogButton.hoverText', 'dialogButton.hoverFill'],
  ])
    assert.ok(contrastRatio(value(foreground), value(background)) >= 4.5, foreground);
  for (const [foreground, background] of [
    ['browseCover.ring', 'browseBody.fill'],
    ['browseCover.border', 'browseCover.fill'],
    ['editSelection.ring', 'cardBody.fill'],
    ['dialogChoice.accent', 'dialog.fill'],
    ['scrollbar.thumb', 'scrollbar.track'],
  ])
    assert.ok(contrastRatio(value(foreground), value(background)) >= 3, foreground);
});

test('extreme and extra swatches still produce readable deterministic roles', () => {
  for (const swatch of ['#ffffff', '#000000', '#ffff00', '#0000ff']) {
    const result = generateLibraryPalette([swatch], roles);
    assert.deepEqual(result.errors, [], swatch);
    assert.equal(result.values['nav.activeFill'], swatch);
    assert.ok(contrastRatio(result.values['nav.activeText'], swatch) >= 4.5, swatch);
    assert.ok(
      contrastRatio(result.values['nav.text'], result.values['sidebar.fill']) >= 4.5,
      swatch,
    );
    assert.ok(
      contrastRatio(result.values['browseCover.ring'], result.values['browseBody.fill']) >= 3,
      swatch,
    );
  }
  const fourthTint = generateLibraryPalette([...swatches, '#0000ff'], roles, 3);
  const otherTint = generateLibraryPalette([...swatches, '#ff0000'], roles, 3);
  assert.deepEqual(fourthTint.errors, []);
  assert.deepEqual(otherTint.errors, []);
  assert.notEqual(fourthTint.values['window.fill'], otherTint.values['window.fill']);
  assert.equal(fourthTint.values['nav.activeFill'], swatches[0]);
});

test('invalid swatches are rejected without partial values', () => {
  for (const input of [[], ['red'], ['#12345'], ['#12345678'], ['#12345g']]) {
    const result = generateLibraryPalette(input, roles);
    assert.ok(result.errors.length > 0, JSON.stringify(input));
    assert.deepEqual(result.values, {});
  }
});

test('successive variations visibly change the preview with unchanged swatches', () => {
  for (const palette of [swatches, ['#6d22c9'], ['#000000'], ['#ffffff'], ['#ffff00']]) {
    let previous;
    const previews = new Set();
    for (let variation = 0; variation < 16; variation++) {
      const { values, errors } = generateLibraryPalette(palette, roles, variation);
      assert.deepEqual(errors, [], `variation ${variation} of ${palette}`);
      assert.equal(Object.keys(values).length, colorIds.length);
      assert.equal(values['nav.activeFill'], palette[0]);
      assert.ok(contrastRatio(values['chapterRow.text'], values['chapterRow.fill']) >= 4.5);
      assert.ok(contrastRatio(values['browseCover.ring'], values['browseBody.fill']) >= 3);
      if (previous) {
        assert.ok(
          contrastRatio(values['browseBody.fill'], previous['browseBody.fill']) >= 2,
          'consecutive previews must visibly differ on the main browse surface',
        );
      }
      previews.add(JSON.stringify(values));
      previous = values;
    }
    assert.equal(previews.size, 16, 'Generate must not just toggle between two themes');
  }
});
