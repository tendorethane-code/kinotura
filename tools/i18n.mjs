// The app in two languages without a second copy of its words. The source is written in Indonesian. When it is built,
// every text a person reads is found (also inside the HTML the screens are made of) and, if the English dictionary has
// it, turned into a lookup. `node tools/i18n.mjs` lists what the dictionary lacks; tests/i18n.test.ts fails on it.
//
// A text is its Indonesian words with {0}, {1}… where something is filled in:  "{0} scene dipilih".
// English may repeat or move them, and choose a form by number:  "{0} {0#scene|scenes} selected".

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from '@babel/parser';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const MARK = /\u0001(\d+)\u0002/g;
const ATTRS = 'aria-label|title|placeholder|alt|data-hint|data-short|content';

/** Texts in a piece of HTML or plain text: where they stand and what they say. */
function textsIn(s) {
  const out = [];
  const add = (from, to) => {
    let a = from;
    let b = to;
    while (a < b && /\s/.test(s[a])) a++;
    while (b > a && /\s/.test(s[b - 1])) b--;
    // Something filled in at the very edge needs no translating; inside a sentence it does.
    const words = s.slice(a, b).replace(MARK, '');
    if (b > a && /\p{L}{2}/u.test(words)) out.push([a, b]);
  };
  if (!/<[a-z/!]/i.test(s)) {
    add(0, s.length);
    return out;
  }
  let at = 0;
  const tag = /<(?:[a-z][^<>]*|\/[a-z][^<>]*|!--[^]*?--)>/gi;
  for (const m of s.matchAll(tag)) {
    add(at, m.index);
    for (const a of m[0].matchAll(new RegExp(`\\s(?:${ATTRS})="([^"]*)"`, 'g'))) {
      const from = m.index + a.index + a[0].length - 1 - a[1].length;
      add(from, from + a[1].length);
    }
    at = m.index + m[0].length;
  }
  add(at, s.length);
  return out;
}

const plain = (raw) => raw.replace(/\\(u\{([0-9a-f]+)\}|u([0-9a-f]{4})|x([0-9a-f]{2})|\n|[^])/gi, (_, c, a, b, d) => (a || b || d ? String.fromCodePoint(parseInt(a ?? b ?? d, 16)) : c === 'n' ? '\n' : c === 't' ? '\t' : c === '\n' ? '' : c));

/** Key and the numbers of what is filled in, in order of appearance. */
function keyOf(raw) {
  const args = [];
  const key = plain(raw.replace(MARK, (_, n) => `\u0001${args.push(Number(n)) - 1}\u0002`)).replace(MARK, '{$1}');
  return { key: key.replace(/\s+/g, ' '), args };
}

/** Is this literal something else than a text: a module, a property, a type? */
function notText(node, p, key) {
  if (!p) return true;
  if (/^(Import|Export)\w*Declaration$|^ImportExpression$|^TS/.test(p.type) && !/^TS(As|Satisfies|NonNull)Expression$/.test(p.type)) return true;
  if (/^(ObjectProperty|ObjectMethod|ClassProperty|ClassMethod)$/.test(p.type) && key === 'key') return true;
  if (/MemberExpression$/.test(p.type) && key === 'property') return true;
  if (p.type === 'SwitchCase' && key === 'test') return true;
  return p.type === 'CallExpression' && p.callee.type === 'Import';
}
/** Types hold no texts; the expression inside "x as T" does. */
const skipNode = (n) => /^TS/.test(n.type) && !/^TS(As|Satisfies|NonNull|Instantiation)Expression$|^TSParameterProperty$/.test(n.type);

/** Calls `see(key)` for every text; where it returns true the text becomes a lookup. Returns the new code. */
export function visit(code, file, see) {
  const ast = parse(code, { sourceType: 'module', plugins: ['typescript'], sourceFilename: file });
  const src = (n) => code.slice(n.start, n.end);
  const tick = (raw) => raw.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
  const walk = (node, parent, name) => {
    if (node.type === 'StringLiteral' || (node.type === 'TemplateLiteral' && !node.expressions.length)) {
      const text = src(node);
      if (parent?.type === 'TaggedTemplateExpression') return text;
      // Dates and numbers in the language of the screen; the voice that reads the script stays as it is.
      if (text === "'id-ID'" && parent?.type === 'CallExpression' && /\.toLocale\w+$/.test(src(parent.callee))) return '__loc';
      if (notText(node, parent, name)) return text;
      const raw = text.slice(1, -1);
      const hits = textsIn(raw).map(([a, b]) => [a, b, keyOf(raw.slice(a, b))]).filter((h) => see(h[2].key));
      if (!hits.length) return text;
      if (hits.length === 1 && hits[0][0] === 0 && hits[0][1] === raw.length) return `__t(${JSON.stringify(hits[0][2].key)})`;
      const safe = (s) => (text[0] === '`' ? s : tick(s).replace(/\\'/g, "'"));
      let out = '`';
      let at = 0;
      for (const [a, b, k] of hits) {
        out += `${safe(raw.slice(at, a))}\${__t(${JSON.stringify(k.key)})}`;
        at = b;
      }
      return `${out}${safe(raw.slice(at))}\``;
    }
    if (node.type === 'TemplateLiteral') {
      if (parent?.type === 'TaggedTemplateExpression') return src(node);
      const inner = node.expressions.map((e) => walk(e, node, 'expressions'));
      const raw = node.quasis.reduce((s, q, i) => s + (i ? `\u0001${i - 1}\u0002` : '') + code.slice(q.start, q.end), '');
      const fill = (s) => s.replace(MARK, (_, n) => `\${${inner[Number(n)]}}`);
      let out = '`';
      let at = 0;
      for (const [a, b] of textsIn(raw)) {
        const k = keyOf(raw.slice(a, b));
        if (!see(k.key)) continue;
        out += `${fill(raw.slice(at, a))}\${__t(${JSON.stringify(k.key)}${k.args.length ? `, ${k.args.map((n) => `(${inner[n]})`).join(', ')}` : ''})}`;
        at = b;
      }
      return `${out}${fill(raw.slice(at))}\``;
    }
    // Everything else as it was, with its changed children.
    const kids = [];
    for (const [k, v] of Object.entries(node)) {
      if (k === 'leadingComments' || k === 'trailingComments' || k === 'innerComments' || k === 'loc' || k === 'extra') continue;
      for (const c of Array.isArray(v) ? v : [v]) if (c && typeof c.type === 'string' && typeof c.start === 'number' && !skipNode(c)) kids.push([c, k]);
    }
    kids.sort((a, b) => a[0].start - b[0].start);
    let out = '';
    let at = node.start;
    for (const [c, k] of kids) {
      // { a } is one node twice.
      if (c.start < at) continue;
      const now = walk(c, node, k);
      if (now === src(c)) continue;
      out += code.slice(at, c.start) + now;
      at = c.end;
    }
    return out + code.slice(at, node.end);
  };
  return code.slice(0, ast.program.start) + walk(ast.program) + code.slice(ast.program.end);
}

/** Texts of a page of HTML. */
export function pageTexts(html) {
  const body = html.replace(/<(script|style)\b[^]*?<\/\1>/g, '').replace(/<!--[^]*?-->/g, '');
  return [...new Set(textsIn(body).map(([a, b]) => body.slice(a, b).replace(/\s+/g, ' ').replace(/&amp;/g, '&')))];
}

const files = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : e.name.endsWith('.ts') && !e.name.endsWith('.d.ts') ? [join(dir, e.name)] : []));
/** Files whose words are the script's or a file format's, never the screen's. */
export const SKIP = /^src\/(convert\/(docx|rtf|lines|xml|blocks|text|osf)|fdx\/|fountain\/|icons|i18n|editor\/(suggest|schema|typed|restore|scenes|story)\.|layout\/|sample|model\/(numbering|sun|anchor|types|elements-x)|pdf\/(shape|encrypt|compose|protect|tracecode))/;

/** Still, when such a file cannot be read or has something to tell, that sentence is for the person. */
const spoken = (f) => !/^src\/(sample|icons|i18n)/.test(f);
const SAID = /\p{Ll}{3,} .*\.$|^XML rusak|^Tanpa judul$/u;

/** Names for the machine: selectors, keys, events, colours, file types. A single small word that people do read has to be
 * named in the dictionary by hand ("siang"). */
const MACHINE = /^(?:[#.[:][^]*|--?[\w-]+|[a-z][\w-]*(?:[:./#,=|][\w\-./#:,=|*{}]*)*|[\w-]+\/[\w.+*-]+[^]*|[A-Z][A-Za-z]*(?:Error|Event|Element)|(?:https?|data|blob|kinotura|content):[^]*|[\w*>:.#\[\]="'~^$-]+(?:[ ,>+]+[\w*>:.#\[\]="'()~^$|-]+)*\{[^]*|\([a-z-]+: ?[\w-]+\))$/;
const machine = (k, d) => !Object.hasOwn(d.texts, k) && (MACHINE.test(k.replace(/\{\d+\}/g, 'x')) || /(?:^|[ >])(?!\.(?:fdx|kinotura|fountain|pdf|docx?|ics|csv|sex|mmsx|txt|html|rtf)\b)[.#\[:][\w-]|^(?:dialog|button|input|select|textarea|body|html|label|section)\b.*[[.:#>]|\[data-|:is\(|:not\(/.test(k));

/** Every text in the source → the files it is in. */
export function allTexts() {
  const out = new Map();
  const d = dictionary();
  for (const f of files('src')) {
    const skipped = SKIP.test(f);
    if (skipped && !spoken(f)) continue;
    visit(readFileSync(join(ROOT, f), 'utf8'), f, (k) => (machine(k, d) || (skipped && !SAID.test(k)) || out.set(k, [...(out.get(k) ?? []), f]), false));
  }
  for (const k of pageTexts(readFileSync(join(ROOT, 'index.html'), 'utf8'))) out.set(k, [...(out.get(k) ?? []), 'index.html']);
  return out;
}

/** The dictionary: { texts: {id: en}, same: [texts that are not translated] }. */
export const dictionary = () => JSON.parse(readFileSync(join(ROOT, 'src/i18n/en.json'), 'utf8'));

/** What the browser loads before anything else when English is chosen. */
export function runtime(texts) {
  return `(()=>{const D=${JSON.stringify(texts)};
const fill=(s,a)=>s.replace(/\\{(\\d+)(?:#([^|}]*)\\|([^}]*))?\\}/g,(_,n,one,many)=>one===undefined?a[n]:String(a[n]).replace(/<[^>]*>/g,'').trim()==='1'?one:many);
window.__loc='en-GB';window.__t=(k,...a)=>fill(Object.hasOwn(D,k)?D[k]:k,a);
window.__translatePage=()=>{document.documentElement.lang='en';const w=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
const put=(s)=>{const k=s.trim().replace(/\\s+/g,' ');return k&&Object.hasOwn(D,k)?s.replace(s.trim(),()=>D[k]):null};
for(let n=w.nextNode();n;n=w.nextNode()){if(/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName))continue;const t=put(n.data);if(t!==null)n.data=t}
for(const e of document.querySelectorAll('*'))for(const a of ${JSON.stringify(ATTRS.split('|'))}){const v=e.getAttribute(a);const t=v&&put(v);if(t)e.setAttribute(a,t)}}})();`;
}

/** Vite: looks texts up in the built app, and serves the dictionary. */
export function i18nPlugin() {
  const d = dictionary();
  const has = (k) => Object.hasOwn(d.texts, k);
  return {
    name: 'kinotura-i18n',
    enforce: 'pre',
    transform(code, id) {
      const f = relative(ROOT, id.split('?')[0]).replace(/\\/g, '/');
      if (!f.startsWith('src/') || !f.endsWith('.ts') || process.env.VITEST) return null;
      const skipped = SKIP.test(f);
      if (skipped && !spoken(f)) return null;
      const next = visit(code, f, skipped ? (k) => SAID.test(k) && has(k) : has);
      return next === code ? null : { code: next, map: null };
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'i18n-en.js', source: runtime(d.texts) });
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => (req.url?.endsWith('/i18n-en.js') ? (res.setHeader('Content-Type', 'text/javascript'), res.end(runtime(dictionary().texts))) : next()));
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const d = dictionary();
  const known = new Set([...Object.keys(d.texts), ...d.same]);
  const all = allTexts();
  const missing = [...all].filter(([k]) => !known.has(k));
  if (process.argv[2] === '--json') console.log(JSON.stringify(missing.map(([k, f]) => [k, f[0]])));
  else {
    for (const [k, f] of missing) console.log(`${f[0]}\t${k}`);
    const old = [...known].filter((k) => !all.has(k));
    console.log(`${all.size} teks, ${missing.length} belum ada di kamus, ${old.length} tidak dipakai lagi${old.length ? `:\n${old.join('\n')}` : ''}`);
  }
}
