# Serah-terima sesi (MULAI DI SINI)

Terakhir diperbarui: 2026-12-08, akhir sesi kedua (v0.7 live). Daftar lengkap sampai final: `docs/ROADMAP.md` (tunjukkan isinya ke pemilik di chat). Sesi berikutnya: baca file ini sampai
habis, lalu `CLAUDE.md` dan `docs/KEPUTUSAN.md`, lalu kerjakan **Antrean** dari atas.

Transkrip lengkap sesi pertama (disaring, tanpa isi file naskah/email) ada di repo **private**
`tendorethane-code/making-something`, branch `ccr-62300ff0-4ggaor`, file
`sesi/2026-12-05-kinotura/transkrip.md`. Baca bila butuh detail percakapan; ringkasan di bawah ini cukup
untuk lanjut.

## 0. Prompt yang dipakai pemilik untuk melanjutkan

```
Lanjutin proyek Kinotura dari sesi sebelumnya, jangan mulai dari awal.
1. Lampirkan repo tendorethane-code/kinotura (add_repo, akses push), clone, lalu baca SAMPAI HABIS:
   docs/SESI-LANJUTAN.md, CLAUDE.md, dan docs/KEPUTUSAN.md di repo itu.
2. Kalau butuh detail percakapan lama: di repo making-something, fetch branch ccr-62300ff0-4ggaor
   dan baca sesi/2026-12-05-kinotura/transkrip.md.
3. Konfirmasi singkat ke gw: versi sekarang, apa yang udah ada, dan isi Antrean berurutan.
4. Habis itu langsung kerjain Antrean dari nomor 1. Cara kerjanya sama kayak sebelumnya: sparring
   partner, cek klaim GPT/Gemini ke kode, kasih blok pesan buat GPT & Gemini di akhir, pilihan pakai
   dialog pilihan, privasi file gw dijaga, dan push + cek deploy tiap selesai satu batch.
```

Catatan: catatan Kinotura dan transkrip sesi pertama ada di `making-something`, branch `main` (sudah digabung
dari `ccr-62300ff0-4ggaor` pada 2026-12-05; dua branch itu isinya sama).

## 1. Pemilik dan cara kerja

- Pemilik menulis bahasa Indonesia santai ("gw/lu"); jawab dengan gaya yang sama. UI Kinotura berbahasa
  Indonesia.
- Mau **mitra adu gagasan**: uji asumsi, beri kontra-argumen, bilang terus terang kalau sesuatu belum
  terbukti. Akui kesalahan dengan jelas (pernah: v0.1 dilaporkan seolah lengkap; alarm token HAR palsu).
- Saat pemilik perlu memilih, pakai dialog pilihan (AskUserQuestion), bukan dinding teks.
- **Sparring partner lain: ChatGPT dan Gemini.** Pemilik jadi kurir copas. Nilai klaim mereka dengan bukti
  (cek ke kode), tandai VERIFIED/UNVERIFIED, perbaiki yang benar, tolak yang salah dengan alasan, dan
  akhiri jawaban dengan blok "Pesan buat GPT & Gemini (copas)" berbahasa Inggris teknis. GPT bisa membaca
  repo publik; Gemini tidak (hanya menebak dari deskripsi).
- Perangkat pemilik: HP Android, iPad, laptop Windows. Tidak punya Final Draft. Format pertama yang
  dipakai: **film panjang**. Selera nama: modern/Inggris (LumenRead, Riptide); nama app **Kinotura**
  (pilihan pemilik).
- Keputusan platform: semua perangkat pakai PWA selama pengembangan; **APK (HP) dan .exe (laptop) dibungkus
  setelah v1** (bukan sekarang). iPad tetap PWA.
- Target pemilik: gratis, "aplikasi terbaik", fitur Pro/Premium Final Draft + WriterDuet ada di Kinotura,
  lebih nyaman. Ingatkan dengan jujur: yang belum terbukti adalah kecocokan dengan Final Draft (tidak ada
  PDF Final Draft asli) dan uji di perangkat asli.

## 2. Repo dan status

| Repo | Branch | Status |
| --- | --- | --- |
| `tendorethane-code/kinotura` (publik, GitHub Pages) | `main` | v0.6 live di https://tendorethane-code.github.io/kinotura/ ; push ke main = tes + deploy otomatis |
| `tendorethane-code/making-something` (private) | `ccr-62300ff0-4ggaor` | baris Kinotura di README, catatan di CLAUDE.md, transkrip sesi di `sesi/` |
| `tendorethane-code/bookmarklet-decrypt` (private, Recon Kit) | `claude/laporan-har-identitas` | laporan kebocoran data identitas di pembersih HAR (belum ada PR, belum ada perbaikan kode) |

Sesi cloud baru: lampirkan repo yang dibutuhkan dengan `add_repo` (kinotura untuk kerja utama).

## 3. Yang sudah ada (v0.5)

Lihat README untuk daftar lengkap. Inti:
- Editor ProseMirror; format film, series, sitkom multi-kamera, teater, radio/podcast; toolbar per format;
  Enter/Tab ala Final Draft; deteksi INT./EXT./EKST., TO:/KE:, nama kapital, `NAMA:` + Enter, `(`.
- Saran otomatis (tokoh + ekstensi, INT./EXT., lokasi, waktu, transisi); bisa dimatikan.
- Pagination kisi karakter (`src/layout/paginate.ts`): setting elemen dari .fdx, rata/indent/halaman
  baru per paragraf, spasi ganda, MORE/CONT'D, CONT'D otomatis, judul adegan tidak sendirian, potong di
  akhir kalimat (singkatan/inisial dikenali), grafem (Intl.Segmenter), A4/Letter, dialog lebih dari
  satu halaman.
- **Mode WriterDuet** (Pengaturan → Gaya halaman): lebar +1 huruf dan aturan potong WriterDuet yang
  disimpulkan; identik 446/446 (PETUNJUK) dan 538/538 (nebelholm) baris dengan PDF WriterDuet pemilik.
- FDX: baca/tulis, data asing dijaga (atribut, elemen anak + urutannya, elemen di Content, pembungkus
  DualDialogue + urutan, halaman judul, ElementSettings, MoresAndContinueds, PageSize, RevisionID).
- Fountain impor/ekspor (kunci halaman judul Indonesia).
- PDF: halaman judul, gaya teks, nomor halaman/adegan (kiri/kanan, mulai dari), header/footer {TITLE}
  {DATE} {PAGE}, watermark per penerima (pola/tengah/keduanya), tanda revisi `*`.
- Fitur Pro: cari & ganti, laporan (adegan/tokoh/lokasi/durasi, CSV), baca naskah bersuara (Web Speech),
  mode revisi (set warna), mode mesin tik, tema terang/gelap.
- Simpan lokal IndexedDB + riwayat tiap 5 menit; tidak ada sync antar perangkat (pindah lewat .fdx).
- v0.5 (sesi 2026-12-08): mode revisi diperbaiki (lihat tabel review GPT v0.4 di bawah), tampilan
  halaman seperti PDF + zoom (cubit/Ctrl+scroll/tombol), editor lebih ringan (pagination di Web Worker),
  kartu adegan (seret untuk mengurutkan), dual dialogue berdampingan (Ctrl+D), opsi .fdx "Break Dialogue
  and Action at Sentences", riset panduan Final Draft 13 (di `docs/KEPUTUSAN.md`).
- v0.6: temuan review GPT v0.5 (IME + revisi, Summary kartu, dual kepanjangan, worker gagal, anchor
  cubit), uji pemilik (zoom tanpa keyboard, kunci ketik, nomor adegan/halaman di editor, dual lebih
  jelas), kerapian (menu, pengaturan dengan penjelasan, sambutan + tema, kartu berwarna).
- Regresi WriterDuet dicek ulang dengan file pemilik (diunggah 2026-12-08): 446/446 dan 538/538.
- v0.7: ruang kerja (rel kiri, panel Dokumen/Adegan, dokumen proyek: halaman judul + pratinjau,
  catatan pribadi, dokumen tambahan; alat tulis di toolbar), iPad: toolbar di atas keyboard.
  Video contoh dialog berdampingan dibuat dengan Playwright recordVideo + ffmpeg (MP4) untuk pemilik.
- Pelajaran: jangan minta pemilik mengecek sebelum satu bagian selesai dan live.
- 126 tes otomatis (`npm test`).

## 4. Antrean (kerjakan berurutan)

Selesai di sesi 2026-12-08: review GPT v0.4 (mode revisi), kartu adegan, dual dialogue berdampingan, riset
Final Draft (panduan FD13), plus permintaan baru pemilik: tampilan halaman seperti PDF + zoom, dan kinerja.

Hasil review GPT v0.4 (dicek dengan tes yang gagal di kode lama, `tests/revision.test.ts`):
| Klaim | Hasil |
| --- | --- |
| GPT: ganti elemen tidak ditandai | Setengah salah: paragrafnya ketanda, tapi paragraf **sesudahnya** ikut ketanda (salah). Diperbaiki |
| GPT: bold on/off tidak ditandai | Benar. Diperbaiki |
| GPT: RevisionID campuran dilebur | Benar. Sekarang dijaga per potongan teks |
| GPT: `<Revisions>` impor tidak dibaca/diperbarui | Benar. Diperbaiki; dibuat bila file belum punya |
| Gemini: undo/redo | Benar (tanda nyangkut di 2 paragraf setelah undo). Diperbaiki |
| Gemini: split/merge, seleksi lintas paragraf, ganti-semua | Salah: sudah benar di kode lama (dites) |
| Gemini: berhenti di tengah baca naskah | Tidak relevan: baca naskah tidak mengubah dokumen |
| Temuan sendiri | Enter di akhir baris menandai baris itu (salah); paragraf dihapus utuh tidak menandai apa pun (FD menandai) |

Berikutnya: urutan ditentukan pemilik dari `docs/ROADMAP.md` (item bertanda (v1) dulu). Daftar lama:
1. **Setelan default terbaik siap pakai** (pemilik: "nyaman, siap pakai"): usulkan dan terapkan default
   (format film, Letter, nomor adegan, CONT'D, saran, deteksi, tema ikut perangkat, watermark default,
   tampilan halaman/alir) dengan alasan; tanyakan yang selera lewat AskUserQuestion.
2. **Panel proyek seperti WriterDuet**: rel kiri ikon (Dokumen, Kartu, Komentar, Analisis, Alat) + daftar
   dokumen proyek (naskah, catatan pribadi, halaman judul, + tambah dokumen). Satu proyek beberapa dokumen,
   panel bisa disembunyikan, ramah HP. Kartu adegan sudah ada: sambungkan ke rel ini.
3. **Keamanan PDF** (kata sandi buka, cegah cetak/salin): pdf-lib tidak bisa enkripsi; cari pustaka yang
   jalan di browser (lisensi, ukuran) atau jelaskan batas. Watermark tetap lapisan utama.
4. Fitur Pro berikutnya (panduan FD13): papan beat, catatan/komentar (ScriptNote), kunci halaman + halaman
   A/B + nomor adegan terkunci (12A) + Omit Scene, (CONTINUED) adegan, warna halaman revisi di PDF,
   bandingkan draf (Script Compare), dialog alternatif (Add Alt), breakdown/tagging, profil tokoh, target
   halaman, header/footer di tampilan halaman.
5. Kinerja lanjutan bila pemilik merasa lag di HP-nya: jeda setelah pagination (±60–80 ms di CPU 4x
   lebih lambat) bisa dikurangi dengan memperbarui widget halaman secara bertahap.
6. **Repo bookmarklet-decrypt**: pemilik perlu memutuskan apakah email yang memang isi halaman situs ikut
   dihapus; lalu perbaiki `src/lib/secrets.js` (kategori identitas akun), `leftoverSecrets`, tes dengan
   `test/fixtures/firebase-login.har.json`, versi 0.2.1 + CHANGELOG. Ikuti CLAUDE.md dan LANJUTAN.md repo itu.

Yang perlu dicek pemilik/GPT (UNVERIFIED): lebar kolom dual dialogue, `<Summary>`/`Color` di
`SceneProperties`, kecepatan di HP asli, cubit-zoom di iPad Safari (diuji hanya di emulasi Chromium).

Tugas pemilik (ingatkan bila relevan): trial Final Draft untuk PDF referensi; cek apakah WriterDuet
menambah (CONT'D) saat mengetik; uji Kinotura di HP/iPad/laptop asli; putuskan soal server untuk
kolaborasi/sync (butuh biaya).

## 5. Bukti dan file referensi

File pemilik **tidak ada di repo** (aturan privasi) dan hilang bersama container lama. Bila perlu uji
regresi, minta pemilik mengunggah ulang lalu taruh di `private/` (di-ignore git):
- `petunjuk.fdx` (ekspor WriterDuet "PETUNJUK TERAKHIR") + `petunjuk-writerduet.pdf` (PDF WriterDuet,
  2 halaman judul) dan `petunjuk.fountain`.
- `nebelholm-writerduet.fdx` (pemilik menyebutnya Tes1.fdx) + `nebelholm-writerduet.pdf` (PDF WriterDuet,
  2 halaman judul).
- PDF/FDX nebelholm buatan Claude di percakapan lain: **bukan referensi profesional**, jangan dipakai.
  Pemilik mengunggah `Nebelholm_Draf_1.fdx` (versi itu, 384 paragraf, 17 halaman) di sesi 2026-12-08: dipakai
  hanya untuk uji tampilan/kinerja (digandakan 4x/8x = 66/131 halaman), bukan kalibrasi.

Regresi:
```bash
AUTO_CONTD=off WD=1 npx tsx tools/dump-layout.ts private/petunjuk.fdx > private/x.json && \
  python3 tools/compare_pdf.py private/petunjuk-writerduet.pdf private/x.json --skip 2   # harus 446/446
AUTO_CONTD=off WD=1 npx tsx tools/dump-layout.ts private/nebelholm-writerduet.fdx > private/x.json && \
  python3 tools/compare_pdf.py private/nebelholm-writerduet.pdf private/x.json --skip 2   # harus 538/538
```

Aturan WriterDuet yang disimpulkan (dari 3 potongan dialog): kurung boleh di dasar halaman; tanpa cadangan
baris MORE bila MORE mati; paragraf dialog pertama setelah nama tokoh tidak dipotong; `TopOfNext="No"` =
nama tokoh tidak diulang. WriterDuet tidak mencetak (CONT'D) otomatis walau opsinya dicentang (dugaan:
ditambahkan saat mengetik).

## 6. Privasi (wajib)

- Jangan commit file naskah, PDF referensi, HAR, atau data akun pemilik. Fixture memakai isi buatan.
- Jangan tulis nama/email pemilik di repo publik (kinotura).
- HAR WriterDuet pemilik: token sudah bersih ([DIHAPUS]); yang tersisa data identitas (email, nama, foto,
  ID Google). Kode WriterDuet di HAR tidak dipakai/ditiru.

## 7. Peta kode singkat

`src/model/` (types, elements = profil format + spec, titlepage, revisions) · `src/fdx/fdx.ts` ·
`src/fountain/fountain.ts` · `src/layout/paginate.ts` · `src/pdf/export.ts` · `src/editor/` (schema,
commands, view = plugin halaman/id unik/revisi/baca/cari, suggest + suggest-plugin, find, tableread,
active = profil aktif, prefs = preferensi perangkat) · `src/reports.ts` · `src/storage/db.ts` ·
`src/editor/zoom.ts` (tampilan halaman/alir + zoom) · `src/editor/scenes.ts` + `src/cards.ts` (kartu adegan) ·
`src/layout/paginate.worker.ts` (pagination di worker) · `src/main.ts` (UI) · `tools/` (dump-layout, compare_pdf.py, render-pdf) · `tests/` (vitest).
Uji UI: `KINOTURA_BASE=/ npx vite build --outDir <dir>` + `vite preview`, Playwright di ukuran HP
(Pixel 7), iPad, desktop, dan mode gelap. Di emulasi HP, taruh kursor lewat Range DOM, bukan End/Ctrl+End.
