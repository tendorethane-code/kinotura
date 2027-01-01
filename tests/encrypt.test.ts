// A password on a PDF, checked with two readers that have nothing to do with this code (poppler and pypdf).

import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { paginate } from '../src/layout/paginate';
import { makeParagraph } from '../src/model/types';
import { encryptPdf } from '../src/pdf/encrypt';
import { layoutToPdf } from '../src/pdf/export';
import { getTraceInfo } from '../src/pdf/protect';

const make = () => layoutToPdf(paginate([makeParagraph('scene', 'INT. RUMAH - MALAM'), ...Array.from({ length: 80 }, (_, i) => makeParagraph('action', `Kalimat nomor ${i}.`))]), { title: 'Rahasia (1)', trace: 'ABCD2345' });
const file = async (lock: Parameters<typeof encryptPdf>[1], name: string) => {
  const f = join(tmpdir(), `kinotura-enc-${name}.pdf`);
  writeFileSync(f, await encryptPdf(await make(), lock));
  return f;
};
const run = (cmd: string, args: string[]) => {
  try {
    return execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    return `GAGAL ${(e as { stderr: string }).stderr}`;
  }
};
const py = (f: string, pw: string) =>
  run('python3', ['-I', '-c', `import sys,pypdf
r=pypdf.PdfReader(sys.argv[1]); k=r.decrypt(sys.argv[2])
print(int(k), r.metadata.title if k else '', len(r.pages) if k else '', r.pages[1].extract_text().split(chr(10))[1] if k else '', int(r.user_access_permissions or 0) if k else '')`, f, pw]).trim();

describe('PDF password', () => {
  it('opens with it and not without it; text, title and pages are as before', async () => {
    const f = await file({ password: 'kopi pagi é 囍' }, 'pw');
    expect(run('pdftotext', [f, '-'])).toMatch(/GAGAL .*[Ii]ncorrect password/s);
    expect(run('pdftotext', ['-upw', 'salah', f, '-'])).toMatch(/GAGAL/);
    const plain = join(tmpdir(), 'kinotura-enc-plain.pdf');
    writeFileSync(plain, await make());
    expect(run('pdftotext', ['-layout', '-upw', 'kopi pagi é 囍', f, '-'])).toBe(run('pdftotext', ['-layout', plain, '-']));
    expect(run('pdfinfo', ['-upw', 'kopi pagi é 囍', f])).toMatch(/Title: +Rahasia \(1\)[^]*Encrypted: +yes .*AES-256/);
    expect(py(f, 'salah')).toBe('0');
    expect(py(f, 'kopi pagi é 囍')).toMatch(/^1 Rahasia \(1\) 3 Kalimat nomor 26\./);
  });
  it('without a password it opens for everybody, with what is not allowed written in it', async () => {
    const info = run('pdfinfo', [await file({ password: '', noPrint: true, noCopy: true }, 'perm')]);
    expect(info).toMatch(/print:no copy:no/);
    expect(run('pdfinfo', [await file({ password: '', noCopy: true }, 'copy')])).toMatch(/print:yes copy:no/);
  });
  it('every file opens, not only most: the key takes a different number of rounds each time', async () => {
    const pdf = await PDFDocument.create();
    pdf.addPage([200, 200]);
    pdf.setTitle('Uji');
    const plain = await pdf.save();
    const dir = mkdtempSync(join(tmpdir(), 'kinotura-enc-'));
    for (let i = 0; i < 150; i++) writeFileSync(join(dir, `${i}.pdf`), await encryptPdf(plain, { password: `kopi ${i}` }));
    const bad = run('python3', ['-I', '-c', `import sys,logging,pypdf
logging.disable(logging.CRITICAL); bad=[]
for i in range(150):
    r=pypdf.PdfReader(f'{sys.argv[1]}/{i}.pdf')
    if int(r.decrypt(f'kopi {i}'))!=1 or r.metadata.title!='Uji': bad.append(i)
print(bad)`, dir]);
    expect(bad.trim()).toBe('[]');
  }, 30_000);
  it('nothing readable is left in the file', async () => {
    const raw = Buffer.from(await encryptPdf(await make(), { password: 'x' })).toString('latin1');
    expect(raw).not.toContain('Rahasia');
    expect(raw).not.toContain('ABCD2345');
    expect(getTraceInfo(await PDFDocument.load(await make()))).toBe('ABCD2345');
  });
});
