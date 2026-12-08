// The keyboard shortcut sheet. Built from the same data as the editor keymap (view.ts): element keys are
// the first nine buttons of the format's toolbar, so the sheet changes with the format and never lies.

import type { ElementType } from './model/types';

export interface Shortcut {
  keys: string[];
  what: string;
}
export interface ShortcutGroup {
  title: string;
  items: Shortcut[];
}

export function shortcutGroups(toolbar: ElementType[], label: (t: ElementType) => string, mac: boolean): ShortcutGroup[] {
  const mod = mac ? '⌘' : 'Ctrl';
  const shift = mac ? '⇧' : 'Shift';
  return [
    {
      title: 'Elemen',
      items: [
        { keys: ['Enter'], what: 'Baris baru dengan elemen berikutnya (Scene → Action, Character → Dialogue…)' },
        { keys: ['Tab'], what: 'Ganti elemen baris ini (Action → Character → Transition…)' },
        { keys: [shift, 'Tab'], what: 'Ganti elemen ke arah sebaliknya' },
        ...toolbar.slice(0, 9).map((t, i) => ({ keys: [mod, String(i + 1)], what: label(t) })),
      ],
    },
    {
      title: 'Gaya teks',
      items: [
        { keys: [mod, 'B'], what: 'Tebal' },
        { keys: [mod, 'I'], what: 'Miring' },
        { keys: [mod, 'U'], what: 'Garis bawah' },
        { keys: [mod, shift, 'X'], what: 'Coret' },
      ],
    },
    {
      title: 'Menulis',
      items: [
        { keys: [mod, 'Z'], what: 'Urungkan' },
        { keys: [mod, 'Y'], what: 'Ulangi' },
        { keys: [mod, shift, 'Z'], what: 'Ulangi' },
        { keys: [mod, 'D'], what: 'Dialog berdampingan (dual dialogue) di ucapan ini' },
        { keys: ['↑', '↓', 'Enter'], what: 'Pilih saran nama tokoh / lokasi; Esc menutup saran' },
      ],
    },
    {
      title: 'File & tampilan',
      items: [
        { keys: [mod, 'S'], what: 'Simpan sebagai .fdx' },
        { keys: [mod, 'F'], what: 'Cari & ganti' },
        { keys: [mod, 'scroll'], what: 'Perbesar / perkecil halaman' },
        { keys: [mod, '/'], what: 'Buka daftar pintasan ini' },
      ],
    },
  ];
}

export const isMac = (): boolean => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
