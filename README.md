# Kinotura

Aplikasi gratis untuk menulis naskah film, series, sitkom, teater, radio, dan iklan. Jalan di browser (iPad, HP, laptop), bisa dipasang seperti
aplikasi, dan tetap bekerja tanpa internet. Membuka dan menyimpan `.fdx`.

- Aplikasi: https://tendorethane-code.github.io/kinotura/
- Perkenalan: https://tendorethane-code.github.io/kinotura/tentang/
- Android (8 ke atas) dan Windows (10 dan 11): https://github.com/tendorethane-code/kinotura/releases/latest

Status: menuju **v1** (daftar pekerjaan: `docs/TUGAS.md`).

## Isinya

**Menulis.** Enter dan Tab mengikuti kebiasaan Final Draft; saran nama tokoh, lokasi, waktu, dan transisi; elemen dikenali dari ketikan (`INT.`, `NAMA:`,
`(`, `CUT TO:`); tampilan halaman seperti PDF atau tampilan alir di HP; dialog berdampingan; teks tengah (THE END); mode mesin tik; cari dan ganti;
baca naskah dengan suara, satu suara per tokoh; target harian dan sprint; pintasan keyboard Windows dan Mac; bahasa Indonesia dan Inggris.

**Format.** Film, series, sitkom multi-kamera (dengan cast list), teater, radio/podcast, iklan dua kolom (video/audio).

**Menyusun cerita.** Mind Map (kartu bebas yang dihubungkan garis, bisa dijadikan beat atau scene), layar terbagi dua di tablet dan laptop, Cards, Beat Board dengan jalur cerita, Story Map (target dan panjang nyata tiap Act dan Sequence), garis struktur di atas naskah,
kronologi cerita, tabel scene, profil dan jejak tokoh, grafik tempo, setup dan payoff.

**Merapikan.** Cek kesehatan naskah (nama dan lokasi yang mirip, format yang keliru, scene terlalu panjang), pendekkan naskah, ganti nama tokoh di
seluruh naskah, beberapa versi untuk satu baris, laci potongan, komentar per peran, penanda, lacak perubahan, bandingkan dua versi.

**Produksi.** Nomor scene terkunci (12A, A12A), scene OMITTED, halaman terkunci (10A, 10AA), `(CONTINUED)`, set revisi berwarna, breakdown, jadwal syuting,
Day Out of Days, dan call sheet dengan matahari terbit/terbenam.

**File.** Buka: `.fdx`, Fountain, PDF, Word, RTF, teks, halaman web, Celtx, Fade In/Open Screenplay Format, Highland, `.kinotura`. Simpan: `.fdx`, PDF, Word, RTF,
Fountain, teks, halaman web, `.kinotura` (semua data dalam satu file), CSV, `.ics`. Bagian `.fdx` yang tidak dikenal Kinotura ditulis balik apa adanya.

**PDF.** Watermark per penerima, tiga tingkat keamanan, kata sandi (AES-256), jejak tersembunyi untuk mencari tahu salinan siapa yang bocor, cetak scene atau
halaman tertentu, kertas berwarna, aksara di luar Latin.

## Yang belum terbukti

- Pembagian halaman identik dengan dua PDF WriterDuet (446/446 dan 538/538 baris, mode "Seperti WriterDuet"). Kecocokan dengan **Final Draft belum dibandingkan**
  dengan PDF Final Draft asli.
- File asli dari Celtx, Fade In, dan Highland belum pernah dicoba; pembacanya dibuat dari keterangan formatnya.
- Diuji di Chromium, WebKit (mesin Safari, versi Linux), emulator Android, dan Windows. iPad dan HP asli diuji pemilik.
- Aplikasi Android dan Windows lolos uji otomatis (emulator dan Windows Server), belum dicoba di perangkat sungguhan. Login Google di dalamnya belum dicoba
  dengan akun sungguhan.

## Data

Naskah ada **di perangkat itu sendiri** (IndexedDB) dan di file yang kamu simpan atau bagikan. Kinotura tidak punya server. Kalau data browser dihapus, naskahnya
ikut hilang, jadi simpan cadangan: Naskah saya, lalu Cadangkan semua naskah. Pindah perangkat: ekspor sebagai Proyek Kinotura, lalu buka di sana.

Kalau mau, naskah bisa disamakan antar perangkat lewat **Google Drive milikmu sendiri** (Naskah saya, lalu Hubungkan). Izinnya hanya untuk file yang dibuat
Kinotura, dan Google baru dihubungi sesudah kamu menekannya. Sudah diuji dengan tiruan server, belum dengan akun sungguhan.
Kebijakan privasi: https://tendorethane-code.github.io/kinotura/tentang/privasi.html

## Untuk pengembang

```bash
npm ci
npm run dev        # http://localhost:5173/kinotura/
npm test           # vitest; butuh pdftotext/pdftoppm (poppler), pandoc, dan python3 dengan pypdf
npm run typecheck
npm run build      # hasil di dist/
```

Push ke `main` menjalankan tes, lalu memasang situsnya di GitHub Pages. Workflow "Uji aplikasi Android dan Windows" membangun dan menguji pembungkusnya.

| Folder | Isi |
| --- | --- |
| `src/model/` | Model naskah dan semua hitungan tanpa layar: elemen, struktur, kronologi, produksi, komentar, perbandingan |
| `src/layout/` | Pembagian halaman di kisi karakter (tidak pernah dari tampilan browser) |
| `src/editor/` | Editor (ProseMirror): perintah, penanda halaman, kunci, lacak perubahan |
| `src/fdx/`, `src/fountain/`, `src/convert/` | Baca dan tulis file |
| `src/pdf/` | PDF: tata letak, watermark, sandi, jejak, call sheet |
| `src/storage/`, `src/saves.ts`, `src/lastwords.ts` | Penyimpanan lokal, antrean simpan, kata terakhir sebelum halaman ditutup |
| `src/*.ts` | Layar-layarnya |
| `src/i18n/`, `tools/i18n.mjs` | Bahasa Inggris, dipasang saat build |
| `android/`, `windows/`, `src/native.ts` | Pembungkus aplikasi |
| `tools/`, `tests/` | Alat banding layout dan tes |

Keputusan dan alasannya: `docs/KEPUTUSAN.md`. Font naskah: Kinotura Tinta, turunan Courier Prime (OFL, `tools/tinta.py`); huruf aplikasi: Inter (OFL).
