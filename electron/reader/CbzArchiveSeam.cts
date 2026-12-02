import type { Sharp } from 'sharp';

// A stitched long-strip page can contain a single black scanline at the midpoint.
// Change that row only when it crosses a light margin and the artwork continues across it.
function replacementRow(pixels: Buffer, width: number, row: number): Buffer | undefined {
  const stride = width * 4;
  const margin = Math.max(4, Math.floor(width / 64));
  let leftMargin = true,
    rightMargin = true,
    matching = 0,
    matchingArtwork = 0;
  for (let x = 0; x < width; x++) {
    const line = row * stride + x * 4;
    const above = line - stride;
    const below = line + stride;
    let delta = 0,
      brightest = 0,
      darkest = 255;
    for (let channel = 0; channel < 3; channel++) {
      if (pixels.readUInt8(line + channel) > 24) return;
      const upper = pixels.readUInt8(above + channel);
      const lower = pixels.readUInt8(below + channel);
      delta = Math.max(delta, Math.abs(upper - lower));
      brightest = Math.max(brightest, upper, lower);
      darkest = Math.min(darkest, upper, lower);
    }
    if (darkest < 224) {
      if (x < margin) leftMargin = false;
      if (x >= width - margin) rightMargin = false;
    }
    if (delta <= 30) {
      matching++;
      if (brightest < 224) matchingArtwork++;
    }
  }
  if ((!leftMargin && !rightMargin) || matching < width * 0.7 || matchingArtwork < width / 8)
    return;

  const replacement = Buffer.alloc(stride);
  const above = (row - 1) * stride;
  const below = (row + 1) * stride;
  for (let offset = 0; offset < stride; offset++)
    replacement[offset] = Math.round(
      (pixels.readUInt8(above + offset) + pixels.readUInt8(below + offset)) / 2,
    );
  return replacement;
}

// Probe four source rows and stage a corrected image only on a match. Repair before
// resizing so resampling cannot spread the damaged row into neighboring pixels.
export async function repairArchiveSeam(
  image: Sharp,
  width: number,
  height: number,
  destination: string,
): Promise<boolean> {
  if (width < 32 || height < 3 * width) return false;
  const metadata = await image.metadata();
  if (metadata.hasAlpha || metadata.depth !== 'uchar' || metadata.space !== 'srgb') return false;
  const top = Math.floor(height / 2) - 2;
  const { data, info } = await image
    .clone()
    .extract({ left: 0, top, width, height: 4 })
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== width || info.height !== 4 || info.channels !== 4) return false;

  for (const row of [1, 2]) {
    const replacement = replacementRow(data, width, row);
    if (!replacement) continue;
    await image
      .clone()
      .composite([
        { input: replacement, raw: { width, height: 1, channels: 4 }, left: 0, top: top + row },
      ])
      .png({ compressionLevel: 1 })
      .toFile(destination);
    return true;
  }
  return false;
}
