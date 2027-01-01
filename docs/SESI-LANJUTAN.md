# Serah-terima sesi (MULAI DI SINI)

**PALING BARU: `docs/PROGRESS.md` (1 Jan 2027). Baca itu dulu.** Story Map sudah live (`0620c3a`), pemilik minta semua daftar
kerjaan digarap. Bila bertentangan dengan bagian ★, PROGRESS.md yang benar.

Terakhir diperbarui: 2027-01-01. Bagian ★ di bawah adalah ringkasan terbaru. Daftar lengkap sampai
final: `docs/ROADMAP.md` (tunjukkan isinya ke pemilik di chat, pemilik tidak membuka repo/Markdown). Sesi
berikutnya: baca file ini sampai habis, lalu `CLAUDE.md` dan `docs/KEPUTUSAN.md` (keputusan 21–37), lalu lanjut
dari **bagian 3 "Percakapan yang sedang berjalan"**.

Transkrip (disaring, tanpa isi naskah/email) ada di repo **private** `tendorethane-code/making-something`,
branch `ccr-727eba7d-ycxmfd` (dan `main` bila sudah digabung):
- sesi pertama: `sesi/2026-12-05-kinotura/transkrip.md`
- sesi kedua (2026-12-06 s.d. 08): `sesi/2026-12-08-kinotura/transkrip.md`, plus `alat/` (skrip Playwright
  `pw/*.cjs`, `serve.sh`, penyaring transkrip `filt.py`, teks panduan resmi Final Draft 13
  `fd13-panduan-final-draft.txt` untuk riset fitur).

## ★ MULAI DI SINI: KONSOLIDASI 2026-12-09 ±04.00 WIB (paling baru; menggantikan bagian lain bila bertentangan)

**DAFTAR TUGAS YANG BERLAKU: `docs/TUGAS.md`; posisi kerja: `docs/PROGRESS.md` poin 12.** Antrean B–D di bawah hanya latar belakang.

**STATUS 1 JAN 2027 (paling baru; antrean A SELESAI kecuali A11 opsional).** Branch `claude/amazing-lamport-fgjxl8`; `main`/live =
`0620c3a` (Story Map, deploy sukses 08.27 UTC; `loss.cjs` lolos 5/5 di situs live pada `9643bab`). 199 tes di `9643bab`, 223 tes setelah Story Map, typecheck bersih.
- **Temuan terpenting: ketikan bisa hilang** (versi live 95ca2c3 gagal 5/5 di `loss.cjs`, versi baru lolos 5/5): catatan, halaman judul
  dan isi Cards ditulis dengan jeda ±0,4 dtk memakai satu timer bersama; pindah dokumen/naskah atau menutup app di jeda itu menghilangkan
  ketikan terakhir, dan halaman judul bisa masuk ke naskah lain. Kini `src/pending.ts` (timer per kunci + `flush()`), dipanggil saat
  pindah, ekspor, simpan dan pagehide. Jangan menambah `setTimeout` simpan sendiri: pakai `PendingWrites`.
- A5 ✅ trace CDP (120 hal., CPU 4×): "buka pertama" hanya 5–12 ms lebih berat (dugaan lama salah). Penyebab nyata: menutup laci HP menata
  ulang seluruh naskah (frame terpanjang 186–190 → 17 ms; laci tertutup = `display:none`) dan tabel Laporan digambar sekaligus
  (147–151 → 55–64 ms; 30 baris lalu bertahap). Panel iPad ±120–140 ms (sekali penyesuaian zoom) dibiarkan.
- A6 ✅ `freshLayout()` · A7 ✅ `showDialog()` (jangan panggil `showModal()` langsung) · A8 ✅ · A9 ✅ `src/back.ts` (CloseWatcher, hanya
  layar sentuh; tombol Back di HP asli UNVERIFIED) · A10 ✅ `icons.cjs`: kunci ketik, pegangan dan ⋯ card miring 1,5–2 px → 0 ·
  A12 ✅ · A13 ✅ · A14 ✅ (panjang scene kini dihitung per 1/8 halaman; baris kosong antara cue dan dialog tidak lagi dianggap salah).
- A15 ✅ diukur: JS per ketukan ±6,5 ms, plugin ±0,7 ms, frame median 22 ms → dugaan "plugin O(n)" SALAH, tidak ada yang diubah.
  Belum diukur: mode revisi menyala.
- Ikut diperbaiki: "Nomor scene mulai dari" kini sama di editor, Scenes, Cards, Laporan, Lanjut nulis, PDF (`sceneLabel`); pratinjau
  halaman judul = PDF (selisih ≤0,001 in); kontak A4 di baris terakhir; strip kosong di atas panel laptop saat Halaman judul terbuka;
  Laporan di HP satu scroller + tombol CSV menempel di bawah; ringkasan Laporan enam kotak rata.
- BELUM diuji: regresi PDF WriterDuet (file `private/` hilang; gantinya: layout dua naskah buatan identik dengan `origin/main` di mode
  standar dan `AUTO_CONTD=off WD=1`); perangkat asli pemilik; `urgent.cjs` basi (mencari pensil kartu proyek yang sudah dibuang).
- Skrip uji baru: making-something `sesi/2027-01-01-kinotura/`. **Berikutnya:** lihat B di antrean.
- **Jawaban pemilik 1 Jan 2027:** (1) perbaikan antrean A (`9643bab`) di-push ke main: ✅ live. (2) Mulai dari Story Map; Beat Board dan Character Navigator tetap di daftar (B2, B3).
  (3) Permintaan baru: **alat menulis di tengah** ("THE END" dan sejenisnya) → B1a.
- **B1 Story Map ✅ LIVE** (`0620c3a`). `src/model/structure.ts` (hitungan murni), `src/editor/story.ts` (tanda awal
  Act/Sequence), `src/story.ts` (layar), `tests/structure.test.ts`, `storye2e.cjs`, `story.cjs`. Rencana (nama, target, warna) di
  `Script.structure`; titik awal = atribut `story` pada scene heading, jadi ikut Urungkan. Tanda itu BATAS, bukan milik scene: saat scene
  pertamanya dipindah/dihapus, scene berikutnya mengambil alih dalam langkah undo yang sama. Tidak pernah ditulis ke .fdx/Fountain (dites) →
  hilang bila naskah dibuka lagi dari .fdx, sampai ada file proyek .kinotura. Potong-tempel scene pertama sebuah Act lewat editor: batas pindah
  ke scene berikutnya dan hasil tempelan masuk Act sebelumnya. Panjang = posisi di pagination PDF, dibulatkan per 1/8, jadi jumlah Act = total.

**Status (11 Des ±12.00 WIB):** kode terakhir = commit `22b8adb` (live, deploy sukses), **184 tes** lolos, typecheck bersih. Pemilik
sedang MEMAKAI Kinotura untuk menulis naskahnya sendiri (iPad Pro M4 13" + laptop Windows) dan akan mengumpulkan naskah. Perbaikan
urgent hari ini: simbol khusus di PDF, Courier Prime tertanam, Keamanan PDF + jejak tersembunyi, Maksimal 300 dpi (lihat blok di
bawah). **Langkah pertama sesi berikut:** tanya pemilik masalah dari pemakaian (prioritas di atas antrean); cek text.txt saat ekspor
.fdx di HP (UNVERIFIED); ukur waktu Maksimal di iPad asli; lalu antrean A5. Antrean A5–A15, B, C, D tetap urut seperti di bawah.
Regresi WriterDuet terakhir dijalankan di `aad026b`: 446/446 + 538/538; setelah itu TIDAK ada perubahan pagination (jalankan
ulang bila menyentuh `src/layout/`). File pemilik di `private/` (gitignored) hilang bila container baru → minta unggah ulang.
Transkrip sesi ini: making-something `sesi/2026-12-08-kinotura/transkrip.md` (branch `ccr-727eba7d-ycxmfd`). Pemilik juga
punya file pemulihan `PEMULIHAN-KONTEKS-kinotura_1.md` (di uploads sesi; dibuat sesi lain dari list_events).

**PROGRES SESI 2026-12-09 siang (setelah pemadatan ke-3):** A1 ✅ `src/position.ts` (PositionMemory: id paragraf + indeks,
tulis langsung saat ganti naskah → A→B→A aman, `forget` saat naskah dihapus, flush saat pagehide; `resolveResume` fallback
indeks bila paragraf hilang; `renderResume()` terpisah, label ikut saat panel terbuka tanpa cek kesehatan; 13 tes fake-timer).
A2 ✅ `sceneAt()`: tidak ada sorotan sebelum scene pertama, sorotan dipasang ulang setelah daftar dibangun ulang (Playwright).
A3 🟡 Urungkan/Ulangi dibuang dari toolbar (sudah ada tombol mengambang) → iPad 11" mendatar kini muat dua grup tanpa
gonta-ganti; layar lebar tetap rata kiri (iPad 13" selisih 36 px, desktop 1920 rata kiri seperti Final Draft); TEMUAN: di alir
HP tombol mengambang menutupi teks rata kanan (TRANSITION) → tanya pemilik. A4 ✅ pass bahasa (Ekspor, Cards, Sambutan, Riwayat,
Revisi, Cari, pesan/toast, keadaan kosong); `<select>` gaya watermark di Ekspor → segmen; "Highlander" → Highland; segmen
terpilih di mode gelap dipertegas; nama file "Judul: Sub" → "Judul - Sub". Uji emulasi iPad: WAJIB `isMobile + hasTouch`
(pw/lib.cjs sekarang meneruskannya); tanpa itu iPad terbaca laptop. A3 lanjutan ✅ (pilihan pemilik): tombol Urungkan/Ulangi redup saat mengetik/scroll (keputusan 49), toolbar layar lebar rata tengah (50); d15 tanpa tabrakan. Sisa A3: cek Windows/Mac nyata oleh pemilik.
**Lanjutan (pesan pemilik + review GPT di 6a61d80):** screenshot laptop pemilik ternyata versi lama (tab lama, SW hanya cek saat
muat) → `registerSW` kini cek versi saat tab aktif lagi + tiap 30 menit. GPT P1 VERIFIED + diperbaiki: (1) `onCursor` hanya
saat jenis elemen berubah → posisi & sorot scene tidak ikut saat pindah Action→Action: callback baru `onParagraph` (indeks/id
paragraf berubah); (2) panggilan awal `onCursor` sinkron sebelum `view` terisi → dihapus; `openInEditor` menyorot toolbar &
scene setelah toolbar dibangun, tanpa menulis posisi. GPT P2: label "posisi perkiraan" bila paragraf hilang. Uji integrasi
Playwright `pw/gptp1.cjs` (pindah sejenis, buka A→B, A tidak tertimpa, toolbar tersorot, buka ulang A) lolos. Pilihan "Tampilan
naskah" di Sambutan tetap tampil di laptop (`.theme-pick` menimpa `hidden`) → aturan global `[hidden]{display:none!important}`
+ audit `pw/hidden.cjs`. Toolbar 2 baris (keputusan 51) dan desain ulang Ekspor (52).
Lalu: baris toolbar dibalik (Alat atas, Elemen bawah; pilihan pemilik). GPT P1 VERIFIED: `autoUpdate` + `flushSave` async bisa
memuat ulang sebelum simpanan selesai, dan panggilan `flushSave` kedua saat penulisan berjalan langsung kembali → kini
`registerType: 'prompt'`, bar "Perbarui" (keputusan 53), `saveConfirmed()` menunggu penulisan yang sedang berjalan + melaporkan
gagal, reload cadangan 3 dtk bila halaman belum dikendalikan SW. Uji `pw/upd.cjs`/`upd2.cjs` (sw.js diubah di server): tanpa
reload otomatis, bar muncul, ketikan tersimpan setelah reload. Gemini: tinggi viewport terbesar per lebar dipakai untuk
memilih 2 baris (keyboard Android tidak membalik toolbar; UNVERIFIED di perangkat). Berikutnya: A5 (trace CDP buka-pertama).

**PERBAIKAN URGENT 2026-12-10 (pemilik sedang memakai Kinotura untuk menulis; antrean A5–A15, B, C, D DITUNDA sampai
pemilik punya waktu, jangan dibuang):** (1) ganti nama naskah/dokumen langsung (keputusan 56); (2) keyboard tidak muncul sendiri
di layar sentuh: `focusEditor()` di `src/editor/view.ts` (fokus hanya bila editor sudah fokus) menggantikan semua fokus
terprogram (keputusan 54); (3) ketuk scene saat halaman judul/catatan terbuka → kembali ke naskah dulu (`goToParagraph`,
`workspace.toScript`); (4) ekspor .fdx menghasilkan `text.txt` berisi nama file: penyebabnya `navigator.share({files, title})`
di Android (aplikasi tujuan menyimpan judul sebagai text.txt) → share hanya `files` (berlaku juga PDF/Fountain); UNVERIFIED di
HP pemilik sampai dia coba; (5) toolbar bisa disembunyikan (keputusan 55). Uji `pw/urgent.cjs`. 11 Des: pemilik minta pensil di kartu proyek & baris Naskah dibuang; judul bar atas satu-satunya tempat
ganti nama naskah yang terbuka dan kartu ikut saat diketik (dulu kartu basi sampai layout berikutnya); Cek kesehatan tidak
lagi menganggap tokoh bernomor (PELAYAN / PELAYAN 2) sebagai salah ketik (tes). Catatan: penggantian massal
`view.focus()` sempat membuat `focusEditor` memanggil dirinya sendiri (stack overflow di laptop) → tertangkap uji, diperbaiki.

**PERBAIKAN URGENT 2026-12-11 (pemilik: simbol khusus tidak tercetak di PDF):** penyebab: PDF memakai Courier bawaan PDF
(WinAnsi) dan `encodable()` mengganti karakter lain dengan "?". Sekarang `src/pdf/fallback.ts` + `drawMixed()` di
`src/pdf/export.ts`: karakter yang tidak bisa di-encode Courier diambil dari font cadangan (urutan `tools/fallback-fonts.mjs`:
DejaVu Mono → Noto Sans Mono → Noto Symbols 2 → Noto Math → Noto Symbols → Noto SC → Noto KR → Noto Emoji), file subset
@fontsource disalin ke `public/fonts/fb/` saat build (plugin Vite, gitignored, + LICENSE), diunduh hanya saat PDF butuh
(runtime cache Workbox `kinotura-pdf-fonts`, tidak di-precache). Simbol sempit dipusatkan di sel Courier atau diperkecil agar
muat (grid tetap); CJK/emoji memakai lebarnya sendiri (baris itu bergeser sedikit; pagination tidak berubah). Noto Emoji
tertanam ditolak pembaca PDF (poppler: "Embedded font file may be invalid") → emoji digambar sebagai path vektor (tidak bisa
disalin sebagai teks). Huruf yang butuh shaping (Arab, Devanagari, Thai) BELUM didukung. Tes `tests/pdf-fallback.test.ts`
(pdftotext/pdftoppm bila ada) + uji app `pw/pdfchars.cjs`.

**PERBAIKAN URGENT 2026-12-11 (2): huruf PDF tipis di OneDrive/Windows.** Penyebab: PDF menyebut font standar "Courier"
tanpa menanamnya; iPad Preview memakai Courier Apple (tebal), OneDrive/Windows memakai Courier New (tipis). Riset: Final Draft
memakai font sendiri "Courier Final Draft"; Courier Prime (OFL, Quote-Unquote Apps) dibuat untuk naskah, metriknya sama dengan
Courier/Courier Final Draft. Sekarang `PdfOptions.scriptFonts` (src/pdf/export.ts) menanam Courier Prime WOFF (fontkit CRASH
saat subset WOFF2 → pakai .woff; di-precache Workbox `assets/courier-prime-latin-*.woff`); `coverage` per font menggantikan cek
WinAnsi; Latin Extended Courier Prime jadi cadangan pertama. Tes: semua font `emb yes` (pdffonts), teks & jumlah halaman sama
dengan Courier bawaan. Keputusan 58.

**FITUR 2026-12-11 (3): Keamanan PDF + jejak tersembunyi** (keputusan 59–61). `src/pdf/tracecode.ts` (kode, bit, CRC; tanpa
pdf-lib agar bundel awal kecil), `src/pdf/protect.ts` (titik jejak `DOTS`, info `KinoturaTrace`, `scrambleText` = ToUnicode ke
Private Use Area, watermark garis `outlineLabel`), `src/pdf/rasterize.ts` (pdf.js dimuat saat perlu: `rasterizePdf`,
`readTracePdf`). UI: `#pdf-sec` (Ekspor), `#dlg-quick` (PDF cepat), riwayat `#share-list`, `[data-check-leak]` + menu `leak`.
ShareRecord kini menyimpan `code` + `level` untuk SETIAP ekspor PDF. Tes `tests/protect.test.ts` (render identik vs teks acak,
titik terbaca dari render) + `pw/sec.cjs`, `pw/leak2.cjs` (info dibuang lewat pdftocairo → kode tetap terbaca dari titik).
Batas jujur: foto/scan/ketik ulang menghilangkan jejak; Terlindungi = sandi substitusi (bisa dipecahkan ahli); Maksimal bisa di-OCR.
Antrean D (setelah v1): font Kinotura sendiri.
**Uji serangan (11 Des, skrip `alat/attack-watermark.mts` + `pw/wm3.cjs` di making-something):** ambil-teks-saja → Biasa: naskah
bersih (memang boleh disalin), Terlindungi: acak, Maksimal: tanpa teks; kosongkan semua Form XObject → watermark hilang di Biasa &
Terlindungi (lapisan vektor terpisah; teks Terlindungi tetap acak), Maksimal tidak terpengaruh; jejak titik tetap terbaca di ketiga
tingkat setelah serangan. Saran ke pemilik: Terlindungi untuk penerima kredibel, Maksimal untuk yang belum dipercaya.

### Aturan kerja (dari teguran pemilik; WAJIB)
1. Jangan pernah bilang "gw kabarin nanti": Claude hanya bekerja selama gilirannya. Kerjakan sampai satu bagian selesai, lalu
   lapor; bila berhenti, katakan terus terang dan minta "gas".
2. Setelah pemadatan: baca file ini SAMPAI HABIS, lalu transkrip, lalu buka gambar di `/root/.claude/uploads/<sesi>/` yang
   dirujuk pesan pemilik. Tunjukkan bukti sudah membaca. Pemilik sangat sensitif soal kehilangan konteks.
3. Desain/visual/UI-UX/kelancaran = prioritas pemilik: "harus bagus, nggak flat, nggak alay". Ikon buatan sendiri, tanpa
   emoji, rata tengah. Tidak ada dialog bawaan browser (pakai `src/ask.ts`). Tidak ada pemilih native `<select>` di layar
   yang dilihat pemilik (pakai `.seg`/chip).
4. **Semua perangkat setiap kali**: HP 390–412 px (Pixel 7), iPad Pro M4 11" (1210×834) dan 13" (1376×1032) mendatar DAN
   tegak, laptop 1366, desktop Windows/Mac; mode terang & gelap. "Kecolongan di iPad karena benerin HP" tidak boleh terulang.
   Skrip uji: making-something `sesi/2026-12-08-kinotura/alat/pw/` (d15.cjs = cek tumpang-tindih lintas perangkat).
5. Ukur sebelum mengklaim (Playwright, tes yang gagal di kode lama, perf.cjs/openperf.cjs). Tandai VERIFIED/UNVERIFIED.
   Video dari pemilik: pecah per frame dengan ffmpeg (fps=2, tile) dan tonton SAMPAI HABIS.
6. Bahasa UI: Indonesia profesional, natural, tidak kaku; kalimat utuh, tanda baca & kapital rapi; istilah naskah English.
7. Pemilik tidak membuka repo: semua status, langkah uji, dan pilihan ditunjukkan di chat (AskUserQuestion untuk pilihan).
   Akhiri balasan dengan blok "Pesan buat GPT & Gemini (copas)". GPT membaca source GitHub langsung; Gemini menebak.
8. Push ke main diizinkan; selalu tunggu deploy sukses sebelum bilang "live".

### Keputusan desain & default (final)
Logo K2 "Clapper Atas" (public/icon*.png/svg); palet Amber Malam; huruf UI Inter (naskah Courier Prime); default Letter,
nomor scene mati, pergantian halaman standar Final Draft, nomor halaman 1 MATI; halaman judul: versi draf/tanggal kanan bawah,
kontak kiri bawah (placeholder "Production House / © tahun / Email · Telepon"); Urungkan/Ulangi = tombol mengambang kanan
bawah di atas bar zoom; di HP dialog panjang layar penuh (satu scroller; perbaikan dialog kosong Android TERBUKTI di HP pemilik,
akar masalah UNVERIFIED); Pengaturan pakai akordeon sendiri + segmen; menu ⋯ berlogo; panel Dokumen: kartu proyek + Lanjut nulis
+ Cek kesehatan naskah; Riwayat versi = dialog sendiri; laci HP terbuka DI ATAS Cards; Laporan di HP = kartu.

### ANTREAN (urut; kerjakan dari atas)
A. Sisa kualitas & desain (SELESAI 1 Jan 2027, kecuali 11 yang opsional; lihat status di atas)
 1. Tes fake-timer race posisi "Lanjut nulis" (A→B→A sebelum 800 ms); `renderResume()` kecil setelah tulis posisi (label
    tidak basi saat panel terbuka, tanpa menjalankan cek kesehatan); fallback bila paragraf tersimpan sudah tidak ada.
 2. Sorot scene di panel Scenes: kursor sebelum scene pertama harus menghapus sorotan; uji setelah daftar dibangun ulang.
 3. Cek perangkat: iPad tegak, iPad 13" mendatar (toolbar tidak terbagi → rata kiri; pertimbangkan tengah), laptop
    Windows/Mac nyata (pemilik). Tanyakan pemilik apakah tombol Urungkan/Ulangi mengambang mengganggu teks di alir HP.
 4. Pass bahasa seluruh UI yang belum: Ekspor, Cards, Laporan, Sambutan, toast/pesan, keadaan kosong, Revisi, Baca, Cari.
 5. Lag buka-pertama panel/dialog: rekam trace CDP (Recalculate Style/Layout/Paint, pertama vs berikutnya) sebelum
    mengubah apa pun. Inter dimuat saat idle (dipasang, efek UNVERIFIED); content-visibility pada editor DITOLAK.
 6. Laporan: tunggu layout terbaru bila naskah kotor (revision counter, latest-request-wins, tanpa loop tak terbatas).
 7. Dialog: reset scrollTop saat dibuka ulang (hanya saat benar-benar dibuka).
 8. Tes `ask.ts`: dialog bertumpuk di atas dialog lain, dua panggilan serentak, opener terlepas, buka-tutup cepat, IME nyata.
 9. Pengatur overlay tunggal (closed | cards | drawer(prev) | dialog(prev)) + tes transisi, tombol Back Android, rotasi.
 10. Tes gaya terhitung kotak ikon (display grid, place-items) + tes PDF posisi teks halaman judul kanan/kiri.
 11. (Opsional, bila pemilik minta) draf/tanggal sebaris dengan kontak: butuh segmen kiri/kanan per baris + bukti FDX asli.
 12. Tes "Nomori ulang semua scene": undo mengembalikan nomor & atribut, redo menerapkan lagi, ekspor .fdx tidak memunculkan
     nomor lama (saran GPT).
 13. Tes PDF tidak berubah oleh tema UI (bandingkan posisi teks/font, BUKAN byte; pdf-lib menulis tanggal).
 14. Tes batas Cek kesehatan: tepat 5 hal. vs 5 1/8, nama beda 1 vs 2 huruf, dual dialogue, impor tidak lazim.
 15. Lag MENGETIK: median 63–67 ms, p90 79–85 ms (CPU 4×, 131 hal.), sama dengan versi lama → profil per ketukan
     (dugaan UNVERIFIED: revisionPlugin/uniqueIds/dekorasi halaman O(n) per transaksi); `contain: style` per paragraf
     (Gemini) hanya diukur dulu.
B. Fitur struktur (SEKARANG). Urutan: B1 Story Map ✅ (live) · B1a alat menulis di tengah (tombol rata tengah untuk baris Action/
   General; impor .fdx `Alignment="Center"` dan Fountain `> teks <` sudah terbaca dan dijaga, yang belum ada hanya tombolnya) · B2 Beat Board
   (pakai `Script.structure` yang sama) · B3 Character Navigator · B4 structure lines di margin editor · sisanya. Cakupan semula:
   Story Map + target vs nyata, Beat Board, Character Navigator (co-presence, screen time perkiraan,
   suara per tokoh), structure lines, traits/inklusivitas, template struktur, grafik tempo, setup/payoff manual. Model data:
   ID scene stabil, act/sequence = penanda awal (null = cold open), beat = record dengan linkedSceneIds + targetPages, disimpan
   di .kinotura (bukan .fdx). Riset: `docs/RISET-STRUKTUR-PRODUKSI.md`.
C. Fitur produksi (setelah B): breakdown (tag, cast ID), stripboard + day break + DOOD, call sheet (snapshot dari jadwal),
   3 status peringatan (jadwal berubah / naskah berubah / call sheet basi), ekspor CSV/PDF/.ics; .sex/.mmsx ditunda.
D. Antrean lama: keamanan PDF; komentar (ScriptNote); ganti nama tokoh; file proyek .kinotura + pengingat cadangan; sync
   Google Drive (drive.file, berhenti saat konflik); **organisir naskah: folder/proyek** (permintaan pemilik); format lebih
   luas (OSF/Fade In, Highland defensif, impor PDF dengan tahap tinjau, .docx, .txt, CSV, .ics); bandingkan versi; kamus nama
   tokoh; cek konsistensi lebih luas (di luar Cek kesehatan: lokasi/waktu tidak konsisten, dsb.); dialog alternatif; writing stats/target/sprint; lock pages/omit/12A; warna halaman revisi; (CONTINUED); header/
   footer di editor; tips dalam app; aksesibilitas; bahasa EN/ID; persiapan trial Final Draft 30 hari (bukan Suite 5 hari).
E. Menunggu pemilik: hasil uji di HP/iPad/laptop; balasan GPT/Gemini; ringkasan video YouTube Final Draft dari Gemini (prompt
   sudah diberikan); isi artikel kb.finaldraft.com bila ingin (situs menolak akses otomatis).

## 0. Prompt yang dipakai pemilik untuk melanjutkan

```
Lanjutin proyek Kinotura dari sesi sebelumnya, jangan mulai dari awal.
1. Lampirkan repo tendorethane-code/kinotura (add_repo, akses push), clone, lalu baca SAMPAI HABIS:
   docs/SESI-LANJUTAN.md, CLAUDE.md, dan docs/KEPUTUSAN.md di repo itu.
2. Kalau butuh detail percakapan lama: lampirkan making-something, fetch branch ccr-727eba7d-ycxmfd,
   baca sesi/2026-12-08-kinotura/transkrip.md (sesi kedua) atau sesi/2026-12-05-kinotura (sesi pertama).
3. Konfirmasi singkat ke gw: versi sekarang dan apa yang lagi dikerjain (pass desain).
4. Lanjut: tunjukin papan arah desain (docs/desain/preview.png) dan minta gw milih logo/palet/huruf.
   Cara kerja sama: sparring partner, cek klaim GPT/Gemini ke kode, blok pesan buat GPT & Gemini di akhir,
   pilihan pakai dialog pilihan, privasi file gw dijaga, push ke main + cek live tiap selesai satu batch.
```

## 1. Pemilik dan cara kerja

**PELAJARAN KERAS (2026-12-08):** jangan pernah bilang "gw kabarin nanti/lagi". Claude hanya bekerja selama gilirannya
berjalan; begitu jawaban dikirim, tidak ada yang jalan di belakang. Pemilik menunggu dan merasa dibohongi ("nyatanya
lu diem doang"). Aturan: kerjakan sampai satu bagian selesai DALAM giliran yang sama, lalu lapor; bila berhenti, katakan
terus terang "gw berhenti di sini, lanjut begitu lu bilang gas". Pemilik juga kesal bila Claude tampak bingung setelah
pemadatan: tunjukkan bukti sudah membaca (pesan pemilik dari log sesi, gambar di /root/.claude/uploads/<sesi>/).

- Pemilik menulis bahasa Indonesia santai ("gw/lu"); jawab dengan gaya yang sama. UI Kinotura berbahasa
  Indonesia, **tapi istilah naskah pakai English** (Scene, Action, Character, Parens, Dialogue, Scenes, Cards;
  keputusan 37). Opsi bahasa EN/ID penuh di akhir, sebelum v1.
- Mau **mitra adu gagasan**: uji asumsi, beri kontra-argumen, bilang terus terang kalau belum terbukti.
- Pilihan → dialog pilihan (AskUserQuestion), bukan dinding teks.
- **Pemilik tidak membuka repo/Markdown.** Tunjukkan status, daftar kerja, dan langkah uji di chat. Pemilik
  kurir copas GPT/Gemini, cek live, memutuskan.
- **Jangan minta pemilik mengecek sebelum bagian itu selesai dan live** (pernah bikin bingung).
- **Sparring partner lain: ChatGPT dan Gemini.** Nilai klaim mereka dengan bukti (cek ke kode/tes), tandai
  VERIFIED/UNVERIFIED, akhiri jawaban dengan blok "Pesan buat GPT & Gemini (copas)" berbahasa Inggris teknis.
  GPT bisa membaca repo publik; Gemini hanya menebak.
- **Pemilik izinkan push ke `main`** ("push ke main jga boleh, gw izinin"); push ke main = tes + deploy live.
  Tetap push juga ke branch sesi.
- **Desain harus serius** (kata pemilik: "harus bagus, nggak flat, nggak juga alay", bisa bersaing dengan
  Final Draft dan WriterDuet). **Ikon dibuat sendiri semua, jangan emoji** ("jangan pake beginian, jelek").
  Logo, ikon app, UI/UX, semua hal visual.
- Perangkat pemilik: HP Android, iPad, laptop Windows. Tidak punya Final Draft (trial sekali sebelum v1,
  keputusan 26). Format pertama: film panjang. APK/.exe setelah v1.

## 2. Repo dan status

| Repo | Branch | Status |
| --- | --- | --- |
| `tendorethane-code/kinotura` (publik, GitHub Pages) | `main` + `ccr-727eba7d-ycxmfd` | v0.9 + coret live (04eaaaf) di https://tendorethane-code.github.io/kinotura/ |
| `tendorethane-code/making-something` (private) | `ccr-727eba7d-ycxmfd` | transkrip sesi + alat Playwright di `sesi/` |

Angka saat ini: **135 tes lulus** (`npm test`), typecheck bersih, regresi WriterDuet 446/446 dan 538/538
(file pemilik di `private/`, hilang bila container baru: minta unggah ulang).

### Yang sudah ada sampai v0.9 (ringkas; detail di README dan ROADMAP)
- v0.5–0.6: mode revisi benar (RevisionID per potongan, `<Revisions>`, undo, IME menunggu kata selesai),
  tampilan halaman seperti PDF + zoom (cubit = CSS transform, lepas = ganti font-size), pagination di Web
  Worker (layout pertama sinkron, fallback inline), kartu adegan (warna, ringkasan, seret), dual dialogue
  berdampingan (Ctrl+D, bar Selesai/Pisahkan), kunci ketik (hanya perangkat sentuh), nomor adegan/halaman di
  editor, sambutan + tema.
- v0.7: ruang kerja: rel ikon kiri (Dokumen, Scenes, Cards, Laporan, Atur) + panel; panel menempel dan tidak
  menutup sendiri di iPad/laptop (ala sidebar iPad), laci yang menutup setelah memilih di HP (Pilihan 1).
  Dokumen proyek (Kinotura-only, tidak masuk .fdx): halaman judul + pratinjau, catatan pribadi, dokumen
  tambahan.
- v0.8: ikon SVG sendiri (`src/icons.ts`, `<i data-ic>` + `hydrateIcons()`), toolbar dua kelompok
  (Elements/Tools; bila sempit, satu per satu lewat `.tb-switch`), posisi toolbar Auto/Atas/Bawah
  (HP/iPad bawah, laptop atas), tampilan lebih berkedalaman.
- v0.9: **Ekspor terpadu** (tombol Ekspor: PDF cepat + dialog: nama file, jenis PDF/FDX/Fountain, opsi per
  jenis, isi PDF: halaman judul/naskah/catatan; catatan hanya bila dicentang; nomor adegan di dialog hanya
  untuk PDF itu). Ekspor/simpan dihapus dari panel kiri (buka/impor tetap). Kredit halaman judul default
  "Written by" + pilihan + tulis sendiri. Halaman 1 bernomor default (keputusan 34). Laptop selalu tampilan
  halaman; alir hanya di HP (35). Istilah English (37).
- Setelah v0.9 (04eaaaf): **Coret** (strikethrough; baca `Strikeout`/`Strikethrough`, tulis token asli atau
  `Strikeout`; token resmi Final Draft UNVERIFIED), **Kapital** (ubah seleksi ke huruf besar), **Hal. baru**
  (di dalam ucapan pindah ke cue), elemen General dan Lyrics ada di toolbar film.

## 3. Percakapan yang sedang berjalan (lanjut dari sini)

Pesan terakhir pemilik (sebelum pemadatan), isinya:
1. "oke gas hahaha nice" untuk v0.9.
2. Tanya: elemen di Final Draft ada apa saja dibanding Kinotura?
3. Protes: kenapa tidak cari dulu soal strikethrough lalu coba? (→ sudah dikerjakan: riset + implementasi,
   commit 04eaaaf).
4. Pintasan keyboard: pemilik paham, "butuh banget".
5. **"enak aja lu udh mau lanjut… emg tampilan udh selesai? … design visual keseluruhan blm selesai. atau
   better setelan default & rapiin dlu?"** → desain belum selesai, pemilik benar.
6. Meneruskan review GPT/Gemini untuk v0.9.

**STATUS TERBARU (sesaat sebelum pemadatan kedua):** jawaban di bawah ini SUDAH terkirim (elemen FD, coret,
desain dulu, blok GPT/Gemini, papan desain). Pemilik menjawab dialog pilihan: **logo, palet, dan huruf
diputuskan SETELAH pemadatan**, dan bertanya "contoh hurufnya gmna?". Contoh huruf sudah dibuat dan dikirim:
`docs/desain/kinotura-contoh-huruf.png` (sumber `contoh-huruf.html`: layar Kinotura yang sama dalam Plus
Jakarta Sans / Inter / Manrope). **Langkah pertama sesi berikut:** kirim ulang `docs/desain/preview.png` dan
`docs/desain/kinotura-contoh-huruf.png` (SendUserFile), lalu tanya lagi 3 pilihan (logo, palet, huruf)
lewat AskUserQuestion dengan rekomendasi yang sama, lalu kerjakan Antrean 1.
Catatan perbandingan huruf (untuk menjawab bila ditanya): Jakarta paling khas (huruf a/g bulat, angka rapat,
judul tegas); Inter paling lebar dan netral, paling enak dibaca di ukuran kecil; Manrope paling rapat dan
geometris (muat lebih banyak teks per baris).

**KEPUTUSAN DESAIN PEMILIK (2026-12-08, setelah pemadatan kedua):** palet **Amber Malam**; huruf antarmuka
**Inter** (bukan rekomendasi gw Jakarta; keputusan pemilik); logo **A dicoret**, **B (Clapper K) dan C
(Bingkai & Kursor) disukai** → buat beberapa draf logo lain (variasi B, C, dan gabungan) untuk dipilih.
**Draf logo putaran 2 sudah dibuat dan dikirim** (`docs/desain/kinotura-logo-putaran2.png`, sumber
`logo-putaran2.html`, Inter + Amber): B2 Papan Clapper (clapper utuh, K di badan), B3 K Pita Film (lengan atas pita
film bersproket), C2 Bidik & Rekam (bingkai krem + titik rekam + kursor amber), C3 Bingkai Naskah (baris scene/
tokoh/dialog + kursor), B×C 1 K Kursor (batang K = I-beam, lengan amber, dalam bingkai), B×C 2 Bingkai Clapper
(kotak dengan tutup clapper + kursor). Rekomendasi gw: **B×C 1** (unik, gabung tulis + kamera, kebaca di 16px),
cadangan B3. Kelemahan jujur: B×C 2 terbaca "kotak", C3 terlalu rinci di 16px. Menunggu pilihan pemilik.
**PILIHAN LOGO (2026-12-08):** pemilik pilih **B×C 1 "K Kursor"**, dengan revisi: **lengan amber K dibuat seperti
tongkat clapper** (bergaris, "keren"). Buat varian itu lalu minta konfirmasi sebelum diterapkan.
Varian lengan clapper sudah dibuat dan dikirim: `docs/desain/kinotura-logo-k-clapper.png` (sumber `logo-k-clapper.html`):
K1 Clapper Penuh (dua lengan bergaris, terbuka dari engsel), K2 Clapper Atas (bawah polos), K3 Clapper Lebar (tongkat
lebih tebal, bingkai tipis), K4 tanpa bingkai. Rekomendasi gw: **K3** untuk ikon app; untuk favicon 16px pakai versi
lengan polos (logo responsif) karena garis clapper jadi noise di 16px. Menunggu pilihan pemilik.
**LOGO FINAL DIPILIH: K2 "Clapper Atas"** (K Kursor: batang I-beam krem, lengan atas tongkat clapper amber bergaris,
lengan bawah amber polos, dalam sudut bingkai krem; SVG di `docs/desain/logo-k-clapper.html`, entri K2). Untuk 16px
pertimbangkan versi lengan polos (B×C 1) bila garis jadi noise. **Fitur struktur dikerjakan SETELAH pass desain**;
pemilik mau SEMUA: Peta Cerita + Target vs Nyata, Jejak Tokoh + statistik, Structure Lines + Beat Board,
Inklusivitas (traits & grafik), dan bertanya "apalagi?". Pemilik sedang meneruskan blok GPT/Gemini soal fitur struktur.
**PERMINTAAN BARU pemilik (2026-12-08, lanjutan):**
- Pemilik menegur: **riset harus benar-benar** (situs resmi Final Draft, semua halaman terkait, sumber lain), bukan
  hanya dari panduan PDF. FD13 memang versi baru. Minta **prompt lengkap untuk Gemini** supaya Gemini merangkum
  seluruh isi video YouTube Final Draft (Gemini bisa membaca video YT).
- Fitur produksi baru yang diminta: **Script Breakdown** (untuk astrada/AD), **Call Sheet**, **Shooting Schedule**.
  Konsekuensi: **format impor/ekspor dan jenis file harus lebih luas** (riset format: Movie Magic Scheduling .sex
  yang diekspor FD13, CSV, .docx, PDF impor, Celtx/Fade In/Highland, dll.).
- Pemilik setuju arah: "kita menciptakan solusi dan inovasi dari masalah tsb".
- **Review GPT (commit 04eaaaf):** VERIFIED skor nomor scene khusus PDF, coret (catatan: urutan token Style gabungan
  bisa berubah, jangan klaim byte-for-byte), data Kinotura-only, Hal. baru di ucapan. **Temuan terbuka:**
  `serializeFountain()` menulis `===` sebelum dialog/parens bila StartsNewPage impor menempel di bagian ucapan;
  harus dinormalisasi ke cue saat serialisasi (tanpa mengubah model, tanpa `===` ganda) + 2 tes. Tes Kapital + revisi
  (6 kasus), matriks ekspor 7 kombinasi + notes kosong/panjang, semua mati = tidak ekspor, batal = tidak ada pesan
  sukses. Saran desain: token semantik, hierarki layar, state interaksi, tipografi naskah tidak boleh tersentuh huruf UI.
  Urutan GPT: perbaiki Fountain → tes Kapital/revisi → matriks ekspor → pass desain.
- **Review GPT soal struktur:** interaksi tokoh = VERIFIED sebagai fitur iklan FD13 (video Navigator 2.0 + halaman
  Quick Start finaldraft.com/learn/final-draft-quick-start), cara hitungnya UNVERIFIED; KB FD: Beat yang dikirim ke
  naskah jadi Outline 1 + Summary; Outline Editor → Outline 1/2/3 + Outline Body. Jangan reverse-engineer skema Beat
  Board; .kinotura yang otoritatif. Act jangan disimpan sebagai rentang indeks scene: pakai ID stabil + relasi
  eksplisit, rentang halaman diturunkan. Co-occurrence = "co-presence", bukan interaksi; screen time = perkiraan
  (jelaskan metodenya). Setup/payoff: tautan manual dulu, bukan deteksi otomatis. Kronologi = metadata opsional.
  Outline 1/2/3 impor tetap paragraf naskah; konversi ke beat hanya eksplisit (pratinjau + undo). HP: ketuk-pilih +
  tombol pindah, seret hanya tambahan. Rilis struktur pertama: Story Map, Beat Board (planned vs actual), Character
  Navigator dasar, structure lines di margin editor.
- **Gemini:** act/sequence sebagai penanda awal `startSceneId | null` (null = cold open sebelum scene pertama), beat
  `linkedSceneIds[]` + `targetPages`; impor ulang .fdx: cocokkan ID stabil lalu judul scene + urutan kemunculan +
  kemiripan isi, item yatim jangan dihapus (minta tautkan ulang); scrubber `touch-action: none`; Drive: `baseRevision`
  + `lastSyncedHash`. Pertanyaan Gemini (belum dijawab): cold open & ghost beat; rekonsiliasi impor ulang; pemisahan
  token tema UI dari kertas/PDF.
Hasil riset struktur + produksi: `docs/RISET-STRUKTUR-PRODUKSI.md` (FD13 Quick Start + produk + panduan;
StudioBinder; Movie Magic Scheduling). GPT benar soal urutan token Style (VERIFIED: `styleOf()` urutan tetap).
**PERMINTAAN BARU pemilik (2026-12-08):** fitur struktur ala Final Draft 13 tapi "versi kita, lebih enak, mudah
dimengerti, inovatif, terobosan": **Navigator 2.0** (outline langsung di navigator, edit judul scene, statistik
inklusivitas), **Character Development Tools** (screen time per tokoh, seberapa sering tokoh berinteraksi, suara
per tokoh untuk baca naskah), **Beat Board yang bisa diatur tampilannya**, **Structure Lines** (warna untuk
outline/act/sequence/scene, tampil di atas naskah: 3 baris Outline 1 Acts / 2 Sequences / 3 Scenes + penggaris
halaman + strip judul scene, lihat screenshot pemilik FD13), plus komentar berwarna per peran (contoh popup
"Producer") dan kolaborasi chat. Pemilik mengirim 5 screenshot FD dan link YouTube (tidak bisa ditonton dari sini).
Riset dari panduan FD13 (`fd13-panduan-final-draft.txt` di making-something alat/) lalu usulkan versi Kinotura.
Pemilik sangat khawatir memori hilang saat pemadatan: selalu simpan + push sebelum batas konteks, dan baca
transkrip penuh bila diminta.

Dicek ulang setelah pemadatan kedua (2026-12-08): 135/135 tes, typecheck bersih, regresi 446/446 dan 538/538,
deploy e0dca79 sukses; klaim Fountain (`.` `@` `^` `>` `~` `!` `===`) dan coret (Strikeout/Strikethrough)
dicek ke kode. Transkrip sesi kedua sekarang memuat jawaban dialog pilihan pemilik.

**Jawaban yang sudah terkirim ke pemilik** (kirim di awal sesi berikut, singkat):
- Elemen Final Draft (VERIFIED, panduan FD13 §1.17.1): General, Scene Heading, Action, Character, Dialogue,
  Parenthetical, Transition, Shot, plus elemen buatan sendiri. Kinotura punya semuanya + Lyrics (+ New Act/End
  Act untuk series, SFX/Music untuk radio, Stage Direction untuk teater).
- Coret: sudah dicari dan dipasang, live. Sumber: DraftLine pakai "Strikeout", pustaka rsdoiel/fdx pakai
  "Strikethrough"; Kinotura membaca keduanya, jadi aman. Token yang ditulis Final Draft asli tetap
  UNVERIFIED sampai trial.
- Setuju desain belum selesai. Usul: **pass desain sekarang, sekaligus setelan default dan rapikan dialog
  sisanya** (keduanya bagian dari tampilan, jadi tidak perlu dipilih salah satu).
- Tunjukkan **papan arah desain** (`docs/desain/preview.png`, sumber `docs/desain/board.html`; font dari
  @fontsource: plus-jakarta-sans, inter, manrope, courier-prime, lihat `board-package.json`), lalu tanya
  lewat AskUserQuestion (3 pertanyaan sekaligus):
  - **Logo**: A "Halaman Lipat" (halaman naskah, sudut terlipat amber, baris scene/tokoh/dialog) · B "Clapper
    K" (huruf K, lengannya papan clapper bergaris) · C "Bingkai & Kursor" (sudut bingkai kamera mengurung
    kursor ketik; paling minimal). Rekomendasi gw: **C** (paling terbaca di 16px dan unik), B kedua.
  - **Palet**: 1 Amber Malam (sekarang; #16161c / aksen #E8A33B) · 2 Biru Tinta (#0f1b2d / #4C8DF6) · 3
    Merah Bioskop (#1a1416 / #D9483B). Rekomendasi: **1 Amber** (hangat, sudah dikenal pemilik, kontras teks
    gelap di atas amber bagus).
  - **Huruf antarmuka**: Plus Jakarta Sans (Tokotype, studio Indonesia) · Inter · Manrope. Semua OFL.
    Rekomendasi: **Plus Jakarta Sans**. Teks naskah tetap Courier Prime.
- Blok GPT & Gemini (Inggris) untuk review v0.9, isinya:
  - Export-only scene numbers: fixed (dialog override applies to that PDF only; test added).
  - Strike: tolerant read of Strikeout/Strikethrough, writes original token or Strikeout; FD token UNVERIFIED.
  - Notes never written into .fdx: test added (Kinotura-only data rule).
  - Gemini's Fountain forcing claim: already handled (`.` `!` `@` `^` `>` `~` `===`), VERIFIED in
    `src/fountain/fountain.ts`.
  - New page inside a speech moves to the cue (no page break between cue and dialogue): fixed + test.
  - GPT's export test matrix (title only / script only / notes only / combos / cancel): acknowledged, pending.
  - Gemini: StartsNewPage on speech parts in Fountain export; KAPITAL together with revision mode: pending check.

## 4. Antrean (berurutan)

Status 02:20: ✅ panel Dokumen diisi kartu proyek (format, disimpan kapan, halaman/scene/tokoh/±menit) + "Naskah terbaru"
(3 naskah lain, sekali ketuk buka); ✅ Pengaturan: opsi on/off jadi saklar di baris; label tema seragam "Ikut perangkat".
✅ Laporan di HP: baris tabel jadi kartu (nomor badge, judul, label: nilai). SISA: pengatur overlay tunggal (state + tes transisi + tombol Back), sisa teks UI.
Status 02:25 (dikerjakan): video dibedah per frame → kosong muncul saat SCROLL setelah bagian dibuka (bukan saat ganti
format). Dugaan kuat: <details> bawaan Chrome (isi tertutup tidak digambar) → bagian Pengaturan diganti akordeon sendiri
(section + button.set-head + div.set-body). Semua <select> di Pengaturan jadi tombol segmen (.seg) + keterangan pilihan.
"Naskah terbaru" dihapus. Riwayat versi pindah ke dialog sendiri (#dlg-history, ikon riwayat; dari menu ⋯ dan panel
Dokumen), dikelompokkan per hari + selisih paragraf. Naskah saya: judul panjang tidak meluber. Lembar pintasan: pilihan
Windows/Mac + gaya menu. Ikon daftar format rata tengah. Kelancaran (diukur 2026-12-09, perf.cjs, Pixel 7, CPU 4× lebih lambat, Nebelholm×8 = 131 hal./3072 paragraf):
ketukan→frame median 67 ms, p90 85 ms; versi lama 04eaaaf di mesin sama median 63 / p90 79 → pass desain TIDAK
memperlambat (beda dgn angka sesi lama ±50 ms: kondisi mesin). :has() dan kartu proyek bukan penyebab (diuji).
Tetap terasa di HP lambat → BERIKUTNYA: profil per ketukan (dugaan: revisionPlugin/uniqueIds/dekorasi halaman O(n)
per transaksi), tanyakan pemilik lag-nya di mana (mengetik, scroll, zoom, buka panel). BELUM: pengatur overlay tunggal.

Ukur buka panel (openperf.cjs, Pixel 7, CPU 4×, 131 hal./240 scene), sebelum → sesudah: Cards 430–690 → 160–190 ms
(render bertahap 20 + 40/batch, content-visibility pada kartu), Laporan 280–550 → ~220 ms (pakai layout editor, tidak
paginate ulang), menu ~60–100 ms, Pengaturan ~100 ms. Sisa biaya dialog = hitung ulang gaya seluruh naskah di belakang
dialog modal (tanpa editor: 30–60 ms) → kandidat berikutnya (UNVERIFIED penyebab persis: inert/top layer).
Jawaban pemilik (dialog): lag paling terasa saat **buka panel/dialog**; isi pengganti "Naskah terbaru": minta ide lain yang
berguna, inovatif, kreatif, efektif (belum memilih).

Status 02:35: video ke-2 ditonton habis (27 dtk): kosong TETAP terjadi dengan akordeon sendiri → <details> BUKAN
penyebab (dugaan sebelumnya salah). Pola: setelah tinggi isi berubah lalu scroll, bagian bawah tidak digambar; plus ruang
kosong di bawah "Simpan pengaturan". Tindakan: di HP dialog panjang (#dlg-settings/export/report/keys/history/library/
new/revision) jadi LAYAR PENUH, satu scroller (dialog), tanpa sudut bulat/scroll bersarang, header sticky; "senggolan"
repaint dihapus. Penyebab persis tetap UNVERIFIED → minta pemilik uji ulang. Bahasa Pengaturan ditulis ulang (profesional,
natural). BERIKUTNYA: ide panel Dokumen 1 "Lanjut nulis" + 3 "Cek kesehatan naskah", pass bahasa seluruh UI, dialog cepat.

**PESAN PEMILIK 2026-12-09 ~03:00 WIB (3 gambar):** (1) form Halaman judul di HP: kolom terpotong kanan/kiri, desain
jelek; urutan kolom harus disesuaikan dengan urutan di pratinjau sampul; (2) Naskah saya: ikon hapus naskah yang sedang
dibuka turun ke baris sendiri (regresi dari perbaikan judul panjang); (3) Laporan: tombol "Unduh CSV" jelek/tertimpa;
(4) panel terasa lag/berat saat PERTAMA kali dibuka; (5) "perhatiin di semua tempat": desain, visual, UI/UX, kelancaran.
GPT: dialog konfirmasi fokus awal ke tombol aman, Esc/backdrop = batal, fokus kembali ke pemicu, uji computed style ikon.
Gemini: dialog bertumpuk (ask di atas Settings), Enter saat IME di prompt, validasi kosong.

**PESAN PEMILIK 2026-12-09 ~03:17 WIB (4 gambar):** tanya langkah selanjutnya yang harus dia lakukan; tanda merah + angka
"2" di kiri scene 2 (tampilan alir HP) itu apa; penjelasan "Cara menghitung baris" masih perlu dirapikan/diperjelas;
halaman judul: "emang begitu? apa gak salah? kayak dibatasi" (blok kiri bawah: versi draf + kontak) dan pratinjaunya.
GPT/Gemini: tes dialog bertumpuk, Enter saat IME (isComposing/keyCode 229), opener terhapus, 2 permintaan bersamaan,
trace CDP sebelum optimasi; jangan "optimization theater".

Status 03:55: ✅ Urungkan/Ulangi = tombol mengambang `.undo-fab` kanan bawah, di atas bar zoom (Playwright: tidak menimpa
zoom/toolbar di HP, iPad Pro M4 11" & 13" landscape/portrait, laptop 1366); `.tb-pin` dihapus; ✅ placeholder kontak
"Production House / © <tahun berjalan> / Email · Telepon"; ✅ `currentType` divalidasi per format. BELUM: tes race posisi
(A→B→A), renderResume, batas sorot scene, desktop Windows/Mac nyata, pass bahasa, trace CDP.
**PESAN PEMILIK ~03:55 WIB:** undo/redo jadi tombol mengambang sendiri di kanan bawah (jangan tabrakan dengan bar zoom);
iPad pemilik = iPad Pro M4 (bukan 11"); placeholder kontak kepanjangan → "Production House" (netral, singkat). GPT (2f928fe):
tes race posisi (A→B→A sebelum timer), renderResume saat panel terbuka, validasi `currentType` lintas format (reset saat buka
naskah), batas sorot scene (sebelum scene pertama), © tahun jangan hardcode. Gemini: tombol ganti + nama elemen panjang di HP.
Status 03:45 (dikerjakan, 156 tes): (3) REGRESI SENDIRI ditemukan: `onCursor` dibungkus tanpa meneruskan tipe elemen → toolbar
tidak pernah menyorot elemen; diperbaiki (`onCursor: (type) => renderToolbar(type)…`), + tombol aktif digulir ke layar, saat
grup Alat tampil tombol ganti menampilkan ikon+nama elemen di kursor, scene di kursor disorot di panel Scenes; (2) Urungkan/
Ulangi dipasang tetap di samping tombol ganti saat toolbar terbagi; (4) iPad: grup yang tampil dulu terdorong ke kanan karena
margin auto grup tersembunyi → sekarang di tengah (diuji iPad Pro 11 landscape); (1) placeholder Kontak "Nama production
house atau perusahaan / © 2026 / Email · Nomor telepon"; GPT: race timer posisi diperbaiki (id/view/index ditangkap).
BELUM: cek desktop Windows/Mac + iPad portrait, tes race posisi, renderResume saat panel terbuka.
**PESAN PEMILIK ~03:45 WIB (5 gambar, HP + iPad):**
1. Kolom Kontak: beri placeholder (teks bayangan) berisi nama organisasi/production house/perusahaan, tahun, email/no. telp.
2. Undo/redo merepotkan di HP: harus pindah ke grup Alat dulu → undo/redo harus selalu terjangkau.
3. "Auto detect": saat kursor/tempat mengetik berpindah, toolbar harus menunjukkan elemen yang sedang dipakai (dan scene
   mana), supaya tidak bingung itu dibuat pakai elemen apa. Di gambar HP/iPad tidak ada elemen yang tersorot.
4. iPad: toolbar bawah berantakan (isi mulai di tengah, grup Elemen/Alat ganti-gantian padahal layar lebar) → "kecolongan
   di iPad karena benerin HP"; desktop Windows/Mac/laptop juga harus dicek. Fokus banyak perangkat, adaptif.
GPT (baca fe0dc1c): BUG nyata: `rememberPosition` timer membaca `current`/`view` saat jalan → bisa menulis posisi naskah B
dengan kunci yang salah setelah ganti naskah; tangkap id+view+index saat dijadwalkan; tambah tes; label Lanjut nulis bisa
basi saat panel terbuka → renderResume kecil terpisah. Gemini: fallback bila paragraf tersimpan sudah hilang; health pada
dual dialogue; ambang 5 hal. pakai grid yang sama.
Status 03:25: ✅ "Lanjut nulis" (tombol di kartu proyek; posisi kursor per naskah disimpan di localStorage
`kinotura:pos:<id>`, ketuk → loncat ke paragraf + tutup laci) dan ✅ "Cek kesehatan naskah" (`src/health.ts`, 4 tes: nama tokoh
mirip/salah ketik, scene > 5 hal., tokoh tanpa dialog, dialog tanpa tokoh, scene heading kosong; ketuk → loncat), dihitung
hanya saat panel Dokumen terlihat. Naskah pemilik (nebelholm WD, petunjuk): 0 masalah. ✅ penjaga IME di promptDialog,
✅ tes FDX halaman judul (Alignment Right/Left + baca balik), komentar basi diperbaiki, placeholder Kontak "Nama / Nomor
telepon / Email". 156 tes. BELUM: trace CDP buka-pertama, tes dialog bertumpuk/serentak/opener terlepas, pass bahasa UI.
**PESAN PEMILIK ~03:25 WIB:** dialog kosong & fitur baru sudah dicek: "keren"; tanya isi blok kontak kiri bawah (boleh
beberapa baris? standar industri?); "gas". GPT (baca source e68ed11): TitleLine sudah mendukung right, tidak perlu model baru;
FDX Alignment="Right" ditulis (interop Final Draft UNVERIFIED); minta tes FDX + PDF nyata untuk halaman judul; komentar basi di
titlepage.ts; ask.ts BELUM ada penjaga IME (Enter saat komposisi bisa submit). Gemini: overflow kiri/kanan, opener terlepas.
Keputusan pemilik 03:20: versi draf/tanggal di KANAN bawah (blok kanan di atas blok kontak kiri; belum sebaris). Dikerjakan + tes; PDF & FDX (Alignment="Right") mendukung.
Status 03:17: merah di scene 2 = penanda warna Card (pemilik set merah), "2" = nomor scene terpotong di tampilan alir HP →
di alir HP nomor scene pindah ke kanan heading (ruang dicadangkan). "Cara menghitung baris" → label "Pergantian halaman",
paragraf panjang dihapus, keterangan per pilihan (Final Draft: "Standar industri. Pilih ini bila ragu."). Pratinjau sampul
di HP selebar layar. Riset halaman judul (blog Final Draft, Celtx, StudioBinder via pencarian): kontak kiri bawah =
konvensi; tanggal draf opsional, umumnya kanan bawah (Final Draft: hanya untuk naskah pesanan). Kinotura sekarang menaruh
draf+kontak di kiri bawah → tanya pemilik. TitleLine hanya satu teks per baris (kiri+kanan sebaris belum didukung).
Status 03:00: ✅ Halaman judul: pratinjau dulu lalu kolom sesuai urutan di sampul (Judul, Kredit, Penulis, Berdasarkan,
Keterangan tambahan, Versi draf/tanggal, Kontak), tidak ada kolom keluar layar (diuji), Kredit jadi chip; ✅ Naskah saya:
ikon hapus kembali sebaris; ✅ Laporan: tombol CSV berikon, sel kosong disembunyikan di HP; ✅ ask.ts: fokus awal tombol aman
untuk aksi hapus, fokus kembali ke pemicu. Lag buka-pertama: diukur (openperf.cjs, CPU 4×): bukaan pertama ±40 ms lebih berat, tapi variasi antar-run besar
(±50 ms) di emulasi. Dicoba: (a) muat semua ketebalan Inter saat idle → dipasang (aman), efek BELUM terbukti; (b)
`body:has(dialog[open]) .desk{content-visibility:hidden}` → tidak ada beda jelas, TIDAK dipasang. BERIKUTNYA: rekam trace
CDP (Performance) per bukaan pertama (Style/Layout/Paint per fase) daripada stopwatch, baru ambil tindakan.
Status 02:55: ✅ ikon kotak format di tengah (penyebab: aturan lama `.format span` membuat kotak ikon jadi flex kolom;
diuji: selisih pusat 0,0 px); ✅ dialog sendiri `src/ask.ts` (confirmDialog/promptDialog) menggantikan semua
confirm()/prompt() (hapus naskah, pulihkan versi, hapus tanda revisi, dokumen baru, hapus dokumen); ✅ kalimat WriterDuet
ditulis ulang. BERIKUTNYA: panel Dokumen "Lanjut nulis" + "Cek kesehatan naskah"; pass bahasa seluruh UI; laporan tunggu
layout terbaru (revision counter, latest-request-wins); reset scroll dialog saat dibuka ulang.
**PESAN PEMILIK 2026-12-09 ~02:55 WIB:** ✅ dialog kosong di HP SUDAH AMAN setelah layar penuh satu scroller (diuji
pemilik). Sisa: (1) kalimat "Pilih WriterDuet hanya bila..." masih kurang disukai; (2) ikon dalam kotak tidak di tengah
(daftar format, dll.) — "masa lu gak notice"; (3) dialog bawaan browser (prompt "tendorethane-code.github.io menyatakan",
juga confirm/alert) jelek → ganti dialog sendiri. GPT: sebut mitigasi perangkat, bukan akar masalah; uji tutup-buka,
keyboard, rotasi; laporan: latest-request-wins. Gemini: reset scrollTop saat dialog dibuka ulang; header sticky + safe area.

**PESAN PEMILIK 2026-12-09 ~02:35 WIB (2 gambar + video a21518e8-1000275235.mp4):** bahasa UI harus profesional tapi
tidak kaku, natural, mudah dimengerti ("nama gw dipertaruhkan"); teks penjelasan "Cara menghitung baris" dilingkari;
setelah scroll ke paling bawah Pengaturan ada ruang kosong besar di bawah "Simpan pengaturan"; ide panel Dokumen yang
dipilih: **1 Lanjut nulis + 3 Cek kesehatan naskah** (penempatan, ukuran, desain harus ideal); tonton video sampai
habis, cari anomali lain. GPT: uji isolasi 4 varian, select tersembunyi jangan fokus/terbaca ganda, revisi layout untuk
laporan (tunggu layout terbaru bila kotor), batal batch Cards saat ditutup, ukur p95/p99. Gemini: audit selektor mahal
di atas ProseMirror, coba `contain: style` pada paragraf, coba dialog non-modal + aria-hidden (UNVERIFIED semua).

**PESAN PEMILIK 2026-12-09 ~02:25 WIB (8 gambar + video uploads d90da42c-1000275231.mp4):**
1. "Naskah terbaru" di panel Dokumen TIDAK perlu (hapus); tanya fitur lain apa yang pantas di situ.
2. Lembar pintasan: desain kurang; di HP tampil Ctrl saja, "Mac gimana?" → tampilkan pilihan Windows/Mac.
3. Pemilih native (<select>) di Pengaturan (letak toolbar, ukuran kertas, cara hitung baris) jelek → kontrol sendiri.
4. Daftar Format naskah: kolom ikon dilingkari (desain/rata).
5. Naskah saya + riwayat berantakan → tombol RIWAYAT khusus dengan ikon, semua riwayat di sana, rapi.
6. Dialog Pengaturan masih kosong (mode gelap, setelah pilih Series) → video masalahnya dikirim. Mitigasi v2 GAGAL.
7. Cek kelancaran: lag, patah-patah.
GPT: label menit = perkiraan; tokoh bicara = definisi; label tabel CSS mungkin tidak terbaca pembaca layar.
Gemini: tes Back/popstate, rotasi, fokus coarse pointer, buka naskah terbaru saat IME/menulis harus flush dulu.

**PESAN PEMILIK 2026-12-09 ~02:20 WIB:** panel Dokumen (bagian bawah kosong) dan Pengaturan → Tampilan "kurang sreg,
terlalu kosong, sepi" → isi dengan informasi yang berguna (ringkasan naskah, naskah terbaru) dan kontrol yang lebih kaya
(saklar). "gas" = lanjut: Laporan versi HP, satu pengatur overlay, sisa teks UI.
GPT: drawer-over-Cards benar (dia mengoreksi usul sebelumnya); state overlay: `closed | cards | drawer(prev) |
dialog(prev)`, transisi yang diizinkan, tes: tutup drawer → Cards tetap; pilih Scenes → Cards tutup; pilih Cards lagi →
tidak dobel; tombol Back → tutup yang paling atas; rotasi. Repaint nudge = mitigasi, coalesce, jangan reset scroll/fokus.
Gemini: bila masih kosong, ganti <select> di dialog dengan kontrol inline (picker OS Android) dan pindah scroll ke
pembungkus dalam; minta urutan repro minimal (langsung pilih vs scroll dulu).

**PESAN PEMILIK 2026-12-09 ~01:55 WIB (6 screenshot):**
1. Pengaturan masih kosong putih di HP (dibuka dari rel kiri Atur → Format naskah); penangkal translateZ/blur GAGAL.
2. Desain yang dilingkari masih kurang: panel Dokumen, daftar Pengaturan, Laporan naskah, panel Scenes.
3. Dari Cards, ketuk ☰ → langsung balik ke Dokumen (dan keyboard muncul): pemilik mau Cards tetap, laci terbuka di atasnya.
4. Angka di ujung kanan daftar Scenes tidak jelas artinya (= halaman awal scene): beri label.
5. "Fitur Final Draft udah semua?" → jawab jujur dengan tabel ada/belum (pro, premium).
GPT: Highland = ZIP TextBundle kustom, `text.*` (Fountain/Markdown/TXT), `info.json`, `assets/`; spesifikasi penuh belum
terbit (sumber quoteunquoteapps.com/highland-pro/highland-format); importer defensif, simpan metadata tak dikenal.
GPT: tidak ada bug Chromium yang persis cocok; layer promotion bisa memperburuk. Gemini: mekanisme tile/select = dugaan.
Saran: satu state machine untuk overlay HP (drawer, Cards, dialog) daripada closeCards ad-hoc; tes renumber undo/redo/ekspor.

Status 01:55: (3) ✅ laci HP terbuka DI ATAS Cards (rel saja, Cards tetap & tersorot; pilih item lain baru Cards tutup;
tutup Cards tidak memfokus editor di layar sentuh → keyboard tidak muncul); (4) ✅ daftar Scenes: badge nomor + "Halaman N";
(1) 🟡 penangkal ke-2: translateZ dibuang (GPT: bisa memperburuk), dialog "disenggol" repaint setelah change/toggle/scroll
di layar sentuh, deskripsi format hanya untuk format terpilih (dialog lebih pendek) — tetap UNVERIFIED sampai dicek pemilik;
(2) 🟡 putaran 1 desain ulang: panel Dokumen (aksi file jadi baris berikon, catatan bahasa rapi), Pengaturan (bagian berikon ala iOS), Laporan (kotak statistik sama lebar, tabel lebih kecil di HP) — tabel Laporan di HP masih sempit, perlu tampilan daftar; (5) dijawab di chat (tabel fitur FD).

**PESAN PEMILIK 2026-12-09 ~01:10 WIB (5 screenshot HP + file PEMULIHAN-KONTEKS-kinotura_1.md):**
Pemilik marah: Claude menganggap enteng pemadatan, lupa kerjaan & protes sebelumnya. File pemulihan (dibuat sesi lain dari
list_events, 2113 event) ada di uploads sesi: `6af07cc8-PEMULIHAN-KONTEKS-kinotura_1.md`; isinya pesan pemilik apa
adanya + lampiran per pesan (upload UTC: 13:17 pesan #3, 13:42 #5, 14:12 #6, 14:57 #7, 15:53 #8). Wajib: daftar
SUDAH/BELUM/SETENGAH per permintaan dengan bukti repo, tunjukkan ke pemilik, simpan ke catatan.
Permintaan/temuan baru:
1. Pict 1 (Cards di HP): lingkaran ✕ putih (tombol "tanpa warna") keluar dari baris warna, nongol di kanan: bug tata letak.
2. Pict 2: "Nomor scene → Mulai dari 10": pemilik tidak tahu fungsinya dan di tampilan halaman tidak berubah apa-apa.
3. Pict 3→4: ganti Format naskah di Pengaturan → isi dialog jadi kosong putih (bug).
4. **CARDS BELUM BERES**: masalah yang sudah disebut di pesan #8 (22:53): "panel card kalo udah diklik, pilihan panel lain
   gk bisa diklik kecuali kalo udah klik tutup". Cek di HP/iPad/laptop, bukan hanya rel desktop.
5. Pict 5 menu ⋯: desain masih jelek, beberapa isinya sudah ada di tempat lain (dobel); tambahkan logo + tulisan
   "Kinotura" di bawahnya; UI/UX serius.
6. **Nomor di halaman pertama naskah: default MATI** (pemilik berubah pikiran; mengganti keputusan 34), nyala hanya bila
   dinyalakan.
7. **Bahasa UI: profesional, natural, tidak kaku**; perhatikan tanda baca dan huruf kapital.
8. Rencana kerja: **organisir naskah** (folder, proyek, isi proyek) supaya rapi.
9. Pintasan keyboard juga untuk Mac (tampilan ⌘ sudah ada; pastikan semua jalan di Mac/iPad dengan keyboard).
Status setelah dikerjakan (commit berikutnya, 150 tes, regresi 446/538 utuh):
- 1 ✅ baris warna Cards: 9 sel yang bisa menyusut (tes Playwright: semua tombol di dalam kartu).
- 2 ✅ penyebab: file WriterDuet membawa nomor scene terkunci (Number, 30 scene) → "Mulai dari" hanya untuk scene tanpa
  nomor. Pengaturan kini menjelaskan + tombol "Nomori ulang semua scene" (`clearSceneNumbers`, satu langkah undo, tes).
- 3 🟡 tidak bisa direproduksi di emulasi Chromium (UNVERIFIED). Penangkal: tanpa blur latar dialog di layar sentuh +
  dialog di layer sendiri. Pemilik perlu uji ulang di HP setelah live.
- 4 ✅ di HP Cards menutupi laci ☰ (Playwright: klik Dokumen tertahan oleh #cards). Kini membuka ☰ menutup Cards dulu.
- 5 ✅ menu ⋯ didesain ulang: logo + "Kinotura", tema, 2 grup baris berikon; Ekspor/Revisi/Baca tidak didobel.
- 6 ✅ nomor halaman 1 default MATI (`pageLabel`, kelas `number-first`, centang Pengaturan; tes diperbarui).
- 7 🟡 bahasa: menu, Pengaturan nomor scene, pengingat cadangan sudah ditulis ulang; sisa teks UI perlu satu pass penuh.
- 8 ⬜ organisir naskah (folder/proyek) masuk antrean setelah pass desain.
- 9 ✅ Mod di ProseMirror = ⌘ di Mac; Ctrl/⌘+/ dan Ctrl/⌘+S/F menerima metaKey; lembar menampilkan ⌘ di Mac/iPad.

**URUTAN TERBARU (keputusan pemilik 2026-12-08, menggantikan urutan di bawah bila bertentangan):**
0. ✅ SELESAI (147 tes, regresi 446/446 + 538/538): `===` Fountain dan pagination untuk StartsNewPage pada bagian ucapan
   (pindah ke cue; tes gagal di kode lama), tes Kapital + revisi (lolos di kode lama: tidak ada bug), matriks PDF lewat
   `src/pdf/compose.ts` `pdfParts()` (isi kosong = tidak ekspor, pesan jelas). Dulu: bug `===` Fountain pada bagian ucapan; tes Kapital + mode revisi;
   matriks tes ekspor PDF.
1. 🟡 Pass desain, batch 1 SELESAI: logo K2 di `public/` (icon.svg, 192/512, maskable 512, apple-touch 180; sumber
   generator di scratchpad, bentuk = entri K2 di `docs/desain/logo-k-clapper.html`), merek di bar atas + sambutan,
   huruf Inter (latin 400–700, @fontsource/inter), token aksen (`--accent*`, `--accent-grad`, `--cream`), cincin fokus
   amber. Batch 2 SELESAI: lembar pintasan keyboard (`src/shortcuts.ts`, dari data keymap yang sama; menu ⋯ "Pintasan keyboard" + Ctrl/⌘ + /). Default DIPUTUSKAN pemilik (2026-12-08): kertas Letter (A4 ~7% lebih sedikit halaman: Nebelholm×8 131 vs 122), nomor scene mati sampai produksi, gaya baris standar Final Draft, plus CONT'D otomatis, (MORE), ulang cue, saran, deteksi, tema ikut perangkat, toolbar auto: semuanya SUDAH default di kode, tidak ada yang diubah. Batch 3 SELESAI: istilah "adegan" → "scene" di UI (Pengaturan, Cards, Laporan, panel), centang/radio warna amber, panah lipat Pengaturan digambar CSS, pengingat cadangan jadi kotak amber tenang (bukan merah). SISA: rapikan semua layar satu per satu (pengaturan, laporan, cards, naskah saya, dialog), setelan default
   terbaik, lembar pintasan keyboard, tes "PDF sama di semua tema UI", cek 390/820/desktop/gelap. Dulu:
   Pass desain (logo K2 Clapper Atas, Amber Malam, Inter, token semantik UI terpisah dari kertas/PDF, semua layar,
   default, lembar pintasan).
2. Fitur struktur: Story Map + target vs nyata, Beat Board, Character Navigator (co-presence, screen time perkiraan,
   suara), structure lines, inklusivitas/traits, template struktur, grafik tempo, setup/payoff manual.
3. Fitur produksi: breakdown (tag, cast ID), stripboard + day break + DOOD, call sheet, peringatan revisi pada scene
   terjadwal, ekspor CSV/PDF/.ics.
4. Lalu sisa antrean lama di bawah (keamanan PDF, komentar, rename tokoh, .kinotura, Drive, format impor/ekspor lebih
   luas, dll.).

1. **Pass desain menyeluruh (SEKARANG)**, setelah pemilik memilih logo/palet/huruf:
   - Logo final dalam SVG; ikon PWA (192/512, maskable, apple-touch-icon), favicon 16/32, `manifest`
     (theme_color/background_color sesuai palet), layar pembuka.
   - Sistem warna sebagai token CSS (terang + gelap), skala tipografi dengan huruf terpilih (self-host
     woff2 lewat @fontsource, subset latin), radius/bayangan/jarak yang konsisten.
   - Terapkan ke SEMUA layar: bar atas, toolbar, rel + panel, Pengaturan, Laporan, Cards, Naskah saya
     (library), sambutan, dialog Ekspor/Revisi/Cari, keadaan kosong, toast. Ikon tetap buatan sendiri.
   - **Setelan default terbaik** (bagian dari pass ini): usulkan default dengan alasan (film, Letter, nomor
     adegan, CONT'D, saran, deteksi, tema ikut perangkat, toolbar Auto, tampilan halaman), tanya yang selera.
   - **Pintasan keyboard** (pemilik: "butuh banget"): lembar daftar pintasan di Pengaturan/menu (Ctrl+1…9
     elemen, Ctrl+B/I/U, Shift+Ctrl+X coret, Ctrl+D dual, Ctrl+F cari, Ctrl+S, Ctrl+Z/Y), tampilkan pintasan di
     tooltip tombol. Pertimbangkan pintasan Final Draft yang lazim (cek panduan FD13 di transkrip/alat).
   - Cek Playwright: HP 390px, iPad 820px, desktop, mode gelap; kirim screenshot ke pemilik hanya setelah live.
2. Keamanan PDF (kata sandi, cegah cetak/salin): pdf-lib tidak bisa enkripsi; riset pustaka browser
   (lisensi, ukuran) atau jelaskan batasnya. Watermark tetap lapisan utama.
3. Komentar/Note di naskah (ScriptNote) dan Ganti nama tokoh (Rename Character).
4. File proyek `.kinotura` + pengingat cadangan (model, catatan, kartu, setelan, versi skema, id proyek,
   penghitung revisi).
5. Sync Google Drive (keputusan 32): scope `drive.file`, GIS token client, sync eksplisit dengan berhenti saat
   konflik (tidak pernah last-write-wins), tiap pengguna pakai akun Google sendiri; pemilik daftar app sekali
   di Google Cloud. **Jangan taruh client secret di bundle publik.**
6. Bandingkan draf, ekspor .docx, cek konsistensi (nama tokoh mirip, dll.), penanda/bookmark.
7. Opsi bahasa EN/ID (di akhir, sebelum v1). Siapkan file untuk trial Final Draft sebelum v1.
8. Sisa saran GPT/Gemini: matriks tes ekspor; StartsNewPage di Fountain; Kapital + mode revisi.
9. Perbarui `docs/ROADMAP.md` (masih tertulis v0.7) dan README tiap versi.

UNVERIFIED (butuh Final Draft/perangkat asli): lebar kolom dual dialogue (`DUAL_COLUMNS` [[1.5,4.4],[4.6,7.5]]),
`<Summary>`/`Color` di SceneProperties, token coret Final Draft, kecepatan di HP asli, cubit di iPad Safari.

## Detail dari baca ulang transkrip penuh (2026-12-08, setelah pemadatan kedua)
Hal yang ada di percakapan tapi belum tercatat di atas:
- **Ide yang disetujui pemilik** ("soal ide lu jga gw setuju"): kamus nama tokoh untuk pemeriksa ejaan (nama
  tokoh tidak digaris merah), **impor naskah dari PDF** (untuk naskah lama tanpa .fdx), daftar pintasan
  keyboard. Juga disetujui: bandingkan versi dan ekspor .docx ("5 6 boleh"). **Ditolak:** mode fokus ("gk
  perlu"). Cek konsistensi dijelaskan (BUDI vs BUDDY, adegan >5 halaman, CONT'D tak perlu), pemilik belum menolak.
- Gw sempat bilang lembar pintasan "nggak penting, gw lewatin" di v0.9; pemilik membalik: **"butuh banget dan
  penting"** → wajib di pass desain.
- Sengaja belum masuk daftar (pemilik belum menanggapi): makro, tesaurus, sisip gambar.
- Riset WriterDuet masih 🟡 (baru halaman harga + blog); Final Draft sudah dari buku panduan FD13 penuh.
- **Belum terjawab dari pemilik (device):** bar ikon kunci/kartu/lokasi (AutoFill iPadOS) di atas keyboard iPad
  masih muncul atau tidak setelah `autocomplete="off"`; toolbar tepat di atas keyboard iPad; cubit tanpa
  keyboard. Tanyakan saat pemilik sempat uji.
- **Saran uji GPT yang masih terbuka:** (v0.7) format seleksi lintas paragraf, undo/redo setelah format, tombol
  toolbar saat IME aktif, seleksi tetap setelah klik tombol, label baris kosong setelah undo/split/merge;
  (v0.8) `applyToolbarGroup()` (scrollWidth vs clientWidth + ResizeObserver) saat zoom browser, **muat huruf
  web (relevan: Inter baru)**, resize di sekitar ambang, ganti tampilan halaman/alir, buka-tutup panel;
  panel iPad tidak boleh bikin zoom kedua atau overflow horizontal; (v0.9) matriks ekspor + **"export must be
  boringly dependable": keraskan alur ekspor sebelum mulai sync Drive.**
- **Probe Gemini v0.9 terbuka:** StartsNewPage di Character/Parens/Dialogue tengah ucapan (MORE/CONT'D?) dan
  `===` di ekspor Fountain (sekarang loop ucapan di `serializeFountain` tidak cek StartsNewPage pada
  dialog/parens: VERIFIED dari kode, perlu diperbaiki); Kapital + mode revisi; catatan pribadi jangan bocor
  sebagai `[[...]]` di Fountain; StartsNewPage dan tanda revisi tampil di tampilan alir HP.
- Video MP4 yang sudah dikirim ke pemilik (dialog berdampingan 44 dtk; laci HP Pilihan 1 vs 2) disimpan di
  making-something `sesi/2026-12-08-kinotura/alat/video/`.
- Trial Final Draft: pilih yang **30 hari** (bukan trial "Suite" 5 hari yang otomatis jadi langganan).

## Keputusan pemilik di sesi kedua (jawaban dialog pilihan, tidak ada di transkrip)
- Semua prioritas v0.5 dipilih; toolbar HP/iPad di bawah, laptop di atas; trial Final Draft sekali sebelum v1.
- Usul gembok (kunci ketik) disetujui. Panel: Pilihan 1 (laci di HP menutup setelah memilih; iPad/laptop
  menempel). Sync lewat Google Drive. Istilah naskah English (opsi yang direkomendasikan).
- Alur pass desain disepakati: papan arah desain → pemilik pilih → terapkan ke semua layar.

## Alat kerja Claude (dibuat ulang bila container baru)
- Pratinjau: `npx vite build --outDir <scratch>/dist && npx vite preview --outDir <scratch>/dist --port 4173`
  → http://localhost:4173/kinotura/ (salinan skrip: making-something `sesi/2026-12-08-kinotura/alat/serve.sh`).
- Playwright helper `pw/lib.cjs` (open/load naskah, lewati sambutan kecuali `opts.welcome`); skrip lain di
  folder yang sama (screenshot v8/v9, video dual dialogue & laci HP: Playwright recordVideo + ffmpeg → MP4).
- Gambar untuk pemilik: render dengan deviceScaleFactor 2, kirim dengan SendUserFile.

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
Tambahan v0.7–0.9: `src/workspace.ts` (rel, panel, daftar dokumen, catatan, form + pratinjau halaman judul) ·
`src/icons.ts` (semua ikon SVG sendiri; `icon(name)`, lingkaran isi pakai class `dot`) · `src/editor/prefs.ts`
(`toolbarPos`, `DESKTOP_QUERY`, `applyToolbarPos`) · `docs/desain/` (papan arah desain). Di `src/main.ts`:
toolbar (Elements/Tools), popover + dialog Ekspor (`openExport`, `makePdf`), kunci ketik, offset keyboard iOS
(clientHeight − vv.height − vv.offsetTop, hanya bila ≥120px dan vv.scale ≤ 1.02).
