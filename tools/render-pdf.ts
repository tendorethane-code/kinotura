// Render an .fdx to PDF the way the app does:
// npx tsx tools/render-pdf.ts in.fdx out.pdf [--numbers] [--wm "KONFIDENSIAL" --to Budi --style pattern]
import { readFileSync, writeFileSync } from 'node:fs';
import { parseFdx } from '../src/fdx/fdx';
import { paginate } from '../src/layout/paginate';
import { specsFor } from '../src/model/elements';
import { titleLines } from '../src/model/titlepage';
import { layoutToPdf, type WatermarkStyle } from '../src/pdf/export';

const args = process.argv.slice(2);
const flag = (k: string) => {
  const i = args.indexOf(k);
  return i >= 0 ? args[i + 1] : undefined;
};
const { script } = parseFdx(readFileSync(args[0], 'utf8'));
const print = { ...script.print, sceneNumbers: args.includes('--numbers') };
const layout = paginate(script.paragraphs, { specs: specsFor(script), print });
const text = flag('--wm');
const bytes = await layoutToPdf(layout, {
  title: script.title,
  print,
  date: '5 Desember 2026',
  titlePage: titleLines(script.titlePage),
  watermark: text ? { text, recipient: flag('--to'), date: '5 Desember 2026', style: (flag('--style') as WatermarkStyle) ?? 'pattern' } : undefined,
});
writeFileSync(args[1], bytes);
console.log(`${layout.pages.length} halaman naskah`);
