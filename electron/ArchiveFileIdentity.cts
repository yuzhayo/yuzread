import type { BigIntStats } from 'node:fs';

// The Library listing and Reader handoff must agree on which exact disk file was authorized.
export function archiveFileIdentity(file: string, stat: BigIntStats) {
  return JSON.stringify([
    file,
    String(stat.dev),
    String(stat.ino),
    String(stat.birthtimeNs),
    String(stat.size),
    String(stat.mtimeNs),
    String(stat.ctimeNs),
  ]);
}
