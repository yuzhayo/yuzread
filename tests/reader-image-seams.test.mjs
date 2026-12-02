import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { repairArchiveSeam } from '../electron-built/reader/CbzArchiveSeam.cjs';

const width = 64;
const height = 240;
const midpoint = height / 2 - 1;
const centerColumn = width / 2 - 1;
const channels = 4;
const stride = width * channels;
const scratch = fileURLToPath(new URL('../.agents-temp/', import.meta.url));

function art() {
  const pixels = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // The artwork reaches the top and bottom; a light gutter is inside the page.
      const light = x < 8 || x >= width - 8 || (y >= 60 && y < 80);
      const color = light ? [255, 255, 255] : [64 + x * 2, 98, 138];
      pixels.set([...color, 255], y * stride + x * channels);
    }
  }
  return pixels;
}

function drawLine(pixels, row, left = 0, right = width, alpha = 255) {
  for (let x = left; x < right; x++) pixels.set([0, 0, 0, alpha], row * stride + x * channels);
}

function drawColumn(pixels, column, top = 0, bottom = height) {
  for (let y = top; y < bottom; y++) pixels.set([0, 0, 0, 255], y * stride + column * channels);
}

async function probe(t, pixels, transparent = false) {
  await fs.mkdir(scratch, { recursive: true });
  const fixture = await fs.mkdtemp(path.join(scratch, 'reader-seam-'));
  t.after(() => fs.rm(fixture, { recursive: true, force: true }));
  const image = sharp(pixels, { raw: { width, height, channels } });
  if (!transparent) image.removeAlpha();
  const original = await image.png().toBuffer();
  const destination = path.join(fixture, 'repaired.png');
  return {
    destination,
    repaired: await repairArchiveSeam(sharp(original).rotate(), width, height, destination),
  };
}

async function assertRepaired(t, input, expected) {
  const { destination, repaired } = await probe(t, input);
  assert.equal(repaired, true);
  const { data, info } = await sharp(destination)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, width);
  assert.equal(info.height, height);
  assert.ok(data.equals(expected), 'the repaired image must match the undamaged pixels exactly');
}

test('a dark midpoint stitching row is repaired without moving or changing other pixels', async (t) => {
  const expected = art();
  const input = Buffer.from(expected);
  drawLine(input, midpoint);
  await assertRepaired(t, input, expected);
});

test('a dark center column is repaired through the interior gutter and continuing artwork', async (t) => {
  const expected = art();
  const input = Buffer.from(expected);
  drawColumn(input, centerColumn);
  await assertRepaired(t, input, expected);
});

test('intersecting stitches leave no dark pixel where the row and column cross', async (t) => {
  const expected = art();
  const input = Buffer.from(expected);
  drawLine(input, midpoint);
  drawColumn(input, centerColumn);
  await assertRepaired(t, input, expected);
});

test('panel borders, wider dividers, blank gutters and transparent art are left alone', async (t) => {
  const cases = [
    ['panel border inside the margin', art(), (p) => drawLine(p, midpoint, 8, width - 8)],
    [
      'two-row divider',
      art(),
      (p) => {
        drawLine(p, midpoint);
        drawLine(p, midpoint + 1);
      },
    ],
    ['off-center line', art(), (p) => drawLine(p, midpoint - 10)],
    ['blank gutter', Buffer.alloc(width * height * channels, 255), (p) => drawLine(p, midpoint)],
    [
      'unrelated panels',
      art(),
      (p) => {
        p.fill(255, (midpoint + 1) * stride);
        drawLine(p, midpoint);
      },
    ],
    ['vertical border ending at the gutter', art(), (p) => drawColumn(p, centerColumn, 0, 60)],
    ['off-center column', art(), (p) => drawColumn(p, centerColumn - 4)],
    [
      'vertical divider between different panels',
      art(),
      (p) => {
        for (let y = 0; y < height; y++) {
          if (y >= 60 && y < 80) continue;
          for (let x = centerColumn + 1; x < width - 8; x++)
            p.set([32, 44, 64, 255], y * stride + x * channels);
        }
        drawColumn(p, centerColumn);
      },
    ],
    ['transparent art', art(), (p) => drawLine(p, midpoint, 0, width, 0), true],
  ];
  for (const [name, input, mark, transparent] of cases) {
    mark(input);
    const { destination, repaired } = await probe(t, input, transparent);
    assert.equal(repaired, false, name);
    await assert.rejects(fs.stat(destination), { code: 'ENOENT' });
  }
});
