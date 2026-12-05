# Serah-terima sesi (MULAI DI SINI)

Terakhir diperbarui: 2026-12-05, akhir sesi pertama (v0.4 live). Sesi berikutnya: baca file ini sampai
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
| `tendorethane-code/kinotura` (publik, GitHub Pages) | `main` | v0.4 live di https://tendorethane-code.github.io/kinotura/ ; push ke main = tes + deploy otomatis |
| `tendorethane-code/making-something` (private) | `ccr-62300ff0-4ggaor` | baris Kinotura di README, catatan di CLAUDE.md, transkrip sesi di `sesi/` |
| `tendorethane-code/bookmarklet-decrypt` (private, Recon Kit) | `claude/laporan-har-identitas` | laporan kebocoran data identitas di pembersih HAR (belum ada PR, belum ada perbaikan kode) |

Sesi cloud baru: lampirkan repo yang dibutuhkan dengan `add_repo` (kinotura untuk kerja utama).

## 3. Yang sudah ada (v0.4)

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
- 95 tes otomatis (`npm test`).

## 4. Antrean (kerjakan berurutan; semuanya permintaan pemilik di akhir sesi pertama)

1. **Review GPT v0.4 (3 temuan, GPT bilang VERIFIED; cek dulu ke kode):**
   - `revisionPlugin()` (`src/editor/view.ts`) tidak menandai perubahan tanpa pergeseran posisi
     (ganti jenis elemen via setNodeMarkup, tambah/hapus bold). Perbaiki: bandingkan paragraf lama vs baru
     (atribut/mark) selain StepMap. Tes: Aksi → Adegan, bold on/off.
   - Paragraf FDX dengan beberapa RevisionID berbeda dilebur ke ID tertinggi (`parseParagraph` di
     `src/fdx/fdx.ts`). Perbaiki: simpan RevisionID per run (atau rentang), tulis balik apa adanya; tes
     round-trip `RevisionID="1"` + `RevisionID="2"`.
   - `<Revisions>` di .fdx impor tidak dibaca ke `script.revisionMode`, dan shell impor tidak diperbarui
     saat set aktif diubah. Perbaiki: `readRevisionMode`, perbarui `<Revisions>` di shell (jaga atribut
     dan anak yang tidak dikenal).
   - Gemini (tanpa akses kode) menebak: seleksi lintas paragraf, undo/redo, split/merge, ganti-semua dalam
     mode revisi, berhenti di tengah baca naskah. Uji, jangan diterima mentah.
2. **Kartu adegan** (seperti tab "Kartu" WriterDuet, buat versi lebih nyaman): satu kartu per adegan
   (judul, ringkasan dari aksi pertama atau catatan, halaman, panjang 1/8, tokoh), urutkan ulang adegan
   dengan seret (pindah blok paragraf), warna/label, papan beat opsional. Harus enak di HP dan iPad.
3. **Dual dialogue berdampingan**: perintah buat/batalkan dual (dua ucapan berurutan), tampil dua kolom di
   editor, PDF dua kolom (lebar kolom kira-kira 2.5" masing-masing, tinggi = kolom terpanjang),
   pagination menghitung tinggi maksimum dua kolom. Data sudah ada (`dualGroup`, `dualWrapper`).
4. **Riset Final Draft dan WriterDuet** (pemilik minta riset beneran, pakai WebSearch/web-fetch): daftar
   fitur Pro/Premium keduanya, perilaku pagination yang terdokumentasi, format ElementSettings, lalu
   perbarui `docs/KEPUTUSAN.md` (tandai sumber; VERIFIED hanya dengan sumber).
5. **Setelan default terbaik siap pakai** (pemilik: "nyaman, siap pakai"): usulkan dan terapkan default
   (mis. format film, Letter, nomor adegan on/off, CONT'D, saran on, deteksi on, tema ikut perangkat,
   watermark default) dengan alasan; tanyakan pilihan yang memang selera lewat AskUserQuestion.
6. **Panel proyek seperti WriterDuet** (screenshot pemilik): rel kiri ikon (Dokumen, Kartu, Komentar,
   Analisis, Alat) + daftar dokumen proyek (naskah, Private Pad/catatan pribadi, Halaman Judul, + Tambah
   dokumen). Buat versi Kinotura yang lebih nyaman: satu proyek bisa punya beberapa dokumen (naskah,
   catatan, bible tokoh, outline), panel bisa disembunyikan, ramah HP.
7. **Keamanan PDF** (Pro di WriterDuet): kata sandi buka, cegah cetak, cegah salin. pdf-lib tidak bisa
   enkripsi: cari pustaka enkripsi PDF yang jalan di browser (cek lisensi dan ukuran), atau jelaskan batas.
   Ingatkan: pembatasan cetak/salin di PDF bisa diakali; watermark per penerima tetap lapisan utama.
8. Fitur Pro berikutnya (dari daftar di KEPUTUSAN): catatan/komentar (ScriptNote), kunci nomor adegan
   (12A) dan halaman, (CONTINUED), bandingkan draf, dialog alternatif, breakdown produksi, profil tokoh,
   target kata/halaman.
9. **Repo bookmarklet-decrypt**: pemilik perlu memutuskan apakah email yang memang isi halaman situs ikut
   dihapus; lalu perbaiki `src/lib/secrets.js` (kategori identitas akun), `leftoverSecrets`, tes dengan
   `test/fixtures/firebase-login.har.json`, versi 0.2.1 + CHANGELOG. Ikuti CLAUDE.md dan LANJUTAN.md repo
   itu.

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
`src/main.ts` (UI) · `tools/` (dump-layout, compare_pdf.py, render-pdf) · `tests/` (vitest).
Uji UI: `KINOTURA_BASE=/ npx vite build --outDir <dir>` + `vite preview`, Playwright di ukuran HP
(Pixel 7), iPad, desktop, dan mode gelap. Di emulasi HP, taruh kursor lewat Range DOM, bukan End/Ctrl+End.
