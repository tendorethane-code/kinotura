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
        { keys: ['Enter'], what: 'Baris baru, elemen berikutnya' },
        { keys: ['Tab'], what: 'Ganti elemen baris ini' },
        { keys: [shift, 'Tab'], what: 'Ganti elemen, arah sebaliknya' },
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
        { keys: [mod, 'D'], what: 'Dialog berdampingan' },
        { keys: [mod, 'E'], what: 'Tulis di tengah (THE END)' },
        { keys: [mod, mac ? '⌥' : 'Alt', 'M'], what: 'Komentar di baris atau teks terpilih' },
        { keys: [mod, mac ? '⌥' : 'Alt', 'B'], what: 'Pasang atau lepas penanda' },
        { keys: ['↑', '↓', 'Enter'], what: 'Pilih saran (Esc menutup)' },
      ],
    },
    {
      title: 'File & tampilan',
      items: [
        { keys: [mod, 'S'], what: 'Simpan sebagai .fdx' },
        { keys: [mod, 'F'], what: 'Cari & ganti' },
        { keys: [mod, '\\'], what: 'Sembunyikan atau tampilkan toolbar' },
        { keys: [mod, mac ? '⌥' : 'Alt', 'L'], what: 'Garis struktur di atas naskah' },
        { keys: [mod, mac ? '⌥' : 'Alt', 'S'], what: 'Layar terbagi dua' },
        { keys: [mod, 'scroll'], what: 'Perbesar atau perkecil' },
        { keys: [mod, '/'], what: 'Daftar pintasan ini' },
      ],
    },
  ];
}

export const isMac = (): boolean => /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
