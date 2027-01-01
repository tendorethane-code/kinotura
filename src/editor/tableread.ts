import { characterName } from '../model/elements';
import { paragraphText, type Paragraph, type Person } from '../model/types';

// Table read: the script read aloud with the device's own voices (Web Speech API), one voice per
// character and a narrator for action. Voice quality and Indonesian voices depend on the device.

export interface ReadOptions {
  rate: number;
  readHeadings: boolean;
  readActions: boolean;
  readParentheticals: boolean;
  onParagraph: (index: number | null) => void;
}

export interface Cast {
  narrator: SpeechSynthesisVoice | null;
  voices: Map<string, { voice: SpeechSynthesisVoice | null; pitch: number }>;
}

export const speechSupported = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

export function availableVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  const all = speechSynthesis.getVoices();
  const id = all.filter((v) => /^id|^in/i.test(v.lang));
  return id.length ? [...id, ...all.filter((v) => !id.includes(v)).filter((v) => /^en/i.test(v.lang))] : all;
}

/** Give every character a voice; with few voices, the pitch varies so speakers stay distinct. */
export function castFor(paragraphs: Paragraph[], people: Record<string, Person> = {}): Cast {
  const voices = availableVoices();
  const names = [...new Set(paragraphs.filter((p) => p.type === 'character').map((p) => characterName(paragraphText(p))).filter(Boolean))];
  const pitches = [1, 0.8, 1.25, 0.9, 1.12, 0.7, 1.35];
  const cast: Cast = { narrator: voices[0] ?? null, voices: new Map() };
  names.forEach((n, i) => {
    // The voice the writer chose, if this device has it.
    const own = people[n]?.voice ? voices.find((v) => v.name === people[n].voice) : undefined;
    if (own) {
      cast.voices.set(n, { voice: own, pitch: 1 });
      return;
    }
    const voice = voices.length > 1 ? voices[(i + 1) % voices.length] : voices[0] ?? null;
    cast.voices.set(n, { voice, pitch: pitches[i % pitches.length] });
  });
  return cast;
}

export class TableRead {
  private queue: { index: number; text: string; voice: SpeechSynthesisVoice | null; pitch: number }[] = [];
  private at = 0;
  playing = false;

  constructor(private readonly opts: ReadOptions) {}

  start(paragraphs: Paragraph[], from: number, cast: Cast): void {
    this.stop();
    let speaker = '';
    this.queue = [];
    paragraphs.forEach((p, index) => {
      if (index < from) {
        if (p.type === 'character') speaker = characterName(paragraphText(p));
        return;
      }
      const text = paragraphText(p).trim();
      if (!text) return;
      if (p.type === 'character') {
        speaker = characterName(text);
        return;
      }
      if (p.type === 'dialogue' || p.type === 'lyrics') {
        const v = cast.voices.get(speaker) ?? { voice: cast.narrator, pitch: 1 };
        this.queue.push({ index, text, voice: v.voice, pitch: v.pitch });
        return;
      }
      if (p.type === 'parenthetical') {
        if (this.opts.readParentheticals) this.queue.push({ index, text: text.replace(/[()]/g, ''), voice: cast.narrator, pitch: 1 });
        return;
      }
      speaker = '';
      if (p.type === 'scene' || p.type === 'shot') {
        if (this.opts.readHeadings) this.queue.push({ index, text: text.replace(/\bINT\./i, 'Interior.').replace(/\bEXT\.|\bEKST\./i, 'Eksterior.'), voice: cast.narrator, pitch: 1 });
        return;
      }
      if (this.opts.readActions) this.queue.push({ index, text, voice: cast.narrator, pitch: 1 });
    });
    this.at = 0;
    this.playing = true;
    this.next();
  }

  private next(): void {
    if (!this.playing) return;
    const item = this.queue[this.at++];
    if (!item) {
      this.stop();
      return;
    }
    this.opts.onParagraph(item.index);
    const u = new SpeechSynthesisUtterance(item.text);
    if (item.voice) {
      u.voice = item.voice;
      u.lang = item.voice.lang;
    } else u.lang = 'id-ID';
    u.pitch = item.pitch;
    u.rate = this.opts.rate;
    u.onend = () => this.next();
    u.onerror = () => this.next();
    speechSynthesis.speak(u);
  }

  pause(): void {
    if (speechSupported()) speechSynthesis.pause();
  }

  resume(): void {
    if (speechSupported()) speechSynthesis.resume();
  }

  setRate(rate: number): void {
    this.opts.rate = rate;
  }

  configure(o: Partial<Omit<ReadOptions, 'onParagraph'>>): void {
    Object.assign(this.opts, o);
  }

  stop(): void {
    this.playing = false;
    if (speechSupported()) speechSynthesis.cancel();
    this.opts.onParagraph(null);
  }
}
