// Word, Celtx, Highland and Fade In files are zip archives.

import { strFromU8, unzipSync } from 'fflate';

/** More than any script needs; a file that grows beyond this when opened is refused. */
const LIMIT = 80 * 1024 * 1024;

export class ConvertError extends Error {
  override name = 'ConvertError';
}

export const isZip = (b: Uint8Array): boolean => b[0] === 0x50 && b[1] === 0x4b && b[2] === 3 && b[3] === 4;

/** The parts whose name passes `want`. */
export function readZip(bytes: Uint8Array, want: (name: string) => boolean): Map<string, Uint8Array> {
  let size = 0;
  try {
    const got = unzipSync(bytes, {
      filter: (f) => {
        if (!want(f.name)) return false;
        size += f.originalSize;
        if (size > LIMIT) throw new ConvertError('Isi file ini terlalu besar untuk dibuka.');
        return true;
      },
    });
    return new Map(Object.entries(got));
  } catch (e) {
    throw e instanceof ConvertError ? e : new ConvertError('File ini rusak atau tidak lengkap.');
  }
}

export const utf8 = (b: Uint8Array): string => strFromU8(b).replace(/^\uFEFF/, '');
