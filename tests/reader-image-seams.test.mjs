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
const channels = 4;
const stride = width * channels;
const scratch = fileURLToPath(new URL('../.agents-temp/', import.meta.url));

function art() {
  const pixels = Buffer.alloc(width * height * channels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = x < 8 || x >= width - 8 ? [255, 255, 255] : [64 + x * 2, 98, 138];
      pixels.set([...color, 255], y * stride + x * channels);
    }
  }
  return pixels;
}

function drawLine(pixels, row, left = 0, right = width, alpha = 255) {
  for (let x = left; x < right; x++) pixels.set([0, 0, 0, alpha], row * stride + x * channels);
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

test('a dark midpoint stitching row is repaired without moving or changing other pixels', async (t) => {
  const expected = art();
  const input = Buffer.from(expected);
  drawLine(input, midpoint);
  const { destination, repaired } = await probe(t, input);
  assert.equal(repaired, true);
  const { data, info } = await sharp(destination)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  assert.equal(info.width, width);
  assert.equal(info.height, height);
  assert.deepEqual(data, expected);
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
    ['transparent art', art(), (p) => drawLine(p, midpoint, 0, width, 0), true],
  ];
  for (const [name, input, mark, transparent] of cases) {
    mark(input);
    const { destination, repaired } = await probe(t, input, transparent);
    assert.equal(repaired, false, name);
    await assert.rejects(fs.stat(destination), { code: 'ENOENT' });
  }
});
