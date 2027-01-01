// Opens any script file Kinotura can read. Each format module is loaded when it is needed.

import { parseFdx } from '../fdx/fdx';
import { parseFountain } from '../fountain/fountain';
import { characterName } from '../model/elements';
import { paragraphText, type Script, type TitleLine } from '../model/types';
import type { Guess, Raw } from './lines';
import { ConvertError, isZip, readZip, utf8 } from './zip';

export { ConvertError };

export interface Imported {
  script: Script;
  warnings: string[];
  /** Worked out from how the lines look: the writer should see it before it opens. */
  guesses?: Guess[];
  /** Saving writes back to this very file. */
  inPlace?: boolean;
}

/** For the file picker and the messages. */
export const EXTENSIONS = ['.fdx', '.fountain', '.spmd', '.txt', '.pdf', '.docx', '.rtf', '.html', '.htm', '.celtx', '.highland', '.fadein', '.osf', '.xml'];
export const READS = 'proyek Kinotura, Final Draft (.fdx), Fountain, PDF, Word (.docx), RTF, teks, halaman web, Celtx, Fade In, atau Highland';

export async function importFile(name: string, bytes: Uint8Array, readPdf: (b: Uint8Array) => Promise<{ lines: Raw[]; title: TitleLine[] }>): Promise<Imported> {
  const base = name.replace(/\.[a-z0-9]{1,9}$/i, '');
  const ext = (/\.([a-z0-9]{1,9})$/i.exec(name)?.[1] ?? '').toLowerCase();
  const start = new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).trimStart();

  if (start.startsWith('%PDF')) {
    const { lines, title } = await readPdf(bytes);
    return guessed(base, lines, title, true);
  }
  if (isZip(bytes)) {
    const names: string[] = [];
    readZip(bytes, (n) => (names.push(n), false));
    if (names.includes('word/document.xml')) {
      const { readDocx } = await import('./docx');
      const { lines, title } = readDocx(bytes);
      return guessed(base, lines, title, false);
    }
    const osf = names.find((n) => n.toLowerCase() === 'document.xml') ?? (ext === 'fadein' ? names.find((n) => /\.(xml|osf)$/i.test(n)) : undefined);
    if (osf) {
      const { readOsf } = await import('./osf');
      return readOsf(utf8(readZip(bytes, (n) => n === osf).get(osf)!), base);
    }
    const bundle = names.find((n) => /(^|\/)text\.(fountain|md|markdown|txt)$/i.test(n) && !n.startsWith('__MACOSX'));
    if (bundle) return parseFountain(utf8(readZip(bytes, (n) => n === bundle).get(bundle)!), base);
    const celtx = names.filter((n) => /(^|\/)script[^/]*\.html?$/i.test(n));
    if (celtx.length) {
      const { readHtml } = await import('./html');
      const parts = readZip(bytes, (n) => celtx.includes(n));
      // A project can hold more than one script: the longest is the one.
      const best = celtx.map((n) => parts.get(n)!).sort((a, b) => b.length - a.length)[0];
      const { lines, title } = readHtml(utf8(best));
      const out = await guessed(base, lines, title, false);
      if (celtx.length > 1) out.warnings.push(`Proyek Celtx ini berisi ${celtx.length} naskah. Yang dibuka naskah terpanjang.`);
      return out;
    }
    throw new ConvertError(`Kinotura belum mengenal isi file ini. Yang bisa dibuka: ${READS}.`);
  }
  if (start.startsWith('{\\rtf')) {
    const { readRtf } = await import('./rtf');
    const { lines, title } = readRtf(bytes);
    return guessed(base, lines, title, false);
  }
  if (/^\xd0\xcf\x11\xe0/.test(start)) throw new ConvertError('Ini file Word lama (.doc). Buka di Word atau Google Docs, simpan sebagai .docx, lalu buka lagi di sini.');

  const text = textOf(bytes);
  if (text.includes('<FinalDraft') || ext === 'fdx') return { ...parseFdx(text, base), inPlace: true };
  if (/<document[^>]*Open Screenplay Format|<paragraphs>\s*<para\b/i.test(text)) {
    const { readOsf } = await import('./osf');
    return readOsf(text, base);
  }
  if (/^\s*(<\?xml[^>]*>\s*)?<(!doctype html|html|head|body)\b/i.test(text) || /^html?$/.test(ext)) {
    const { readHtml } = await import('./html');
    const { lines, title } = readHtml(text);
    return guessed(base, lines, title, false);
  }
  if (!['fountain', 'spmd', 'txt', 'md', 'markdown', 'text'].includes(ext) || /\u0000/.test(text.slice(0, 4000))) throw new ConvertError(`Kinotura belum bisa membuka jenis file ini. Yang bisa dibuka: ${READS}.`);
  if (ext === 'txt' || ext === 'text') {
    const { isLaidOut, readLaidOut } = await import('./text');
    if (isLaidOut(text)) return guessed(base, readLaidOut(text), [], true);
  }
  return parseFountain(text, base);
}

/** UTF-8 or UTF-16, else the Windows code page old files were saved in. */
export function textOf(bytes: Uint8Array): string {
  const bom = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : null;
  if (bom) return new TextDecoder(bom).decode(bytes);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

async function guessed(title: string, lines: Raw[], cover: TitleLine[], printed: boolean): Promise<Imported> {
  const { readLines, rawText } = await import('./lines');
  const named = lines.filter((l) => l.type).length;
  const filled = lines.filter((l) => rawText(l).trim()).length;
  const guesses = readLines(lines, { printed });
  if (!guesses.length) throw new ConvertError('Tidak ada teks naskah di file ini.');
  const paragraphs = guesses.map((g) => g.p);
  const has = (t: string) => paragraphs.some((p) => p.type === t);
  const script: Script = { title: cover.find((l) => l.text.trim())?.text.trim() || title, format: has('video') || has('audio') ? 'av' : 'film', paragraphs };
  if (cover.some((l) => l.text.trim())) script.titlePage = { lines: cover };
  if (paragraphs.some((p) => p.extraAttrs?.Number)) script.print = { sceneNumbers: true };
  return { script, warnings: [], ...(named > filled * 0.6 ? {} : { guesses }) };
}

export interface Summary {
  scenes: number;
  characters: string[];
  unsure: number;
}
export function summaryOf(guesses: Guess[]): Summary {
  const who = new Map<string, number>();
  for (const g of guesses) if (g.p.type === 'character') who.set(characterName(paragraphText(g.p)), (who.get(characterName(paragraphText(g.p))) ?? 0) + 1);
  return {
    scenes: guesses.filter((g) => g.p.type === 'scene').length,
    characters: [...who].sort((a, b) => b[1] - a[1]).map(([n]) => n),
    unsure: guesses.filter((g) => !g.sure).length,
  };
}
