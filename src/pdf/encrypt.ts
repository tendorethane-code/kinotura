// Password and permissions for a PDF: the standard security handler with AES-256 (PDF 2.0, revision 6), done with the
// browser's own cryptography. Runs on a finished file, after everything else. With a password nobody opens the file
// without it. Without one, "no printing" and "no copying" are requests that well-behaved readers follow and others do not.

import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFString, type PDFObject } from 'pdf-lib';

export interface Lock {
  /** Needed to open the file; '' = opens for everybody, only the permissions below. */
  password: string;
  noPrint?: boolean;
  noCopy?: boolean;
}

type Bytes = Uint8Array<ArrayBuffer>;
const join = (...parts: Uint8Array[]): Bytes => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};
const random = (n: number): Bytes => crypto.getRandomValues(new Uint8Array(n));
const key = (k: Uint8Array) => crypto.subtle.importKey('raw', new Uint8Array(k), 'AES-CBC', false, ['encrypt']);
/** AES-CBC. WebCrypto always adds a padding block; `bare` takes it off again for data that is whole blocks already. */
async function aes(k: CryptoKey, iv: Uint8Array, data: Uint8Array, bare = false): Promise<Bytes> {
  const out = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-CBC', iv: new Uint8Array(iv) }, k, new Uint8Array(data)));
  return bare ? out.slice(0, data.length) : out;
}

/** ISO 32000-2, algorithm 2.B: the slow hash that turns a password into a key. */
async function hash(password: Uint8Array, salt: Uint8Array, user: Uint8Array = new Uint8Array()): Promise<Bytes> {
  let k: Bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', join(password, salt, user)));
  for (let round = 0; ; round++) {
    const one = join(password, k, user);
    const k1 = new Uint8Array(one.length * 64);
    for (let i = 0; i < 64; i++) k1.set(one, i * one.length);
    const e = await aes(await key(k.slice(0, 16)), k.slice(16, 32), k1, true);
    const mod = e.slice(0, 16).reduce((n, b) => n + b, 0) % 3; // 256 ≡ 1 (mod 3), so the sum of the bytes will do
    k = new Uint8Array(await crypto.subtle.digest(['SHA-256', 'SHA-384', 'SHA-512'][mod], e));
    // The standard counts from 1 here: after the 64th round the last byte must be at most 64 − 32.
    if (round >= 63 && e[e.length - 1] <= round + 1 - 32) return k.slice(0, 32);
  }
}

const passwordBytes = (p: string): Bytes => new Uint8Array(new TextEncoder().encode(p.normalize('NFKC')).slice(0, 127));

export async function encryptPdf(bytes: Uint8Array, lock: Lock): Promise<Uint8Array> {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const ctx = pdf.context;
  const fileKey = random(32);
  const user = passwordBytes(lock.password);
  // Somebody has to be able to lift the permissions; nobody knows this one.
  const owner = random(24).map((b) => 33 + (b % 90));
  const zero = new Uint8Array(16);

  const [uv, uk, ov, ok] = [random(8), random(8), random(8), random(8)];
  const U = join(await hash(user, uv), uv, uk);
  const UE = await aes(await key(await hash(user, uk)), zero, fileKey, true);
  const O = join(await hash(owner, ov, U), ov, ok);
  const OE = await aes(await key(await hash(owner, ok, U)), zero, fileKey, true);
  // Bits 1–2 must be 0; 3 and 12 print, 5 copy; 10 (reading aloud) is always allowed.
  const P = (0xfffffffc & ~((lock.noPrint ? (1 << 2) | (1 << 11) : 0) | (lock.noCopy ? 1 << 4 : 0))) | 0;
  const perms = join(new Uint8Array([P & 255, (P >> 8) & 255, (P >> 16) & 255, (P >> 24) & 255, 255, 255, 255, 255, 84, 97, 100, 98]), random(4));
  const Perms = await aes(await key(fileKey), zero, perms, true);

  const k = await key(fileKey);
  const seal = async (data: Uint8Array) => {
    const iv = random(16);
    return join(iv, await aes(k, iv, data));
  };
  const hex = (b: Uint8Array) => PDFHexString.of([...b].map((x) => x.toString(16).padStart(2, '0')).join(''));
  const walk = async (o: PDFObject): Promise<PDFObject> => {
    if (o instanceof PDFString || o instanceof PDFHexString) return hex(await seal(o.asBytes()));
    if (o instanceof PDFArray) {
      for (let i = 0; i < o.size(); i++) {
        const was = o.get(i);
        const now = await walk(was);
        if (now !== was) o.set(i, now);
      }
    } else if (o instanceof PDFDict) {
      for (const [name, was] of o.entries()) {
        const now = await walk(was);
        if (now !== was) o.set(name, now);
      }
    }
    return o;
  };
  for (const [ref, obj] of ctx.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream) {
      await walk(obj.dict);
      ctx.assign(ref, PDFRawStream.of(obj.dict, await seal(obj.contents)));
    } else {
      const now = await walk(obj);
      if (now !== obj) ctx.assign(ref, now);
    }
  }

  const name = (s: string) => PDFName.of(s);
  const dict = ctx.obj({}) as PDFDict;
  const set = (n: string, v: PDFObject) => dict.set(name(n), v);
  const num = (n: number) => PDFNumber.of(n);
  set('Filter', name('Standard'));
  set('V', num(5));
  set('R', num(6));
  set('Length', num(256));
  set('P', num(P));
  set('U', hex(U));
  set('UE', hex(UE));
  set('O', hex(O));
  set('OE', hex(OE));
  set('Perms', hex(Perms));
  set('CF', ctx.obj({ StdCF: { AuthEvent: 'DocOpen', CFM: 'AESV3', Length: 32 } }));
  set('StmF', name('StdCF'));
  set('StrF', name('StdCF'));
  ctx.trailerInfo.Encrypt = ctx.register(dict) as PDFRef;
  const id = hex(random(16));
  ctx.trailerInfo.ID = ctx.obj([id, id]);
  return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
}
