// Trace codes for exported PDFs (no pdf-lib here, so the app can make one without loading the PDF code).

export type SecurityLevel = 'basic' | 'protected' | 'max';

const B32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford: no I, L, O, U

/** A new 8-character trace code (40 random bits). */
export function newTraceCode(rand: () => number = Math.random): string {
  let s = '';
  for (let i = 0; i < 8; i++) s += B32[Math.floor(rand() * 32) % 32];
  return s;
}

function crc8(bytes: number[]): number {
  let c = 0;
  for (const b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff;
  }
  return c;
}

/** 40 data bits (8 base32 chars) + 8 CRC bits. */
export function traceBits(code: string): number[] {
  const bits: number[] = [];
  for (const ch of code.toUpperCase()) {
    const v = B32.indexOf(ch);
    if (v < 0) throw new Error(`bad trace code ${code}`);
    for (let i = 4; i >= 0; i--) bits.push((v >> i) & 1);
  }
  const bytes = Array.from({ length: 5 }, (_, k) => bits.slice(k * 8, k * 8 + 8).reduce((a, b) => (a << 1) | b, 0));
  const c = crc8(bytes);
  for (let i = 7; i >= 0; i--) bits.push((c >> i) & 1);
  return bits;
}

/** Back from 48 bits; undefined when the CRC does not match. */
export function codeFromBits(bits: number[]): string | undefined {
  if (bits.length !== 48) return undefined;
  let code = '';
  for (let k = 0; k < 8; k++) code += B32[bits.slice(k * 5, k * 5 + 5).reduce((a, b) => (a << 1) | b, 0)];
  return traceBits(code).every((b, i) => b === bits[i]) ? code : undefined;
}

