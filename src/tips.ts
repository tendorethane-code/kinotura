// Short tips inside the app: one strip at the top of a screen the first time it is opened, and all of them together in
// the menu. Each says something the screen does not show by itself. Never a pop-up, never twice.

import { icon } from './icons';

export interface Tip {
  /** Id of the screen (section) it belongs to; absent = only in the list. */
  screen?: string;
  title: string;
  text: string;
}

export const TIPS: Tip[] = [
  { title: 'Ganti elemen tanpa menyentuh toolbar', text: 'Enter menuju elemen berikutnya, Tab menggantinya. Awali baris dengan INT. atau EXT. untuk membuat scene baru.' },
  { title: 'Menulis di tengah', text: 'Tombol Tengah untuk THE END atau judul bagian. Tekan sekali lagi untuk mengembalikannya.' },
  { screen: 'cards', title: 'Cards', text: 'Satu kartu untuk satu scene. Memindahkan kartu ikut memindahkan scene-nya di naskah, dan Urungkan mengembalikannya.' },
  { screen: 'beats', title: 'Beat Board', text: 'Seret beat lewat pegangan di pojoknya ke Act mana pun. Tombol ⋯ menjadikannya scene baru di naskah.' },
  { screen: 'mind', title: 'Mind Map', text: 'Ketuk dua kali di tempat kosong untuk kartu baru. Tarik salah satu titik di pinggir kartu untuk membuat cabang, atau lepaskan di kartu lain untuk menghubungkannya.' },
  { screen: 'story', title: 'Story Map', text: 'Act dan Sequence menempel di scene tempat ia dimulai. Geser jari di peta untuk melihat scene-nya, lalu bandingkan target dengan panjang yang sebenarnya.' },
  { title: 'Garis struktur', text: 'Act, Sequence, beat, dan scene di atas naskah, lengkap dengan nomor halaman. Nyalakan dari menu atau panel Scenes, lalu ketuk satu bagian untuk membukanya. Di HP dan tablet, geser ke samping.' },
  { title: 'Layar terbagi dua', text: 'Di tablet dan laptop, tombol di samping Ekspor menaruh bagian lain naskah, catatan, Cards, atau satu tokoh di sebelah naskah. Geser garis di tengahnya untuk mengatur lebarnya.' },
  { screen: 'timeline', title: 'Kronologi', text: 'Hari dihitung sendiri dari PAGI, SIANG, MALAM, dan kata seperti FLASHBACK atau 3 HARI KEMUDIAN. Ketuk satu scene untuk membetulkan harinya, scene sesudahnya ikut menyesuaikan.' },
  { screen: 'people', title: 'Tokoh', text: 'Ketuk satu tokoh untuk catatan, warna dialog, dan suaranya. Lama tampil adalah perkiraan: satu halaman kira-kira satu menit.' },
  { screen: 'navigator', title: 'Tabel scene', text: 'Heading dan ringkasan bisa diubah langsung di tabel. Unduh CSV berisi persis yang sedang tampil.' },
  { screen: 'compare', title: 'Bandingkan versi', text: 'Hijau ditambah, merah dihapus, kuning diubah, biru dipindah. Tiap perubahan bisa dikembalikan satu per satu.' },
  { title: 'Komentar', text: 'Pilih kata di naskah, lalu ketuk tombol pena di samping Urungkan. Komentar ikut di file Proyek Kinotura, tetapi tidak pernah masuk .fdx atau PDF.' },
  { title: 'Menulis bergantian dengan orang lain', text: 'Kirim file Proyek Kinotura. Saat file itu kembali, pilih “Ambil komentarnya saja” supaya naskah yang sudah kamu lanjutkan tidak berubah.' },
  { title: 'Cadangan', text: 'Naskah tersimpan di perangkat ini. Ekspor Proyek Kinotura sesekali dan simpan di tempat lain, misalnya Google Drive.' },
  { title: 'Folder', text: 'Di Naskah saya, satu folder bisa dipakai untuk satu proyek berisi beberapa naskah. Pilihan tiap naskah ada di tombol ⋯.' },
];

const KEY = 'kinotura:tips';
function read(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** The strip for this screen, unless it was read before. `root` is the screen's section. */
export function showTip(root: HTMLElement): void {
  const box = root.querySelector('.cards-scroll');
  const tip = TIPS.find((t) => t.screen === root.id);
  if (!box || !tip || read().includes(root.id) || box.querySelector(':scope > .tip')) return;
  const el = document.createElement('div');
  el.className = 'tip';
  el.innerHTML = `${icon('bulb')}<p></p><button type="button" class="pill">Mengerti</button>`;
  el.querySelector('p')!.textContent = tip.text;
  el.querySelector('button')!.addEventListener('click', () => {
    localStorage.setItem(KEY, JSON.stringify([...new Set([...read(), root.id])]));
    el.remove();
  });
  box.prepend(el);
}

export function renderTips(box: HTMLElement): void {
  box.innerHTML = TIPS.map(() => '<section><h3></h3><p></p></section>').join('');
  box.querySelectorAll('section').forEach((s, i) => {
    s.querySelector('h3')!.textContent = TIPS[i].title;
    s.querySelector('p')!.textContent = TIPS[i].text;
  });
}

/** Show the strips again on every screen. */
export const resetTips = (): void => localStorage.removeItem(KEY);
