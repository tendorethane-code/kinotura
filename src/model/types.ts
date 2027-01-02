// Semantic model of a script. The app owns this model; .fdx is an import/export contract.

import type { Span } from './anchor';
import type { ElementSpec } from './elements';

export type ElementType =
  | 'scene'
  | 'action'
  | 'character'
  | 'parenthetical'
  | 'dialogue'
  | 'transition'
  | 'shot'
  | 'general'
  | 'act'
  | 'endact'
  | 'lyrics'
  | 'sfx'
  | 'music'
  | 'cast'
  | 'video'
  | 'audio';

export type FormatId = 'film' | 'series' | 'sitkom' | 'teater' | 'radio' | 'av';

/** Title page as fields the writer fills in (Kinotura's own form, Fountain keys). */
export interface TitleFields {
  title?: string;
  credit?: string;
  author?: string;
  source?: string;
  draftDate?: string;
  contact?: string;
  notes?: string;
}

/** One line of a title page, top to bottom; an empty text is a blank line. */
export interface TitleLine {
  text: string;
  align: 'left' | 'center' | 'right';
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Starts a new title page. */
  newPage?: boolean;
}

export interface TitlePage {
  fields?: TitleFields;
  /** Lines from an imported file (.fdx TitlePage). Replaced when the writer edits the fields. */
  lines?: TitleLine[];
  /** True once edited in Kinotura: the .fdx TitlePage is regenerated from `fields` on save. */
  edited?: boolean;
  /** Draft/date above the contact instead of on the same lines. */
  stacked?: boolean;
}

export interface PrintSettings {
  sceneNumbers?: boolean;
  /** Text at the bottom of a page where dialogue breaks; empty = none. */
  more?: string;
  /** Added to the character cue at the top of the next page; empty = none. */
  contd?: string;
  /** Repeat the character cue at the top of the page where a speech continues (default true). */
  repeatCue?: boolean;
  /** "(CONT'D)" when a character speaks again after only action in the same scene. */
  autoContd?: boolean;
  /**
   * Characters per line: 'standard' = 10 per inch (Courier 12pt); 'writerduet' fits one more per
   * line, like WriterDuet's PDFs (matched 446/446 lines on the owner's script).
   */
  grid?: 'standard' | 'writerduet';
  /** Paper: US Letter (default) or A4. */
  pageSize?: 'letter' | 'a4';
  /** Print "1." on the first script page (WriterDuet does; Final Draft does not). */
  numberFirstPage?: boolean;
  sceneNumberSides?: 'both' | 'left' | 'right';
  /** Scene numbers are locked: a new scene gets a letter (12A), the others keep theirs. */
  numbersLocked?: boolean;
  /** (CONTINUED) at the bottom and CONTINUED: at the top where a scene goes on to the next page. */
  sceneContinued?: boolean;
  /** Count them: CONTINUED: (2). */
  sceneContinuedCount?: boolean;
  /** Number of the first page (default 1). */
  pageStart?: number;
  /** Number of the first scene when numbering automatically. */
  sceneNumberStart?: number;
  /** Allow dialogue / action to continue on the next page (default true). */
  splitDialogue?: boolean;
  splitAction?: boolean;
  /** Final Draft "Break Dialogue and Action at Sentences" (PageLayout); false = a page may end mid-sentence. */
  breakAtSentences?: boolean;
  /** Header and footer text on script pages; {TITLE}, {DATE} and {PAGE} are filled in. */
  header?: string;
  footer?: string;
  /** The same at the sides (`header` and `footer` are the centre). src/model/bands.ts */
  headerLeft?: string;
  headerRight?: string;
  footerLeft?: string;
  footerRight?: string;
  /** false = not on the first script page. */
  headerFirstPage?: boolean;
  footerFirstPage?: boolean;
  /** Header or footer changed in Kinotura: the .fdx gets it on save (otherwise the file keeps its own). */
  bandsEdited?: boolean;
}

/** A run of text with uniform styling. */
export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** Struck through (Final Draft "Strike out"). */
  strike?: boolean;
  /** The FDX Style token it was read as, when not "Strikeout" (kept on save). */
  strikeToken?: string;
  /**
   * Attributes of the FDX <Text> element we do not interpret (Font, Size, Color, unknown Style
   * tokens...). Kept so a file round-trips through Kinotura without losing them.
   */
  extra?: Record<string, string>;
}

export interface Paragraph {
  /** Stable id, never derived from text or position. */
  id: string;
  type: ElementType;
  runs: Run[];
  /** Original FDX Type when it is not one we know (e.g. "Lyrics"); shown as `general`. */
  rawType?: string;
  /** Paragraph attributes other than Type, kept verbatim for round-trip. */
  extraAttrs?: Record<string, string>;
  /** Child elements other than <Text> (SceneProperties, ...), kept as raw XML. */
  extraXml?: string[];
  /** Paragraphs sharing a dualGroup were inside one FDX <DualDialogue>. */
  dualGroup?: number;
  /** Revision set that last changed this paragraph (Final Draft RevisionID); absent = not revised. */
  revision?: number;
  /** On the first paragraph of a dual dialogue: what the FDX wrapper carried, kept for round-trip. */
  dualWrapper?: DualWrapper;
  /** Unknown elements that stood in <Content> just before this paragraph (raw XML, in order). */
  extraBefore?: string[];
  /**
   * Order of the paragraph's children when unknown elements were interleaved with <Text>:
   * "T" = next text run, "X" = next extraXml element. Absent when all extras came first.
   */
  childOrder?: string;
  /** Scene card of a scene heading (Final Draft index card): title, summary, colour. */
  card?: SceneCard;
  /** Locked pages that start at this paragraph (src/editor/locks.ts). Any mark in the script = its pages are locked. */
  pages?: PageMark[];
  /** Other ways to say this line (src/editor/alts.ts). Never printed, never in .fdx. */
  alts?: Alternates;
  /** Omitted scene (on its heading, which then reads OMITTED): the scene as it was, heading first. Never in .fdx. */
  omitted?: Paragraph[];
  /** Story Map: the act and/or sequence that starts at this scene (ids in Script.structure). Never written to .fdx. */
  story?: StoryMark;
}

export interface Alternates {
  /** The one in the script. */
  at: number;
  /** Every version, oldest first; the text of the one at `at` is the paragraph's own. */
  list: Run[][];
}

export interface PageMark {
  /** "10", "10A", "10-11". */
  label: string;
  /** Where in the paragraph the page starts; absent = at its beginning. */
  at?: Span;
}

export interface StoryMark {
  act?: string;
  seq?: string;
}

/** One act or sequence of the plan. Sequences follow the act they belong to in StoryStructure.parts. */
export interface StoryPart {
  id: string;
  level: 'act' | 'seq';
  title: string;
  /** Planned length in pages. An act with sequences uses their sum instead. */
  target?: number;
  /** #rrggbb */
  color?: string;
}

/** The writer's plan (Story Map), in story order. Where each part starts is marked on the scene (Paragraph.story). */
export interface StoryStructure {
  parts: StoryPart[];
}

export interface NoteDoc {
  id: string;
  title: string;
  text: string;
  /** 'private' = the project's private pad (always there, cannot be deleted). */
  kind?: 'private';
  updatedAt?: number;
}

export interface SceneCard {
  title?: string;
  summary?: string;
  /** #rrggbb */
  color?: string;
  /** Changed in Kinotura: the .fdx SceneProperties is updated on save (otherwise kept as it was). */
  edited?: boolean;
}

/** A beat of the Beat Board: an idea or event of the story, before or beside the scenes that carry it. */
export interface Beat {
  id: string;
  title: string;
  text?: string;
  /** #rrggbb */
  color?: string;
  /** Act or sequence of the Story Map it belongs to (StoryPart.id); absent = not placed yet. */
  part?: string;
  /** Scene headings (Paragraph.id) that carry it. */
  scenes?: string[];
  /** Pages the writer expects it to take. */
  pages?: number;
  /** Plot line it belongs to (Plot.id). */
  plot?: string;
}

/** One idea on the mind map (src/model/mind.ts). x and y are its centre. */
export interface MindCard {
  id: string;
  text: string;
  x: number;
  y: number;
  /** 'title' = large and filled, 'note' = small; absent = an ordinary idea. */
  look?: 'title' | 'note';
  /** #rrggbb */
  color?: string;
  /** What it became or came from: a beat, a scene heading (Paragraph.id), a character. */
  beat?: string;
  scene?: string;
  person?: string;
}
export interface MindLine {
  id: string;
  from: string;
  to: string;
  label?: string;
}
export interface MindMap {
  cards: MindCard[];
  lines: MindLine[];
}

/** A plot line (main story, love story…): beats of one line get their own row above the script. */
export interface Plot {
  id: string;
  name: string;
  /** #rrggbb */
  color?: string;
}

/** What the writer knows about a character, by name (capitals, as in the cue). Kinotura-only. */
export interface Person {
  role?: 'main' | 'support' | 'minor';
  age?: string;
  gender?: 'f' | 'm' | 'x';
  /** Short words: pemarah, tuli, perantau… */
  traits?: string[];
  want?: string;
  need?: string;
  notes?: string;
  /** Highlight for this character's speeches. */
  color?: string;
  /** Name of the device voice that reads this character (each device has its own voices). */
  voice?: string;
}

/** Something a scene needs, besides its actors. One entry per thing, with all the scenes it is in. */
export interface BreakdownTag {
  id: string;
  /** Id of a category (src/model/production.ts). */
  cat: string;
  name: string;
  /** Heading ids. */
  scenes: string[];
}
export interface CastInfo {
  /** Cast ID, once given; kept when the script changes. */
  no?: number;
  actor?: string;
  phone?: string;
}
/** Where a location of the script is really shot. Several can share one place. */
export interface Place {
  name?: string;
  address?: string;
  parking?: string;
  hospital?: string;
}
export interface SceneInfo {
  note?: string;
  /** People in the scene who do not speak, and speakers who are only heard. */
  add?: string[];
  drop?: string[];
  /** The text as it was when the scene was planned (a hash): tells that the script has changed since. */
  seen?: string;
}
export interface CallSheet {
  /** General call, "06:30". */
  call?: string;
  wrap?: string;
  /** Times per character: pick-up, make-up, on set. */
  people?: Record<string, { pickup?: string; makeup?: string; set?: string }>;
  /** Call per department. */
  depts?: Record<string, string>;
  /** Location of the base, when it is not simply the place of the first scene. */
  place?: Place;
  weather?: string;
  /** City whose sunrise and sunset are shown, or times typed by hand. */
  city?: string;
  sunrise?: string;
  sunset?: string;
  notes?: string;
  /** Last shared: what the plan and the script were then. */
  sent?: { at: number; plan: string; script: string };
}
export interface ShootDay {
  id: string;
  /** "2027-01-05". */
  date?: string;
  /** Heading ids in shooting order. */
  scenes: string[];
  note?: string;
  sheet?: CallSheet;
}
export interface CrewMember {
  id: string;
  dept: string;
  role?: string;
  name: string;
  phone?: string;
}
export interface Production {
  tags?: BreakdownTag[];
  /** By character name. */
  cast?: Record<string, CastInfo>;
  /** By location as the headings write it. */
  places?: Record<string, Place>;
  /** By heading id. */
  scenes?: Record<string, SceneInfo>;
  days?: ShootDay[];
  /** Weekdays without shooting (0 = Sunday). */
  off?: number[];
  /** Most eighths of a page in one day, for the automatic plan. */
  perDay?: number;
  crew?: CrewMember[];
  /** Company, director and so on, for the head of the sheets. */
  company?: string;
  /** The schedule as last shared: one hash per day. */
  shared?: { at: number; plan: Record<string, string> };
}

/** When a scene happens, where the writer corrected what the heading suggests (src/model/timeline.ts). */
export interface SceneTime {
  /** Day of the story within its period, 1 = the first. Scenes after it count on from here. */
  day?: number;
  /** Timeline.eras id; '' = outside time (dream, imagination). */
  era?: string;
}

/** Chronology of the story. Scenes by heading Paragraph.id. */
export interface Timeline {
  /** Periods in the order they happened; absent = only the present. */
  eras?: { id: string; name: string }[];
  scenes?: Record<string, SceneTime>;
}

/** Changes tracked since a moment (src/model/track.ts). */
export interface Tracking {
  at: number;
  by?: string;
  /** The script at that moment (accepted changes are taken into it). */
  base: Paragraph[];
  /** Who last made each change, by paragraph id. */
  log?: Record<string, { by?: string; at: number; of: string }>;
}

/** Something planted in one scene that pays off in another. Scenes by heading Paragraph.id. */
export interface Setup {
  id: string;
  title: string;
  setup?: string;
  payoff?: string;
}

/** Words written and minutes of writing per day (YYYY-MM-DD), and the goal for a day. */
export interface WritingLog {
  days: Record<string, { w: number; m: number }>;
  goal?: { unit: 'words' | 'minutes'; amount: number };
}

/** A piece cut from the script and kept, with the scene it came from. */
export interface Scrap {
  id: string;
  at: number;
  paragraphs: Paragraph[];
  scene?: string;
}

/** A place the writer wants to find again. */
export interface Bookmark {
  id: string;
  /** Paragraph.id. */
  para: string;
  label?: string;
}

/** A comment on a paragraph (or on words in it). The text itself is never changed by it. */
export interface Comment {
  id: string;
  /** Paragraph.id it is about. */
  para: string;
  /** The words it is about, as they were when it was written. */
  quote?: string;
  /** Where those words stand now (src/model/anchor.ts); follows every edit. */
  span?: Span;
  text: string;
  author?: string;
  /** Role of the author (src/model/marks.ts): gives the colour. */
  role?: string;
  at: number;
  done?: boolean;
  /** Number of changes, and the one in which the words and the done mark last changed (src/model/merge.ts). */
  rev?: number;
  textRev?: number;
  doneRev?: number;
  replies?: { id: string; text: string; author?: string; role?: string; at: number }[];
  /** From the imported .fdx: its ScriptNote XML, kept and written back unless the comment changed. */
  fdx?: string;
}

export interface DualWrapper {
  outerAttrs?: Record<string, string>;
  dualAttrs?: Record<string, string>;
  /** Elements next to <DualDialogue> inside the outer <Paragraph>. */
  outerExtra?: string[];
  /** Non-paragraph elements inside <DualDialogue>. */
  dualExtra?: string[];
  /** Order inside the outer <Paragraph>: "D" = the DualDialogue, "X" = next outerExtra. */
  outerOrder?: string;
  /** Order inside <DualDialogue>: "P" = next paragraph, "X" = next dualExtra. */
  dualOrder?: string;
}

export interface Script {
  title: string;
  format?: FormatId;
  paragraphs: Paragraph[];
  titlePage?: TitlePage;
  /** Element layout carried by an imported .fdx (ElementSettings), over the format's defaults. */
  elementOverrides?: Partial<Record<ElementType, Partial<ElementSpec>>>;
  print?: PrintSettings;
  /** Revision mode: when active, every edited paragraph is marked with the current set. */
  revisionMode?: { active: boolean; set: number; /** Date of each set as printed in the header, by set id. */ dates?: Record<string, string> };
  /** Unknown elements at the end of <Content>, after the last paragraph. */
  contentTail?: string[];
  /** Kinotura-only documents of the project (private notes, character bible…): never in .fdx or the PDF. */
  notes?: NoteDoc[];
  /** Story Map plan (Kinotura-only, like notes). */
  structure?: StoryStructure;
  /** Beat Board, in story order. */
  beats?: Beat[];
  plots?: Plot[];
  /** Loose ideas and how they hang together. */
  mind?: MindMap;
  timeline?: Timeline;
  /** Breakdown, shooting schedule and call sheets (src/model/production.ts). Never in .fdx. */
  production?: Production;
  track?: Tracking;
  /** Character notes by name. */
  people?: Record<string, Person>;
  setups?: Setup[];
  comments?: Comment[];
  /** Deleted comments by id (src/model/merge.ts), so an older copy of the script does not bring them back. */
  gone?: Record<string, number>;
  /** Laci potongan: lines taken out of the script but kept. */
  scraps?: Scrap[];
  /** Issues of Cek kesehatan naskah the writer waved away (HealthIssue.key). */
  healthOk?: string[];
  bookmarks?: Bookmark[];
  writing?: WritingLog;
  /** Show the speeches of characters with a colour highlighted. */
  highlight?: boolean;
  /**
   * The imported FDX document with an empty <Content>. Everything outside Content (title page,
   * element settings, header/footer...) is kept from here when saving back.
   */
  fdxShell?: string;
}

export function paragraphText(p: Paragraph): string {
  return p.runs.map((r) => r.text).join('');
}

export function newId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function makeParagraph(type: ElementType, text = ''): Paragraph {
  return { id: newId(), type, runs: text ? [{ text }] : [] };
}
