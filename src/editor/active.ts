import { BASE, PROFILES, profileOf, specsFor, type FormatProfile, type Specs } from '../model/elements';
import type { Person, PrintSettings, Script } from '../model/types';

// The open script's format, element specs and print settings, read by the editor's schema
// rendering and commands (they are created once and cannot take parameters).

let specs: Specs = BASE;
let profile: FormatProfile = PROFILES.film;
let print: PrintSettings = {};
let revision: Script['revisionMode'];
let title = '';

export function setActiveScript(s: Pick<Script, 'format' | 'elementOverrides' | 'print' | 'revisionMode'> & { title?: string }): void {
  title = s.title ?? '';
  specs = specsFor(s);
  profile = profileOf(s);
  print = s.print ?? {};
  revision = s.revisionMode;
}

/** For {TITLE} in the header and footer. */
export function setActiveTitle(t: string): void {
  title = t;
}

let people: Record<string, Person> | undefined;
/** Characters with a colour, while highlighting is on (read by the side-by-side view of dual dialogue). */
export function setSpeechColors(p: Record<string, Person> | undefined): void {
  people = p;
}

/** Print settings changed outside the settings dialog (e.g. scene numbers from the PDF dialog). */
export function setActivePrint(p: PrintSettings): void {
  print = p;
}

export function setRevisionMode(r: Script['revisionMode']): void {
  revision = r;
}

export const active = {
  get specs(): Specs {
    return specs;
  },
  get profile(): FormatProfile {
    return profile;
  },
  get print(): PrintSettings {
    return print;
  },
  get title(): string {
    return title;
  },
  get people(): Record<string, Person> | undefined {
    return people;
  },
  get revision(): Script['revisionMode'] {
    return revision;
  },
};

/** CSS for the paper view: each element's indent, width and spacing from its spec (1in = 6em). */
export function elementCss(s: Specs): string {
  const rules: string[] = [];
  for (const [type, e] of Object.entries(s)) {
    const sel = `.script p.el-${type}`;
    const deco = [e.underline && 'underline'].filter(Boolean).join(' ') || 'none';
    rules.push(
      `${sel}{margin-left:${((e.left - 1.5) * 6).toFixed(2)}em;width:${((e.right - e.left) * 6).toFixed(2)}em;` +
        `margin-top:${e.spaceBefore}em;text-align:${e.align};text-indent:${(e.firstIndent * 6).toFixed(2)}em;` +
        `text-transform:${e.uppercase ? 'uppercase' : 'none'};font-weight:${e.bold ? 700 : 400};` +
        `font-style:${e.italic ? 'italic' : 'normal'};text-decoration:${deco};line-height:${e.spacing}em}`,
    );
    // Phone, flow view: no paper, indents in proportion to the 6in text column.
    rules.push(
      `@media (max-width:640px){body.view-flow ${sel}{margin-left:${(((e.left - 1.5) / 6) * 100).toFixed(1)}%;width:auto;` +
        `margin-right:${(((7.5 - e.right) / 6) * 100).toFixed(1)}%;margin-top:${(e.spaceBefore * 1.4).toFixed(1)}em;` +
        `line-height:${(1.4 * e.spacing).toFixed(1)}em}}`,
    );
  }
  return rules.join('\n');
}
