import type { OverlayOptions, Sharp } from 'sharp';

const channels = 4;

// Scan along the row or column, measuring the two neighbors across it.
function replacementLine(
  pixels: Buffer,
  length: number,
  start: number,
  along: number,
  across: number,
  horizontal: boolean,
): Buffer | undefined {
  const margin = Math.max(4, Math.floor(length / 64));
  const minimumAgreement = horizontal ? 0.7 : 0.9;
  let leftMargin = true,
    rightMargin = true,
    lightRun = 0,
    longestLightRun = 0,
    matching = 0,
    matchingArtwork = 0;
  for (let at = 0; at < length; at++) {
    const line = start + at * along;
    const before = line - across;
    const after = line + across;
    let delta = 0,
      brightest = 0,
      darkest = 255;
    for (let channel = 0; channel < 3; channel++) {
      if (pixels.readUInt8(line + channel) > 24) return;
      const first = pixels.readUInt8(before + channel);
      const second = pixels.readUInt8(after + channel);
      delta = Math.max(delta, Math.abs(first - second));
      brightest = Math.max(brightest, first, second);
      darkest = Math.min(darkest, first, second);
    }
    if (darkest >= 224) {
      longestLightRun = Math.max(longestLightRun, ++lightRun);
    } else {
      lightRun = 0;
      if (at < margin) leftMargin = false;
      if (at >= length - margin) rightMargin = false;
    }
    if (delta <= 30) {
      matching++;
      if (brightest < 224) matchingArtwork++;
    }
  }
  // A column can begin and end inside a panel, crossing a light gutter farther down.
  const crossesLightArea = horizontal ? leftMargin || rightMargin : longestLightRun >= margin;
  if (!crossesLightArea || matching < length * minimumAgreement || matchingArtwork < length / 8)
    return;

  const replacement = Buffer.alloc(length * channels);
  for (let at = 0; at < length; at++) {
    const line = start + at * along;
    for (let channel = 0; channel < channels; channel++) {
      const offset = line + channel;
      replacement[at * channels + channel] = Math.round(
        (pixels.readUInt8(offset - across) + pixels.readUInt8(offset + across)) / 2,
      );
    }
  }
  return replacement;
}

async function findSeam(image: Sharp, width: number, height: number, horizontal: boolean) {
  const start = Math.floor((horizontal ? height : width) / 2) - 2;
  const band = horizontal
    ? { left: 0, top: start, width, height: 4 }
    : { left: start, top: 0, width: 4, height };
  const { data, info } = await image
    .clone()
    .extract(band)
    .toColourspace('srgb')
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== band.width || info.height !== band.height || info.channels !== channels)
    return;

  const stride = band.width * channels;
  const along = horizontal ? channels : stride;
  const across = horizontal ? stride : channels;
  const length = horizontal ? width : height;
  for (const line of [1, 2]) {
    const pixels = replacementLine(data, length, line * across, along, across, horizontal);
    if (pixels) return { position: start + line, pixels };
  }
}

// Repair confirmed one-pixel stitches before resizing can spread them into adjacent pixels.
export async function repairArchiveSeam(
  image: Sharp,
  width: number,
  height: number,
  destination: string,
): Promise<boolean> {
  if (width < 32 || height <= width) return false;
  const metadata = await image.metadata();
  if (metadata.hasAlpha || metadata.depth !== 'uchar' || metadata.space !== 'srgb') return false;

  const row = height >= 3 * width ? await findSeam(image, width, height, true) : undefined;
  const column = await findSeam(image, width, height, false);
  if (!row && !column) return false;

  if (row && column) {
    // At the crossing, both raw neighbors are themselves damaged. Blend the two
    // already-repaired row pixels and let the column overlay paint the crossing last.
    for (let channel = 0; channel < channels; channel++) {
      const center = column.position * channels + channel;
      column.pixels[row.position * channels + channel] = Math.round(
        (row.pixels.readUInt8(center - channels) + row.pixels.readUInt8(center + channels)) / 2,
      );
    }
  }
  const overlays: OverlayOptions[] = [];
  if (row)
    overlays.push({
      input: row.pixels,
      raw: { width, height: 1, channels },
      left: 0,
      top: row.position,
    });
  if (column)
    overlays.push({
      input: column.pixels,
      raw: { width: 1, height, channels },
      left: column.position,
      top: 0,
    });
  await image.clone().composite(overlays).png({ compressionLevel: 1 }).toFile(destination);
  return true;
}
