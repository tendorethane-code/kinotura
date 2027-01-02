# PROGRESS (1 Jan 2027)

Baca file ini dulu (mulai dari poin dengan nomor terbesar, sekarang 25), lalu `docs/TUGAS.md` (daftar tugas final), lalu `docs/SESI-LANJUTAN.md` bagian ★.
**Posisi: lihat poin 25 (terbaru), lalu 24 (rincian).** Pemilik sudah minta lanjut (pesan no. 15, 1 Jan 16.29 UTC) **sampai semua tugas habis, tanpa berhenti tiap bagian kecil**; push live sesudah diuji berlaku.

## 1. Pesan dan koreksi pemilik (kutipan persis)
1. "cek keseluruhan repo, branch dll. lanjutin kerjaan Kinotura"
2. (jawaban dialog) "Push ke main (Recommended)"
3. (jawaban dialog) "mulai dri 1 dlu boleh, 2 dan 3 itu ada dlm daftar kerjaan ya apa gmna? sama di tools kinotura nih blm ada tools buat nulis di tengah gitu, kek misal mau the end atau apa gtu, gak ada opsi buat nulis di tengah. jadi tambahin ke daftar kerjaan aja ya"
4. "buat gpt sama gemini tolong lengkap semua, detail, semuanya. lgsg push live aja, sama daftar kerjaan lu banyak kan? gw minta tolong digarap semua sekaligus ya, kerjain secara maksimal semuanya. setelah semua pekerjaan selesai, lakukan pengecekan ulang terhadap Kinotura saat ini dan semua pengerjaan yang sudah diselesaikan, pastiin terbaik, udah bener, pas, berfungsi dengan baik dan benar semua, nyaman, lancar, bagus."
5. (masuk 08.35 UTC, di tengah kerja)
   > ehh tahan simpen dulu, mau gw compact, konteks udah mepet. Jangan mulai kerjaan baru. gw mau set autocompact di konteks lebih gede juga.
   > SIMPAN DULU, baru nunggu tes: catat inti poin 1, 2, 3, dan 9 ke docs/PROGRESS.md, langsung commit + push. Habis itu baru lengkapin sisanya, commit + push lagi. Tes yang masih jalan: tunggu kalau sebentar, kalau lama catat perintah + lokasi hasilnya.
   > Yang harus ada di PROGRESS.md:
   >
   > Simpan semua ke docs/PROGRESS.md:
   > 1. Semua pesan dan koreksi gw yang belum tercatat, kutip persis.
   > 2. Status tiap tugas: kelar, setengah jalan, belum, urut antrean.
   > 3. Semua hasil.
   > 4. Keputusan + alasan, cara yang gagal, error + solusi.
   > 5. Kode mana yang dibekukan buat ujian, apa yang berubah sesudahnya, dan tes apa yang jadi wajib diulang.
   > 6. Proses latar yang masih jalan.
   > 7. Skrip + ringkasan hasil di folder sementara: salin ke repo. Rekaman, log mentah.
   > 8. Yang belum kebukti.
   > 9. Langkah berikutnya persis + perintahnya.
   > 10. Waktu dan event terakhir yang tercatat.
   > Commit, push, cocokin sama server, baca ulang PROGRESS.md buat mastiin nggak ada yang kurang, baru kabarin aman.

Pesan 1 masuk dua kali (06.47, lalu dikirim ulang saat proses dimulai ulang 07.10 UTC). Ubah autocompact dilakukan pemilik sendiri, bukan tugas Claude.

## 2. Status tugas (urut antrean)
| # | Tugas | Status |
| --- | --- | --- |
| 1 | Alat menulis di tengah (THE END, tombol Tengah, Ctrl+E) | Kode + 8 tes kelar, di-commit. BELUM dicek di browser, belum live |
| 2 | File proyek .kinotura + pengingat cadangan | Kode, CSS, 7 tes kelar, di-commit. BELUM dicek di browser (ekspor, impor, konflik, seret file) |
| 3 | Ganti nama tokoh | Logika + 8 tes kelar. Dialog `renameDialog` ditulis di `src/people.ts`, BELUM disambungkan, belum pernah dijalankan |
| 4 | Beat Board | Logika + tes kelar. Layar `src/beats.ts` ditulis, BELUM disambungkan, belum ada CSS, belum pernah dijalankan |
| 5 | Tokoh, tempo, setup/payoff, traits | Logika + tes kelar. Layar `src/people.ts` ditulis, BELUM disambungkan, belum ada CSS, belum pernah dijalankan |
| 6 | Structure lines di margin + header/footer di editor | Belum |
| 7 | Komentar di naskah (ScriptNote) | Belum (baru tipe data `Comment`) |
| 8 | Folder naskah, bandingkan versi, target/statistik/sprint | Belum (baru field `folder`) |
| 9 | Produksi naskah: 12A, omit, (CONTINUED), warna revisi, dialog alternatif, lock pages | Belum |
| 10 | Breakdown, stripboard, DOOD, call sheet | Belum |
| 11 | Impor/ekspor lebih luas (.docx, .txt, PDF, Highland, Fade In) | Belum |
| 12 | Cek konsistensi lebih luas, kamus nama, tips, aksesibilitas, EN/ID | Belum |
| 13 | Pengecekan ulang seluruh Kinotura + dokumen + laporan + blok GPT/Gemini | Belum |

## 3. Hasil
**Unit**
- 257/257 tes (24 file) lolos dan typecheck bersih pada `deb5ecb` (dijalankan ulang 08.36 UTC, sesudah `src/people.ts` dan `src/beats.ts` ditulis). Tes itu TIDAK menyentuh layar: `src/people.ts`, `src/beats.ts`, `src/sheet.ts`, `src/dragsort.ts`, `src/scenepick.ts` belum pernah dijalankan.
- Urutan jumlah tes: 199 (`9643bab`) → 223 (Story Map) → 231 (alat tengah) → 238 (.kinotura) → 257 (ganti nama 8 + beats/tokoh 11).

**Browser (semua pada kode Story Map, SEBELUM tugas 1–5)**
- `storye2e.cjs` lolos semua, `loss.cjs` 5/5 (lokal dan live `9643bab`), `icons.cjs` 921 kotak ikon 0 miring, `hidden.cjs` bersih, `d15.cjs` 6 perangkat tanpa tabrakan, `gptp1.cjs` tanpa error.
- `e2e.cjs`: 1 GAGAL ("jawaban tidak tertukar") saat 10 pekerjaan jalan bersamaan; dijalankan sendiri lolos 3/3.

**Live**
- `9643bab` dan `0620c3a`: deploy GitHub Actions sukses. `main` = live = `0620c3a`.

**Kode baru per tugas**
- 1: `src/editor/commands.ts` (`isCentered`, `toggleCenter`), `CLOSING_LINE` di `src/model/elements.ts`, tombol `.tb-center`, `tests/center.test.ts`.
- 2: `src/project.ts`, `src/fileio.ts`, `src/ask.ts` (`choiceDialog`), `src/features.css`, bagian `openFile/openProject/saveAsProject/backupAll/renderBackup/nudgeBackup` di `src/main.ts`, `file_handlers` di `vite.config.ts`, `tests/project.test.ts`.
- 3: `src/editor/rename.ts`, `tests/rename.test.ts`, `renameDialog` di `src/people.ts`.
- 4: `src/model/beats.ts`, `insertScene` di `src/editor/scenes.ts`, `src/beats.ts`, `src/dragsort.ts`, `src/scenepick.ts`.
- 5: `src/model/people.ts`, `src/people.ts`, `tests/beats-people.test.ts` (juga untuk tugas 4).
- Bersama: `src/sheet.ts` (`makeSheet`, `AppHost`), `src/ui.ts` (fungsi kecil yang dipindah dari `src/story.ts`).

## 4. Keputusan, cara yang gagal, error
**Keputusan (belum masuk `KEPUTUSAN.md`; nomor berikutnya 63)**
- File proyek dikerjakan lebih dulu, karena Beat Board, Tokoh, dan Komentar tidak boleh masuk ke .fdx dan butuh tempat aman saat pindah perangkat.
- Membuka .kinotura tidak pernah menimpa diam-diam: versi berbeda → dialog pilihan; isi cadangan seluruh naskah → yang terbaru menang, yang lain masuk riwayat.
- Setiap field baru di `Script` wajib didaftarkan di `FIELDS` (`src/project.ts`), kalau lupa typecheck gagal. Nama fieldnya sengaja dibuat wajib supaya tidak ada data hilang.
- Ganti nama: nama yang lebih panjang (PAK BUDI, PELAYAN 2) dianggap orang lain; kata huruf kecil ("bunga") tidak diubah, hanya dihitung; satu langkah Urungkan. Catatan tokoh disalin ke nama baru dan yang lama tetap ada, supaya Urungkan tidak menghilangkannya. Isi Cards dan Beat Board tidak ikut diganti.
- Scene baru dari beat selalu ditaruh di dalam Act/Sequence beat itu.
- Lama tampil tokoh = perkiraan (1 halaman ±1 menit) dan ditulis sebagai perkiraan di layar.
- Alat tengah memakai atribut .fdx `Alignment`, jadi ikut tersimpan ke Final Draft.
- Google Drive tidak bisa diselesaikan sendiri: butuh akun developer Google milik pemilik (sudah dibilang ke pemilik). Kalibrasi Final Draft juga menunggu pemilik.

**Rencana untuk tugas berikutnya**
- Urutan rel: Dokumen, Scenes, Komentar | Cards, Beat Board, Story Map, Tokoh, Produksi, Laporan | Atur. Cek muat di laptop tinggi 768 px.
- Muat saat perlu (dynamic import): produksi, impor docx/PDF, bandingkan versi.
- Nama di HTML lewat `esc()`, warna lewat `hex()`. Tugas 9: field Paragraph `alts`, `omitted`. Tugas 10: `Script.production`. Baca `docs/RISET-STRUKTUR-PRODUKSI.md` sebelum tugas 10.

**Cara yang gagal, error, solusi**
- 10 skrip browser bersamaan → gagal palsu di e2e. Solusi: jalankan satu per satu.
- "THE END" + Enter berubah jadi Character → `CLOSING_LINE` + penjaga baris tengah.
- Tes round-trip .kinotura gagal: parser menambah `title`/`text` kosong ke setup/beat → daftar `MUST` per jenis, hanya field yang dibaca layar.
- Tes tokoh gagal 5 vs 6 kata: salah hitung di tesnya, bukan di kode.
- Bash kadang menolak dengan pesan "Repeat the identical Bash call once": diulang sama persis, berhasil.
- `filt.py` lama tidak menangkap pesan pemilik yang masuk di tengah giliran → versi baru di `sesi/2027-01-01-kinotura/alat/`.

## 5. Kode yang dibekukan dan tes yang wajib diulang
Tidak ada kode yang dibekukan secara resmi untuk ujian. Patokan yang sudah lolos uji browser = `0620c3a` (isi aplikasinya sama dengan `98b3675`; sesudah itu hanya dokumen).
Berubah sesudahnya: `index.html`, `vite.config.ts`, dan di `src/`: `main.ts`, `story.ts`, `ask.ts`, `fileio.ts`, `icons.ts`, `shortcuts.ts`, `storage/db.ts`, `model/types.ts`, `model/elements.ts`, `editor/commands.ts`, `editor/scenes.ts`, `editor/view.ts`, plus file baru di poin 3.
TIDAK berubah: `src/layout`, `src/pdf`, `src/fdx`.

Wajib diulang setelah layar baru tersambung:
- `storye2e.cjs` dan `story.cjs`: `src/story.ts` memakai fungsi dari `src/ui.ts` sekarang.
- `e2e.cjs`, `loss.cjs`, `gptp1.cjs`: `main.ts` banyak berubah (buka file, simpan, cadangan).
- `d15.cjs`, `icons.cjs`, `hidden.cjs`, `shots27.cjs`: ada tombol toolbar baru "Tengah" dan kartu cadangan.
- `upd.cjs`/`upd2.cjs`: manifest PWA berubah.
- Baru, belum ada skripnya: ekspor → hapus → impor .kinotura, dialog konflik, cadangan semua naskah, seret file, tombol Tengah, dan semua layar tugas 3–5.
- Regresi WriterDuet 446/446 dan 538/538: file pemilik tidak ada di sini, minta unggah ulang. Tidak wajib selama `src/layout` tidak berubah.

## 6. Proses latar
Tidak ada yang jalan. Tidak ada server preview, browser, atau tes tersisa (dicek 08.36 UTC). Semua tes sudah selesai sebelum file ini ditulis.

## 7. Salinan folder sementara
Semua ada di repo private `tendorethane-code/making-something`, branch `claude/amazing-lamport-fgjxl8`, commit `e2b24ea`, folder `sesi/2027-01-01-kinotura/`:
- `transkrip.md`: percakapan tersaring (tanpa email dan hasil alat).
- `alat/`: `serve.sh`, `gen.mjs`, `filt.py`, `fx/*.fdx` (naskah buatan), `pw/*.cjs`. Skrip yang tidak berubah tetap di `sesi/2026-12-08-kinotura/alat/pw/`.
- `hasil/log/` (keluaran mentah), `hasil/trace/` (trace CDP), `hasil/gambar/` (78 screenshot, dikompres ke JPG).
- Tidak disalin: `dist-old`/`dist-new` (bisa dibuat ulang), 10 folder `pdf-*` sisa tes, dan rekaman mentah sesi 18 MB, karena berisi email. Rekaman itu ada di `/root/.claude/projects/-home-user/bbb32cf2-6069-5b0c-9df7-a0c0a57bde3e.jsonl` dan hilang bila container diganti.

## 8. Belum kebukti
- Tugas 1–5 di browser sungguhan: belum satu pun dicoba. Tampilan, ukuran HP/iPad/laptop, mode gelap, sentuhan, keyboard.
- Dialog ganti nama, Beat Board, dan layar Tokoh: hanya lolos typecheck. Seret beat dengan jari: belum pernah dijalankan.
- Buka .kinotura dari file manager (`file_handlers`) pada app terpasang, dan berbagi .kinotura di Android/iPad.
- Atribut `Alignment` untuk teks tengah saat dibuka di Final Draft asli.
- Kecepatan fitur baru pada naskah 120 halaman (CPU 4×).
- Tombol Back di Android asli, `text.txt` saat membagikan .fdx di HP, waktu ekspor Maksimal di iPad asli, posisi halaman terhadap Final Draft asli.
- Ikon yang dipakai layar baru lewat `icon('down', 'left')`: belum ada CSS kelas `left`.

## 9. Langkah berikutnya
```
cd /home/user/kinotura && git checkout claude/amazing-lamport-fgjxl8 && git pull
npm ci && npx vitest run && npm run typecheck        # harus 257/257, bersih
```
1. Sambungkan layar `beats` dan `people`:
   - `index.html`: dua `<section id="beats|people" class="cards story">` seperti `#story`, dua tombol `data-rail="beats|people"`.
   - `src/main.ts`: `initBeats`, `initPeople` dengan satu objek `AppHost` (+ `openStory`), lalu tambahkan di `workspace.rail`, `closeCards`, `flushPending`, `onLayout`, `ACTIONS` (+ aksi "Ganti nama tokoh").
   - `src/workspace.ts`: tipe `rail`. `src/icons.ts`: ikon `beats` dan `people`.
   - `src/features.css`: gaya `.beat*`, `.pp-*`, `.tp-*`, `.su-*`, `.rn-*`, `.chip`, `.pick-*`, `.drag-ghost`, `.drop-line`, `.stepper` sudah ada. Ekspor: `.ex-types` untuk 4 jenis (sekarang 3 kolom).
2. Uji browser (jalankan SATU PER SATU):
```
S=/tmp/claude-0/s/978373085408/scratchpad; A=/home/user/making-something/sesi/2027-01-01-kinotura/alat
# bila $S kosong (container baru): mkdir -p $S && cp -r $A/serve.sh $A/fx $A/pw $S/ && cp -n $A/../../2026-12-08-kinotura/alat/pw/*.cjs $S/pw/
$S/serve.sh dist-new 4175; export NO_COLOR=1 URL=http://localhost:4175/kinotura/; cd $S/pw
node storye2e.cjs ../fx/mid.fdx ../fx/small.fdx; node e2e.cjs ../fx/mid.fdx; node loss.cjs; node icons.cjs ../fx/mid.fdx; node d15.cjs
```
   Lalu tulis skrip baru untuk tugas 1–5 (daftar di poin 5), dengan screenshot semua perangkat, terang dan gelap.
3. Commit, push ke branch dan `main` (pemilik sudah mengizinkan), tunggu deploy sukses, cek live: `gh api 'repos/tendorethane-code/kinotura/actions/runs?per_page=3'`.
4. Lanjut tugas 6 sampai 12 berurutan, tiap bagian diuji lalu live.
5. Tugas 13: cek ulang semuanya, perbarui `SESI-LANJUTAN.md` ★, `ROADMAP.md`, `KEPUTUSAN.md` (63+), lalu laporan singkat + blok "Pesan buat GPT & Gemini (copas)" yang LENGKAP dan detail. Tanyakan masalah dari pemakaian nyata dan minta file WriterDuet diunggah ulang.

## 10. Waktu dan kejadian terakhir
- 06.47 UTC sesi mulai · 07.05 `9643bab` · 07.22 Story Map `98b3675` · 07.24 `0620c3a` · 08.26 pemilik minta semua digarap, `0620c3a` di-push ke main · 08.28 alat tengah `f8cb259` · 08.31 .kinotura `0074af2` · 08.35.45 pemilik minta tahan dan simpan · 08.36.40 `deb5ecb` (inti PROGRESS.md) di-push.
- Kejadian terakhir: penyimpanan ini. Tidak ada kerjaan baru yang dimulai sesudah pesan 5.

## 11. Pemulihan konteks (1 Jan 2027, mulai 08.41 UTC, sesudah pemadatan ke-4)
Dibaca langsung dari rekaman sesi, bukan dari ringkasan. Nomor baris = baris di file `.jsonl` sesi ini.

### Pesan pemilik yang belum tercatat
6. (08.38–08.39) pemilik sendiri menjalankan `/autocompact 1m` lalu `/compact`. Batas pemadatan sekarang 1 juta token.
7. (08.41)
   > habis compaction, pulihkan konteks lo sampai bisa lanjut persis dari titik terakhir. jgn andelin ringkasan.
   > pake get_session, list_events dari event pertama sampai terakhir, semua halaman. baca file .jsonl sesi ini di ~/.claude/projects.
   > baca bertahap. tiap selesai satu bagian, langsung catat ke PROGRESS.md: semua permintaan dan koreksi gw (kutip persis), keputusan dan alasannya, file yang diubah, error dan solusinya, cara yang sudah gagal, dan kerjaan yang belum selesai. catat jg event terakhir yang dibaca. cek TaskList dan TaskGet, git status, git diff, git diff --staged, git log. buka juga file baru yang belum di-track, dan cek proses background yang masih jalan. klo riwayat dan kondisi file beda, percaya kondisi file dan bilang ke gw. setelah semua ini lu lakuin, catat semuanya, temuan, kejadian dan apapun itu anything setelah pemulihan konteks biar memudahkan untuk lanjut lagi kalau sampai ada compaction berikutnya. catat dan simpan semuanya di repo dan PROGRESS.md
8. (09.00, dengan satu gambar: daftar sesi Claude Code, judul sesi lain dicoret pemilik)
   > Sebelum mencocokkan daftar, baca juga sampai habis dua transkrip lama di repo making-something: sesi/2026-12-05-kinotura/transkrip.md dan sesi/2026-12-08-kinotura/transkrip.md. 
   >
   > baca juga 2 sesi di claude code ini, `Script Writing Application` sama `Kinotura Lanjutan` , setelah semuanya udh dilakuin cari permintaan gw yang belum ada di daftar tugas, kutip persis, lalu tambahkan.
   >
   > trs update daftar tugas. Semua masuk v1, termasuk APK dan .exe (mengganti keputusan lama "setelah v1"). Font sendiri paling akhir.
   >
   > Lanjutkan yang sedang dikerjakan, jangan ulang dari awal. Tugas 1-13 tetap. Tambahkan ini sebelum tugas 13 (pengecekan akhir):
   > A. Kunci halaman + halaman A/B
   > B. PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya)
   > C. Bookmark di naskah
   > D. Cast list sitkom
   > E. Format AV dua kolom (iklan)
   > F. Highlight per tokoh untuk latihan baca
   > G. Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app
   > H. Perincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi)
   > I. Isi call sheet: jam panggil umum + per pemain + per departemen, lokasi + parkir + rumah sakit terdekat, cuaca + matahari terbit/terbenam (boleh isi manual), scene hari itu + panjang halaman + pemain, kontak kru, catatan khusus, jadwal besok. Bisa jadi PDF dan dibagikan dari HP
   > J. Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan
   > K. Halaman judul: draf/tanggal sebaris dengan kontak
   > L. PDF: aksara Arab, Thai, Devanagari
   > M. Sync Google Drive: siapkan kodenya, lalu pandu gw bikin akunnya
   > N. File uji + panduan trial Final Draft 30 hari
   > O. APK Android dan .exe Windows
   > P. Halaman perkenalan + pilihan domain (jangan beli apa pun)
   > Setelah tugas 13 selesai:
   > Q. Font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih gw pilihan bentuk dulu
   >
   > Cocokkan dulu baris per baris dengan docs/ROADMAP.md, docs/SESI-LANJUTAN.md, dan docs/KEPUTUSAN.md. Yang belum masuk, tambahkan dan sebutkan ke gw. Simpan daftar final dan progresnya di docs setiap satu bagian selesai.
   >
   > Urutan: masalah yang gw temui saat nulis selalu duluan, lalu fitur menulis, struktur, produksi, baru APK/.exe.
   >
   > Cara kerja:
   > - Tiap bagian diuji di HP, iPad 11" dan 13", laptop, terang dan gelap, baru push live.
   > - Naskah lama nggak boleh hilang. Pembagian halamannya nggak boleh berubah, kecuali gw menyalakan fitur yang memang mengubahnya. Uji lagi dengan file WriterDuet gw.
   > - Jangan bilang selesai tanpa bukti. Yang butuh gw atau belum bisa diuji, sebutkan jelas.
   > - Terakhir, cek ulang seluruh Kinotura dengan cara uji yang berbeda, lalu kasih laporan + pesan GPT/Gemini yang lengkap dan detail.
   >
   > Tambahan cara kerja:
   > - Kunci tanda tangan APK jangan pernah masuk repo (repo publik). Simpan di GitHub Secrets dan pandu gw menyimpan cadangannya.
   > - Semua data fitur baru wajib ikut tersimpan di file .kinotura, dan dites bolak-balik.
   > - Mengetik dan membuka app nggak boleh jadi lebih lambat. Ukur sebelum dan sesudah di naskah 120 halaman.
   >
   > setelah udah semuanya, sebelum lanjutin kerjaan full, tahan dulu, gw mau compact. Jangan mulai kerjaan baru. Selesaikan perintah yang sedang jalan, lalu simpan semuanya. Push cuma ke branch kerja, jangan ke main. Jangan ubah isi kode app.
   >
   > Aturan privasi: repo kinotura publik. Naskah gw (.fdx, PDF), kunci APK, token, dan data pribadi jangan pernah di-commit, catat lokasinya saja. Naskah contoh buatan buat tes boleh. Waktu mengutip pesan gw di PROGRESS.md, ganti data pribadi dan isi cerita gw dengan [disensor].
   >
   > 1. AMANKAN DULU: cek git status, git diff, git diff --staged, stash, dan file yang belum di-track di kedua repo. Periksa isi tiap file yang belum di-commit. Kode dan dokumen: commit apa adanya sebagai WIP, lalu push.
   > 2. Catat intinya ke docs/PROGRESS.md: pesan gw yang belum tercatat (kutip persis), status tiap tugas, posisi terakhir, dan langkah berikutnya persis + perintahnya. Langsung commit + push.
   > 3. Baru lengkapi sisanya di PROGRESS.md:
   >    - jawaban gw di dialog pilihan
   >    - keputusan + alasan
   >    - file yang diubah dan tes yang wajib diulang
   >    - hasil tes terakhir + di commit mana
   >    - error + solusi, cara yang gagal
   >    - yang belum kebukti dan yang butuh gw
   >    - apa yang sudah live dan yang belum
   >    - "EVENT TERAKHIR TERCATAT" (ID + jam + nomor baris .jsonl), ganti penanda yang lama
   > 4. Cocokkan semua permintaan gw dengan daftar tugas. Yang belum masuk, tambahkan. Salin daftar tugas lengkap ke PROGRESS.md.
   > 5. Tes yang masih jalan: tunggu kalau sebentar. Kalau lama, catat perintah + lokasi hasilnya. Catat juga proses background yang masih jalan.
   > 6. Salin skrip, log, dan hasil penting dari folder sementara + rekaman teks sesi ke repo private (tanpa email dan data pribadi).
   > 7. Commit, push, cocokkan dengan server di kedua repo, lalu baca ulang PROGRESS.md dari server buat mastiin nggak ada yang kurang.
   >
   > Baru bilang "aman" kalau semua sudah terbukti. Sebutkan juga apa yang nggak tersimpan. Habis itu berhenti, tunggu gw compact.

### Bagian 1: 06.47–07.03 (baris 1–437), menghasilkan `7a0c8e7`
- Awal: 184/184 tes, `main` = `95ca2c3`, tidak ada kerjaan tertinggal di branch lama `ccr-*`.
- Diukur sebelum diubah (HP, naskah 120 halaman, CPU 4× lebih lambat): menutup laci = frame terlama 189 ms, Laporan 150 ms, ketikan median 22 ms (p90 27). Sesudah: menutup laci 17 ms, Laporan 56 ms. Ketikan tidak diubah. Panel iPad (121–141 ms per buka/tutup) juga TIDAK diperbaiki.
- Lima jalur kehilangan ketikan terbukti di versi live waktu itu (`loss.cjs` gagal 5/5), diperbaiki lewat `src/pending.ts` (`PendingWrites`), `takeDirty()`/`writeRecord()` di `main.ts`. Sesudahnya 5/5.
- `src/back.ts` (`BackLayer`): tombol Back Android menutup lapisan teratas. Diuji lewat Esc di Chromium, belum di Android asli.
- `sceneLabel()` jadi satu-satunya sumber nomor scene; `freshLayout()` untuk nomor halaman yang selalu baru; `showDialog()` membuka dialog dari atas; pratinjau halaman judul = PDF (selisih ≤0,001 inci).
- Regresi layout pengganti (file WriterDuet tidak ada): hash keluaran `dump-layout` lama = baru untuk `big.fdx` dan `mid.fdx`, dengan dan tanpa `AUTO_CONTD=off WD=1`.
- Cara gagal: `vite preview` kedua menolak jalan → pakai `--bypass-lock` (sudah di `serve.sh`). `loss.cjs` skenario 5 awalnya salah tes ("DUA" tidak benar-benar terketik) → tes diperbaiki dan dibuktikan gagal di versi lama. Tes kiri-margin halaman judul mengira 1,5 inci, aslinya 1 inci.
- `urgent.cjs` (skrip lama) macet karena mencari `#proj-card .pc-ren` yang memang sudah dihapus: skrip usang, bukan bug.

### Bagian 2: 07.03–07.24 (baris 438–891), menghasilkan `9643bab`, `98b3675`, `0620c3a`
- Uji ikon (`icons.cjs`) menemukan kunci ketik, pegangan card, dan tombol ⋯ miring 1,5–2 px. Sesudah diperbaiki: 0 miring.
- Dialog pilihan: pemilik memilih push ke main dan mulai dari Story Map. `9643bab` live 07.23, `loss.cjs` 5/5 di situs live.
- Story Map: `src/model/structure.ts` (hitungan), `src/editor/story.ts` (tanda awal Act/Sequence), `src/story.ts` (layar), `tests/structure.test.ts` (termasuk 300 ronde acak pindah/hapus/undo).
  - Alasan ubah rencana lama: kalau awal Act menempel pada satu scene, menggeser scene itu ikut menggeser batas Act. Sekarang tanda itu batas: scene berikutnya mengambil alih, satu langkah Urungkan.
  - Tidak ada vonis "Lebih" selama bagian berikutnya belum punya scene awal (`holdsNext`).
  - Layar tidak menggambar ulang selagi jari menekan (`pressing`/`redrawSoon`), supaya ketukan tidak hilang. Pola ini wajib ditiru layar baru.
  - Waktu buka (120 halaman, CPU 4×): Story Map 60–72 ms, Cards 60–81 ms.
- Dikira bug, ternyata artefak tes: tombol "Buka" tidak merespons <400 ms sesudah geseran cepat buatan CDP (dibaca sebagai fling). Dengan jeda di akhir geseran atau tunggu 400 ms, normal.
- Auto mode tiga kali membalas "Repeat the identical Bash call once". Jebakan: panggilan pertama TIDAK jalan sama sekali, jadi panggilan paralel sesudahnya bisa memakai file yang belum ada.
- Pertanyaan untuk GPT/Gemini yang sudah dikirim ke pemilik dan belum ada jawabannya: (1) urutan edit yang membuat batas Act hilang/salah tempat, (2) toleransi vonis maks(1 halaman, 10% target) terlalu longgar untuk Sequence pendek?, (3) cara mencocokkan Story Map saat .fdx diimpor ulang.
- Yang diminta ke pemilik untuk dicoba di HP dan belum ada jawabannya: ketikan Catatan lalu tutup app, tombol Back di Cards, `text.txt` saat ekspor .fdx, masalah dari pemakaian nyata, unggah ulang file WriterDuet.

### Bagian 3: 08.26–08.34 (baris 898–1290), menghasilkan `f8cb259`, `0074af2`, dan kode tugas 3–5
- `0620c3a` di-push ke main 08.26 dan deploy sukses 08.27; situs live berisi tombol Story Map (dicek lewat curl).
- Memori "blok GPT/Gemini harus lengkap dan detail" tersimpan (dicek ulang 08.41).
- Alat tengah: `isCentered`/`toggleCenter`. Cue atau transisi tanpa dialog ("THE END" yang telanjur jadi Character) diubah ke Action dulu sebelum ditengahkan; baris tengah tidak pernah ikut deteksi otomatis; `CLOSING_LINE` = THE END, TAMAT, SELESAI, BERSAMBUNG, TO BE CONTINUED, END OF SHOW/EPISODE/PILOT. Ditekan dua kali = persis seperti semula.
- .kinotura: JSON, satu atau banyak naskah. Disimpan sebagai `application/octet-stream`, karena dengan tipe JSON iOS/Android mengganti nama file (UNVERIFIED di perangkat). Pengingat cadangan: naskah ≥5 halaman, paling sering sekali per 3 hari, jatuh tempo sesudah 7 hari.
- Skill dataviz sudah dimuat untuk grafik layar Tokoh (satu warna untuk besaran, label langsung). Palet kategori belum divalidasi dengan skripnya.
- Tes yang sempat gagal sudah ada di poin 4 (field kosong di .kinotura, 5 vs 6 kata).

**Yang perlu dicek saat menyambungkan layar (temuan dari membaca ulang kode, BELUM dibuktikan):**
1. `src/beats.ts` dan layar lain menyusun `[data-id="${id}"]` tanpa escape. Id dari file .kinotura yang rusak bisa membuat `querySelector` error → pakai `CSS.escape`.
2. `saveAsProject` dan `backupAll` memanggil `putScript` dengan isi sebelum ketikan terbaru bila pemilik mengetik saat dialog simpan terbuka. Autosave berikutnya menutupnya, tapi buktikan dengan tes seperti `loss.cjs`.
3. `src/scenepick.ts` memakai `showModal()` langsung, bukan `showDialog()`.
4. `body.cards-open` dipakai bersama semua layar penuh: pastikan membuka satu layar menutup yang lain (`workspace.rail`, `closeCards`).

### Bagian 4: 08.34–08.41 (baris 1291–1521), menghasilkan `deb5ecb`, `39a1c4e`
- `src/people.ts` ditulis pukul 08.36 saat pesan "tahan simpen dulu" sudah masuk (08.35.45) tapi baru terbaca sesudah perintah itu selesai. Sesudahnya tidak ada kode baru.
- Batas pemadatan dulu 400 ribu token; sejak 08.38 menjadi 1 juta (terpicu di sekitar 901 ribu).
- **Event terakhir yang dibaca: baris 1521, pesan pemilik no. 7, 08.41.03 UTC.** Sesudah itu hanya pemulihan ini. (penanda lama, diganti di poin 12)

### Cara dan cakupan pembacaan
- `.jsonl`: semua pesan, semua perintah, dan semua hasil dari baris 1 sampai 1521 dibaca. 82 hasil yang panjangnya di atas 3.000 huruf hanya dibaca awal dan akhirnya; hampir semuanya isi file yang masih ada di repo, sisanya keluaran ukur/log yang intinya sudah tercatat.
- `list_events`: 9 halaman sampai event pertama (06.47.43), jenis user/result/other/control_request. Event assistant dan system tidak diambil dari server karena dibaca dari `.jsonl`. Log lingkungan container (`env_manager_log`) tidak dibaca sama sekali.
- Pencocokan: tiap event user dan result di server dicari id-nya di `.jsonl`. Tidak ada pesan pemilik yang hilang. Yang tidak ada di lokal hanya catatan teknis (permintaan kontrol dan ringkasan akhir giliran).
- Isi file dibanding teks yang dulu ditulis: 13 file sama persis, 9 berbeda karena suntingan berikutnya di rekaman yang sama (`editor/rename.ts`, `model/beats.ts`, `model/people.ts`, `model/structure.ts`, `project.ts`, `story.ts`, dan tiga file tes). Tidak ada file yang hilang.

### Kondisi file sekarang (08.44 UTC)
- 257/257 tes, typecheck bersih, build berhasil (pertama kalinya dicoba sesudah tugas 1–5).
- Git: tidak ada perubahan tertinggal, tidak ada file baru yang belum di-track, tidak ada stash. `main` = live = `0620c3a`. Tidak ada proses latar.
- `beats`/`people` memang belum disambungkan dan belum punya CSS; `.ex-types` masih 3 kolom.

### Riwayat dan file yang berbeda (yang dipercaya: file)
1. `SESI-LANJUTAN.md` ★ dan `ROADMAP.md` masih bilang live = `9643bab` dan Story Map belum live. Kenyataannya live `0620c3a`. Sudah dibetulkan.
2. Keputusan 4 di `KEPUTUSAN.md` bilang file proyek = zip (`.fdx` + metadata). Yang dibangun satu file JSON. Alasan yang tercatat di kode hanya "bisa dibaca tanpa aplikasinya"; perbedaannya dengan keputusan 4 tidak disadari waktu itu. Tes membuktikan semua data, termasuk data asing dari .fdx, kembali utuh. Belum ditinjau pemilik; catat sebagai keputusan 63.
3. Baris toolbar "Tengah" dan kartu cadangan sudah ada di kode tapi belum ada di situs live.

### Permintaan lama pemilik yang belum tercantum di daftar tugas (sekarang ditambahkan ke deskripsi tugas)
- Tugas 4: Beat Board "yang bisa diatur tampilannya". `src/beats.ts` baru punya satu tampilan (kolom per Act).
- Tugas 5: judul scene bisa disunting langsung di navigator; statistik inklusivitas; suara per tokoh untuk Baca naskah (sudah ada di `tableread.ts`, belum terhubung ke layar Tokoh).
- Tugas 6: structure lines di atas naskah dengan 3 baris (Acts, Sequences, Scenes) + penggaris halaman + strip judul scene, bukan hanya garis di margin.
- Tugas 7: warna komentar per peran (contoh "Producer").
- Tugas 12: kamus nama tokoh untuk pemeriksa ejaan (nama tidak digaris merah). Dari ROADMAP dan belum punya tugas: penanda/bookmark, highlight per tokoh, cast list sitkom, format AV dua kolom. Kata sandi PDF digantikan tingkat keamanan (keputusan 59), tapi ROADMAP masih menulisnya wajib v1: tanyakan.

### Jejak lokasi
- making-something commit `3664758`: `hasil/rekaman-teks.txt.gz` (rekaman teks lengkap tanpa gambar, email, dan isi memori), `transkrip.md` terbaru, `alat/render.py`, `alat/pg.py`. Ini mengganti catatan di poin 7 bahwa rekaman tidak disalin; yang tidak disalin sekarang hanya `.jsonl` aslinya.

## 12. Persiapan compact ke-5 (1 Jan 2027, mulai 09.00 UTC)
**Posisi terakhir: semua pembacaan dan pencocokan yang diminta di pesan no. 8 selesai. Tidak ada kode app yang diubah dan tidak ada kerjaan baru yang dimulai. Menunggu pemilik compact, lalu bilang lanjut.**

### Event terakhir sebelum compact ke-5 (penanda lama, diganti di poin 13)
- Baris `.jsonl` 2883, id `2fe79f8b-7269-4ecc-9174-8e113757a4f7`, 2027-01-01T09:18:04.086Z (assistant).
- Pesan pemilik terakhir: no. 10, baris 2873, id `da020b21-2478-8f82-a764-b64d88326e52`, 2027-01-01T09:17:39.535Z. Isi persis: "setuju semua saran lu, simpen dulu, gw mau compact". Artinya: riwayat commit dibiarkan, W ditunda, kronologi diambil, peta lokasi masuk tugas 10, keadaan tokoh ditunda (keputusan 71–73).
- Pesan no. 9, baris 2853, id `96013772-dd72-83bb-af01-c9ff998f1446`, 2027-01-01T09:14:46.114Z. Isi persis: "1 gw gak paham? maksudnya? / 2 w yg pake google drive itu gak bisa ya? gak ada gratisnya? y itu gmna? bingung gw". Ini pertanyaan atas laporan penutup (1 = riwayat commit publik, 2 = tugas W dan Y), dijawab di chat. Keputusannya di pesan no. 10.
- Pesan no. 8: baris 1904, 2027-01-01T09:00:46.327Z, isi lengkap di poin 11.
- Sesudah compact: baca `.jsonl` mulai baris 2884. Isinya seharusnya hanya commit dan pengecekan penyimpanan ini serta laporan penutup.

### Langkah berikutnya (persis)
1. `cd /home/user/kinotura && git checkout claude/amazing-lamport-fgjxl8 && git pull && npm ci && npx vitest run && npm run typecheck` (harus 257/257 dan bersih).
2. Poin 9 nomor 1: sambungkan Beat Board dan Tokoh, lalu uji browser tugas 1–5, baru live. Sesudahnya ikuti urutan di bawah tabel tugas.
3. Yang perlu diperiksa saat menyambungkan (belum terbukti): id tanpa `CSS.escape` di `[data-id="…"]`; `saveAsProject`/`backupAll` mungkin menyimpan isi lama bila mengetik saat dialog simpan terbuka; `src/scenepick.ts` memanggil `showModal()` langsung; `.ex-types` masih 3 kolom.

### Yang dibaca untuk pesan no. 8
- Transkrip 5 Des: seluruh tulisan pemilik dan jawaban Claude. Transkrip 8 Des: seluruh tulisan pemilik; seluruh jawaban Claude yang berbahasa Indonesia (blok bahasa Inggris untuk GPT/Gemini hanya disaring). Tempelan GPT/Gemini di kedua transkrip disaring kata kunci, tidak dibaca utuh.
- Sesi "Script writing application" dan "Kinotura lanjutan": ditelusuri lewat `list_events` sampai event pertama. Pesan pemilik dan jawaban dialog diambil semua; hasil alat di dalamnya tidak dibaca. 71 pesan/jawaban dicocokkan otomatis dengan transkrip: satu tidak ada di transkrip, yaitu "adohh bingunggg hahahha" (pilihan nama app).
- `ROADMAP.md`, `KEPUTUSAN.md` (kecuali beberapa baris akhir tabel riset 8 Des), antrean ★ dan antrean lama di `SESI-LANJUTAN.md`, `CATATAN-KESEL.md`, `RISET-STRUKTUR-PRODUKSI.md`: dicocokkan dengan daftar tugas.

### Jawaban dialog pemilik
- Sesi ini (1 Jan): lihat poin 1 (push ke main; mulai dari Story Map; alat menulis di tengah).
- 5 Des (tidak ada di transkrip): nama satu kata "Kinora,Scriptura"; nama final "Kinotura"; naskah pertama "Film panjang".
- Sejak pesan no. 8 tidak ada dialog baru.

### Keputusan
Keputusan 63–73 ditulis di `KEPUTUSAN.md` beserta alasannya (.kinotura satu file JSON, APK/.exe dan font masuk v1, kata sandi PDF tetap dibuat, syarat uji sebelum live, aturan ganti nama tokoh). 64, 69, 70 adalah default Claude yang belum ditinjau pemilik.

### File yang berubah dan tes yang harus diulang
- Sejak poin 11: hanya dokumen (`TUGAS`, `KEPUTUSAN`, `ROADMAP`, `SESI-LANJUTAN`, `PROGRESS`).
- Kode yang belum live (tugas 1–5): 28 file di `index.html`, `src/`, `tests/` dibanding `main`, ditambah `vite.config.ts`. Rincian dan tes wajib ulang: poin 3 dan 5, masih berlaku.

### Hasil tes terakhir
- 09.09 UTC: 257/257 tes (24 file), typecheck bersih, build berhasil, pada kode app commit `39a1c4e` (HEAD sesudahnya hanya menambah dokumen).
- Uji browser terakhir: kode Story Map (`0620c3a`), sebelum tugas 1–5.

### Error, solusi, cara yang gagal (tambahan untuk poin 4)
- `list_events` dengan saringan `user` mengembalikan halaman kecil langsung ke percakapan dan menghabiskan konteks → ambil tanpa saringan supaya hasilnya masuk file, lalu saring dengan `own.py`.
- Saringan bahasa Indonesia sempat membuang kalimat Inggris tulisan pemilik ("why not u go search first and we try?") → dicek ulang dari log mentah lewat `cross.py`.
- Jawaban Claude 9 Des "Semua ⬜ di atas udah masuk rencana kerja" tidak benar: Track Changes, cek kesalahan format, dan PDF berwarna tidak tercatat di dokumen mana pun. Kini R, S, T.

### Belum terbukti dan yang butuh pemilik
- Belum terbukti: semua di poin 8 masih berlaku (tugas 1–5 di browser, kecepatan di naskah 120 halaman, perangkat asli, Final Draft).
- Butuh pemilik: masalah dari pemakaian nyata; unggah ulang file WriterDuet (446/446 dan 538/538); uji perangkat asli; akun Google untuk sync; trial Final Draft 30 hari; kunci tanda tangan APK; pilihan domain dan bentuk font.

### Privasi di repo publik (sudah diputuskan: riwayat dibiarkan)
- Judul satu naskah pemilik dan nama peran pernah masuk beberapa commit lama; isi file sekarang sudah diganti (KOREKSI di poin 13: waktu itu belum semua; baru benar sejak commit poin 13), tetapi riwayat commit masih menyimpannya. Pemilik setuju riwayat dibiarkan (keputusan 73); jangan ditulis ulang.
- Satu nama peran di `KEPUTUSAN.md` diganti hari ini. Nama peran serupa masih dipakai sebagai contoh di tiga file tes (`integrity`, `position`, `health`): ganti dengan nama buatan saat kerjaan kode dimulai lagi.

### Live
- Live: `main` = `0620c3a` (sampai Story Map). Belum live: tugas 1–5 (hanya di branch kerja).

### Proses latar dan salinan
- Tidak ada server, browser, atau tes yang berjalan (dicek 09.09 UTC). Tidak ada stash dan file tertinggal di kedua repo.
- making-something commit `d020758` (rekaman sampai baris 2822): rekaman teks dan transkrip terbaru, alat pencocokan. Tidak disalin: `.jsonl` mentah dan halaman `list_events` (berisi email, gambar, naskah), hasil build, folder `pdf-*` sisa tes.

### Daftar tugas lengkap (salinan `docs/TUGAS.md`, 1 Jan 2027)
| # | Tugas | Status |
| --- | --- | --- |
| 0 | Masalah dari pemakaian nyata pemilik (selalu duluan) | 🔒 belum ada laporan baru |
| 1 | Alat menulis di tengah (THE END) | 🟡 |
| 2 | File proyek .kinotura + pengingat cadangan | 🟡 |
| 3 | Ganti nama tokoh | 🟡 belum disambungkan |
| 4 | Beat Board, tampilannya bisa diatur; jalur outline (Outline Editor) di atas naskah | 🟡 belum disambungkan |
| 5 | Tokoh (profil + catatan, perkiraan screen time, siapa sering bareng siapa, jejak kemunculan per halaman, suara per tokoh), tempo, setup/payoff, inklusivitas, sunting judul scene dan outline langsung di navigator; Navigator: filter, pilih kolom, CSV | 🟡 belum disambungkan |
| 6 | Structure lines (Acts, Sequences, Scenes + penggaris; bisa ikut dicetak ke PDF), header/footer di editor (termasuk yang dibawa file .fdx: sekarang hanya disimpan, belum dipakai) | ⬜ |
| 7 | Komentar di naskah, warna per peran | ⬜ |
| 8 | Folder **dan proyek** berisi beberapa naskah, bandingkan versi, target/statistik/sprint | ⬜ |
| 9 | Produksi naskah: 12A, omit, (CONTINUED) di atas dan bawah halaman, warna halaman revisi, dialog alternatif | ⬜ |
| 10 | Breakdown, stripboard, DOOD, call sheet (rincian: H, I, J); peta lokasi (jumlah scene, INT/EXT, siang/malam per lokasi); ekspor CSV, PDF dan kalender .ics | ⬜ |
| 11 | Impor/ekspor lebih luas (.docx, .txt, PDF dengan tahap tinjau, Highland, Fade In/OSF), opsi per jenis file | ⬜ |
| 12 | Cek konsistensi (termasuk lokasi/waktu), kamus nama, tips, aksesibilitas, EN/ID | ⬜ |
| A | Kunci halaman + halaman A/B | ⬜ |
| B | PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya) | ⬜ |
| C | Bookmark di naskah | ⬜ |
| D | Cast list sitkom | ⬜ |
| E | Format AV dua kolom (iklan) | ⬜ |
| F | Highlight per tokoh untuk latihan baca | ⬜ |
| G | Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app | ⬜ |
| H | Rincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi) | ⬜ |
| I | Isi call sheet: jam panggil umum + per pemain + per departemen; lokasi + parkir + rumah sakit terdekat; cuaca + matahari terbit/terbenam (boleh manual); scene hari itu + panjang halaman + pemain; kontak kru; catatan khusus; jadwal besok. Jadi PDF dan dibagikan dari HP | ⬜ |
| J | Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan | ⬜ |
| K | Halaman judul: draf/tanggal sebaris dengan kontak | ⬜ |
| L | PDF: aksara Arab, Thai, Devanagari | ⬜ |
| M | Sync Google Drive: siapkan kodenya, lalu pandu pemilik membuat akunnya | ⬜ 🔒 |
| N | File uji + panduan trial Final Draft 30 hari | ⬜ 🔒 |
| O | APK Android dan .exe Windows | ⬜ 🔒 kunci tanda tangan di GitHub Secrets |
| P | Halaman perkenalan + pilihan domain (jangan beli apa pun) | ⬜ 🔒 |
| R | Track Changes: lihat, terima, tolak perubahan | ⬜ baru |
| S | Cek kesalahan format naskah (Format Assistant) | ⬜ baru |
| T | PDF berwarna sesuai tema | ⬜ baru |
| U | Penanda "terakhir diekspor" + peringatan versi basi antar perangkat | ⬜ baru |
| V | Riset fitur WriterDuet sampai tuntas (baru halaman harga + blog), lalu cocokkan lagi ke daftar ini | ⬜ baru |
| W | Kolaborasi realtime (mengetik bareng di saat yang sama; BUKAN sync Google Drive, itu M) | ⏸ ditunda (pemilik setuju, 1 Jan 2027). Gantinya: bergantian kirim file `.kinotura` + komentar (7) + bandingkan versi (8). Bila pemilik butuh, cek dulu batas layanan server gratis |
| X | Uji di HP/iPad/laptop asli, lalu pemilik menulis satu naskah utuh tanpa hambatan (syarat v1) | 🔒 baru |
| Y | Kronologi cerita: tandai hari/flashback per scene, tunjukkan urutan waktu cerita dan yang tidak nyambung; dipakai juga oleh jadwal syuting | ⬜ baru, disetujui pemilik 1 Jan 2027 |
| 13 | Pengecekan akhir seluruh Kinotura dengan cara uji berbeda + laporan + pesan GPT/Gemini lengkap | ⬜ |
| Q | Setelah 13: font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih pilihan bentuk dulu | ⬜ 🔒 |

Nomor A–P dan R–Y (kecuali W) dikerjakan sebelum 13. Urutan usulan Claude mengikuti arahan pemilik: 1–3, C, F, G, 7, 8, 12 (menulis) → 4–6, Y, K (struktur) →
9, R, S, T, A, B, D, E, L, 11 (format dan produksi naskah) → 10/H/I/J (jadwal) → U, M, N → O, P → 13 → Q. V dikerjakan sebelum fitur menulis ditutup; X berjalan selama
pemilik memakai app.

#### Permintaan lama yang belum ada di daftar (kutipan persis, ditemukan 1 Jan 2027)
| Kutipan pemilik | Kapan | Masuk ke |
| --- | --- | --- |
| "sama fitur fitur pro dan premium writerduet dan final draft juga buat di kinotura ya, aplikasi terbaik😎" | 5 Des | R, S, T, W; 5 (Navigator) |
| "semua fitur terbaik di Final draft dan Writerduet, buat di punya kita. kalo lu perlu riset bahkan soal final draft dan writerduet, riset! gas!" | 8 Des | V, R–T |
| "trs fitur fitur final draft tadi jga udah semua emg? semua fiturnya, yg bagus" apalagi, pro, premium" | 9 Des | R, S, T, W. Claude menjawab "Semua ⬜ di atas udah masuk rencana kerja", tetapi R, S, T tidak pernah tercatat di dokumen mana pun |
| "trs masukin di rencana kerja jga soal organisir naskah, ada folder, isi, proyek dll biar enak organisir nya" | 9 Des | 8: dulu hanya tertulis "folder naskah", proyek belum |
| "apalagi? hahaha" (jawaban saat memilih fitur struktur) | 8 Des | Y. Claude memberi enam ide; tiga sudah di daftar (template struktur sudah live di Story Map, tempo dan setup/payoff di 5), tiga lagi tidak pernah dicatat: kronologi → Y, peta lokasi → 10, keadaan tokoh → ditunda |
| Fitur Final Draft yang ditempel pemilik dengan kata "bisa pls kita bikin yg sekeren ini, versi kita": "Outline directly in the Navigator, edit scene headings, monitor inclusivity stats, and so much more." | 8 Des | 5: outline di navigator belum tertulis |
| "dgn begini format impor, ekspor dan jenis file di kinotura harus lebih luas bro" | 8 Des | 10 dan 11: CSV, .ics, OSF belum tertulis |
| "trs ada pilih export yg bisa dipilih, nama file, jenis file nya, opsi untuk setiap jenis file yg dipilih" | 8 Des | 11: berlaku juga untuk jenis file baru |

Dari dokumen (bukan kutipan pemilik) yang belum ada di daftar: penanda terakhir diekspor (ROADMAP E, wajib v1) → U; uji perangkat asli dan satu
naskah utuh (ROADMAP C dan G, wajib v1) → X; profil tokoh (ROADMAP D) → 5; header/footer
dari .fdx (KEPUTUSAN, pertanyaan terbuka) → 6; saran uji GPT yang masih terbuka, kecepatan mengetik saat mode revisi menyala, dialog Ekspor dipakai dengan keyboard, toolbar tablet Android saat keyboard muncul (SESI dan transkrip 9 Des) → 13;
ekspor harus kokoh dulu sebelum sync (SESI, saran GPT) → syarat M.
Perlu dicek pemilik di perangkatnya: `text.txt` saat ekspor .fdx dari HP, bar ikon AutoFill di atas keyboard iPad, lama ekspor tingkat Maksimal di iPad.
Ditunda (pemilik setuju, 1 Jan 2027): W, dan "keadaan tokoh per scene" (harus diisi satu per satu).
Tidak dimasukkan: novel/buku dan mode fokus (ditolak pemilik); makro, tesaurus, sisip gambar (pemilik belum menanggapi).
Di luar Kinotura: perbaikan pembersih HAR di repo `bookmarklet-decrypt` (laporannya sudah dibuat 5 Des; perbaikan kodenya menunggu keputusan pemilik).

## 13. Pemulihan sesudah compact ke-5 (1 Jan 2027, mulai 09.19 UTC)
**Posisi: pemulihan selesai. Berikutnya langsung mengerjakan langkah di bawah.**

### Penanda event awal pemulihan (diganti di poin 14)
- Baris `.jsonl` 3149, id `2e109ffe-a970-4149-99e1-7463d2f8400b`, 2027-01-01T09:21:14.327Z (assistant). Sesudah compact berikutnya, baca mulai baris 3150.

### Pesan pemilik no. 11 (baris 2933, id `ebda8670-cd4f-8c4c-9d18-8be1992285d9`, 09.19.32 UTC)
   > Habis compaction. Pulihkan konteks sampai bisa lanjut persis dari titik terakhir. Jangan andelin ringkasan. Selama pemulihan, jangan ubah isi kode app dan push cuma ke branch kerja. Setelah pemulihan selesai, aturan push live yang biasa berlaku lagi.
   >
   > Aturan privasi: repo kinotura publik. Naskah gw (.fdx, PDF), kunci APK, token, dan data pribadi jangan pernah di-commit, catat lokasinya saja. Naskah contoh buatan buat tes boleh. Waktu mengutip pesan gw di PROGRESS.md, ganti data pribadi dan isi cerita gw dengan [disensor].
   >
   > 1. Cek git status, git diff, git diff --staged, stash, file yang belum di-track, dan proses background di kedua repo. Periksa dulu isi tiap file yang belum di-commit. Kode dan dokumen: commit apa adanya sebagai WIP, lalu push. Proses yang masih jalan jangan dimatikan, catat saja.
   > 2. Baca sampai habis docs/PROGRESS.md, docs/SESI-LANJUTAN.md, CLAUDE.md, docs/KEPUTUSAN.md, docs/ROADMAP.md, dan memori. Cari "EVENT TERAKHIR TERCATAT" atau "event terakhir yang dibaca" di PROGRESS.md, pakai yang paling baru.
   > 3. Pakai get_session, lalu baca file .jsonl sesi ini di ~/.claude/projects dari event itu sampai yang terbaru. Cocokkan dengan list_events, semua halaman, mundur sampai ketemu event itu. Kalau catatannya nggak ada atau meragukan, mulai dari event pertama. Kalau .jsonl hilang, pakai list_events + rekaman di repo making-something, folder sesi/.
   > 4. Baca bertahap. Tiap selesai satu bagian, langsung catat ke PROGRESS.md, commit, push: semua permintaan dan koreksi gw (kutip persis), jawaban gw di dialog pilihan, keputusan + alasan, file yang diubah, error + solusi, cara yang gagal, kerjaan yang belum selesai, dan "EVENT TERAKHIR TERCATAT" (ID + jam + nomor baris).
   > 5. Cek TaskList, TaskGet semua tugas, dan git log. Kalau daftar tugas kosong, bangun ulang dari PROGRESS.md. Cocokkan branch kerja, main, dan situs live.
   > 6. Jalankan tes, typecheck, dan build. Jangan percaya angka lama.
   > 7. Kalau riwayat dan kondisi file beda, percaya file dan bilang ke gw. Betulin dokumen yang basi.
   > 8. Cocokkan semua permintaan gw dengan daftar tugas. Yang belum masuk, tambahkan dan sebutkan.
   > 9. Catat semua temuan, posisi terakhir, dan langkah berikutnya + perintahnya di PROGRESS.md. Simpan rekaman teks terbaru ke repo private (tanpa email dan data pribadi). Commit, push, cocokin sama server, lalu baca ulang dari server.
   >
   > Lapor singkat: apa yang dibaca penuh, apa yang cuma sebagian, apa yang beda, dan posisi sekarang. Habis itu langsung lanjut dari titik terakhir, kecuali pesan terakhir gw (di luar prompt ini) minta berhenti. Permintaan "tahan, gw mau compact" nggak dihitung.
   >
   > Selama kerja, perbarui PROGRESS.md tiap satu bagian selesai, jangan nunggu mau compaction.

Sesudahnya ada giliran "Tool loaded." (otomatis, sama seperti pemulihan sebelumnya). Tidak ada dialog pilihan baru.

### Yang dibaca
- Penuh: `PROGRESS`, `TUGAS`, `KEPUTUSAN`, `ROADMAP`, `SESI-LANJUTAN`, `RISET-STRUKTUR-PRODUKSI`, `CATATAN-KESEL`, `CLAUDE.md`, memori repo ini (satu), 22 tugas di TaskList.
- `.jsonl` baris 2870 sampai sekarang: semua pesan dan perintah; hasil alat hanya awalnya. `list_events`: 100 event terbaru, 100 di antaranya ada di `.jsonl`; dua penanda lama ditemukan di halaman itu, jadi halaman lebih lama tidak diambil.
- Sebagian: README hanya awalnya.

### Kondisi (09.20 UTC)
- Dua repo bersih, sama dengan server, tanpa stash, tanpa file tertinggal, tanpa proses latar.
- 257/257 tes (24 file), typecheck bersih, build berhasil, pada `74c1edf`. `main` = live = `0620c3a`, deploy terakhir sukses 08.26.
- Pesan no. 1–11 sudah tercakup daftar tugas; tidak ada permintaan baru yang belum masuk.

### Yang berbeda antara catatan dan file (file yang dipercaya)
1. Poin 12 bilang judul naskah pemilik sudah diganti di isi file. Salah: masih ada di `CLAUDE.md`, `KEPUTUSAN.md`, `SESI-LANJUTAN.md`, `docs/desain/board.html`, dan gambar `docs/desain/preview.png`. Kini diganti "naskah A/B" dan gambar ditutup. Peta nama asli: making-something `sesi/2027-01-01-kinotura/PETA-BERKAS.md` (private).
2. Poin 12 menyebut commit making-something `d020758`; yang terakhir sebelum compact `cc859b5`.
3. `CLAUDE.md` masih bilang APK/.exe sesudah v1 dan mulai dari `SESI-LANJUTAN`. Dibetulkan (keputusan 65).

### Langkah berikutnya
1. Poin 9 nomor 1–3 (sambungkan Beat Board dan Tokoh, uji tugas 1–5 satu per satu, live), dengan daftar periksa di poin 12 "Langkah berikutnya" nomor 3.
2. Ganti nama peran di tiga file tes (`integrity`, `position`, `health`) dengan nama buatan.
3. Urutan `docs/TUGAS.md`.

## 14. Kerjaan sesudah pemulihan (1 Jan 2027, mulai 09.23 UTC)
### Tugas 1–5: tersambung, diuji di browser, di-push live
- Rel baru: Beats dan Tokoh. Menu ⋯: Ganti nama tokoh. `screens()`/`closeScreens()` di `main.ts` = satu daftar layar penuh; layar baru cukup didaftarkan di situ.
- Beat Board: Papan/Daftar dan Lengkap/Ringkas (diingat per perangkat, HP mulai dari Daftar); "Tempatkan beat ke Act scene-nya" (`placeByScenes`).
- Cacat yang ditemukan dan diperbaiki: kartu yang diseret tembus pandang; teks beat terpotong di tengah kata; label rel terpotong; beat yang scene-nya sudah punya Act tertahan di "Belum ditempatkan"; cap cadangan bisa menulis balik naskah lama (`stampBackup` membaca ulang dulu); `.kinotura` dengan `scenes`/`traits` rusak membuat layar error.
- Kecepatan (120 halaman, HP, CPU 4×), live lama vs baru: ketikan identik (empat pasang dijalankan bersamaan, median 26,4–27,4 ms di keduanya); buka app ±460–500 ms di keduanya; Beat Board 240 beat ±520 → ±140 ms; Tokoh ±88 ms.
- Uji: 259 tes; `t1` (tengah, ganti nama), `t2` (.kinotura: konflik, cadangan semua, seret file, file rusak, mengetik saat dialog simpan terbuka), `t3` (Beat Board dan Tokoh di HP dan iPad), `new.cjs` (6 ukuran × 2 tema), `upg.cjs` (naskah ditulis di versi live lalu app diperbarui: isi dan jumlah halaman sama), `icons2`, serta skrip lama storye2e, e2e, loss, icons, d15, hidden, gptp1: lolos. Layout 3 naskah × 2 mode identik dengan live.
- Cara gagal: ketukan dalam 400 ms sesudah seret buatan CDP diabaikan browser (bukan bug); membandingkan JSON tanpa mengurutkan kunci; `upd.cjs` menunjuk folder lama → pakai `upg.cjs`.
- Belum terbukti: perangkat asli; file WriterDuet pemilik (446/538); .fdx rata tengah di Final Draft asli.
- Sisa tugas 4–5 (permintaan lama): navigator dengan filter/kolom/CSV dan sunting judul scene; suara per tokoh; jalur outline (bersama tugas 6).
### Tugas 7, C, F: komentar, penanda, sorot dialog per tokoh
- Panel "Komentar" di rel (dua tab: Komentar, Penanda), tombol pena di grup Urungkan/Ulangi, pintasan Ctrl/⌘+Alt+M dan +B. Komentar: kutipan teks, peran berwarna, nama, balasan, selesai/buka lagi. Data: `Script.comments`, `.bookmarks`, `.highlight`, `Person.color`, `Person.voice`; ikut `.kinotura`, tidak pernah ke .fdx/Fountain/PDF (dites).
- Kenapa tidak di toolbar: iPad mendatar sudah pas satu baris (keputusan 51).
- Sorot dialog: warna dipilih di halaman tokoh, tampil di naskah dan (bila dicentang) di PDF latihan. Suara per tokoh untuk Baca naskah ada di halaman yang sama (belum bisa diuji di sini: Chromium tanpa suara).
- **Regresi yang sempat live ±20 menit (`031e2f9`)**: tombol "Tengah" membuat toolbar iPad 11" mendatar dua baris. Diperbaiki dengan `.toolbar.tight`; dijaga skrip `tb.cjs`. `d15.cjs` tidak menangkapnya karena tidak memeriksa jumlah baris.
- Kecepatan: tanpa sorotan sama dengan versi lama; dengan 4 tokoh disorot (1.100 potongan, 120 halaman, CPU 4×) +6 ms per ketikan.
- ScriptNote di .fdx: bentuknya belum terbukti, jadi tidak dipetakan. ScriptNote dari file Final Draft tetap dijaga utuh seperti sebelumnya.
- Uji: 268 tes, `t4.cjs` di HP, iPad 11" mendatar, iPad 13" tegak, laptop.

### Tugas 8: folder, bandingkan versi, target/statistik/sprint
- Naskah saya (`src/library.ts`): folder = satu proyek (satu tingkat), cari, urut, menu ⋯ per naskah (ganti nama, pindah folder, salinan, bandingkan, hapus) dan per folder (naskah baru, ganti nama, cadangkan satu folder, hapus tanpa menghapus isinya). Folder kosong diingat di localStorage perangkat; nama folder naskah ikut `.kinotura`.
- Bandingkan (`src/model/diff.ts`, `src/compare.ts`, `src/editor/restore.ts`): dengan versi riwayat, naskah lain, atau file .fdx/.kinotura/.fountain; per paragraf dan per kata, scene yang dipindah dikenali, tiap perubahan bisa dikembalikan (satu Urungkan). Dicocokkan lewat isi, bukan id. Dites 500 suntingan acak dan 6.000 paragraf.
- Target & sprint (`src/model/writing.ts`, `src/writing.ts`): kata dan menit per hari per naskah (`Script.writing`). Teks tempelan >60 kata sekali simpan tidak dihitung; menghapus tidak mengurangi. Memulihkan versi lama tidak mengembalikan catatan ini.
- Cacat yang ditemukan skrip lama: fokus keyboard hilang sesudah daftar naskah digambar ulang. Diperbaiki. `e2e.cjs` disesuaikan dengan menu ⋯ baru.
- Kecepatan mengetik sama dengan versi lama (28,0–28,7 ms berpasangan). Uji: 278 tes, `t5.cjs` di HP, iPad 11" tegak, laptop.

### Tugas 5 (sisa), G, K: tabel scene, ukuran tulisan app, rapikan dialog, halaman judul
- Tabel scene (`src/navigator.ts`, `src/model/navigator.ts`; dari panel Scenes dan menu ⋯): cari, filter (tokoh, INT/EXT, waktu, Act), pilih kolom, sunting heading dan ringkasan langsung (Enter turun baris, bisa Urungkan), CSV sesuai yang tampil (aman dari rumus spreadsheet).
- Ukuran tulisan aplikasi: Kecil/Normal/Besar/Terbesar di Pengaturan (`prefs.uiSize`, CSS `zoom` lewat `--uz`). Ukuran naskah tidak ikut.
- Halaman judul: draf/tanggal sebaris dengan kontak, bawaan menyala, bisa dimatikan (`TitlePage.stacked`). Hanya PDF dan pratinjau; `.fdx` tetap dua blok karena bentuk sebaris di Final Draft belum terbukti. Tidak muat 65 huruf → otomatis ditumpuk.
- Semua dialog dipotret dan diperiksa otomatis (`dlg.cjs`) di 4 perangkat × 2 ukuran. Ditemukan: Pengaturan punya dua area gulir di laptop/iPad (bisa tergulir ke ruang kosong); diperbaiki dengan `.sheet-body { position: relative }`.
- Setelan bawaan lama sudah diputuskan pemilik 8 Des; fitur baru: sorot mati, target mati, draf sebaris menyala.
- Uji: 283 tes, `t6.cjs`, `dlg.cjs`, lalu regresi e2e, loss, t2, t4, storye2e, tb: lolos.

### Posisi dan langkah berikutnya
Selesai dan live: 1–5, 7, 8, C, F, G, K. Berikutnya urut: 12 (cek konsistensi, kamus nama, tips, aksesibilitas, EN/ID) → V (riset WriterDuet) → 6 + jalur outline, Y → 9, R, S, T, A, B, D, E, L, 11 → 10/H/I/J → U, M, N → O, P → 13 → Q.
Perintah uji: `$S/serve.sh dist-new 4175`, lalu di `$S/pw`: `URL=http://localhost:4175/kinotura/ node t1..t6.cjs` (`ONLY=hp|ip11|ip13p|lap` untuk t4–t6), `dlg.cjs`, `tb.cjs`, `e2e.cjs ../fx/mid.fdx`, `loss.cjs`, `key2.cjs` (kecepatan, berpasangan dengan build lama).
Belum terbukti: semua di perangkat asli; suara per tokoh (Chromium di sini tanpa suara); regresi WriterDuet 446/538 (file perlu diunggah ulang; `src/layout` tidak berubah, hasil layout 3 naskah identik).

### Penanda event lama (diganti di poin 15)
- Baris `.jsonl` 3920, id `4f1126c6-379f-406a-98cb-e0300bea042c`, 2027-01-01T10:00:21.455Z. Sesudah compact berikutnya, baca mulai baris 3921. Sejak pesan no. 11 tidak ada pesan pemilik baru.

### Live
- `main` = live = `738ccd6` (isi aplikasi). Diuji di situs live: t1, t2, t3, t4 (HP), t6 (laptop), loss: semua lolos. `src/layout` dan `src/fdx` tidak berubah sejak `0620c3a`. Tidak ada proses latar yang ditinggalkan.

## 15. Persiapan compact ke-6 (1 Jan 2027)
**Posisi: tugas 1–5, 7, 8, C, F, G, K selesai dan live (`738ccd6`). Tidak ada kerjaan setengah jalan, tidak ada file tertinggal, tidak ada proses latar.**

### Penanda event lama (diganti di poin 16)
- Baris `.jsonl` 3953, id `f0f0fb76-3d26-4fcc-8660-584410312457`, 2027-01-01T14:20:34.241Z (assistant). Sesudah compact, baca mulai baris 3954.
- Pesan pemilik no. 12: baris 3947, id `6c4c8779-0edf-804d-8876-cd61b77104bd`, 2027-01-01T14:20:07.067Z. Isi persis: "simpen dlu, mau compact".
- Laporan lengkap + blok GPT/Gemini untuk poin 14 sudah terkirim ke pemilik sebelum pesan no. 12 (ada di transkrip private).

### Langkah berikutnya (persis), begitu pemilik bilang lanjut
1. `cd /home/user/kinotura && git checkout claude/amazing-lamport-fgjxl8 && git pull && npm ci && npx vitest run && npm run typecheck` (harus 283/283, bersih).
2. Tanya dulu: ada masalah waktu dipakai? Itu selalu didahulukan.
3. Tugas 12: cek konsistensi (termasuk lokasi/waktu), kamus nama tokoh untuk pemeriksa ejaan, tips dalam app, aksesibilitas, bahasa EN/ID. Lalu V, lalu 6 + jalur outline dan Y. Urutan lengkap di poin 14 dan `TUGAS.md`.
4. Alat uji ada di making-something `sesi/2027-01-01-kinotura/alat/` (`serve.sh`, `fx/`, `pw/`). `serve.sh` dan skripnya memakai folder `/tmp/claude-0/s/978373085408/scratchpad`; bila folder itu kosong, salin dulu (lihat poin 9).

### Menunggu pemilik
- Coba di HP: tulis komentar, seret beat dengan jari, ekspor Proyek Kinotura lalu buka di iPad. Unggah ulang dua file WriterDuet (.fdx dan PDF). Jawaban GPT/Gemini atas 7 pertanyaan di blok terakhir (jangkar komentar, batas tempelan 60 kata, ambang kemiripan 0,4, penggabungan komentar antar orang, `zoom` CSS di Safari iPad, dekorasi 1.100 potong, contoh .fdx asli berisi ScriptNote dan baris judul dua sisi).

## 16. Pemulihan sesudah compact ke-6 (1 Jan 2027, mulai 14.23 UTC)
**Posisi: pemulihan selesai; temuan review, tugas 12 (tanpa EN/ID), S, V, AB, AC, AD selesai dan live (`d55883c`). Berikutnya: 6 + jalur outline, lalu Y. Langkah persis di akhir poin ini.**

### Penanda event lama (diganti di poin 17)
- Baris `.jsonl` 5183, id `688efaf6-c5eb-46be-a03e-ab3be7fa61bf`, 2027-01-01T15:21:38.962Z (assistant). Sesudah compact, baca mulai baris 5184.

### Pesan pemilik no. 13 (baris 4002, id `699f05bf-d47b-89e1-bcb1-742d9dbbd050`, 14.23.29 UTC)
- Kalimat pemilik sama persis dengan pesan no. 11 (poin 13, dicocokkan dengan skrip, 2.700 huruf). Di bawahnya dua tempelan: jawaban **GPT** (membaca kode di `738ccd6`) dan **Gemini** (tidak membaca kode) atas 7 pertanyaan di blok terakhir, ditambah satu temuan baru GPT soal penyimpanan. Teks lengkapnya ada di transkrip private.
- Tidak ada permintaan baru dari pemilik selain itu, dan tidak ada dialog pilihan baru. `/compact` (14.21.40) dijalankan pemilik.

### Yang dibaca
- Penuh: `PROGRESS`, `TUGAS`, `KEPUTUSAN`, `ROADMAP`, `SESI-LANJUTAN`, `RISET-STRUKTUR-PRODUKSI`, `CATATAN-KESEL`, dua `CLAUDE.md`, memori (satu milik repo ini, lima milik making-something), 22 tugas lewat TaskGet.
- `.jsonl` baris 3945 sampai sekarang: semua pesan dan perintah, hasil alat hanya awalnya. `list_events`: 98 event terbaru, penanda lama ada di dalamnya, tidak ada event yang hilang di rekaman lokal. Halaman lebih lama tidak diambil karena penandanya sudah ketemu.

### Kondisi (14.24 UTC)
- Dua repo bersih, sama dengan server (`bcaaec8`, `420ab75`), tanpa stash, tanpa file tertinggal, tanpa proses latar.
- 283/283 tes (28 file), typecheck bersih, build berhasil. `main` = live = `738ccd6`; berkas JS live dibanding build lokal: sama persis sesudah hash nama berkas dibuang.

### Yang berbeda antara catatan dan file (file yang dipercaya)
1. `ROADMAP.md` masih menulis tugas 1–5, 7, 8, C, F, G, K sebagai belum, dan tabelnya hitungan v0.7. Ditandai ulang dan dihitung ulang dengan skrip.
2. `SESI-LANJUTAN.md` masih bilang live `0620c3a` dan menunjuk poin 12. Dibetulkan.

### Temuan review GPT/Gemini (pesan no. 13), dinilai ke kode dan tes
| Kode | Temuan | Nilai | Status |
| --- | --- | --- | --- |
| Z1 | GPT: simpanan naskah yang ditinggalkan tidak ditunggu sebelum memperbarui app; kegagalannya tertutup keberhasilan naskah lain | **BENAR**, terulang di versi live (`loss2.cjs`: 4 gagal). Lebih parah dari yang GPT tulis: naskah yang gagal disimpan hilang dari memori | ✅ `src/saves.ts` (`SaveQueue`), semua penulisan naskah lewat sini |
| Z1b | Temuan Claude sendiri: naskah yang sama terbuka di dua tab saling menimpa | **BENAR**, terulang di live: tulisan satu tab hilang total | ✅ tiap simpanan diumumkan (`BroadcastChannel`); tab lain melanjutkan dari versi itu; bila diketik bersamaan, versi lain masuk Riwayat |
| Z1c | Gemini: baca ulang lalu tulis cap cadangan dalam dua transaksi | **BENAR** | ✅ `changeScript()` satu transaksi |
| Z2 | Jangkar komentar: kata yang sama dua kali, split, merge, tempel | **BENAR** (GPT dan Gemini). Undo sesudah impor: bukan masalah, impor selalu membuka editor baru (GPT benar, Gemini tidak) | ✅ `src/model/anchor.ts`: dicari lewat kata + 24 huruf di kiri-kanannya, mengikuti suntingan; ragu = bilang ragu. Ditemukan sendiri: salinan yang ditempel DI ATAS aslinya mencuri id (komentar, beat), diperbaiki di `uniqueIdsPlugin` |
| Z3 | Id paragraf ganda di `.kinotura` memindahkan komentar | **BENAR** | ✅ komentar pindah ke paragraf yang memuat katanya, selain itu tanpa tempat; tautan beat dan setup yang ragu dilepas |
| Z4 | Batas 60 kata per simpanan: mengetik cepat dan dikte dibuang, tempelan pendek dihitung | **BENAR** | ✅ dinilai per suntingan (`src/editor/typed.ts`); 85 kata tanpa jeda = 85, tempelan berapa pun = 0. Batas: papan klip Gboard yang dikirim seperti ketikan tetap terhitung bila ≤60 kata (UNVERIFIED) |
| Z5 | Pasangan diff untuk dialog pendek | **BENAR** sebagian. Rumusnya sudah Dice, bukan `/min` (dugaan Gemini salah). Ambang huruf 0,55 usul Gemini ikut memasangkan "Not now"/"Not yet" yang GPT larang, jadi tidak dipakai | ✅ kata kecil berbobot rendah, bentuk kata dihitung mirip, pembicara dan ucapan yang sama menentukan untuk baris ≤4 kata, pasangan terbaik secara keseluruhan |
| Z6 | Gabung komentar dari `.kinotura` | usul keduanya dipakai | ✅ `src/model/merge.ts`: penghitung per komentar (bukan jam), nisan untuk yang dihapus, balasan disatukan, konflik = dua-duanya disimpan. Pilihan baru "Ambil komentarnya saja". Memulihkan versi lama tidak membuang komentar baru |
| Z7 | `getBoundingClientRect` + `zoom` di Safari sebelum 26.4 | **BENAR** (GPT; dibaca di webkit.org/blog/17862, 162325730). Usul Gemini membuang `zoom` sama sekali: tidak perlu | ✅ `viewRect()`/`ghostOf()` di `src/ui.ts`; bayangan kartu juga salah ukuran di Chromium bila tulisan diperbesar (bug lama) dan melenceng 8 px karena dimiringkan. Diuji dengan tiruan Safari lama; iPad asli UNVERIFIED |
| Z8 | Impor pustaka: sebut naskah mana yang diganti; jam sama belum tentu isi sama | **BENAR** | ✅ nama yang diganti disebut; isi dibandingkan bila jamnya sama |
| Z9 | 1.100 sorotan hanya di layar? | keduanya: jangan dulu | tidak diubah. Diukur: +6 ms per ketikan, hanya ±1,6 ms dari JavaScript, sisanya browser |
| – | Contoh .fdx FD13 (ScriptNote, baris dua sisi, dan lain-lain) | tidak ada yang punya; masuk daftar isi file uji tugas N | 🔒 |
| – | Gemini: identitas halaman `{dasar, akhiran}` sebelum 12A/12B | diterima sebagai rancangan tugas 9 dan A | catatan |

Aturan baru: jangan memanggil `putScript` langsung; pakai `saves.put()` atau `changeRecord()`, dan baca lewat `readScript()`/`readScripts()`.
Uji Z1: 288 tes, `loss2.cjs` 7/7 (versi live gagal 6), `loss` 5/5, e2e 43/43, t1, t2, t4 (iPad 11"), t5 (HP, laptop), `upg.cjs` dari versi live: lolos.
Uji Z2–Z8: 323 tes (jangkar 2.000 suntingan acak, gabung komentar 600 riwayat acak, hitung kata 1.000 suntingan acak), `anchor.cjs` 14/14 di HP, iPad 11", iPad 13" tegak, laptop; `zoomdrag.cjs`, `typedpaste.cjs`, e2e 43, loss 5, loss2 7, t2–t5: lolos. Kecepatan mengetik sama dengan versi live (28,7–29,4 ms berpasangan). `src/layout`, `src/fdx`, `src/pdf` tidak berubah.
Cara gagal: `history({newGroupDelay: 0})` tetap menggabungkan langkah dalam milidetik yang sama (pakai -1); menaruh jangkar lewat kesamaan objek komentar putus sesudah simpan (pakai tempatnya, bukan objeknya).

### Tugas 12 (sebagian besar) dan S: cek kesehatan, ejaan, tips, aksesibilitas
- **Cek kesehatan naskah** (`src/health.ts`, `src/editor/fixes.ts`, layar `src/checkup.ts`): selain yang lama, kini lokasi yang mirip, waktu dua bahasa atau salah ketik, INT./EXT. tidak seragam atau terlewat, scene tanpa waktu, heading kembar berurutan, (V.O)/(V.O.), kurung parenthetical, heading/transition yang tertulis sebagai action, baris kosong. Tombol sekali tekan (satu Urungkan) dan Abaikan (`Script.healthOk`, ikut `.kinotura`). Ini juga menutup **tugas S** (Format Assistant). Baris yang sedang ditulis tidak dinilai.
- **Pemeriksa ejaan**: nama tokoh dikecualikan (`src/editor/names.ts`), bisa dimatikan di Pengaturan. Bekerja lewat `spellcheck="false"`; garis merahnya sendiri tidak bisa dilihat di Chromium tanpa layar (UNVERIFIED di perangkat).
- **Tips** (`src/tips.ts`): satu garis di atas layar saat pertama dibuka, daftar lengkap di menu ⋯.
- **Aksesibilitas** (`src/a11y.ts`, diperiksa axe-core di 22 layar, terang/gelap/HP): dari 171 titik menjadi 1 (`main.desk`, salah tangkap: editornya sendiri bisa difokus). Abu-abu kecil kini kontras ≥4,5; panah keyboard di grup tombol dan menu; semua dialog bernama; gerak dikurangi bila perangkat memintanya. Pembaca layar asli belum dicoba.
- **Belum dari tugas 12: bahasa EN/ID.** Sengaja ditaruh tepat sebelum 13 (keputusan 37: "di akhir, sebelum v1"), supaya teks fitur berikutnya tidak diterjemahkan dua kali.
- Kecepatan: penanda nama di seluruh naskah membuat ketikan 23 → 35 ms (2.241 penyebutan), jadi hanya di sekitar layar (±1 ms). Pembaruan editor tersendiri menambah 8 ms saat membuka, jadi dititipkan ke transaksi layout (`LAID_OUT`). Sesudahnya buka 656 vs 690 ms, kerja 158 vs 166 ms (baru vs live).
- Cara ukur: dua build identik berbeda ±25 ms di `buka2.cjs`; pakai `kerja.cjs` (waktu CPU) untuk selisih kecil, `incl.cjs` dengan `--minify false` untuk mencari penyebab. Naskah uji penuh nama: `fx/bignama.fdx`.
- Uji: 336 tes, `t7.cjs` di HP, iPad 11", iPad 13" tegak, laptop, `dlg.cjs` 5 kombinasi, regresi e2e, loss, loss2, t1–t6, storye2e, tb, icons, hidden, d15: lolos.

### Tugas V, AB, AC, AD: riset WriterDuet, laci potongan, pendekkan naskah, versi bernama, riwayat satu baris
- Riset: `docs/RISET-WRITERDUET.md` (105 artikel resmi). Empat tugas baru AA–AD. Yang perlu ditanya ke pemilik: mind map, layar terbagi dua, tipe baris buatan sendiri, margin per elemen, uji Bechdel.
- Laci potongan (`src/editor/scraps.ts`, tab Laci di panel Komentar; `Script.scraps`): teks terpilih atau baris ini keluar dari naskah, bisa ditaruh lagi di kursor; ikut `.kinotura`.
- Pendekkan naskah (`src/model/shorten.ts`, di bawah Cek kesehatan): paragraf yang baris terakhirnya ≤12 huruf.
- Versi bernama: tidak pernah terhapus sendiri, ikut `.kinotura` (`StoredScript.versions`, hanya di file). Riwayat baris ini (`src/linehistory.ts`): dari tombol pena. Memulihkan versi lama tidak membuang isi laci.
- **Bug yang ditangkap uji ulang**: dua tab menyimpan di saat yang sama bisa menghilangkan tulisan salah satunya (perbaikan Z1b pagi tadi belum cukup; sempat live `fcd440c`–`313a2a6`, sebelumnya lebih parah). Kini `putScript` memeriksa di dalam transaksinya (`known`, `seenScript`) dan memasukkan versi yang belum pernah dilihat ke Riwayat. Uji pasti: `ONLY=tanpaPesan loss2.cjs` (versi lama kehilangan 4, baru 0). Uji "12 kali bersamaan" tidak membuktikan apa-apa karena versi lama juga lolos.
- Uji: 344 tes; `t8.cjs` di HP, iPad 11", iPad 13" tegak, laptop; regresi e2e, loss, loss2, t1–t5, t7, anchor, tb, dlg, upg dari versi live: lolos. Layout 3 naskah × 2 mode sama dengan `738ccd6`. Mengetik di naskah terpadat nama 31,9 vs 33,2 ms (±1 ms, CPU 4×); membuka setara.

### Posisi dan langkah berikutnya
Selesai dan live: 0b, 1–5, 7, 8, 12 (tanpa EN/ID), C, F, G, K, S, V, AB, AC, AD. Berikutnya urut: **6 + jalur outline, Y** → 9, R, T, AA, A, B, D, E, L, 11 → 10/H/I/J → U, M, N → O, P → 12b (EN/ID) → 13 → Q.
Perintah: `cd /home/user/kinotura && git checkout claude/amazing-lamport-fgjxl8 && git pull && npm ci && npx vitest run && npm run typecheck` (344/344, bersih). Alat uji: making-something `sesi/2027-01-01-kinotura/alat/`.
Menunggu pemilik: masalah dari pemakaian nyata; coba di HP/iPad (garis merah di nama tokoh, seret kartu dengan tulisan Terbesar); unggah ulang dua file WriterDuet; file Final Draft 13 (isi di TUGAS nomor N).

### Live (d55883c)
- `main` = live = `d55883c`, diuji di situs live: loss2 9/9, loss 5/5, t2, t7 (laptop), t8 (HP), anchor (iPad 11"): lolos. Tidak ada proses latar. Laporan + blok GPT/Gemini dikirim ke pemilik sesudah catatan ini.

## 17. Persiapan compact ke-7 (1 Jan 2027, mulai 16.24 UTC)
**Posisi: semua yang dikerjakan sesudah pemulihan ke-6 selesai dan live (`d55883c`). Tidak ada kerjaan setengah jalan, tidak ada file tertinggal, tidak ada proses latar. Tidak ada kode app yang diubah sesudah `d55883c`. Pemilik minta tahan; kerjaan baru belum dimulai.**

### Pesan pemilik no. 14 (baris 5205, id `88f91f08-231d-88ef-90ef-dbe2ad0defde`, 2027-01-01T16:23:47.731Z), kutipan persis
   > Tahan dulu, gw mau compact. Jangan mulai kerjaan baru. Selesaikan perintah yang sedang jalan, lalu simpan semuanya. Push cuma ke branch kerja, jangan ke main. Jangan ubah isi kode app.
   >
   > Aturan privasi: repo kinotura publik. Naskah gw (.fdx, PDF), kunci APK, token, dan data pribadi jangan pernah di-commit, catat lokasinya saja. Naskah contoh buatan buat tes boleh. Waktu mengutip pesan gw di PROGRESS.md, ganti data pribadi dan isi cerita gw dengan [disensor].
   >
   > 1. AMANKAN DULU: cek git status, git diff, git diff --staged, stash, dan file yang belum di-track di kedua repo. Periksa isi tiap file yang belum di-commit. Kode dan dokumen: commit apa adanya sebagai WIP, lalu push.
   > 2. Catat intinya ke docs/PROGRESS.md: pesan gw yang belum tercatat (kutip persis), status tiap tugas, posisi terakhir, dan langkah berikutnya persis + perintahnya. Langsung commit + push.
   > 3. Baru lengkapi sisanya di PROGRESS.md:
   >    - jawaban gw di dialog pilihan
   >    - keputusan + alasan
   >    - file yang diubah dan tes yang wajib diulang
   >    - hasil tes terakhir + di commit mana
   >    - error + solusi, cara yang gagal
   >    - yang belum kebukti dan yang butuh gw
   >    - apa yang sudah live dan yang belum
   >    - "EVENT TERAKHIR TERCATAT" (ID + jam + nomor baris .jsonl), ganti penanda yang lama
   > 4. Cocokkan semua permintaan gw dengan daftar tugas. Yang belum masuk, tambahkan. Salin daftar tugas lengkap ke PROGRESS.md.
   > 5. Tes yang masih jalan: tunggu kalau sebentar. Kalau lama, catat perintah + lokasi hasilnya. Catat juga proses background yang masih jalan.
   > 6. Salin skrip, log, dan hasil penting dari folder sementara + rekaman teks sesi ke repo private (tanpa email dan data pribadi).
   > 7. Commit, push, cocokkan dengan server di kedua repo, lalu baca ulang PROGRESS.md dari server buat mastiin nggak ada yang kurang.
   >
   > Baru bilang "aman" kalau semua sudah terbukti. Sebutkan juga apa yang nggak tersimpan. Habis itu berhenti, tunggu gw compact.

Pesan no. 13 (baris 4002) sudah dicatat di poin 16. Di antara keduanya tidak ada pesan pemilik; tiga baris "[Image: original …]" adalah catatan otomatis dari alat.

### Status tugas (ringkas)
- **Selesai dan live:** 0b (temuan review), 1, 2, 3, 4, 5, 7, 8, 12 (tanpa EN/ID), C, F, G, K, S, V, AB, AC, AD.
- **Belum, urut:** 6 + jalur outline → Y → 9, R, T, AA, A, B, D, E, L, 11 → 10/H/I/J → U, M, N → O, P → 12b (EN/ID) → 13 → Q.
- **Ditunda:** W, keadaan tokoh per scene. **Berjalan di pemilik:** 0 (masalah pemakaian nyata), X.

### Langkah berikutnya (persis), sesudah pemilik mengirim prompt pemulihan atau bilang lanjut
1. `cd /home/user/kinotura && git checkout claude/amazing-lamport-fgjxl8 && git pull && npm ci && npx vitest run && npm run typecheck` (harus 344/344, bersih).
2. Baca `.jsonl` mulai baris sesudah penanda di bawah; `memory_list`, lalu buka memori blok GPT/Gemini.
3. Cek jawaban pemilik atas tiga hal yang diminta dicoba dan pertanyaan fitur WriterDuet (bagian "Menunggu pemilik"); masalah waktu menulis selalu didahulukan.
4. Mulai tugas 6: header/footer di tampilan halaman (termasuk yang dibawa .fdx), structure lines dan strip struktur di atas naskah (Acts, Sequences, Scenes + penggaris halaman), jalur outline. Data sudah ada di `src/model/structure.ts` dan `Script.beats`; jangan sentuh `src/layout`. Lalu tugas Y.
5. Alat uji: `S=/tmp/claude-0/s/978373085408/scratchpad; $S/serve.sh dist-new 4174`, lalu `cd $S/pw && URL=http://localhost:4174/kinotura/ ONLY=hp|ip11|ip13p|lap node t7.cjs`. Bila `$S` kosong: salin dari making-something `sesi/2027-01-01-kinotura/alat/` (lihat poin 9).

### Penanda event lama (diganti di poin 18)
- Baris `.jsonl` 5252, id `90b0fa35-aef4-4fa0-9c05-7eaf9e762af0`, 2027-01-01T16:25:55.662Z (assistant). Sesudah compact, baca mulai baris 5253.

### Jawaban dialog pilihan
- Tidak ada dialog baru sejak poin 1. Tidak ada keputusan baru dari pemilik; yang di bawah ini default Claude.

### Keputusan + alasan (78–84 di `KEPUTUSAN.md`, belum ditinjau pemilik)
- 78 komentar yang letaknya ragu bilang ragu · 79 naskah di dua tab melanjutkan dari simpanan terbaru, bentrok masuk Riwayat · 80 dari `.kinotura` bisa diambil komentarnya saja, teks tidak pernah digabung · 81 kata dihitung per suntingan · 82 perbaikan di Cek kesehatan hanya bila ditekan · 83 EN/ID tepat sebelum 13 · 84 versi bernama dan isi laci tidak terhapus sendiri.
- Tidak diambil dari review: mengganti CSS `zoom` dengan token (Gemini; masalahnya bisa diselesaikan di `viewRect`), ambang huruf 0,55 untuk diff (bertentangan dengan contoh GPT), sorotan hanya di layar (+6 ms sebagian besar kerja browser), batas minimal 20 huruf untuk "dipindah" (tetap 12).

### File yang diubah sejak `738ccd6` dan tes yang wajib diulang bila disentuh lagi
| Bagian | File | Tes |
| --- | --- | --- |
| Simpanan | `src/saves.ts`, `src/storage/db.ts`, `src/main.ts` | `saves.test`, `loss.cjs`, `loss2.cjs` (terutama `ONLY=tanpaPesan`), `upg.cjs`, t2 |
| Jangkar dan gabung komentar, laci | `src/model/anchor.ts`, `src/model/merge.ts`, `src/editor/marks.ts`, `src/editor/scraps.ts`, `src/comments.ts`, `src/project.ts` | `anchor.test`, `merge.test`, `marks.test`, `project.test`, `scraps.test`, `anchor.cjs`, t4, t8 |
| Id paragraf, hitung kata, nama di ejaan | `src/editor/view.ts`, `typed.ts`, `names.ts`, `schema.ts` | `typed.test`, `names.test`, `commands.test`, `integrity.test`, `typedpaste.cjs`, `spell2.cjs`, `key3.cjs` (berpasangan) |
| Bandingkan versi | `src/model/diff.ts` | `diff.test`, t5 |
| Cek kesehatan, pendekkan, riwayat baris | `src/health.ts`, `src/editor/fixes.ts`, `src/checkup.ts`, `src/model/shorten.ts`, `src/linehistory.ts` | `health.test`, `scraps.test`, t7, t8 |
| Seret kartu, tampilan, aksesibilitas, tips | `src/ui.ts`, `dragsort.ts`, `cards.ts`, `a11y.ts`, `tips.ts`, CSS | `zoomdrag.cjs`, t3, `dlg.cjs` semua ukuran, `tb.cjs`, `axe.cjs`, `icons.cjs`, `hidden.cjs`, `d15.cjs` |
| TIDAK berubah | `src/layout`, `src/fdx`, `src/pdf` | dump-layout 3 naskah × 2 mode: identik |

### Hasil tes terakhir
- 16.24 UTC, commit `9b9bdcf` (kode app = `d55883c`): 344/344 tes (34 file), typecheck 0 galat, build berhasil.
- Lokal pada kode yang sama: e2e 43/43, t1, t2, t5 (laptop), t8 (iPad 11"), `upg` dari versi live sebelumnya, loss 5/5, loss2: lolos. Sebelum perbaikan dua tab terakhir (hanya `db.ts` dan tiga baris `main.ts` berubah sesudahnya): t3, t4, t7, anchor, tb, dlg.
- Situs live `d55883c`: loss2 9/9, loss 5/5, t2, t7 (laptop), t8 (HP), anchor (iPad 11"): lolos.

### Error + solusi, cara yang gagal (tambahan poin 16)
- `SaveQueue`: penulisan yang gagal seketika membuat antrean macet; tes awalnya lolos tanpa menangkapnya → `over`, dan tes diperketat.
- Penanda nama di semua penyebutan: ketikan +11 ms → hanya di sekitar layar. Memindahkannya ke `requestIdleCallback` tidak menolong saat membuka → dititipkan ke transaksi layout.
- Menyembunyikan kertas saat toolbar mengukur diri: tidak lebih cepat, dibatalkan.
- Salah hitung di tes, bukan di app: kata yang menempel ke kata lain (79 vs 80), jumlah masalah contoh (5, bukan 7).
- Tes dua tab "12 kali bersamaan" tidak membuktikan apa-apa (versi lama juga lolos) → `tanpaPesan`.
- `serve.sh` menulis pid `npx`, bukan server aslinya, jadi `kill` lewat file pid tidak mematikan semuanya: cek dengan `ps`, matikan hanya yang dinyalakan sendiri.

### Belum terbukti
- iPad/HP/laptop asli; garis merah ejaan di nama tokoh; Safari sebelum 26.4 (hanya ditiru); pembaca layar; papan klip keyboard HP; Final Draft; regresi WriterDuet 446/446 dan 538/538 (file tidak ada di sini).
- Fitur baru (t7, t8, anchor) diuji di tiap perangkat hanya dalam satu tema: HP terang; iPad 11" terang, t8 gelap; iPad 13" dan laptop gelap di t7 dan anchor, terang di t8. **HP mode gelap belum dipotret untuk fitur ini**, jadi aturan "terang dan gelap di semua perangkat" belum terpenuhi penuh. Warnanya dicek axe-core di laptop gelap.
- iPad 11" tegak dan iPad 13" mendatar hanya lewat `d15`, `tb`, dan `t5`, sebelum laci dan versi bernama dibuat.

### Menunggu pemilik
- Ada masalah waktu menulis? · Ketik nama tokoh di Action di iPad: masih kena garis merah? · Tulisan aplikasi Terbesar, lalu seret satu kartu di Cards.
- Mau yang mana dari WriterDuet: mind map, layar terbagi dua, elemen buatan sendiri, margin per elemen, uji Bechdel?
- Jawaban GPT/Gemini atas 7 pertanyaan di blok terakhir (antrean simpan, gabung komentar tiga perangkat, `locate()`, cek kesehatan, strip struktur di HP, model kronologi, baca empat file).
- Unggah ulang dua file WriterDuet (.fdx + PDF). File Final Draft 13 (isi di TUGAS nomor N). Akun Google untuk sync, kunci tanda tangan APK, domain, bentuk font.

### Live dan belum
- Live: `main` = `d55883c`, semua kode. Branch kerja hanya lebih maju dokumen. Tidak ada kode yang belum live.

### Pencocokan permintaan
- Pesan 1–14 dicocokkan dengan `TUGAS.md`. Pesan 13 dan 14 hanya meminta pemulihan dan penyimpanan. Dari tempelan review, yang belum tercatat kini masuk: kolom <16 px di iPad, Split View/Stage Manager, `field-sizing`/`content-visibility` di Safari, p95/p99 (tugas 13), dan jumlah komentar yang perlu dilihat lagi sesudah digabung (tugas 7).

### Proses latar dan salinan
- Tidak ada server, browser, atau tes yang jalan (dicek 16.24 UTC).
- making-something `sesi/2027-01-01-kinotura/`: skrip uji, log, potret layar pilihan, rekaman teks, transkrip (tanpa email). Tidak disalin: `.jsonl` mentah, hasil build, ±490 potret layar lain, teks 105 artikel WriterDuet (bisa diunduh lagi; daftarnya disalin), folder `pdf-*` sisa tes.

### Daftar tugas lengkap (salinan `docs/TUGAS.md`)
| # | Tugas | Status |
| --- | --- | --- |
| 0 | Masalah dari pemakaian nyata pemilik (selalu duluan) | 🔒 belum ada laporan baru |
| 0b | Temuan review GPT dan Gemini (pesan no. 13): simpanan, jangkar komentar, id ganda, hitungan kata, bandingkan versi, gabung komentar, seret kartu di Safari lama | ✅ (rincian `PROGRESS.md` poin 16) |
| 1 | Alat menulis di tengah (THE END) | ✅ |
| 2 | File proyek .kinotura + pengingat cadangan | ✅ |
| 3 | Ganti nama tokoh | ✅ |
| 4 | Beat Board, tampilannya bisa diatur; jalur outline (Outline Editor) di atas naskah | ✅ papan, daftar, ringkas; 🟡 jalur outline (bersama 6) |
| 5 | Tokoh (profil + catatan, perkiraan screen time, siapa sering bareng siapa, jejak kemunculan per halaman, suara per tokoh), tempo, setup/payoff, inklusivitas, sunting judul scene dan outline langsung di navigator; Navigator: filter, pilih kolom, CSV | ✅ Tokoh, tempo, setup/payoff; ✅ suara per tokoh, tabel scene |
| 6 | Structure lines (Acts, Sequences, Scenes + penggaris; bisa ikut dicetak ke PDF), header/footer di editor (termasuk yang dibawa file .fdx: sekarang hanya disimpan, belum dipakai) | ⬜ |
| 7 | Komentar di naskah, warna per peran | ✅ (ScriptNote .fdx menunggu bukti format; kecil, belum: sesudah menggabung file, sebutkan berapa komentar yang letaknya perlu dilihat lagi) |
| 8 | Folder **dan proyek** berisi beberapa naskah, bandingkan versi, target/statistik/sprint | ✅ |
| 9 | Produksi naskah: 12A, omit, (CONTINUED) di atas dan bawah halaman, warna halaman revisi, dialog alternatif. Rancangan dulu: nomor halaman = `{dasar, akhiran}`, batas halaman terkunci terpisah dari pagination biasa (Gemini) | ⬜ |
| 10 | Breakdown, stripboard, DOOD, call sheet (rincian: H, I, J); peta lokasi (jumlah scene, INT/EXT, siang/malam per lokasi); ekspor CSV, PDF dan kalender .ics | ⬜ |
| 11 | Impor/ekspor lebih luas (.docx, .txt, .rtf, .html, Celtx, PDF dengan tahap tinjau, Highland, Fade In/OSF), opsi per jenis file | ⬜ |
| 12 | Cek konsistensi (termasuk lokasi/waktu), kamus nama, tips, aksesibilitas | ✅ |
| 12b | Bahasa EN/ID di seluruh app, tepat sebelum 13 (keputusan 37) | ⬜ |
| A | Kunci halaman + halaman A/B | ⬜ |
| B | PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya) | ⬜ |
| C | Bookmark di naskah | ✅ |
| D | Cast list sitkom | ⬜ |
| E | Format AV dua kolom (iklan) | ⬜ |
| F | Highlight per tokoh untuk latihan baca | ✅ |
| G | Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app | ✅ |
| H | Rincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi) | ⬜ |
| I | Isi call sheet: jam panggil umum + per pemain + per departemen; lokasi + parkir + rumah sakit terdekat; cuaca + matahari terbit/terbenam (boleh manual); scene hari itu + panjang halaman + pemain; kontak kru; catatan khusus; jadwal besok. Jadi PDF dan dibagikan dari HP | ⬜ |
| J | Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan | ⬜ |
| K | Halaman judul: draf/tanggal sebaris dengan kontak | ✅ PDF; .fdx tetap bertumpuk sampai terbukti di Final Draft |
| L | PDF: aksara Arab, Thai, Devanagari | ⬜ |
| M | Sync Google Drive: siapkan kodenya, lalu pandu pemilik membuat akunnya | ⬜ 🔒 |
| N | File uji + panduan trial Final Draft 30 hari. Isi yang diminta GPT/Gemini: ScriptNote (Action, Dialogue, rentang kata, dua di satu paragraf, tanpa jangkar), baris judul dua sisi dengan tab, rata tengah, token coret, dialog berdampingan tak sama panjang, potong di luar kalimat, Summary/Color/Outline, 12A, omit, (CONTINUED), satu revisi; selalu .fdx + PDF | ⬜ 🔒 |
| O | APK Android dan .exe Windows | ⬜ 🔒 kunci tanda tangan di GitHub Secrets |
| P | Halaman perkenalan + pilihan domain (jangan beli apa pun) | ⬜ 🔒 |
| R | Track Changes: lihat, terima, tolak perubahan | ⬜ baru |
| S | Cek kesalahan format naskah (Format Assistant) | ✅ (di Cek kesehatan naskah) |
| T | PDF berwarna sesuai tema | ⬜ baru |
| U | Penanda "terakhir diekspor" + peringatan versi basi antar perangkat | ⬜ baru |
| V | Riset fitur WriterDuet sampai tuntas, lalu cocokkan lagi ke daftar ini | ✅ `RISET-WRITERDUET.md` (105 artikel resmi). Menunggu jawaban pemilik: mind map, layar terbagi dua, elemen buatan sendiri, margin per elemen, uji Bechdel |
| AA | Sides: ekspor scene atau halaman pilihan, atau semua scene satu tokoh; komentar ikut di PDF bila dicentang | ⬜ dari V |
| AB | Laci potongan: simpan teks yang dibuang, ambil lagi kapan saja | ✅ |
| AC | Pendekkan naskah: cari kata menggantung yang menambah satu baris atau halaman | ✅ |
| AD | Versi bernama di Riwayat; riwayat satu baris | ✅ |
| W | Kolaborasi realtime (mengetik bareng di saat yang sama; BUKAN sync Google Drive, itu M) | ⏸ ditunda (pemilik setuju, 1 Jan 2027). Gantinya: bergantian kirim file `.kinotura` + komentar (7) + bandingkan versi (8). Bila pemilik butuh, cek dulu batas layanan server gratis |
| X | Uji di HP/iPad/laptop asli, lalu pemilik menulis satu naskah utuh tanpa hambatan (syarat v1) | 🔒 baru |
| Y | Kronologi cerita: tandai hari/flashback per scene, tunjukkan urutan waktu cerita dan yang tidak nyambung; dipakai juga oleh jadwal syuting | ⬜ baru, disetujui pemilik 1 Jan 2027 |
| 13 | Pengecekan akhir seluruh Kinotura dengan cara uji berbeda + laporan + pesan GPT/Gemini lengkap. Ikut dicek (dari review GPT/Gemini 1 Jan 2027): kolom isian di bawah 16 px saat tulisan aplikasi Kecil bisa memicu zoom otomatis di iPad; Split View/Stage Manager dan rotasi dengan panel terbuka; tinggi kolom (`field-sizing`) dan gambar tertunda (`content-visibility`) di Safari iPad; kelambatan p95/p99, bukan hanya median; HP mode gelap untuk fitur sesudah `738ccd6` | ⬜ |
| Q | Setelah 13: font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih pilihan bentuk dulu | ⬜ 🔒 |

## 18. Pemulihan sesudah compact ke-7 (1 Jan 2027, mulai 16.30 UTC)
**Posisi: sudah lewat, lihat poin 19.**

### Pesan pemilik no. 15 (baris 5295, id `29c408c2-c61b-8f24-9e68-fce756c55106`, 16.29.58 UTC)
Sama persis dengan pesan no. 11 (poin 13), dicocokkan dengan skrip, kecuali satu kalimat baru di paragraf "Lapor singkat":
   > Tolong lanjut kerjain semuanya dulu, jangan dikit" berhenti, dikit" berhenti trs nggu gw ngomong gas lagi.

Artinya: sesudah satu bagian selesai, diuji, dan live, langsung lanjut ke bagian berikutnya. Disimpan juga ke memori. Di antara pesan 14 dan 15 pemilik hanya menjalankan `/compact` (16.29.06). Tidak ada dialog pilihan baru, tidak ada jawaban GPT/Gemini, tidak ada file WriterDuet.

### Penanda event lama (diganti di poin 19)
- Baris `.jsonl` 5480, id `926a4153-fa17-41e6-b54b-84475d6fa469`, 2027-01-01T16:31:26.551Z (assistant). Sesudah compact, baca mulai baris sesudahnya.

### Yang dibaca
- Penuh: `PROGRESS`, `TUGAS`, `KEPUTUSAN`, `ROADMAP`, `SESI-LANJUTAN`, `RISET-WRITERDUET`, `RISET-STRUKTUR-PRODUKSI`, `CATATAN-KESEL`, dua `CLAUDE.md`, 25 tugas lewat TaskGet, memori repo ini dan dua memori making-something yang relevan.
- `.jsonl` baris 5250 sampai sekarang: semua pesan dan perintah, hasil alat hanya awalnya. `list_events`: 100 event terbaru, penanda lama ada di dalamnya; satu-satunya yang tidak ada di rekaman lokal adalah ringkasan akhir giliran (teknis). Halaman lebih lama tidak diambil.
- Sebagian: README (60 baris pertama), tiga memori making-something (hanya judulnya, soal proyek lain).

### Kondisi (16.31 UTC)
- Dua repo bersih dan sama dengan server (`b298e5b`, `03e3756`), tanpa stash, file tertinggal, atau proses latar.
- 344/344 tes (34 file), typecheck bersih, build berhasil. `main` = live = `d55883c`, deploy sukses; JS dan CSS live sama dengan build lokal (sesudah hash nama berkas dibuang).

### Yang berbeda antara catatan dan file (file yang dipercaya)
1. `SESI-LANJUTAN.md` masih bilang live `738ccd6`. Dibetulkan.
2. `README.md` berhenti di v0.9: tidak menyebut `.kinotura`, Beat Board, Tokoh, komentar, folder, dan lain-lain. Dimasukkan ke tugas 13.
3. Pesan pemilik no. 1–15 sudah tercakup daftar tugas; tidak ada permintaan fitur baru.

### Kerjaan sesudah pemulihan
### Tugas 6 dan jalur outline (sisa tugas 4): header/footer, garis struktur, jalur cerita
- **Header & footer** (`src/model/bands.ts`): tiga tempat (kiri, tengah, kanan), tampil di halaman naskah dan PDF dengan isi yang sama; bisa tidak tampil di halaman pertama. `{TITLE}` ikut judul yang sedang diketik. Dari `.fdx` dibaca (`HeaderAndFooter`: Text + DynamicLabel, tab kiri/tengah/kanan); nomor halaman dan nama revisi dilewati karena Kinotura mencetaknya sendiri. Elemen aslinya dibiarkan persis sampai pemilik mengubah teksnya. Bentuk elemen ini cocok di dua alat FDX independen, **belum** dicek dengan file Final Draft 13 asli (masuk tugas N). `StartingPage` belum dipakai (dikerjakan bersama tugas A).
- **Garis struktur** (`src/lanes.ts`, `src/model/lanes.ts`): strip di atas naskah berisi nomor halaman, Act, Sequence, satu baris beat per jalur cerita, dan scene; ketuk untuk ke sana; rencana digambar putus-putus; ujung beat rencana bisa ditarik. Bawaan mati, dinyalakan dari menu, panel Scenes, atau Ctrl/⌘+Alt+L; diingat per perangkat. Garis Act/Sequence juga di margin naskah dan (bila dicentang) di PDF.
- **Jalur cerita** di Beat Board (`Script.plots`, `Beat.plot`): buat, saring, ganti nama, hapus. Ikut `.kinotura`.
- Uji: 353 tes; `t9.cjs` di HP terang+gelap, iPad 11" mendatar gelap dan tegak terang, iPad 13" mendatar gelap dan tegak terang, laptop terang+gelap: lolos semua. Regresi e2e, loss, loss2, tb, storye2e, t2, t3, t4, t7, t8, hidden: lolos. Layout 3 naskah × 2 mode identik. Ketikan (120 halaman, CPU 4×): lama 31,2, baru 32,3, baru + strip 34,2 ms.
- Cara gagal: kelas CSS `beat` bentrok dengan kartu beat → `k-beat`; posisi garis dalam em meleset sesudah zoom karena pembulatan → diukur ulang lewat ResizeObserver.
### Tugas Y: kronologi cerita
- Layar Kronologi (`src/timeline.ts`, hitungan di `src/model/timeline.ts`; dari Story Map dan menu ⋯). Hari dihitung sendiri dari heading: waktu mundur = hari baru, DINI HARI ikut malam sebelumnya, "3 HARI KEMUDIAN", FLASHBACK/KILAS BALIK → masa lalu, MIMPI → di luar waktu. Yang keliru dibetulkan di satu scene, sesudahnya ikut. Masa (era) bisa dibuat, diurutkan, dihapus; tiap masa punya hitungan hari sendiri.
- Dua urutan: naskah dan cerita; grafik lompatan waktu; yang tidak nyambung ditandai hanya bila pemilik sendiri yang mengatur harinya (tebakan otomatis tidak pernah menuduh). Kolom "Hari cerita" di Tabel scene. Data: `Script.timeline` (`.kinotura` saja). `timeScenes()` dipakai lagi untuk jadwal syuting (tugas 10).
- Uji: `timeline.test.ts` (200 ronde koreksi acak), `t10.cjs` di HP terang+gelap, iPad 11" dua arah, iPad 13" tegak, laptop; regresi storye2e, t6, e2e: lolos.
### Tugas 9, A, D, E, R, T, AA: naskah produksi dan ekspor sebagian
- **Mesin halaman** (`src/layout/paginate.ts`) kini punya: halaman terkunci (`Paragraph.pages`), nama halaman (`Page.label`, dibaca lewat `pageName()`), (CONTINUED), nomor halaman awal, dua kolom. Tanpa fitur itu hasilnya **identik** (dump-layout 3 naskah × 2 mode sama dengan `738ccd6`). `MapScene.page`, `SceneRow.page`, `firstPage` sekarang teks ("10A"), bukan angka.
- **Kunci** (`src/editor/locks.ts`, `src/model/numbering.ts`): awal halaman disimpan sebagai atribut paragraf dan mengikuti suntingan lewat pemetaan posisi; luapan 10 → 10A, luapan 10A yang terkunci → 10AA, halaman yang isinya habis → 10-11 (aturan panduan FD13 §1.13.8–12). Scene baru di antara 12 dan 13 → 12A, di antara 12 dan 12A → A12A. Omit: isi scene disimpan di heading-nya (`Paragraph.omitted`), bisa dikembalikan. Uji: 400 suntingan acak, tidak ada kata hilang, halaman tidak pernah lebih panjang dari kertas, Urungkan persis.
- **Layar Produksi** (`src/production.ts`, tombol baru di rel): nomor scene, halaman, (CONTINUED), OMITTED, daftar pemain, set revisi + tanggalnya.
- **Ekspor PDF**: halaman tertentu (dengan nomor asli), scene tertentu, semua scene satu tokoh, halaman revisi saja (`src/model/pick.ts`); kertas krem/sepia/gelap; halaman revisi berwarna atau satu draf penuh; komentar bernomor di tepi + daftar di belakang. Tingkat Maksimal tetap 4-bit, tetapi memakai tangga warna kertasnya.
- **Versi lain baris ini** (`src/editor/alts.ts`, `src/altsheet.ts`; Line Alternates/Add Alt), **Lacak perubahan** (`src/model/track.ts`, `src/editor/track.ts`, tab Perubahan di panel Komentar): dibandingkan dengan salinan saat mulai melacak, per paragraf lewat id; terima/tolak satu per satu atau semua; nama dan jam per perubahan.
- **Cast List** sitkom (`src/editor/cast.ts`, elemen `cast`), **format iklan dua kolom** (`video`/`audio`, format `av`).
- Belum masuk .fdx karena bentuknya belum terbukti: kunci halaman, isi scene yang dihapus, versi lain, pelacakan. Nama unsur di FD yang diketahui dari alat pihak ketiga: `LockedPages`, `AltCollection`, `WriterMarkup`, `TagData`, `ScriptNotes`, `Lanes`. (CONTINUED) di file impor (`SceneBreaks`) sengaja tidak dinyalakan otomatis: WriterDuet tidak mencetak (CONT'D) walau opsinya tercentang, jadi setelan file itu belum bisa dipercaya.
- Uji: 395 tes; `t11.cjs` dan `t12.cjs` di HP terang+gelap, iPad 11" dua arah, iPad 13" tegak, laptop terang+gelap; regresi e2e, loss, tb, t2, t4–t8, storye2e, hidden, anchor, dlg: lolos.
- Cara gagal: kolom kanan dua kolom mulai terlalu tinggi bila teks kiri lebih panjang → audio ikut `float`; PRNG LCG `% n` hampir selalu 0 (kata acak selalu sama) → mulberry32.
### Tugas B dan L: kata sandi PDF, aksara Arab/Devanagari/Thai
- `src/pdf/encrypt.ts`: AES-256 revisi 6 (ISO 32000-2) dengan WebCrypto, dijalankan paling akhir, juga di atas tingkat Maksimal. Dicek dengan poppler dan pypdf: tanpa sandi atau sandi salah ditolak, dengan sandi teksnya sama persis dengan PDF tanpa sandi. Tanpa sandi, "larang cetak" dan "larang salin" cuma permintaan; itu ditulis di dialognya. Belum dicoba di Acrobat dan Pratinjau Apple (UNVERIFIED).
- "Cek PDF bocor" meminta kata sandi kalau filenya terkunci; jejak terbaca juga di Maksimal + sandi.
- `src/pdf/shape.ts`: tulisan dibentuk fontkit per penggalan dan digambar sebagai garis bentuk, jadi benar di semua pembaca tetapi **tidak bisa disalin atau dicari** di PDF, termasuk di tingkat Biasa. Urutan kanan ke kiri memakai aturan sederhana (Arab di dalam kalimat Latin), bukan algoritma bidi lengkap. Dibandingkan mata dengan Chromium, belum diperiksa pembaca asli. Ibrani belum.
- fontkit butuh `regeneratorRuntime` global (paket `regenerator-runtime`), kalau tidak Devanagari gagal.
- Uji: 405 tes, `t13.cjs` di HP terang+gelap, iPad 11" dua arah, iPad 13" tegak, laptop; regresi e2e, loss, t2, t7, t8, hidden, t11, t12, dlg; dump-layout 3 naskah × 2 mode tetap sama.
### Tugas 11: impor dan ekspor lebih luas
- Semua di `src/convert/`: `import.ts` (pintu masuk, mengenali file dari isinya, bukan namanya), `lines.ts` (menebak unsur dari letak/bentuk baris), `pdftext.ts` (baris + posisi dari pdf.js), `docx.ts`, `rtf.ts`, `html.ts`, `text.ts`, `osf.ts` (Fade In dan Open Screenplay Format), `zip.ts` (fflate; batas isi 80 MB). Semuanya dimuat hanya saat dipakai.
- **Ekspor**: kartu baru "Dokumen" (Word, RTF, teks seperti halaman cetak, halaman web) dengan pilihan halaman judul, nomor scene, nomor halaman. Word/RTF memakai gaya bernama, jadi kembali utuh ke Kinotura.
- **Impor**: PDF, .docx, .rtf, .txt berspasi, .html, Celtx, Highland, Fade In/OSF. Kalau file tidak menyimpan jenis barisnya, muncul layar **Cek hasil baca** (`src/importreview.ts`): ubah jenis satu baris atau semua yang sebentuk, sambung ke atas, buang. PDF bersandi ditanya sandinya; PDF gambar, PDF teracak, .doc lama, dan file rusak ditolak dengan alasan.
- Sumber fakta: Fade In/OSF dari parser pihak ketiga (crate `osf`) dan nama unsur di Trelby; Celtx dari Trelby (`script*.html`, kelas `sceneheading`, `dialog`, ...); Highland dari halaman pembuatnya (TextBundle dalam zip). **Belum dicoba dengan file asli** Celtx, Fade In, Highland, Final Draft PDF, WriterDuet PDF (UNVERIFIED).
- Ekspor balik ke Celtx/Fade In/Highland sengaja tidak dibuat: Fade In dan Highland membuka .fdx/.fountain, Celtx membuka .fdx/.fountain/HTML (menurut halaman bantuannya).
- Uji: 423 tes; PDF Kinotura dan PDF buatan screenplain dari 3 naskah (7, 30, 120 halaman): semua paragraf persis (kata acak buatan, bukan naskah sungguhan), 120 halaman ~0,3 detik di Node; Word → LibreOffice → PDF → Kinotura: unsur dan kata sama; pandoc membaca kata yang sama. `t14.cjs` di HP, iPad 11" dua arah, iPad 13" mendatar, laptop, terang dan gelap.
- Cara gagal: nama (CONT'D) di awal halaman hanya boleh dianggap sambungan kalau ada (MORE) sebelumnya; pandoc menelan satu huruf setelah `\\u8220?` → pakai `\\'3f`; pdf.js baru memberi nama font kalau `fontExtraProperties`.
- **Bug di bb6389d (tidak pernah sampai ke situs, lihat di bawah)**: jumlah putaran kunci di `encrypt.ts` meleset satu, sehingga 18 dari 300 PDF bersandi (6%) tidak bisa dibuka walau sandinya benar. Lolos uji karena tiap file memakai angka acak dan ujinya cuma mencoba satu. Sesudah diperbaiki 0 dari 300 gagal (pypdf dan poppler); uji tetapnya kini mengunci 150 file. Pelajaran: apa pun yang memakai angka acak diuji ratusan kali.
- **Deploy gagal diam-diam (bc22aed sampai bb6389d, 1 Jan 2027 16.45–17.14 UTC)**: `npm test` di GitHub Actions gagal karena uji baru memanggil pdftotext/pdftoppm/pypdf yang tidak ada di sana, jadi situs tetap di `d55883c` walau `main` sudah maju. Catatan "live" untuk tugas 6, Y, 9, A, D, E, R, T, AA, B, L di atas baru benar sejak deploy tugas 11. Diperbaiki dengan memasang poppler-utils, pandoc, dan pypdf di workflow. Aturan baru: "live" hanya boleh ditulis sesudah run Actions sukses **dan** isi `assets/index-*.js` di situs sama dengan hasil build commit itu, di luar akhiran nama berkas (`live.sh`, di repo pribadi bersama skrip uji).
### Tugas 10, H, I, J: breakdown, jadwal, call sheet
- Layar Produksi punya 4 tab: Naskah (yang lama), **Breakdown**, **Jadwal**, **Call sheet**. Kode: `src/model/production.ts` (semua logika, tanpa DOM), `src/model/sun.ts`, `src/prodtabs.ts` (kontrak tab), `src/breakdown.ts`, `src/schedule.ts`, `src/callsheet.ts`, `src/datepick.ts` (kalender buatan sendiri), `src/pdf/sheets.ts` (PDF-nya, huruf Inter, hanya huruf Latin; yang lain jadi "?"). Data: `Script.production`, hanya di .kinotura.
- Yang ada di naskah (scene, panjang, pemain, hari cerita) tidak disimpan dua kali; yang disimpan hanya tambahan kru. Tiap scene dan hari punya hash untuk 3 peringatan: naskah berubah sejak dijadwalkan, jadwal berubah sejak dibagikan, call sheet basi.
- Jadwal otomatis: satu tempat disatukan, siang sebelum malam, batas halaman per hari, tidak pernah dari malam kembali ke siang di hari yang sama. Ini saran awal, bukan jadwal optimal (ketersediaan pemain belum dihitung).
- Warna strip: INT siang putih, EXT siang kuning, INT malam biru, EXT malam hijau (kebiasaan umum). DOOD: SW/W/H/WF/SWF.
- **J tidak dibuat**: .sex/.mmsx tertutup. Halaman bantuan Fade In menyebut .sex "closed, proprietary" tanpa keterangan dari pembuatnya; tidak ada spesifikasi atau pembaca terbuka yang ditemukan. Gantinya CSV, PDF, .ics.
- Uji: 455 tes; matahari terbit/terbenam dicocokkan dengan paket `astral` (12 titik, selisih ≤ 2 menit); .ics dibaca paket `icalendar`; PDF dibaca poppler; `t15.cjs` di HP, iPad 11" dua arah, iPad 13" tegak, laptop, terang dan gelap; 120 halaman dengan CPU 4x lebih lambat: buka tab 50–150 ms, susun otomatis ±0,2 detik. Belum: dipakai asisten sutradara sungguhan, memilih kata dengan jari di iPad/HP asli.
### Tugas U, M, N
- **U**: `src/device.ts` + `StoredScript.edits` (hitungan simpanan per perangkat, seperti version vector) menggantikan tebakan dari jam. `compareWithLocal` kini membedakan file lama, file lebih baru, dan **diubah di dua tempat**. Naskah dari sebelum 1 Jan 2027 belum punya hitungan, jadi masih memakai jam. Panel Dokumen dan dialog Ekspor memberi tahu ekspor terakhir dan apakah naskah sudah berubah sesudahnya (`StoredScript.exports`, hanya di perangkat itu).
- **M (kode siap, belum menyala)**: `src/model/sync.ts` (mesin, tanpa Google), `src/drive.ts` (Google Identity Services + Drive API v3, izin `drive.file`), `src/drivesync.ts` (kartu di Naskah saya). Tersembunyi selama `GOOGLE_CLIENT_ID` di `src/config.ts` kosong. Dua versi bertabrakan: yang satu tetap di depan, yang lain masuk Riwayat kedua perangkat dengan nama. Hapus tidak pernah menyebar. Fakta resmi (dibaca 1 Jan 2027): `drive.file` tidak sensitif; tanpa biaya; status *Testing* membuat izin kedaluwarsa 7 hari, jadi harus *In production*; kunci akses pendek dan perlu ketukan pengguna (±1 jam).
  Uji: 300 riwayat acak 3 perangkat dengan koneksi putus dan penyelipan: tidak ada kata hilang, semua berakhir sama; mesin sengaja dirusak 4 cara, 2 yang berbahaya tertangkap, 2 lainnya terbukti tidak menghilangkan kata; `t16.cjs`, `t17.cjs` dengan tiruan server Google. **Belum pernah menyentuh Google sungguhan.** Risiko tersisa: Drive tidak bisa "ganti hanya kalau belum berubah", jadi dua perangkat yang mengirim di detik yang sama bisa bersilangan (kedua versi tetap ada di Riwayat perangkat masing-masing).
- **N**: `tools/fd-trial.ts` membuat file uji (18 halaman, 21 scene, semua karangan; hasilnya di `private/`). File dan panduannya **belum** dikirim ke pemilik.

## 19. Persiapan compact ke-8 (1 Jan 2027, mulai 18.12 UTC)
**Posisi: berhenti atas permintaan pemilik di tengah tugas 12b (bahasa Inggris) dan O (APK/.exe). Semua kode ada di branch kerja, commit WIP `61b07b4`. `main` = live = `feb57d3`. Kode app tidak diubah sesudah pesan no. 16.**

### Pesan pemilik no. 16 (baris 7641, id `a7e89add-9248-4473-9738-ad1d94bf78ba`, 2027-01-01T18:11:54.738Z), kutipan persis
   > Tahan dulu, gw mau compact. Jangan mulai kerjaan baru. Selesaikan perintah yang sedang jalan, lalu simpan semuanya. Push cuma ke branch kerja, jangan ke main. Jangan ubah isi kode app.
   >
   > Aturan privasi: repo kinotura publik. Naskah gw (.fdx, PDF), kunci APK, token, dan data pribadi jangan pernah di-commit, catat lokasinya saja. Naskah contoh buatan buat tes boleh. Waktu mengutip pesan gw di PROGRESS.md, ganti data pribadi dan isi cerita gw dengan [disensor].
   >
   > 1. AMANKAN DULU: cek git status, git diff, git diff --staged, stash, dan file yang belum di-track di kedua repo. Periksa isi tiap file yang belum di-commit. Kode dan dokumen: commit apa adanya sebagai WIP, lalu push.
   > 2. Catat intinya ke docs/PROGRESS.md: pesan gw yang belum tercatat (kutip persis), status tiap tugas, posisi terakhir, dan langkah berikutnya persis + perintahnya. Langsung commit + push.
   > 3. Baru lengkapi sisanya di PROGRESS.md:
   >    - jawaban gw di dialog pilihan
   >    - keputusan + alasan
   >    - file yang diubah dan tes yang wajib diulang
   >    - hasil tes terakhir + di commit mana
   >    - error + solusi, cara yang gagal
   >    - yang belum kebukti dan yang butuh gw
   >    - apa yang sudah live dan yang belum
   >    - "EVENT TERAKHIR TERCATAT" (ID + jam + nomor baris .jsonl), ganti penanda yang lama
   > 4. Cocokkan semua permintaan gw dengan daftar tugas. Yang belum masuk, tambahkan. Salin daftar tugas lengkap ke PROGRESS.md.
   > 5. Tes yang masih jalan: tunggu kalau sebentar. Kalau lama, catat perintah + lokasi hasilnya. Catat juga proses background yang masih jalan.
   > 6. Salin skrip, log, dan hasil penting dari folder sementara + rekaman teks sesi ke repo private (tanpa email dan data pribadi).
   > 7. Commit, push, cocokkan dengan server di kedua repo, lalu baca ulang PROGRESS.md dari server buat mastiin nggak ada yang kurang.
   >
   > Baru bilang "aman" kalau semua sudah terbukti. Sebutkan juga apa yang nggak tersimpan. Habis itu berhenti, tunggu gw compact.

Masuk di tengah kerja, bukan sebagai giliran sendiri. Tidak ada pesan pemilik lain antara no. 15 dan no. 16 (dicek baris 5295 sampai 7683).

### Status tugas (ringkas)
- **Selesai dan live** (`feb57d3`): 1–12, 6, Y, A, B, D, E, F, G, H, I, K, L, R, S, T, U, V, 0b, AA, AB, AC, AD. **J** tidak dibuat (format tertutup, keputusan 91).
- **M** (Google Drive): kode live tetapi tersembunyi sampai pemilik memberi Client ID. **N**: file uji Final Draft sudah dibuat, belum dikirim ke pemilik.
- **Sedang dikerjakan, hanya di branch kerja (BELUM live)**: **12b** bahasa Inggris, **O** pembungkus Android dan Windows, **P** halaman perkenalan (`public/tentang/`).
- **Belum mulai**: 13 (cek ulang menyeluruh), Q (font, paling akhir). **Ditunda**: W, keadaan tokoh per scene. **Bareng pemilik**: X.

### Langkah berikutnya (persis), sesudah pemilik mengirim prompt pemulihan atau bilang lanjut
Alat ada di repo pribadi `sesi/2027-01-01-kinotura/alat/`; folder sementara `$S=/tmp/claude-0/s/978373085408/scratchpad` bisa hilang.
1. `cd /home/user/kinotura && git status -sb && npm ci && npx tsc --noEmit && npx vitest run` (harapan 470/470; butuh `pdftotext`, `pandoc`, `python3` dengan `pypdf`).
2. **12b**, hal yang kurang: (a) tambah ke `texts` di `src/i18n/en.json`: `(MORE) dan (CONT'D)` → `(MORE) and (CONT'D)`, hapus dari `same`, lalu hapus pengecualiannya di `tests/i18n.test.ts`; (b) `$S/pw/en.cjs` masih menganggap isi naskah contoh di placeholder Cards, Beats, dan Tokoh sebagai sisa bahasa Indonesia: pakai naskah berbahasa Inggris atau naskah `bignama`, lalu jalankan `ONLY=hp|ip11p|ip13|lap [DARK=1] node en.cjs`; (c) label rel "Characters" terpotong jadi "Charact..." di Inggris: pakai kata lebih pendek ("Cast" sudah dipakai untuk pemain; coba "People") atau kecilkan hurufnya; (d) judul kartu ekspor "Kinotura project" disamakan jadi "Kinotura Project"; (e) cek PDF jadwal dan call sheet dalam bahasa Inggris; (f) ukur: pindah bahasa tidak memperlambat bukaan dan mengetik (`key4.cjs`).
3. Regresi penuh bahasa Indonesia sebelum live, karena semua teks kini lewat build: `reg.sh` (e2e, loss, loss2, tb, storye2e, t2, t3, t4–t17, hidden, anchor, dlg), tiga sampai empat bersamaan, lalu `dump-layout` 3 naskah × 2 mode.
4. **O**: CI `61b07b4` selesai: Windows lolos semua; Android berhenti di langkah sesudah `am force-stop` (rincian di "Hasil tes terakhir"). Betulkan `tools/test-android.mjs`, push, lalu `$S/ci.sh <commit penuh>` (menunggu dan merangkum). Jangan terbitkan APK/.exe sebelum kunci tanda tangan ada di GitHub Secrets.
5. Live-kan dengan `$S/commit.sh "..." live`, lalu **wajib** `$S/live.sh` sampai tertulis "LIVE benar".
6. Lanjut 13 (termasuk README yang masih v0.9), lalu laporan di chat dengan blok GPT/Gemini lengkap yang mencakup semua sejak `d55883c`. Kirim file uji Final Draft ke pemilik beserta panduannya (N), panduan Client ID Google (M), panduan kunci APK (O), dan pilihan domain (P).

### Penanda event lama (diganti di poin 20)
- Baris .jsonl 7826, id 56964b3e-1910-48fb-9a7c-6666302b3437, 2027-01-01T18:19:13.435Z (assistant). Sesudah compact, baca mulai baris sesudahnya. Baris-baris terakhir sesudah ini hanya commit, push, salinan, dan laporan penyimpanan.

### Jawaban dialog pilihan
- Tidak ada dialog pilihan baru sejak poin 1. Semua keputusan di bawah ini default Claude, belum ditinjau pemilik.

### Keputusan + alasan (85–96 di `KEPUTUSAN.md`)
- 85 garis struktur bawaan mati · 86 jalur cerita · 87 nomor 12A/A12A, halaman 10A/10AA/10-11 · 88 lacak perubahan memakai salinan awal · 89 (CONTINUED) impor tidak otomatis · 90 PDF/Word tanpa gaya selalu lewat layar cek · 91 .sex/.mmsx tidak dibuat · 92 versi baru atau lama dari hitungan simpanan, bukan jam · 93 aturan sync Drive · 94 APK/.exe membuka situs live · 95 Drive disembunyikan di APK/.exe · 96 bahasa Inggris dipasang saat build.
- Domain (belum diputuskan pemilik): `kinotura.com`, `.net`, `.app`, `.id` belum terdaftar per 1 Jan 2027 (RDAP registri, dengan pembanding). `.studio` tidak terjawab; `.io` dan `.co` belum bisa dipercaya. Kisaran harga dari hasil cari (Hostinger/Dynadot, bisa berubah): .com sekitar Rp200 ribuan per tahun, .app perpanjangan sekitar Rp350 ribu. **Penting**: naskah tersimpan per alamat situs. Pindah domain berarti tiap perangkat harus "Cadangkan semua" lalu membukanya di alamat baru, jadi domain sebaiknya dipilih sebelum naskahnya banyak. Nama "Kinotura" tidak muncul sebagai aplikasi atau merek lain di satu pencarian; pangkalan data merek DJKI belum dicek.

### File yang diubah sejak `d55883c` dan tes yang wajib diulang bila disentuh lagi
| Bagian | File | Tes |
| --- | --- | --- |
| Mesin halaman, kunci, omit, (CONTINUED) | `src/layout/paginate.ts`, `src/model/numbering.ts`, `src/editor/locks.ts`, `src/production.ts` | `production.test`, `t11.cjs`, dump-layout 3 naskah × 2 mode (hash `d4d090e1 432005f9 f3626358 7596b816 2df73eb6 9a5e4814`) |
| Header/footer, garis struktur, kronologi | `src/model/bands.ts`, `lanes.ts`, `timeline.ts`, `src/lanes.ts`, `src/timeline.ts` | `bands`, `lanes`, `timeline.test`, `t9`, `t10`, `key4` |
| Versi lain, lacak perubahan, daftar pemain, dua kolom | `src/editor/alts.ts`, `track.ts`, `cast.ts`, `src/model/track.ts`, `src/altsheet.ts`, `src/comments.ts` | `alts-track`, `cast-av.test`, `t12`, `t4`, `t8` |
| PDF: pilihan, warna, sandi, aksara | `src/model/pick.ts`, `src/pdf/export.ts`, `encrypt.ts`, `shape.ts`, `rasterize.ts` | `pick`, `encrypt` (150 file), `shape`, `pdf-fallback.test`, `t13` |
| Impor/ekspor | `src/convert/*`, `src/importreview.ts`, `src/fileio.ts` | `convert.test`, `t14`, `alat/lain/conv.ts` (banding dengan screenplain) |
| Breakdown, jadwal, call sheet | `src/model/production.ts`, `sun.ts`, `src/breakdown.ts`, `schedule.ts`, `callsheet.ts`, `datepick.ts`, `prodtabs.ts`, `src/pdf/sheets.ts` | `schedule`, `sheets.test`, `t15`, `perf10` |
| Dua perangkat, ekspor terakhir, sync | `src/device.ts`, `src/project.ts`, `src/storage/db.ts`, `src/model/sync.ts`, `src/drive.ts`, `src/drivesync.ts`, `src/config.ts` | `project`, `sync.test`, `t2`, `t16`, `t17`, `loss`, `loss2` |
| Aplikasi Android/Windows (belum live) | `android/`, `windows/`, `src/native.ts`, `tools/test-*.mjs`, `.github/workflows/aplikasi.yml` | workflow "Uji aplikasi Android dan Windows" |
| Bahasa (belum live) | `tools/i18n.mjs`, `src/i18n/en.json`, `vite.config.ts`, `index.html` | `i18n.test`, `en.cjs`, dan **semua** regresi, karena tiap teks lewat build |
| Halaman perkenalan (belum live) | `public/tentang/` | `ttg.cjs`; cek service worker tidak membuka app di alamat itu |

### Hasil tes terakhir
- `61b07b4` (18.13 UTC): **470/470 tes** (48 file), typecheck bersih, build berhasil.
- `en.cjs` (bahasa Inggris, isi kode sama dengan `61b07b4`): laptop terang, HP gelap, iPad 11" tegak: pindah bahasa bolak-balik berhasil, tanpa galat JS, naskah tidak ikut diterjemahkan. Cek "sisa bahasa Indonesia" **GAGAL**: satu teks asli ("(MORE) dan (CONT'D)"), sisanya isi naskah contoh yang salah dihitung oleh ujinya.
- CI aplikasi `61b07b4`: **Windows lolos semua** (buka dari Explorer, simpan ke file yang sama, jendela tunggal, kata terakhir tidak hilang saat ditutup, pemasang 2,3 MB terpasang). **Android (emulator API 35)**: 11 cek lolos (buka pertama tanpa internet, ukuran, keyboard, mengetik, buka dan simpan .fdx, simpan PDF, bagikan, tombol Kembali, suara), lalu skrip berhenti: "Target page, context or browser has been closed" saat membuka lagi sesudah `am force-stop` (`tools/test-android.mjs:171`). Dugaan: Playwright memegang WebView yang lama; belum dibuktikan. Jadi "naskah kembali sesudah dimatikan paksa", putar layar, dan "tidak mogok" di Android belum teruji.
- `feb57d3` (live): 463 tes; `t16`, `t17`, `t2`, `t3`, `loss2` lolos sebelum deploy. `live.sh`: isi situs sama dengan commit itu. Regresi e2e dan kawan-kawan terakhir dijalankan sebelum `92bfe4c`.
- **Belum dijalankan** sesudah bahasa Inggris dan `native.ts` masuk: e2e, loss, loss2, tb, storye2e, t2–t17, hidden, anchor, dlg, key4, dump-layout. Jangan live sebelum itu.

### Error + solusi, cara yang gagal (tambahan)
- Deploy gagal diam-diam empat kali, sementara Claude sudah menyebutnya live. Aturan lama "tunggu deploy sukses" ada di SESI tetapi tidak diikuti. Sekarang `live.sh` wajib.
- PDF bersandi: jumlah putaran kunci meleset satu, 6% file tidak bisa dibuka. Ketahuan dari uji yang gagal sekali-sekali. Tidak pernah sampai ke situs.
- TypeScript 7 tidak punya API JavaScript → `@babel/parser`. Saringan "nama untuk mesin" di `tools/i18n.mjs` sempat membuang 19 kalimat yang memuat ".fdx" → ekstensi file dikecualikan.
- Uji di WebView2/Android: `execCommand` tidak masuk kalau jendela tidak berfokus → ketikan sungguhan; dialog sambutan menutupi layar di perangkat baru → ditutup dulu; penyimpanan `/sdcard` belum siap sesudah boot → diulang.
- Membandingkan nama `assets/index-*.js` tidak bisa membuktikan live (hash ikut folder build) → bandingkan isinya.
- Enter di formulir Breakdown tidak menambah apa pun (penangan lama melepas fokus) → dikecualikan untuk isian di dalam formulir.
- Perintah Bash panjang berisi banyak backtick ditolak pemeriksa keamanan → dokumen panjang ditulis dengan alat Edit.

### Belum terbukti
- Perangkat asli (iPad, HP, laptop) untuk semua fitur sejak `d55883c`; memilih kata dengan jari di Breakdown; APK/.exe di perangkat pemilik.
- File asli Final Draft 13, WriterDuet, Celtx, Fade In, Highland; PDF buatan Final Draft/WriterDuet untuk impor; regresi 446/446 dan 538/538 (file tidak ada di sini).
- PDF bersandi di Acrobat dan Pratinjau Apple; aksara Arab, Devanagari, Thai diperiksa pembaca aslinya.
- Google Drive sungguhan (semua uji memakai tiruan). Mutu terjemahan Inggris belum dibaca orang lain.

### Menunggu pemilik
- Ada masalah waktu menulis? (selalu duluan) · garis merah ejaan di nama tokoh di iPad · seret kartu dengan tulisan Terbesar.
- Pilihan WriterDuet: mind map, layar terbagi dua, elemen buatan sendiri, margin per elemen, uji Bechdel.
- Jawaban GPT/Gemini. Unggah ulang dua file WriterDuet (.fdx + PDF). Trial Final Draft dengan file uji.
- Client ID Google (M), kunci tanda tangan APK (O), domain (P), bentuk font (Q).

### Live dan belum
- **Live**: `main` = situs = `feb57d3`, dibuktikan `live.sh`. **Belum live**: bahasa Inggris, halaman perkenalan, pembungkus Android/Windows dan `src/native.ts`. Google Drive live tetapi tersembunyi.

### Pencocokan permintaan
- Pesan no. 1–16 dicocokkan dengan `TUGAS.md`. Pesan 16 hanya meminta penyimpanan. Tidak ada permintaan fitur yang belum masuk. Ditambahkan ke tugas 13: layar Inggris, uji angka acak, bukti deploy, PDF bersandi di Acrobat/Pratinjau, sisa kecil tugas 7.
- Masih berlaku dari pesan 15: sesudah pemulihan, kerjakan terus sampai selesai, jangan berhenti menunggu "gas".

### Proses latar dan salinan
- Tidak ada tes, server, atau CI yang jalan (server uji port 4173 dan 4174 sudah dimatikan; CI `61b07b4` selesai).
- Repo pribadi `sesi/2027-01-01-kinotura/`: `alat/pw/` (semua skrip uji sampai `t17`, `en`, `promo`, `ttg`), `alat/lain/` (`live.sh`, `ci.sh`, `commit.sh`, `serve.sh`, `enc.*`, `conv.ts`, `mkdict.py`), `alat/terjemahan/` (daftar teks + terjemahan mentah), `hasil/log-compact8/` (log CI), `hasil/gambar/compact8/`, `hasil/Uji Final Draft - Kinotura.fdx` (karangan), `hasil/rekaman-teks.txt.gz`.
- File uji Final Draft juga ada di `private/` (diabaikan git); bisa dibuat ulang dengan `npx tsx tools/fd-trial.ts <tujuan>`.

### Daftar tugas lengkap (salinan `docs/TUGAS.md`)
| # | Tugas | Status |
| --- | --- | --- |
| 0 | Masalah dari pemakaian nyata pemilik (selalu duluan) | 🔒 belum ada laporan baru |
| 0b | Temuan review GPT dan Gemini (pesan no. 13): simpanan, jangkar komentar, id ganda, hitungan kata, bandingkan versi, gabung komentar, seret kartu di Safari lama | ✅ (rincian `PROGRESS.md` poin 16) |
| 1 | Alat menulis di tengah (THE END) | ✅ |
| 2 | File proyek .kinotura + pengingat cadangan | ✅ |
| 3 | Ganti nama tokoh | ✅ |
| 4 | Beat Board, tampilannya bisa diatur; jalur outline (Outline Editor) di atas naskah | ✅ |
| 5 | Tokoh (profil + catatan, perkiraan screen time, siapa sering bareng siapa, jejak kemunculan per halaman, suara per tokoh), tempo, setup/payoff, inklusivitas, sunting judul scene dan outline langsung di navigator; Navigator: filter, pilih kolom, CSV | ✅ Tokoh, tempo, setup/payoff; ✅ suara per tokoh, tabel scene |
| 6 | Structure lines (Acts, Sequences, Scenes + penggaris; bisa ikut dicetak ke PDF), header/footer di editor (termasuk yang dibawa file .fdx: sekarang hanya disimpan, belum dipakai) | ✅ (bentuk header .fdx menunggu file Final Draft asli) |
| 7 | Komentar di naskah, warna per peran | ✅ (ScriptNote .fdx menunggu bukti format; kecil, belum: sesudah menggabung file, sebutkan berapa komentar yang letaknya perlu dilihat lagi) |
| 8 | Folder **dan proyek** berisi beberapa naskah, bandingkan versi, target/statistik/sprint | ✅ |
| 9 | Produksi naskah: 12A, omit, (CONTINUED) di atas dan bawah halaman, warna halaman revisi, dialog alternatif. Rancangan dulu: nomor halaman = `{dasar, akhiran}`, batas halaman terkunci terpisah dari pagination biasa (Gemini) | ✅ |
| 10 | Breakdown, stripboard, DOOD, call sheet (rincian: H, I, J); peta lokasi (jumlah scene, INT/EXT, siang/malam per lokasi); ekspor CSV, PDF dan kalender .ics | ✅ |
| 11 | Impor/ekspor lebih luas (.docx, .txt, .rtf, .html, Celtx, PDF dengan tahap tinjau, Highland, Fade In/OSF), opsi per jenis file | ✅ |
| 12 | Cek konsistensi (termasuk lokasi/waktu), kamus nama, tips, aksesibilitas | ✅ |
| 12b | Bahasa EN/ID di seluruh app, tepat sebelum 13 (keputusan 37) | 🟡 1.869 teks diterjemahkan, ada di branch kerja, belum regresi penuh, belum live (sisa: `PROGRESS.md` poin 19) |
| A | Kunci halaman + halaman A/B | ✅ |
| B | PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya) | ✅ |
| C | Bookmark di naskah | ✅ |
| D | Cast list sitkom | ✅ |
| E | Format AV dua kolom (iklan) | ✅ |
| F | Highlight per tokoh untuk latihan baca | ✅ |
| G | Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app | ✅ |
| H | Rincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi) | ✅ |
| I | Isi call sheet: jam panggil umum + per pemain + per departemen; lokasi + parkir + rumah sakit terdekat; cuaca + matahari terbit/terbenam (boleh manual); scene hari itu + panjang halaman + pemain; kontak kru; catatan khusus; jadwal besok. Jadi PDF dan dibagikan dari HP | ✅ |
| J | Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan | ❌ tidak bisa dibuktikan (format tertutup) |
| K | Halaman judul: draf/tanggal sebaris dengan kontak | ✅ PDF; .fdx tetap bertumpuk sampai terbukti di Final Draft |
| L | PDF: aksara Arab, Thai, Devanagari | ✅ |
| M | Sync Google Drive: siapkan kodenya, lalu pandu pemilik membuat akunnya | ✅ kode; 🔒 menunggu Client ID dari pemilik |
| N | File uji + panduan trial Final Draft 30 hari. Isi yang diminta GPT/Gemini: ScriptNote (Action, Dialogue, rentang kata, dua di satu paragraf, tanpa jangkar), baris judul dua sisi dengan tab, rata tengah, token coret, dialog berdampingan tak sama panjang, potong di luar kalimat, Summary/Color/Outline, 12A, omit, (CONTINUED), satu revisi; selalu .fdx + PDF | 🟡 file uji jadi, belum dikirim; panduan langkah demi langkah belum ditulis (ScriptNote, 12A, omit, (CONTINUED), revisi dibuat di Final Draft, jadi masuk panduan); 🔒 pemilik memakai trial |
| O | APK Android dan .exe Windows | 🟡 di branch kerja: Windows lolos semua uji CI termasuk pemasangnya; Android lolos 11 cek, langkah sesudah dimatikan paksa belum; belum diterbitkan; 🔒 kunci tanda tangan di GitHub Secrets |
| P | Halaman perkenalan + pilihan domain (jangan beli apa pun) | 🟡 `public/tentang/` di branch kerja, belum live; 🔒 pemilik memilih domain |
| R | Track Changes: lihat, terima, tolak perubahan | ✅ |
| S | Cek kesalahan format naskah (Format Assistant) | ✅ (di Cek kesehatan naskah) |
| T | PDF berwarna sesuai tema | ✅ |
| U | Penanda "terakhir diekspor" + peringatan versi basi antar perangkat | ✅ |
| V | Riset fitur WriterDuet sampai tuntas, lalu cocokkan lagi ke daftar ini | ✅ `RISET-WRITERDUET.md` (105 artikel resmi). Menunggu jawaban pemilik: mind map, layar terbagi dua, elemen buatan sendiri, margin per elemen, uji Bechdel |
| AA | Sides: ekspor scene atau halaman pilihan, atau semua scene satu tokoh; komentar ikut di PDF bila dicentang | ✅ |
| AB | Laci potongan: simpan teks yang dibuang, ambil lagi kapan saja | ✅ |
| AC | Pendekkan naskah: cari kata menggantung yang menambah satu baris atau halaman | ✅ |
| AD | Versi bernama di Riwayat; riwayat satu baris | ✅ |
| W | Kolaborasi realtime (mengetik bareng di saat yang sama; BUKAN sync Google Drive, itu M) | ⏸ ditunda (pemilik setuju, 1 Jan 2027). Gantinya: bergantian kirim file `.kinotura` + komentar (7) + bandingkan versi (8). Bila pemilik butuh, cek dulu batas layanan server gratis |
| X | Uji di HP/iPad/laptop asli, lalu pemilik menulis satu naskah utuh tanpa hambatan (syarat v1) | 🔒 baru |
| Y | Kronologi cerita: tandai hari/flashback per scene, tunjukkan urutan waktu cerita dan yang tidak nyambung; dipakai juga oleh jadwal syuting | ✅ |
| 13 | Pengecekan akhir seluruh Kinotura dengan cara uji berbeda + laporan + pesan GPT/Gemini lengkap. Ikut dicek (dari review GPT/Gemini 1 Jan 2027): kolom isian di bawah 16 px saat tulisan aplikasi Kecil bisa memicu zoom otomatis di iPad; Split View/Stage Manager dan rotasi dengan panel terbuka; tinggi kolom (`field-sizing`) dan gambar tertunda (`content-visibility`) di Safari iPad; kelambatan p95/p99, bukan hanya median; HP mode gelap untuk fitur sesudah `738ccd6`; README diperbarui (masih v0.9). Tambahan 1 Jan 2027 malam: semua layar dalam bahasa Inggris; apa pun yang memakai angka acak diuji ratusan kali (pelajaran PDF bersandi); tiap deploy dibuktikan dengan `live.sh`; PDF bersandi dicoba di Acrobat dan Pratinjau Apple; sisa kecil tugas 7 (jumlah komentar yang perlu dilihat sesudah menggabung file) | ⬜ |
| Q | Setelah 13: font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih pilihan bentuk dulu | ⬜ 🔒 |

## 20. Pemulihan sesudah compact ke-8 (1 Jan 2027, mulai 20.44 UTC)
**Posisi: sudah lewat, lihat poin 21. Waktu itu semua tugas yang bisa dikerjakan tanpa pemilik selesai dan live. Sisanya menunggu pemilik: domain (P), Client ID (M), trial Final Draft (N), kunci APK + kata "siap" (O), bentuk font (Q), uji perangkat (X).**

### Penanda event lama (diganti di poin 21)
- Baris .jsonl 9453, uuid:22fb17f3-bd48-4cc7-9068-6fd7f451d2d1,timestamp:2027-01-01T21:49:00.387Z. Sesudah compact, baca mulai baris sesudahnya.
- Pesan pemilik terakhir: `ad558acf-1686-802e-a08d-56d5cd3e057a` (baris 7931, 2027-01-01T20:44:08.029Z). Sesudahnya tidak ada pesan pemilik lain.

### Pesan pemilik no. 17 (baris 7931, 20.44.08 UTC, dengan satu gambar layar iPad)
Sama persis dengan pesan no. 15 (dicocokkan dengan skrip), kecuali satu kalimat baru di paragraf pertama:
   > Sempat ada beberapa compact tadi di tengah" pekerjaan, jadi make sure cek ulang pekerjaan.

Gambarnya menunjuk pemadatan otomatis pukul 17.12 UTC, di tengah uji PDF bersandi (tugas B). Antara pesan 16 dan 17 pemilik hanya menjalankan `/compact` dua kali; giliran Claude terputus batas pemakaian 5 jam pukul 18.19, sebelum laporan penutup sempat terkirim.

### Yang dibaca
- Penuh: `PROGRESS`, `TUGAS`, `KEPUTUSAN`, `ROADMAP`, `SESI-LANJUTAN`, dua `RISET`, `CATATAN-KESEL`, dua `CLAUDE.md`, dua memori repo ini + tiga memori making-something, semua tugas di TaskList (rincian enam yang belum selesai).
- `.jsonl`: baris 7826 sampai akhir (semua pesan dan perintah, hasil alat hanya awalnya), baris 6330–6520 di sekitar pemadatan 17.12, dan semua kalimat kerja Claude baris 5480–7645. `list_events`: dua halaman mundur sampai penanda lama ketemu; yang tidak ada di rekaman lokal hanya status teknis.

### Kondisi (20.45 UTC)
- Dua repo bersih dan sama dengan server (`6222e0f`, `2b2a6b4`), tanpa stash, file tertinggal, atau proses latar. 470/470 tes, typecheck bersih, build berhasil. `main` = live = `feb57d3`, dibuktikan `live.sh`.

### Sebelas pemadatan di sesi ini
- Yang terjadi di tengah kerja (otomatis): 07.03, 08.26, 08.34, 09.02, 17.12 UTC. Yang 17.12: uji yang gagal ternyata salah pola di ujinya, diulang di enam ukuran/tema dan lolos; cacat kunci yang meleset satu (6% file tidak bisa dibuka) lolos dari uji itu dan baru ketahuan di tugas 11, sudah diperbaiki.
- Kerjaan di sekitar titik-titik itu (Story Map, tugas 1–5, B, L) masuk daftar cek ulang tugas 13.

### Yang berbeda antara catatan dan file
1. `live.sh` memeriksa HEAD branch kerja, bukan `main`, jadi menggantung bila branch kerja lebih maju. Kini bawaannya `origin/main`.
2. Poin 18 menulis "bentuk ScriptNote belum terbukti"; padahal 16.33 UTC ditemukan contoh .fdx di paket `afterwriting` yang memuat note dan tidak pernah ditindaklanjuti. Masuk tugas 13.

### Kerjaan sesudah pemulihan
#### 12b (bahasa Inggris) dan P (halaman perkenalan): live
- Sisa 12b dari poin 19 selesai: `(MORE) and (CONT'D)`, label rel utuh, istilah Inggris dibaca ulang semua (1.557 kalimat, sekitar 50 dipoles), PDF jadwal, Day Out of Days, call sheet, CSV dan .ics ikut Inggris termasuk nama filenya. Pesan galat dari sisi Android kini dari kamus.
- Cacat yang ketemu: "CONTINUOUS" patah di tengah kata di PDF jadwal dan call sheet (juga versi Indonesia); kolom "Tokoh"/"Pemain" di call sheet jadi "Nama tokoh"/"Nama pemain"; cek label terpotong dulu lolos karena pembulatan `scrollWidth` (kini diukur dengan Range).
- Cara uji sisa bahasa Indonesia: semua kata dari teks Indonesia yang tidak ada di teks Inggris (937 kata) dicari di tiap layar, dengan naskah contoh berbahasa Inggris (`fx/english.fountain`). `en.cjs` di HP, iPad 11" dua arah, iPad 13", laptop, terang dan gelap; `enpdf.cjs` untuk file hasil ekspor.
- Regresi penuh bahasa Indonesia sesudah semua teks lewat build: e2e, loss, loss2, tb, storye2e, hidden, anchor, t1–t17, dlg, icons, d15, `upg` dari versi live: lolos. dump-layout 3 naskah × 2 mode identik. Mengetik 28,5 (lama) dan 29,5 ms (baru), p99 58,4 dan 58,1; membuka (terbaik dari 8) 137 dan 141 ms.
- Naskah contoh tetap berbahasa Indonesia di versi Inggris.
#### Tugas 13, bagian 1: uji di WebKit asli (mesin Safari) dan kata terakhir yang hilang
- **Cara uji baru**: WebKitGTK 2.52 + `WebKitWebDriver` (paket apt `webkit2gtk-driver`), dikendalikan `wk/wk.cjs` tanpa paket tambahan. Semua uji sebelumnya hanya Chromium.
- **Cacat serius yang ketemu, ada di semua versi live sampai `55d6836`**: kata yang diketik kurang dari ±0,7–1 detik sebelum halaman ditinggalkan (muat ulang, pindah alamat, tutup) hilang: 16 dari 24 kali di Chromium. Di WebKit lebih parah: kalau ditinggalkan saat simpanan berjalan, database terkunci dan **app berikutnya terbuka kosong** sampai browser ditutup. `loss.cjs` 5/5 hanya menguji catatan dan pindah naskah, jadi klaim "aman" dulu terlalu luas.
- **Perbaikan**: `src/lastwords.ts` menitipkan naskah yang belum tersimpan ke localStorage dalam satu langkah saat halaman disembunyikan/ditinggalkan, lalu dipulihkan di awal `start()`. `letGo()` di `src/storage/db.ts`: sesudah itu tidak ada tulisan baru yang boleh mulai, dan di luar Chromium tulisan yang setengah jalan dibatalkan supaya database tidak terkunci. Versi dari tab lain tetap masuk Riwayat. Kalau penyimpanan tidak menjawab 6 detik, ada pesan, bukan layar kosong. Kembali lewat tombol Back memuat ulang halaman.
- Bukti: `wk/acak.cjs` (jeda acak 0–1,2 detik; muat ulang, pindah, Back): 0 hilang dan 0 kosong dari 123 kali di WebKit, Chromium, dan Chromium berprofil disk; versi lama 16 dari 24 hilang. `wk/loss.cjs`: naskah 120 halaman, catatan, ringkasan card. 6 tes unit.
- WebKit lain-lain: 3.060 paragraf dan 157 halaman terpotong persis sama dengan Chromium; ekspor semua jenis dan tiga tingkat PDF; impor; 18 layar × 3 ukuran tanpa galat. WebKitGTK membulatkan lebar huruf ke piksel penuh, jadi pembandingannya memakai huruf 20 px.
- Cara gagal: uji acak versi pertama membuka port versi lama dulu (penyimpanan beda situs) sehingga tampak "database hilang"; menutup sambungan IndexedDB tidak perlu dan berisiko.
- Dirapikan: judul panel Scenes tidak terpotong lagi; saat layar penuh terbuka hanya tombolnya sendiri yang menyala di rel.
- **O**: CI `55d6836`: Android lolos semua 14 cek (termasuk kembali sesudah dimatikan paksa dan diputar). Windows gagal di awal karena ujinya tidak menunggu halaman muncul; ujinya dibetulkan.
#### Tugas 13, bagian 2: cek ulang dengan cara lain
- **Monyet** (`monyet.cjs`: menekan tombol dan mengisi kolom mana pun secara acak dengan benih, lalu muat ulang dan bandingkan layar, simpanan, dan hasil buka ulang): 13 benih, ±2.500 langkah, 6 ukuran, terang dan gelap: tidak ada galat, luberan, atau kata yang beda. Ini juga cek ulang kerjaan yang terpotong compact (Story Map, tugas 1–5, B, L).
- **Kata demi kata** (`katapdf.cjs`): isi PDF = isi naskah, urut, di naskah 7, 30, dan 120 halaman (21.550 kata), juga dengan nomor dan halaman terkunci, (CONTINUED), dan scene sisipan 2A / halaman 1A.
- **Angka acak**: 3.000 kode jejak, 40 PDF teracak dengan titik jejaknya dibaca dari gambar (jadi uji tetap di `protect.test`).
- **Ukuran jendela iPad** (`belah.cjs`): 15 ukuran (Slide Over, Split View, Stage Manager, rotasi) × 10 layar: 180 keadaan tanpa luberan. **Kolom di bawah 16 px** (28 buah): zoom otomatis dilarang hanya di iPad/iPhone lewat `maximum-scale=1`; mencubit tetap bisa (UNVERIFIED di perangkat).
- **Keyboard saja**: dialog Ekspor bisa dipakai dari buka sampai ekspor (`kb.cjs`). **Mode revisi menyala**: mengetik 28 → 33 ms, p99 115 ms (HP, CPU 4×). HP gelap: t7–t16 lolos.
- Dirapikan: judul dan tombol tutup Pengaturan tidak ikut tergulir (`kepala.cjs` memeriksa 13 dialog); label tab/pilihan tidak ada yang terpotong di 4 perangkat, 2 bahasa, tulisan Besar (`seg.cjs`); belasan pesan galat pembaca file kini ikut bahasa Inggris.
- **Sisa tugas 7**: sesudah menggabung komentar, disebutkan berapa yang letaknya perlu dilihat (`astray()`). **ScriptNote**: dibaca dari dalam paragraf .fdx jadi komentar; XML-nya ditulis balik apa adanya. Buktinya file contoh Final Draft lama di paket `afterwriting` (Version 1) dan satu pustaka lain; bentuk Final Draft 13 tetap belum terbukti, jadi komentar Kinotura belum ditulis ke .fdx.
- README ditulis ulang. CI `0d69d80`: Android dan Windows lolos semua.
- Belum bisa dicek di sini: PDF bersandi di Acrobat dan Pratinjau Apple, iPad/HP asli, file asli aplikasi lain.

#### M, N, O, P, Q: yang menunggu pemilik sudah disiapkan semua
- **O**: `.github/workflows/rilis.yml` (hanya dijalankan tangan: APK bertanda tangan + pemasang Windows → GitHub Release). Belum pernah dijalankan. Menyimpan Secrets dari sini ditolak proxy (403), jadi pemilik yang menempel `KINOTURA_KEYSTORE_B64` dan `KINOTURA_KEYSTORE_PASSWORD`. Kunci (PKCS12, RSA 4096, 50 tahun) dibuat di `$S/kunci/`, di luar repo; dicoba di sini: APK rilis terbentuk dan `apksigner verify` sah. Isinya hanya dikirim ke pemilik lewat chat, tidak disalin ke repo mana pun.
- **Alamat APK/.exe** ada di `HOME` (`MainActivity.java`) dan `windows/Program.cs`: kalau pemilik memilih domain, ganti dulu sebelum rilis pertama.
- **N + M + P**: "Panduan Kinotura.pdf" (3 halaman; menu Google dari halaman bantuan resmi, menu Final Draft dari buku panduan FD13 Mac) dan file uji `.fdx`. Hasil pencarian: trial Final Draft 13 30 hari dan trial Suite 5 hari sama-sama disebut di situsnya; tawaran yang berlaku belum bisa dipastikan dari sini.
- **Q**: tiga calon bentuk font dari Courier Prime (`font/mk.py`: A Tinta, B Tajam, C Layar) dengan lebar semua huruf sama persis (diperiksa per glif). Pemilik memilih dulu; baru satu yang dikerjakan penuh (4 gaya, Latin Extended, PDF, nama, lisensi OFL).

### Jawaban dialog pemilik (2 Jan 2027, sekitar 01.20 UTC)
- Font: "A. Tinta (Recommended)". Domain: "Tetap yang gratis dulu". Fitur WriterDuet: "Layar terbagi dua,Mind map,tolong dibuat semenarik mungkin, rapi, nyaman ya".
- Urutan kerja: font A (Q) → layar terbagi dua (AE) → mind map (AF), masing-masing diuji dan di-push live, lalu laporan + blok GPT/Gemini.

## 21. Persiapan compact ke-9 (2 Jan 2027, mulai 01.18 UTC)
**Posisi: berhenti atas permintaan pemilik di awal pengerjaan font Kinotura Tinta (Q). Layar terbagi dua (AE) dan mind map (AF) belum dimulai. Aplikasinya tidak berubah sejak `dbb8e48`; `main` = live = `752e3b3`. Kode app tidak diubah sesudah pesan no. 18.**

### Pesan pemilik no. 18 (baris 9540, id `8fc0b22c-510b-42a5-9a79-cc5be8bac9c6`, 2027-01-02T01:18:04.471Z), kutipan persis
   > Tahan dulu, gw mau compact. Jangan mulai kerjaan baru. Selesaikan perintah yang sedang jalan, lalu simpan semuanya. Push cuma ke branch kerja, jangan ke main. Jangan ubah isi kode app.
   >
   > Aturan privasi: repo kinotura publik. Naskah gw (.fdx, PDF), kunci APK, token, dan data pribadi jangan pernah di-commit, catat lokasinya saja. Naskah contoh buatan buat tes boleh. Waktu mengutip pesan gw di PROGRESS.md, ganti data pribadi dan isi cerita gw dengan [disensor].
   >
   > 1. AMANKAN DULU: cek git status, git diff, git diff --staged, stash, dan file yang belum di-track di kedua repo. Periksa isi tiap file yang belum di-commit. Kode dan dokumen: commit apa adanya sebagai WIP, lalu push.
   > 2. Catat intinya ke docs/PROGRESS.md: pesan gw yang belum tercatat (kutip persis), status tiap tugas, posisi terakhir, dan langkah berikutnya persis + perintahnya. Langsung commit + push.
   > 3. Baru lengkapi sisanya di PROGRESS.md:
   >    - jawaban gw di dialog pilihan
   >    - keputusan + alasan
   >    - file yang diubah dan tes yang wajib diulang
   >    - hasil tes terakhir + di commit mana
   >    - error + solusi, cara yang gagal
   >    - yang belum kebukti dan yang butuh gw
   >    - apa yang sudah live dan yang belum
   >    - "EVENT TERAKHIR TERCATAT" (ID + jam + nomor baris .jsonl), ganti penanda yang lama
   > 4. Cocokkan semua permintaan gw dengan daftar tugas. Yang belum masuk, tambahkan. Salin daftar tugas lengkap ke PROGRESS.md.
   > 5. Tes yang masih jalan: tunggu kalau sebentar. Kalau lama, catat perintah + lokasi hasilnya. Catat juga proses background yang masih jalan.
   > 6. Salin skrip, log, dan hasil penting dari folder sementara + rekaman teks sesi ke repo private (tanpa email dan data pribadi).
   > 7. Commit, push, cocokkan dengan server di kedua repo, lalu baca ulang PROGRESS.md dari server buat mastiin nggak ada yang kurang.
   >
   > Baru bilang "aman" kalau semua sudah terbukti. Sebutkan juga apa yang nggak tersimpan. Habis itu berhenti, tunggu gw compact.

Masuk di tengah kerja. Antara pesan no. 17 dan 18 pemilik hanya menjawab satu dialog pilihan (di bawah).

### Status tugas (ringkas)
- **Selesai dan live**: 0b, 1–13, 12b, A–I, K, L, P (halaman perkenalan; alamat tetap github.io), R–V, Y, AA–AD. 13 selesai kecuali yang butuh perangkat atau file pemilik.
- **Sedang dikerjakan**: **Q** font Kinotura Tinta (baru alatnya, belum jalan, belum menyentuh aplikasi).
- **Belum mulai, dipilih pemilik 2 Jan**: **AE** layar terbagi dua, **AF** mind map ("tolong dibuat semenarik mungkin, rapi, nyaman ya").
- **Menunggu pemilik**: M (Client ID), N (trial Final Draft), O (tempel kunci ke Secrets, lalu kata "siap"), X (uji perangkat), 0 (masalah waktu menulis). **Ditunda**: W, keadaan tokoh per scene. **Tidak dibuat**: J.

### Langkah berikutnya (persis), sesudah pemilik mengirim prompt pemulihan atau bilang lanjut
Folder sementara `$S=/tmp/claude-0/s/978373085408/scratchpad` bisa hilang; alatnya ada di repo pribadi `sesi/2027-01-01-kinotura/alat/` (`lain/`, `pw/`, `wk/`, `font/`, `panduan/`).
1. `cd /home/user/kinotura && git status -sb && npm ci && npx tsc --noEmit && npx vitest run` (harapan 482/482; butuh poppler, pandoc, `pypdf`).
2. **Q, betulkan `tools/tinta.py`**: berhenti dengan `UnsupportedVerbError: CONIC`, karena goresan bersudut bulat menghasilkan kurva conic. Tambahkan `edge.convertConicsToQuads()` sesudah `edge.stroke(...)` (versi percobaan `alat/font/mk.py` sudah memakainya). Jalankan: `python3 -m venv $S/font/v && $S/font/v/bin/pip install fonttools brotli skia-pathops && $S/font/v/bin/python tools/tinta.py`. Hasilnya 8 `.woff2` + 5 `.woff` di `src/fonts/`; alatnya sendiri memeriksa lebar dan daftar huruf tidak berubah.
3. **Q, pasang di aplikasi**: `src/fonts/tinta.css` (`@font-face` "Kinotura Tinta", 4 gaya × latin/latin-ext dengan `unicode-range` yang sama seperti `@fontsource/courier-prime/400.css`) + `OFL.txt` (teks lisensi dan hak cipta asli Courier Prime ditambah keterangan versi ubahan); ganti impor di `src/main.ts` baris 6–14; `--mono` di `src/style.css:29` dan `.im-text` di `src/features.css:637`; `vite.config.ts:19` (`globPatterns` untuk `.woff` yang dipakai PDF); `tools/fallback-fonts.mjs` (Latin Extended dari `src/fonts`, sekarang paket `courier-prime`); pesan "Font Courier Prime belum bisa dimuat" di `src/main.ts:2008–2009` beserta kamusnya; font di uji `pdf-fallback`, `convert`, `protect`; `public/tentang/`.
4. **Q, uji**: dump-layout 3 naskah × 2 mode (`d4d090e1 432005f9 f3626358 7596b816 2df73eb6 9a5e4814`), `katapdf.cjs` small/mid/big, `wk/b.cjs layout`, `pdffonts` semua tertanam, impor balik PDF buatan sendiri (`t14`), potret HP/iPad/laptop terang dan gelap, ukur buka app (`kerja.cjs`), lalu live + `live.sh`.
5. **AE layar terbagi dua**: hanya iPad dan laptop. Rancangan awal (belum ditulis): panel kanan yang lebarnya bisa ditarik, isinya dipilih: bagian lain naskah (hanya baca, ikut berubah saat diketik), catatan/dokumen, Cards, atau tokoh; pilihan dan lebar diingat per perangkat; jangan membuat editor ProseMirror kedua untuk naskah yang sama (dua editor = risiko tulisan bentrok). Ukur ketikan sebelum/sesudah (`key4.cjs`).
6. **AF mind map**: layar penuh baru (daftarkan di `screens()`/`closeScreens()` di `src/main.ts`, rel, dan `FIELDS` di `src/project.ts`); kartu bebas + garis, geser dan cubit, warna, jadikan beat atau scene; bisa dipakai di HP; data hanya di `.kinotura`; dengan Urungkan. Uji seperti `t3`/`t9`, tambah ke `monyet`, `seg`, `belah`, `en`.
7. Sesudah semuanya: perbarui `TUGAS`, `PROGRESS`, README, lalu **laporan akhir ke pemilik yang BELUM pernah terkirim** (lihat di bawah) dengan blok GPT/Gemini lengkap sejak `d55883c`.

### Penanda event lama (diganti di poin 22)
- Baris .jsonl 9567, id `d1300d23-02b3-4f2c-8993-2fe10b10e71a`, 2027-01-02T01:19:25.795Z (assistant). Sesudah compact, baca mulai baris sesudahnya. Baris-baris terakhir sesudah ini hanya commit, push, salinan, dan laporan penyimpanan.

### Jawaban dialog pilihan (2 Jan 2027, 01.17 UTC; dialog dibuka 1 Jan 21.50 UTC)
- "Font naskah Kinotura mau yang mana?" → **"A. Tinta (Recommended)"**
- "Alamat Kinotura mau di mana?" → **"Tetap yang gratis dulu"**
- "Fitur WriterDuet yang belum ada di Kinotura: mau ditambahkan yang mana?" → **"Layar terbagi dua,Mind map,tolong dibuat semenarik mungkin, rapi, nyaman ya"**
- Tidak dipilih: elemen dan margin buatan sendiri. Uji Bechdel tidak ikut ditawarkan di dialog itu, jadi belum ada jawabannya.

### Keputusan + alasan (97–102 di `KEPUTUSAN.md`)
- 97 naskah yang belum tersimpan dititipkan ke localStorage saat halaman ditinggalkan · 98 ScriptNote .fdx dibaca jadi komentar · 99 rilis hanya lewat workflow tangan · 100 font A. Tinta · 101 alamat tetap · 102 layar terbagi dua dan mind map. 97–99 default Claude, belum ditinjau pemilik; 100–102 dari pemilik.
- Nama keluarga font sementara "Kinotura Tinta" (default Claude). Berkas hak cipta Courier Prime tidak menyebut nama yang dilindungi, tetapi nama turunannya tetap dibuat berbeda.

### File yang diubah sejak `feb57d3` dan tes yang wajib diulang bila disentuh lagi
| Bagian | File | Tes |
| --- | --- | --- |
| Kata terakhir, kunci database | `src/lastwords.ts`, `src/storage/db.ts` (`write()`, `letGo()`), `src/main.ts` (`note`, `leaving`, `start`) | `lastwords.test`, `loss`, `loss2`, `upg.cjs`, `wk/loss.cjs`, `wk/acak.cjs webkit / chromium / disk` (minimal 20 kali masing-masing) |
| Bahasa Inggris | `tools/i18n.mjs`, `src/i18n/en.json`, `index.html`, `vite.config.ts` | `i18n.test`, `en.cjs`, `enpdf.cjs`, `seg.cjs` |
| ScriptNote, komentar sesudah digabung | `src/fdx/fdx.ts` (`readNotes`), `src/model/anchor.ts` (`astray`), `src/main.ts` (`strays`) | `scriptnote.test`, `catatan.cjs`, `t2`, `t4`, `anchor` |
| Tampilan | `src/style.css`, `src/features.css`, `src/comments.ts` | `seg.cjs`, `kepala.cjs`, `belah.cjs`, `dlg.cjs`, `tb.cjs`, `hidden.cjs` |
| PDF jadwal dan call sheet | `src/pdf/sheets.ts` | `sheets.test`, `t15`, `enpdf.cjs` |
| Aplikasi Android/Windows | `src/native.ts`, `android/`, `windows/`, `tools/test-*.mjs`, `.github/workflows/aplikasi.yml`, `rilis.yml` | `ci.sh <commit>`; `rilis.yml` belum pernah dijalankan |
| Uji angka acak | `tests/protect.test.ts` | – |
| Belum dipakai aplikasi | `tools/tinta.py` | langkah 2–4 di atas |

### Hasil tes terakhir
- `dbb8e48` (kode aplikasi terakhir, 1 Jan 21.38 UTC): **482/482 tes** (50 file), typecheck bersih, build berhasil; e2e, loss, loss2, tb, storye2e, hidden, anchor, t1–t17, dlg, en, seg, kepala, `wk/b.cjs screens`, monyet benih 77: lolos. axe: 1 sisa lama (`main.desk`, salah tangkap).
- Sesudahnya hanya dokumen, `rilis.yml`, dan `tools/tinta.py`; tes tidak diulang.
- CI aplikasi `0d69d80`: Android dan Windows lolos semua. `live.sh`: situs = `752e3b3`.

### Error + solusi, cara yang gagal (tambahan poin 20)
- `tools/tinta.py`: `UnsupportedVerbError: CONIC` → `convertConicsToQuads()` sesudah `stroke()` (belum diterapkan).
- Menyimpan GitHub Secrets lewat `gh api`: 403 dari proxy, jadi pemilik yang menempel.
- `live.sh` dulu memeriksa HEAD; kini `origin/main`, batas tunggu lewat `TRIES`.
- Uji acak yang membuka alamat versi lama dulu tampak seperti "database hilang": selalu setel `URL` sebelum `require('./lib.cjs')`.
- Menghitung `scrollWidth > clientWidth` meloloskan label yang terpotong kurang dari 1 px → ukur dengan `Range`.
- Ada satu perintah Bash yang macet (rantai `grep | rev | cut | rev`); diganti skrip Python.

### Laporan akhir yang belum pernah dikirim ke pemilik (wajib di laporan berikutnya)
1. Versi live sampai 1 Jan 2027 21.24 UTC bisa menghilangkan kata yang diketik kurang dari sedetik sebelum halaman ditutup atau dimuat ulang (16 dari 24 kali di uji), dan di mesin Safari app bisa terbuka kosong. Sudah diperbaiki (0 dari 123). Klaim "aman 5/5" dulu terlalu luas.
2. Empat deploy gagal diam-diam (1 Jan 16.45–17.14 UTC) sementara Claude menyebutnya live.
3. PDF bersandi sempat salah 6%, tertangkap sebelum sampai ke situs.
4. Yang baru sejak laporan terakhir (`d55883c`): tugas 6, Y, 9, A, D, E, R, T, AA, B, L, 11, 10/H/I, U, 12b, P, O, 13. Sebagian ditulis di chat, tetapi blok GPT/Gemini lengkapnya belum pernah dikirim.

### Yang sudah dikirim ke pemilik di chat (1 Jan, 21.49 UTC)
- "Pilihan font Kinotura.png", "Panduan Kinotura.pdf", "Uji Final Draft - Kinotura.fdx" (karangan), dan "Kunci APK Kinotura (RAHASIA).txt". Yang terakhir hanya ada di chat dan di `$S/kunci/`; **tidak disalin ke repo mana pun**. Kalau folder sementara hilang, satu-satunya salinan ada pada pemilik.

### Belum terbukti
- Perangkat asli; WebKit yang diuji versi Linux, bukan iPad; `maximum-scale=1` mencegah zoom otomatis di iPad.
- File asli Final Draft 13, WriterDuet (regresi 446/446 dan 538/538), Celtx, Fade In, Highland; Google Drive sungguhan; PDF bersandi di Acrobat/Pratinjau; pembaca asli aksara Arab, Devanagari, Thai; mutu bahasa Inggris dibaca orang lain; `rilis.yml`.

### Menunggu pemilik
- Ada masalah waktu menulis? (selalu duluan) · garis merah ejaan di nama tokoh di iPad · seret kartu dengan tulisan Terbesar.
- Client ID Google · trial Final Draft · tempel dua Secrets lalu bilang "kuncinya sudah" · bilang "siap" untuk menerbitkan APK/.exe · unggah ulang dua file WriterDuet · jawaban GPT/Gemini · uji Bechdel mau atau tidak.

### Live dan belum
- **Live**: `main` = situs = `752e3b3`, termasuk bahasa Inggris, halaman perkenalan, dan perbaikan kata terakhir. **Belum live**: hanya `tools/tinta.py` dan dokumen di branch kerja. Google Drive live tetapi tersembunyi. APK/.exe belum diterbitkan.

### Pencocokan permintaan
- Pesan no. 1–18 dan semua jawaban dialog dicocokkan dengan `TUGAS.md`. Baru masuk: AE, AF. Tidak ada permintaan lain yang belum tercatat. Masih berlaku dari pesan 15 dan 17: sesudah pemulihan, kerjakan terus sampai selesai tanpa menunggu "gas".

### Proses latar dan salinan
- Tidak ada tes, server, browser, atau CI yang ditinggalkan berjalan. WebKitGTK dipasang lewat apt di container ini (`webkit2gtk-driver`), jadi harus dipasang lagi kalau container diganti.
- Repo pribadi `sesi/2027-01-01-kinotura/`: `alat/wk/` (WebKit), `alat/pw/` (termasuk `monyet`, `katapdf`, `belah`, `seg`, `kepala`, `kolom`, `kb`, `enpdf`, `catatan`), `alat/font/`, `alat/panduan/`, `alat/lain/`, `hasil/Panduan Kinotura.pdf`, `hasil/pilihan-font.jpg`, `hasil/log-compact9/`, `hasil/rekaman-teks.txt.gz`, `transkrip.md`.

### Daftar tugas lengkap (salinan `docs/TUGAS.md`, 2 Jan 2027)
| # | Tugas | Status |
| --- | --- | --- |
| 0 | Masalah dari pemakaian nyata pemilik (selalu duluan) | 🔒 belum ada laporan baru |
| 0b | Temuan review GPT dan Gemini (pesan no. 13): simpanan, jangkar komentar, id ganda, hitungan kata, bandingkan versi, gabung komentar, seret kartu di Safari lama | ✅ (rincian `PROGRESS.md` poin 16) |
| 1 | Alat menulis di tengah (THE END) | ✅ |
| 2 | File proyek .kinotura + pengingat cadangan | ✅ |
| 3 | Ganti nama tokoh | ✅ |
| 4 | Beat Board, tampilannya bisa diatur; jalur outline (Outline Editor) di atas naskah | ✅ |
| 5 | Tokoh (profil + catatan, perkiraan screen time, siapa sering bareng siapa, jejak kemunculan per halaman, suara per tokoh), tempo, setup/payoff, inklusivitas, sunting judul scene dan outline langsung di navigator; Navigator: filter, pilih kolom, CSV | ✅ Tokoh, tempo, setup/payoff; ✅ suara per tokoh, tabel scene |
| 6 | Structure lines (Acts, Sequences, Scenes + penggaris; bisa ikut dicetak ke PDF), header/footer di editor (termasuk yang dibawa file .fdx: sekarang hanya disimpan, belum dipakai) | ✅ (bentuk header .fdx menunggu file Final Draft asli) |
| 7 | Komentar di naskah, warna per peran | ✅ (ScriptNote .fdx menunggu bukti format; ScriptNote dari .fdx dibaca jadi komentar; komentar Kinotura belum ditulis ke .fdx) |
| 8 | Folder **dan proyek** berisi beberapa naskah, bandingkan versi, target/statistik/sprint | ✅ |
| 9 | Produksi naskah: 12A, omit, (CONTINUED) di atas dan bawah halaman, warna halaman revisi, dialog alternatif. Rancangan dulu: nomor halaman = `{dasar, akhiran}`, batas halaman terkunci terpisah dari pagination biasa (Gemini) | ✅ |
| 10 | Breakdown, stripboard, DOOD, call sheet (rincian: H, I, J); peta lokasi (jumlah scene, INT/EXT, siang/malam per lokasi); ekspor CSV, PDF dan kalender .ics | ✅ |
| 11 | Impor/ekspor lebih luas (.docx, .txt, .rtf, .html, Celtx, PDF dengan tahap tinjau, Highland, Fade In/OSF), opsi per jenis file | ✅ |
| 12 | Cek konsistensi (termasuk lokasi/waktu), kamus nama, tips, aksesibilitas | ✅ |
| 12b | Bahasa EN/ID di seluruh app, tepat sebelum 13 (keputusan 37) | ✅ |
| A | Kunci halaman + halaman A/B | ✅ |
| B | PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya) | ✅ |
| C | Bookmark di naskah | ✅ |
| D | Cast list sitkom | ✅ |
| E | Format AV dua kolom (iklan) | ✅ |
| F | Highlight per tokoh untuk latihan baca | ✅ |
| G | Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app | ✅ |
| H | Rincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi) | ✅ |
| I | Isi call sheet: jam panggil umum + per pemain + per departemen; lokasi + parkir + rumah sakit terdekat; cuaca + matahari terbit/terbenam (boleh manual); scene hari itu + panjang halaman + pemain; kontak kru; catatan khusus; jadwal besok. Jadi PDF dan dibagikan dari HP | ✅ |
| J | Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan | ❌ tidak bisa dibuktikan (format tertutup) |
| K | Halaman judul: draf/tanggal sebaris dengan kontak | ✅ PDF; .fdx tetap bertumpuk sampai terbukti di Final Draft |
| L | PDF: aksara Arab, Thai, Devanagari | ✅ |
| M | Sync Google Drive: siapkan kodenya, lalu pandu pemilik membuat akunnya | ✅ kode; 🔒 menunggu Client ID dari pemilik |
| N | File uji + panduan trial Final Draft 30 hari. Isi yang diminta GPT/Gemini: ScriptNote (Action, Dialogue, rentang kata, dua di satu paragraf, tanpa jangkar), baris judul dua sisi dengan tab, rata tengah, token coret, dialog berdampingan tak sama panjang, potong di luar kalimat, Summary/Color/Outline, 12A, omit, (CONTINUED), satu revisi; selalu .fdx + PDF | ✅ file uji + panduan; 🔒 pemilik memakai trial |
| O | APK Android dan .exe Windows | ✅ Android dan Windows lolos semua uji CI, workflow rilis siap; 🔒 kunci ditempel pemilik, lalu rilis bila dia bilang siap |
| P | Halaman perkenalan + pilihan domain (jangan beli apa pun) | ✅ halaman `/tentang/` live; alamat tetap github.io (pemilik, 2 Jan 2027) |
| R | Track Changes: lihat, terima, tolak perubahan | ✅ |
| S | Cek kesalahan format naskah (Format Assistant) | ✅ (di Cek kesehatan naskah) |
| T | PDF berwarna sesuai tema | ✅ |
| U | Penanda "terakhir diekspor" + peringatan versi basi antar perangkat | ✅ |
| V | Riset fitur WriterDuet sampai tuntas, lalu cocokkan lagi ke daftar ini | ✅ `RISET-WRITERDUET.md` (105 artikel resmi). Menunggu jawaban pemilik: mind map, layar terbagi dua, elemen buatan sendiri, margin per elemen, uji Bechdel |
| AA | Sides: ekspor scene atau halaman pilihan, atau semua scene satu tokoh; komentar ikut di PDF bila dicentang | ✅ |
| AB | Laci potongan: simpan teks yang dibuang, ambil lagi kapan saja | ✅ |
| AC | Pendekkan naskah: cari kata menggantung yang menambah satu baris atau halaman | ✅ |
| AD | Versi bernama di Riwayat; riwayat satu baris | ✅ |
| AE | Layar terbagi dua: naskah di satu sisi, catatan atau bagian lain naskah di sisi lain (iPad dan laptop) | ⬜ dipilih pemilik 2 Jan 2027 |
| AF | Mind map: kartu ide bebas yang dihubungkan garis | ⬜ dipilih pemilik 2 Jan 2027 |
| W | Kolaborasi realtime (mengetik bareng di saat yang sama; BUKAN sync Google Drive, itu M) | ⏸ ditunda (pemilik setuju, 1 Jan 2027). Gantinya: bergantian kirim file `.kinotura` + komentar (7) + bandingkan versi (8). Bila pemilik butuh, cek dulu batas layanan server gratis |
| X | Uji di HP/iPad/laptop asli, lalu pemilik menulis satu naskah utuh tanpa hambatan (syarat v1) | 🔒 baru |
| Y | Kronologi cerita: tandai hari/flashback per scene, tunjukkan urutan waktu cerita dan yang tidak nyambung; dipakai juga oleh jadwal syuting | ✅ |
| 13 | Pengecekan akhir seluruh Kinotura dengan cara uji berbeda + laporan + pesan GPT/Gemini lengkap. Ikut dicek (dari review GPT/Gemini 1 Jan 2027): kolom isian di bawah 16 px saat tulisan aplikasi Kecil bisa memicu zoom otomatis di iPad; Split View/Stage Manager dan rotasi dengan panel terbuka; tinggi kolom (`field-sizing`) dan gambar tertunda (`content-visibility`) di Safari iPad; kelambatan p95/p99, bukan hanya median; HP mode gelap untuk fitur sesudah `738ccd6`; README diperbarui (masih v0.9). Tambahan 1 Jan 2027 malam: semua layar dalam bahasa Inggris; apa pun yang memakai angka acak diuji ratusan kali (pelajaran PDF bersandi); tiap deploy dibuktikan dengan `live.sh`; PDF bersandi dicoba di Acrobat dan Pratinjau Apple; sisa kecil tugas 7 (jumlah komentar yang perlu dilihat sesudah menggabung file); **cek ulang kerjaan yang terpotong compact** (pesan no. 17: Story Map, tugas 1–5, B, L); contoh .fdx berisi note di paket `afterwriting` untuk ScriptNote | ✅ selain yang butuh perangkat/file pemilik (`PROGRESS.md` poin 20) |
| Q | Setelah 13: font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih pilihan bentuk dulu | 🟡 pemilik memilih **A. Tinta** (2 Jan 2027); alat `tools/tinta.py` belum jalan, belum dipasang (`PROGRESS.md` poin 21) |

## 22. Pemulihan sesudah compact ke-9 (2 Jan 2027, mulai 01.23 UTC)
**Posisi: Q, AE, AF selesai dan live (`e5ed5a1`). Semua tugas yang bisa dikerjakan tanpa pemilik selesai. Laporan akhir + blok GPT/Gemini dikirim sesudah catatan ini. Berikutnya hanya yang menunggu pemilik (poin 21 "Menunggu pemilik").**

### Penanda event lama (diganti di poin 23)
- Baris .jsonl 10607, id `ad09f140-57fe-4d14-9fa7-c6fedac5ffc7`, 2027-01-02T02:17:43.959Z. Id pesan pemilik terakhir: `7124313f-7e5b-89b0-b9e2-538d781ffdc9` (baris 9630, 01.23.27 UTC). Sesudah compact, baca mulai baris 10608.

### Pesan pemilik no. 19 (baris 9630)
Sama persis dengan pesan no. 17, termasuk kalimat "Sempat ada beberapa compact tadi di tengah\" pekerjaan, jadi make sure cek ulang pekerjaan." dan "Tolong lanjut kerjain semuanya dulu, …" (dicocokkan dengan skrip, 2.869 huruf). Tidak ada dialog pilihan, permintaan, file, atau jawaban GPT/Gemini baru. Di antara pesan 18 dan 19 pemilik hanya menjalankan `/compact` (01.22.31).

### Yang dibaca
- Penuh: `PROGRESS` (kecuali pesan no. 16 dan salinan tabel tugas lama yang berulang), `TUGAS`, `KEPUTUSAN`, `ROADMAP`, `SESI-LANJUTAN`, `RISET-WRITERDUET`, `CATATAN-KESEL`, dua `CLAUDE.md`, dua memori repo ini dan empat memori making-something, enam tugas yang belum selesai lewat TaskGet (sisanya judul dan status).
- `.jsonl` baris 9536 sampai 9739: semua pesan dan perintah, hasil alat hanya awalnya. `list_events`: 100 event terbaru, penanda lama ada di dalamnya; 83 ada di rekaman lokal, 17 sisanya status teknis (batas pemakaian, kemajuan alat). Halaman lebih lama tidak diambil.
- Tidak dibaca ulang: `RISET-STRUKTUR-PRODUKSI.md` (tugasnya sudah selesai).

### Kondisi (01.24 UTC)
- Dua repo bersih dan sama dengan server (`87b2f27`, `7ee3622`), tanpa stash, file tertinggal, atau proses latar. Folder sementara masih ada.
- 482/482 tes (50 file), typecheck bersih, build berhasil. `main` = live = `752e3b3`, dibuktikan `live.sh`.

### Yang berbeda antara catatan dan file
- `ROADMAP.md` masih menulis font dan domain menunggu pilihan pemilik, dan belum memuat layar terbagi dua dan mind map. Dibetulkan.
- Compact ke-9 terjadi saat kerjaan memang sudah berhenti dan tersimpan, jadi tidak ada kerjaan yang terpotong. Pemadatan di tengah kerja yang dulu sudah dicek ulang di tugas 13 (poin 20).

### Kerjaan sesudah pemulihan
#### Q: font naskah "Kinotura Tinta"
- `tools/tinta.py` (perbaikan CONIC) membuat 8 `.woff2` + 5 `.woff`, `src/fonts/tinta.css`, `OFL.txt`, dan dua berkas untuk `/tentang/`. Dipakai di layar, PDF, huruf Latin Extended di PDF, dan halaman perkenalan. Berkasnya lebih kecil daripada Courier Prime (13–16 KB per gaya, dulu 18–22).
- Bukti: 1.692 huruf dibanding satu per satu dengan Courier Prime: lebar sama, jumlah bentuk tertutup sama (tidak ada lubang huruf yang tertutup), daftar huruf sama (`font/cek.py`). dump-layout 3 naskah × 2 mode identik; PDF kata demi kata sampai 21.550 kata; WebKit 3.060 paragraf dan 157 halaman sama; 482 tes.
- Jebakan yang dicegah: daftar font PDF disimpan di perangkat ("cache first"), jadi sesudah pembaruan app akan tetap memakai daftar lama dan huruf seperti ł jadi "?". Kini alamatnya berversi (`index.json?v=2`; **naikkan bila daftar berubah**) dan berkas lama tetap disediakan. Dibuktikan `fontup.cjs`: versi live → menunggu pembaruan → diperbarui → tanpa internet.
- Live: `922944c`, dibuktikan `live.sh`.
#### AE: layar terbagi dua
- `src/split.ts`, tombol di samping Ekspor, menu ⋯, dan Ctrl/⌘+Alt+S; iPad dan laptop saja. Layar mendatar: kiri dan kanan; layar tegak: atas dan bawah. Garis tengah bisa ditarik, dengan keyboard, dan diketuk dua kali untuk kembali. Pilihan dan ukurannya diingat per perangkat.
- Empat isi: **Naskah** (bagian lain naskah ini, hanya baca dan ikut berubah saat diketik, atau naskah lain di perangkat; lompat antar scene; ketuk baris → Tulis di sini / Salin), **Catatan** (semua dokumen proyek; dokumen yang sama boleh terbuka di dua sisi), **Cards** (scene di kursor ditandai, ringkasan bisa diubah), **Tokoh** (mengikuti tokoh di kursor: tujuan, kebutuhan, catatan, dan dialognya di sekitar kursor).
- Keputusan: tidak ada editor kedua. Sisi kedua memakai dokumen ProseMirror yang sama dan hanya menggambar paragraf yang berubah. Panel kiri disingkirkan sementara di layar di bawah 1.500 px dan kembali saat ditutup (pilihannya tidak diubah).
- Ikut diperbaiki: naskah bergeser beberapa halaman tiap panel dibuka atau ditutup karena ukurannya menyesuaikan; sekarang teks yang sama tetap di layar (`zoom.ts`, `apply(true)`). Catatan yang diketik lalu ditinggal kini langsung disimpan (blur), nilainya dikunci saat diketik.
- Bukti: 484 tes; `t18.cjs` 48 cek di laptop, iPad 11" dua arah, iPad 13" (terang dan gelap), HP (memang tidak ada); `wk/split.cjs` di WebKit; `spkb.cjs` dengan keyboard layar tiruan; `belah` 252 keadaan; `monyet` 3 × 180 langkah; `seg`, `en`, axe. Mengetik (iPad, 120 halaman, CPU 4×): lama 36,8 ms, tertutup 38,0, terbuka 31–40 ms (`key6.cjs`).
- Jebakan uji: `[data-x]` dan `.script p` kini bisa berarti sisi kedua; pakai `.ProseMirror p.el`.
- Live: `0a70d54`, dibuktikan `live.sh`.
#### AF: mind map
- `src/model/mind.ts` (hitungan murni), `src/mind.ts` (layar), tombol "Mind Map" di rel, juga tab di layar terbagi dua. Data `Script.mind` hanya di `.kinotura`, tidak pernah di .fdx/Fountain/PDF (dites). Memulihkan versi lama tidak membuang peta (seperti laci).
- Yang bisa: kartu bebas (Judul, Ide, Kecil; 8 warna), empat titik di kartu terpilih (ketuk = cabang, tarik = kartu baru atau hubungkan), tulisan di garis, pilih cabang atau beberapa kartu, Rapikan (pohon dua sisi; satu sisi di HP; lingkaran untuk jaring hubungan), cubit/scroll/geser, Urungkan sendiri (terpisah dari naskah), keyboard penuh (Tab, Enter, F2, panah, Ctrl+A/D/Z), jadikan beat atau scene (kartunya tetap terhubung), ambil dari naskah (hubungan tokoh dari scene bersama, peta cerita, bedah premis), simpan gambar PNG.
- Cacat yang ketemu saat diuji: kata terpilih ikut terhapus saat kartu dibuka dengan ketuk dua kali; titik cabang terlalu dekat ke kartu di HP; tanda kecil di kartu menangkap ketukan saat peta kecil; Rapikan mengusutkan peta hubungan; garis melingkari kartunya sendiri. Semuanya sudah dibetulkan.
- Bukti: 493 tes (`mind.test`: 300 peta acak tanpa kartu bertumpuk, dan uji ini gagal kalau jaraknya dirusak); `t19.cjs` 37–45 cek di HP, iPad 11" dua arah, iPad 13", laptop, terang dan gelap; `wk/mind.cjs` di WebKit; `spmind.cjs`; `monyet` 4 × 170; `belah`, `seg`, `en`, axe. 300 kartu di HP (CPU 4×): buka 206 ms, geser 16,5 ms per frame. Mengetik naskah 32,5 (sebelumnya) dan 30,1 ms; membuka 180 dan 182 ms.
- Halaman perkenalan: potret baru dengan font Tinta, gambar mind map.
- Belum terbukti: keyboard iPad saat menulis di kartu, cubit dan seret di iPad/HP asli.

### Penutup (2 Jan 2027)
- Live: `main` = situs = `e5ed5a1` (`live.sh`). CI aplikasi Android dan Windows `813dbfa`: lolos semua (sesudahnya hanya letak titik cabang yang berubah).
- Cek akhir di build final: 493 tes, e2e, loss, loss2, tb, storye2e, t2–t19, anchor, hidden, dlg, belah, seg, en, monyet, axe (1 sisa lama), WebKit (acak 24 kali: 0 hilang; split; mind), `upg` dan `fontup` dari versi live lama, hash dump-layout sama. t18 (iPad) dan t19 (HP) juga dijalankan di situs live.
- Yang TIDAK diulang sesudah perubahan terakhir: t4–t17 (dijalankan di `813dbfa`).
- Menunggu pemilik: masalah waktu menulis; coba font, layar terbagi, dan mind map di iPad/HP asli; Client ID Google; trial Final Draft; dua Secrets + "siap"; unggah ulang dua file WriterDuet; jawaban GPT/Gemini; uji Bechdel mau atau tidak.
- Tidak ada server, browser, atau tes yang ditinggalkan berjalan.

### Pesan pemilik no. 20 (2 Jan 2027, sesudah laporan penutup)
   > gw diminta app logo buat branding sblm bisa publish app di audience

- Pemilik sedang membuat Client ID Google (tugas M) dan tertahan di Audience > Publish app.
- Temuan: panduan yang dikirim kurang. Tombol Publish sekarang meminta home page dan privacy policy (lalu authorized domain). Halaman Google menyebut tautan itu wajib untuk aplikasi eksternal yang production; dua pengguna di forum Google dan satu di forum rclone melaporkan tombolnya terbuka sesudah mengisinya. Logo tidak disebut wajib di mana pun, dan mengunggahnya memicu verifikasi. github.io sebagai alamat: satu laporan berhasil, satu gagal di langkah verifikasi (UNVERIFIED untuk kita).
- Dibuat: `public/tentang/privasi.html` (Indonesia dan Inggris, tanpa nama atau email pemilik; kontak lewat GitHub Issues), ditautkan dari `/tentang/`. Ditaruh di bawah `/tentang/` supaya service worker lama tidak membuka aplikasi di alamat itu.
- Isian Branding: home page `https://tendorethane-code.github.io/kinotura/tentang/`, privacy policy `https://tendorethane-code.github.io/kinotura/tentang/privasi.html`, authorized domain `tendorethane-code.github.io`, logo dikosongkan.

### M: Client ID dari pemilik, Google Drive dinyalakan (2 Jan 2027)
- Pemilik mengirim Client ID (bukan rahasia; dipasang di `src/config.ts`). Dicek ke jendela Google sungguhan: ID dikenali dan asal `https://tendorethane-code.github.io` diterima (ID palsu sebagai pembanding: `invalid_client`). Jawaban CORS Google untuk semua jenis permintaan yang dipakai: boleh.
- Diubah: skrip Google kini baru dimuat sesudah "Hubungkan" ditekan (dulu sejak Naskah saya dibuka, tidak cocok dengan kebijakan privasi). Urutannya: Hubungkan → penjelasan → Lanjut ke Google / Batal.
- Uji: `t17.cjs` (tiruan server) di laptop, HP, iPad 11", iPad 13"; `t16`, `dlg`, `en`, e2e, loss.
- **Belum terbukti, butuh akun pemilik**: masuk sungguhan, Drive API sudah Enable atau belum, status In production atau Testing, unggah dan baca file sungguhan, pop-up di iPad.

## 23. Persiapan compact ke-10 (2 Jan 2027, mulai 03.01 UTC)
**Posisi: berhenti atas permintaan pemilik. Tidak ada kerjaan setengah jalan. Font Tinta, layar terbagi dua, Mind Map, kebijakan privasi, dan Google Drive (Client ID terpasang) selesai dan live. `main` = situs = `6bf02e5`. Kode app tidak diubah sesudah pesan no. 22. Yang tersisa hanya yang menunggu pemilik.**

### Pesan pemilik sejak poin 22, kutipan persis
- No. 20 (baris 10636, id `47b197c0-c545-8d3d-a3c9-503919e4f2d0`, 02.37.43 UTC): "gw diminta app logo buat branding sblm bisa publish app di audience"
- No. 21 (baris 10736, id `cd02cedf-88af-4693-b98a-427eb52ed31a`, 02.46.40 UTC): hanya Client ID Google-nya (isinya ada di `src/config.ts`; memang tampil umum di situs, bukan rahasia).
- No. 22 (baris 10827, id `563f1505-5507-4839-9ee6-bc265156953a`, 03.01.20 UTC):
   > Tahan dulu, gw mau compact. Jangan mulai kerjaan baru. Selesaikan perintah yang sedang jalan, lalu simpan semuanya. Push cuma ke branch kerja, jangan ke main. Jangan ubah isi kode app.
   >
   > Aturan privasi: repo kinotura publik. Naskah gw (.fdx, PDF), kunci APK, token, dan data pribadi jangan pernah di-commit, catat lokasinya saja. Naskah contoh buatan buat tes boleh. Waktu mengutip pesan gw di PROGRESS.md, ganti data pribadi dan isi cerita gw dengan [disensor].
   >
   > 1. AMANKAN DULU: cek git status, git diff, git diff --staged, stash, dan file yang belum di-track di kedua repo. Periksa isi tiap file yang belum di-commit. Kode dan dokumen: commit apa adanya sebagai WIP, lalu push.
   > 2. Catat intinya ke docs/PROGRESS.md: pesan gw yang belum tercatat (kutip persis), status tiap tugas, posisi terakhir, dan langkah berikutnya persis + perintahnya. Langsung commit + push.
   > 3. Baru lengkapi sisanya di PROGRESS.md:
   >    - jawaban gw di dialog pilihan
   >    - keputusan + alasan
   >    - file yang diubah dan tes yang wajib diulang
   >    - hasil tes terakhir + di commit mana
   >    - error + solusi, cara yang gagal
   >    - yang belum kebukti dan yang butuh gw
   >    - apa yang sudah live dan yang belum
   >    - "EVENT TERAKHIR TERCATAT" (ID + jam + nomor baris .jsonl), ganti penanda yang lama
   > 4. Cocokkan semua permintaan gw dengan daftar tugas. Yang belum masuk, tambahkan. Salin daftar tugas lengkap ke PROGRESS.md.
   > 5. Tes yang masih jalan: tunggu kalau sebentar. Kalau lama, catat perintah + lokasi hasilnya. Catat juga proses background yang masih jalan.
   > 6. Salin skrip, log, dan hasil penting dari folder sementara + rekaman teks sesi ke repo private (tanpa email dan data pribadi).
   > 7. Commit, push, cocokkan dengan server di kedua repo, lalu baca ulang PROGRESS.md dari server buat mastiin nggak ada yang kurang.
   >
   > Baru bilang "aman" kalau semua sudah terbukti. Sebutkan juga apa yang nggak tersimpan. Habis itu berhenti, tunggu gw compact.

### Status tugas (ringkas)
- **Selesai dan live**: 0b, 1–13, 12b, A–I, K, L, P, Q, R–V, Y, AA–AF.
- **Jalan, tinggal dicoba pemilik**: **M** (Google Drive menyala; login sungguhan belum pernah dicoba).
- **Menunggu pemilik**: N (trial Final Draft), O (dua Secrets + kata "siap"), X (perangkat asli), 0 (masalah waktu menulis). **Ditunda**: W, keadaan tokoh per scene. **Tidak dibuat**: J.

### Langkah berikutnya (persis), sesudah pemilik mengirim prompt pemulihan atau bilang lanjut
1. `cd /home/user/kinotura && git status -sb && npm ci && npx tsc --noEmit && npx vitest run` (harapan 493/493; butuh poppler, pandoc, `pypdf`).
2. Tanya hasil mencoba Google Drive di laptop dan iPad, dan status Audience ("In production" atau "Testing"). Kalau gagal: pesan 403 berarti Drive API belum Enable; "akses diblokir" berarti masih Testing; pop-up diblokir di iPad berarti `signIn()` di `src/drive.ts` perlu dilihat lagi. Uji: `t17.cjs` (tiruan server), `drivelive.cjs` dan `gid.cjs <client id>` (jendela Google sungguhan, tanpa login).
3. Masalah waktu menulis selalu didahulukan. Lalu file WriterDuet (446/446, 538/538), jawaban GPT/Gemini, uji Bechdel bila pemilik mau.
4. Kalau pemilik bilang kunci sudah ditempel dan "siap": jalankan workflow `rilis.yml` dengan tangan (belum pernah dijalankan).

### Penanda event lama (diganti di poin 24)
- Baris .jsonl 10864, id `02b2a07f-e78e-4456-ab0c-c70814ec85e7`, 2027-01-02T03:02:50.590Z (assistant). Sesudah compact, baca mulai baris 10865. Baris-baris terakhir sesudah ini hanya commit, push, salinan, dan laporan penyimpanan.

### Jawaban dialog pilihan
- Tidak ada dialog pilihan baru sejak poin 21 (font A. Tinta, alamat tetap gratis, layar terbagi dua dan mind map).

### Keputusan + alasan (103–106 di `KEPUTUSAN.md`, default Claude, belum ditinjau pemilik)
- 103 sisi kedua layar terbagi tidak pernah jadi editor kedua · 104 satu peta per naskah, Urungkan sendiri, hanya di `.kinotura` · 105 kebijakan privasi tanpa data pemilik, logo tidak diunggah ke Google · 106 skrip Google hanya dimuat atas permintaan.

### File yang diubah sejak `752e3b3` dan tes yang wajib diulang bila disentuh lagi
| Bagian | File | Tes |
| --- | --- | --- |
| Font Tinta | `tools/tinta.py`, `src/fonts/`, `tools/fallback-fonts.mjs`, `src/pdf/fallback.ts` (`index.json?v=2`, naikkan bila daftar berubah), `vite.config.ts` | `pdf-fallback`, `convert`, `protect.test`, dump-layout 3 naskah × 2 mode (`d4d090e1 f3626358 2df73eb6 432005f9 7596b816 9a5e4814`), `katapdf`, `fontup`, `font/cek.py`, `wk/b.cjs layout` |
| Layar terbagi dua | `src/split.ts`, `src/workspace.ts` (`docs`, `bind`, `tuck`), `src/editor/zoom.ts` (`apply(true)`), `src/model/people.ts` (`withPerson`) | `split.test`, `t18`, `spkb`, `belah`, `key6`, `wk/split.cjs` |
| Mind Map | `src/model/mind.ts`, `src/mind.ts`, `src/project.ts`, `src/model/types.ts` | `mind.test`, `project.test`, `t19`, `spmind`, `mmswitch`, `mmbig`, `wk/mind.cjs` |
| Google Drive | `src/config.ts`, `src/drivesync.ts` | `t16`, `t17`, `gid.cjs`, `drivelive.cjs` |
| Halaman luar aplikasi | `public/tentang/` (`index.html`, `privasi.html`, potret) | `ttg.cjs`, `priv.cjs`; halaman baru taruh di bawah `/tentang/` supaya service worker tidak membuka aplikasi |
| Teks | `src/i18n/en.json` (tambah lewat `alat/lain/addi18n.py`) | `i18n.test`, `en.cjs`, `seg.cjs` |

### Hasil tes terakhir
- `6bf02e5` (kode app terakhir): **493/493 tes** (52 file), typecheck bersih. `t17` di laptop, HP, iPad 11", iPad 13": lolos. `t16`, `dlg` (HP, laptop), `en` (HP), e2e, loss, t5: lolos tepat sebelum perubahan warna satu tombol.
- `e5ed5a1`: t19 (HP, laptop, iPad 11" tegak), monyet. `813dbfa`: t2–t18, anchor, hidden, loss2, tb, storye2e, WebKit (acak 24 kali: 0 hilang), `upg`, CI Android dan Windows lolos semua.
- Situs live `6bf02e5`: dibuktikan `live.sh`; `drivelive.cjs`: 0 permintaan ke Google sebelum ditekan, lalu halaman login Google terbuka.
- Tidak diulang sesudah `6bf02e5`: regresi lain dan CI aplikasi (perubahannya hanya kartu Google Drive dan halaman `/tentang/`).

### Error + solusi, cara yang gagal (tambahan poin 22)
- Panduan Client ID yang dikirim 1 Jan kurang: tidak menyebut home page, privacy policy, dan authorized domain. Dijelaskan di chat; "Panduan Kinotura.pdf" sendiri **belum diperbarui**.
- Skrip Google dulu dimuat begitu Naskah saya dibuka → hanya sesudah Hubungkan.
- `t17` sekali gagal karena pesan pengingat cadangan menimpa pesan yang dicek → dibaca lebih cepat.
- `drivelive.cjs` sekali gagal karena situs masih versi lama → tunggu `live.sh` dulu.
- `kill` lewat berkas pid `serve.sh` mematikan `npx`, bukan servernya → cari dengan `ps`.
- Mode auto pernah menolak dengan "Repeat the identical Bash call once": diulang sama persis, berhasil.

### Belum terbukti
- Google Drive sungguhan: login, Drive API sudah Enable atau belum, status Audience, unggah dan baca file, pop-up di iPad, file di atas 4,5 MB (jawaban `Location` lewat CORS).
- iPad dan HP asli untuk font, layar terbagi, dan Mind Map (terutama keyboard saat menulis di kartu).
- File asli Final Draft 13, WriterDuet (446/446, 538/538), Celtx, Fade In, Highland; PDF bersandi di Acrobat/Pratinjau; pembaca layar; `rilis.yml`.

### Menunggu pemilik
- Coba Google Drive di laptop dan iPad (langkahnya sudah di chat) + tulisan di halaman Audience: "In production" atau "Testing"?
- Ada masalah waktu menulis? · coba Mind Map dan layar terbagi di iPad · unggah ulang dua file WriterDuet · trial Final Draft · tempel dua Secrets lalu "siap" · jawaban GPT/Gemini (blok lengkap sudah dikirim 2 Jan) · uji Bechdel mau atau tidak.

### Live dan belum
- **Live**: `main` = situs = `6bf02e5`, semua kode. Branch kerja hanya lebih maju dokumen. APK/.exe belum diterbitkan.

### Pencocokan permintaan
- Pesan no. 1–22 dicocokkan dengan `TUGAS.md`. No. 20 dan 21 masuk M. No. 22 hanya penyimpanan. Tidak ada permintaan fitur yang belum tercatat. Masih berlaku dari pesan 15, 17, 19: sesudah pemulihan, kerjakan terus tanpa menunggu "gas".

### Proses latar dan salinan
- Tidak ada tes, server, browser, atau CI yang berjalan (dicek 03.02 UTC).
- Repo pribadi `sesi/2027-01-01-kinotura/`: `alat/pw/`, `alat/wk/`, `alat/font/`, `alat/lain/`, `hasil/log-compact10/`, `hasil/gambar/compact10/`, `hasil/rekaman-teks.txt.gz`, `transkrip.md`.
- Kunci APK: hanya di file yang dikirim ke pemilik lewat chat dan di `$S/kunci/`. Tidak di repo mana pun.

### Daftar tugas lengkap (salinan `docs/TUGAS.md`, 2 Jan 2027)
| # | Tugas | Status |
| --- | --- | --- |
| 0 | Masalah dari pemakaian nyata pemilik (selalu duluan) | 🔒 belum ada laporan baru |
| 0b | Temuan review GPT dan Gemini (pesan no. 13): simpanan, jangkar komentar, id ganda, hitungan kata, bandingkan versi, gabung komentar, seret kartu di Safari lama | ✅ (rincian `PROGRESS.md` poin 16) |
| 1 | Alat menulis di tengah (THE END) | ✅ |
| 2 | File proyek .kinotura + pengingat cadangan | ✅ |
| 3 | Ganti nama tokoh | ✅ |
| 4 | Beat Board, tampilannya bisa diatur; jalur outline (Outline Editor) di atas naskah | ✅ |
| 5 | Tokoh (profil + catatan, perkiraan screen time, siapa sering bareng siapa, jejak kemunculan per halaman, suara per tokoh), tempo, setup/payoff, inklusivitas, sunting judul scene dan outline langsung di navigator; Navigator: filter, pilih kolom, CSV | ✅ Tokoh, tempo, setup/payoff; ✅ suara per tokoh, tabel scene |
| 6 | Structure lines (Acts, Sequences, Scenes + penggaris; bisa ikut dicetak ke PDF), header/footer di editor (termasuk yang dibawa file .fdx: sekarang hanya disimpan, belum dipakai) | ✅ (bentuk header .fdx menunggu file Final Draft asli) |
| 7 | Komentar di naskah, warna per peran | ✅ (ScriptNote .fdx menunggu bukti format; ScriptNote dari .fdx dibaca jadi komentar; komentar Kinotura belum ditulis ke .fdx) |
| 8 | Folder **dan proyek** berisi beberapa naskah, bandingkan versi, target/statistik/sprint | ✅ |
| 9 | Produksi naskah: 12A, omit, (CONTINUED) di atas dan bawah halaman, warna halaman revisi, dialog alternatif. Rancangan dulu: nomor halaman = `{dasar, akhiran}`, batas halaman terkunci terpisah dari pagination biasa (Gemini) | ✅ |
| 10 | Breakdown, stripboard, DOOD, call sheet (rincian: H, I, J); peta lokasi (jumlah scene, INT/EXT, siang/malam per lokasi); ekspor CSV, PDF dan kalender .ics | ✅ |
| 11 | Impor/ekspor lebih luas (.docx, .txt, .rtf, .html, Celtx, PDF dengan tahap tinjau, Highland, Fade In/OSF), opsi per jenis file | ✅ |
| 12 | Cek konsistensi (termasuk lokasi/waktu), kamus nama, tips, aksesibilitas | ✅ |
| 12b | Bahasa EN/ID di seluruh app, tepat sebelum 13 (keputusan 37) | ✅ |
| A | Kunci halaman + halaman A/B | ✅ |
| B | PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya) | ✅ |
| C | Bookmark di naskah | ✅ |
| D | Cast list sitkom | ✅ |
| E | Format AV dua kolom (iklan) | ✅ |
| F | Highlight per tokoh untuk latihan baca | ✅ |
| G | Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app | ✅ |
| H | Rincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi) | ✅ |
| I | Isi call sheet: jam panggil umum + per pemain + per departemen; lokasi + parkir + rumah sakit terdekat; cuaca + matahari terbit/terbenam (boleh manual); scene hari itu + panjang halaman + pemain; kontak kru; catatan khusus; jadwal besok. Jadi PDF dan dibagikan dari HP | ✅ |
| J | Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan | ❌ tidak bisa dibuktikan (format tertutup) |
| K | Halaman judul: draf/tanggal sebaris dengan kontak | ✅ PDF; .fdx tetap bertumpuk sampai terbukti di Final Draft |
| L | PDF: aksara Arab, Thai, Devanagari | ✅ |
| M | Sync Google Drive: siapkan kodenya, lalu pandu pemilik membuat akunnya | ✅ menyala dengan Client ID pemilik (2 Jan 2027); 🔒 pemilik mencoba masuk sungguhan di dua perangkat |
| N | File uji + panduan trial Final Draft 30 hari. Isi yang diminta GPT/Gemini: ScriptNote (Action, Dialogue, rentang kata, dua di satu paragraf, tanpa jangkar), baris judul dua sisi dengan tab, rata tengah, token coret, dialog berdampingan tak sama panjang, potong di luar kalimat, Summary/Color/Outline, 12A, omit, (CONTINUED), satu revisi; selalu .fdx + PDF | ✅ file uji + panduan; 🔒 pemilik memakai trial |
| O | APK Android dan .exe Windows | ✅ Android dan Windows lolos semua uji CI, workflow rilis siap; 🔒 kunci ditempel pemilik, lalu rilis bila dia bilang siap |
| P | Halaman perkenalan + pilihan domain (jangan beli apa pun) | ✅ halaman `/tentang/` dan kebijakan privasi `/tentang/privasi.html` live; alamat tetap github.io (pemilik, 2 Jan 2027) |
| R | Track Changes: lihat, terima, tolak perubahan | ✅ |
| S | Cek kesalahan format naskah (Format Assistant) | ✅ (di Cek kesehatan naskah) |
| T | PDF berwarna sesuai tema | ✅ |
| U | Penanda "terakhir diekspor" + peringatan versi basi antar perangkat | ✅ |
| V | Riset fitur WriterDuet sampai tuntas, lalu cocokkan lagi ke daftar ini | ✅ `RISET-WRITERDUET.md` (105 artikel resmi). Pemilik memilih layar terbagi dua (AE) dan mind map (AF); elemen dan margin buatan sendiri tidak dipilih; uji Bechdel belum dijawab |
| AA | Sides: ekspor scene atau halaman pilihan, atau semua scene satu tokoh; komentar ikut di PDF bila dicentang | ✅ |
| AB | Laci potongan: simpan teks yang dibuang, ambil lagi kapan saja | ✅ |
| AC | Pendekkan naskah: cari kata menggantung yang menambah satu baris atau halaman | ✅ |
| AD | Versi bernama di Riwayat; riwayat satu baris | ✅ |
| AE | Layar terbagi dua: naskah di satu sisi, catatan atau bagian lain naskah di sisi lain (iPad dan laptop) | ✅ (pemilik memilih 2 Jan 2027) |
| AF | Mind map: kartu ide bebas yang dihubungkan garis | ✅ (pemilik memilih 2 Jan 2027) |
| W | Kolaborasi realtime (mengetik bareng di saat yang sama; BUKAN sync Google Drive, itu M) | ⏸ ditunda (pemilik setuju, 1 Jan 2027). Gantinya: bergantian kirim file `.kinotura` + komentar (7) + bandingkan versi (8). Bila pemilik butuh, cek dulu batas layanan server gratis |
| X | Uji di HP/iPad/laptop asli, lalu pemilik menulis satu naskah utuh tanpa hambatan (syarat v1) | 🔒 baru |
| Y | Kronologi cerita: tandai hari/flashback per scene, tunjukkan urutan waktu cerita dan yang tidak nyambung; dipakai juga oleh jadwal syuting | ✅ |
| 13 | Pengecekan akhir seluruh Kinotura dengan cara uji berbeda + laporan + pesan GPT/Gemini lengkap. Ikut dicek (dari review GPT/Gemini 1 Jan 2027): kolom isian di bawah 16 px saat tulisan aplikasi Kecil bisa memicu zoom otomatis di iPad; Split View/Stage Manager dan rotasi dengan panel terbuka; tinggi kolom (`field-sizing`) dan gambar tertunda (`content-visibility`) di Safari iPad; kelambatan p95/p99, bukan hanya median; HP mode gelap untuk fitur sesudah `738ccd6`; README diperbarui (masih v0.9). Tambahan 1 Jan 2027 malam: semua layar dalam bahasa Inggris; apa pun yang memakai angka acak diuji ratusan kali (pelajaran PDF bersandi); tiap deploy dibuktikan dengan `live.sh`; PDF bersandi dicoba di Acrobat dan Pratinjau Apple; sisa kecil tugas 7 (jumlah komentar yang perlu dilihat sesudah menggabung file); **cek ulang kerjaan yang terpotong compact** (pesan no. 17: Story Map, tugas 1–5, B, L); contoh .fdx berisi note di paket `afterwriting` untuk ScriptNote | ✅ selain yang butuh perangkat/file pemilik (`PROGRESS.md` poin 20) |
| Q | Setelah 13: font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih pilihan bentuk dulu | ✅ pemilik memilih **A. Tinta**; "Kinotura Tinta" dipakai di layar dan PDF (`tools/tinta.py`) |

## 24. Pemulihan sesudah compact ke-10 (2 Jan 2027, mulai 03.05 UTC)
**Posisi: pemulihan selesai. Sesudahnya: cacat sinkronisasi Drive dibetulkan, panduan PDF ditulis ulang, regresi penuh diulang. Yang tersisa hanya yang menunggu pemilik (poin 23 "Menunggu pemilik").**

### Penanda event lama (diganti di poin 25)
- Baris .jsonl 11223, id `67f56279-4a81-4f04-a91b-f6853a646a0a`, 2027-01-02T03:14:32.534Z (assistant). Sesudah compact, baca mulai baris 11224.

### Pesan pemilik no. 23 (baris 10924, id `f273243b-b94e-8827-b81e-937deb547227`, 2027-01-02T03:05:35.275Z)
Prompt pemulihan yang sama dengan pesan no. 19 (dibandingkan per kalimat dengan skrip), dengan tiga beda:
- tidak ada lagi: "Sempat ada beberapa compact tadi di tengah\" pekerjaan, ..." dan "Tolong lanjut kerjain semuanya dulu, ..." (yang kedua tetap berlaku lewat memori);
- **baru**, di akhir paragraf "Lapor singkat":
   > apa lagi yg harus dilakuin?

Di antara pesan no. 22 dan 23 pemilik hanya menjalankan `/compact` (03.04.46). Tidak ada jawaban dialog, hasil uji Google Drive, file, atau jawaban GPT/Gemini.

### Yang dibaca
- Penuh: `PROGRESS`, `SESI-LANJUTAN`, `KEPUTUSAN`, `ROADMAP`, `TUGAS`, dua `CLAUDE.md`, dua memori repo ini dan tiga memori making-something; tiga tugas yang belum selesai lewat TaskGet (24 sisanya judul dan status).
- `.jsonl` baris 10864 sampai sekarang: semua pesan dan perintah; hasil alat hanya awalnya. `list_events`: 98 event terbaru, penanda lama ada di dalamnya; 70 ada di rekaman lokal, 28 sisanya status teknis (batas pemakaian, kemajuan alat). Halaman lebih lama tidak diambil.
- Tidak dibaca ulang: dua `RISET`, `CATATAN-KESEL`, README, dua memori making-something (nama aplikasi, NoTrix).

### Kondisi (03.06 UTC)
- Dua repo bersih dan sama dengan server (`a2b85a7`, `272e5d6`), tanpa stash, file tertinggal, atau proses latar.
- 493/493 tes (52 file), typecheck bersih, build berhasil. `main` = situs = `6bf02e5` (`live.sh`).

### Yang berbeda antara catatan dan file
- Tabel jumlah di `ROADMAP.md` basi (menulis 8 fitur Pro belum, padahal daftarnya semua ✅). Dihitung ulang dengan skrip.
- Pesan no. 1–23 sudah tercakup `TUGAS.md`; tidak ada permintaan baru yang belum masuk.

### Kerjaan sesudah pemulihan
#### M: satu naskah yang ditolak Google tidak lagi menghentikan semuanya
- **Cacat (live sejak `feb57d3`, tetapi belum pernah dipakai dengan Google sungguhan)**: kalau satu file gagal (terlalu besar, ditolak 400/403/404), `syncAll` berhenti di situ dan naskah sesudahnya tidak pernah ikut tersinkron. Kini galat yang hanya menyangkut satu file (`DriveError.onlyThis`) dilewati, naskah lain jalan terus, dan kartu Google Drive menyebut naskah yang belum tersinkron beserta sebabnya. Koneksi putus, Drive penuh, dan kunci habis tetap menghentikan seluruh putaran.
- File di atas 4,5 MB: kalau browser tidak boleh membaca alamat unggahan (`Location`), dipakai `X-GUploader-UploadID` (header ini terbukti terbaca lewat CORS di jawaban 401 Google). Bentuk alamat penggantinya belum terbukti di Google sungguhan.
- Drive API yang belum dinyalakan kini punya pesan sendiri.
- Uji: 495 tes (2 baru, satu terbukti gagal di mesin lama); `t17.cjs` ditambah tiga keadaan, lolos di laptop, HP gelap, iPad 11", iPad 13" gelap; `t16`, `dlg` (laptop, HP, iPad 11"), `en`, loss.
- Pengingat cadangan dulu bisa menimpa pesan lain (misalnya alasan gagal masuk Google). Kini ia menunggu sampai tidak ada pesan dan tidak ada dialog terbuka (`ingat.cjs`).
#### Regresi penuh di `6bf02e5` (yang tadi belum diulang)
- 26 kali jalan, semua lolos: e2e, loss, loss2, tb, storye2e, hidden, anchor, t1–t15, t18 (laptop, iPad 11" gelap), t19 (HP, iPad 13" gelap). Skrip: `jalan.sh` + `daftar1.txt`.
#### Panduan dan README
- "Panduan Kinotura.pdf" ditulis ulang (3 halaman): mencoba Google Drive, isian Branding, kunci APK, trial Final Draft. Yang lama salah (menyebut tombol "Sambungkan", tidak memuat home page dan privacy policy).
- README menyebut Google Drive dan kebijakan privasi.
#### Kesalahan Claude
- Saat membaca file kunci APK, saringannya bocor: **kata sandi kunci ikut tercetak di keluaran perintah sesi ini** (kuncinya sendiri tidak). Tidak masuk repo mana pun; `simpan_rekaman.py` kini menyensornya. Kata sandi tanpa berkas kuncinya tidak bisa dipakai, dan berkasnya memang sudah dikirim ke pemilik di sesi yang sama. Pemilik bisa minta kunci baru selama APK belum terbit. Pelajaran: jangan pernah mencetak file itu, walau lewat saringan.

### Penutup dan langkah berikutnya
- Live: `main` = situs = `54d4578` (`live.sh`). Di situs live: `t17` (laptop, tiruan server), `loss`, dan jendela login Google sungguhan terbuka.
- Tidak ada server, browser, atau tes yang ditinggalkan berjalan. Rekaman teks dan skrip ada di repo pribadi.
- **Langkah berikutnya**: tunggu pemilik. Yang dibutuhkan, urut: (1) masalah waktu menulis; (2) hasil mencoba Google Drive di laptop dan iPad + status Audience; (3) Secrets APK lalu "siap" → jalankan `rilis.yml` dengan tangan; (4) dua file WriterDuet → regresi 446/446 dan 538/538; (5) trial Final Draft → kalibrasi; (6) jawaban GPT/Gemini dan uji Bechdel.
- Perintah awal sesi berikut: `cd /home/user/kinotura && git status -sb && npx tsc --noEmit && npx vitest run` (harapan 495/495).

### Pesan pemilik no. 24 dan 25 (2 Jan 2027, sesudah laporan pemulihan)
   > uji bechdel apaan?

   > coret aja uji bechdel nya
   >
   > udah gw pasang di github, trs next nya?

- Uji Bechdel **dicoret** dari daftar. "Udah gw pasang di github" = dua Secrets kunci APK. Kata "siap" belum diucapkan, jadi **belum boleh terbit**.
- `rilis.yml` kini punya mode coba (bawaan): APK ditandatangani, sidik jarinya dicocokkan, dipasang dan dibuka di emulator (`tools/test-apk.sh`), pemasang Windows dipasang; tidak ada file yang disimpan atau diterbitkan. Terbit hanya bila `terbitkan` dicentang.
- **Uji coba rilis lolos** (run 53242045729, `415e073`, versi 1.0.0): kedua Secrets benar dan sidik jarinya cocok; APK bertanda tangan terpasang, terbuka, terbuka lagi sesudah dimatikan paksa dan dipasang ulang di emulator Android 15; pemasang Windows terpasang. Kunci dan sandinya tidak muncul di log. **Tidak ada yang diterbitkan.**
- Langkah berikutnya: tunggu hasil pemilik mencoba Google Drive dan iPad; sesudah dia bilang "siap": jalankan `rilis.yml` di `main` dengan `versi` 1.0.0 dan `terbitkan` true, lalu unduh kedua file dari rilisnya dan cocokkan sidik jari dan SHA-256.

### Pesan pemilik no. 26 (2 Jan 2027)
   > yahh masa drive nggak bisa ada di apk dan exe sih?

- Claude sebelumnya bilang Google Drive tidak bisa ada di APK dan .exe. **Itu keliru**: yang dilarang Google hanya login di dalam WebView ("embedded user-agent"). Dokumentasi resmi menyediakan jalur untuk aplikasi.
- **Dibuat** (`0dbeeea`): `src/native.ts` (`appGoogle`), `src/drive.ts` (`haveKey`, `fromApp`), Android `MainActivity.java` (`google()`, play-services-auth 22.0.0), Windows `Google.cs` (browser + alamat lokal + PKCE, izin jangka panjang dienkripsi DPAPI). Kunci baru diambil sendiri, jadi tidak ada "Masuk lagi" tiap jam.
- "Putuskan" tidak lagi mencabut izin di Google, karena itu memutus semua perangkat (keputusan 108). Kebijakan privasi diperbarui.
- Uji: `t20.cjs` (tiruan aplikasi Android dan Windows), `t17`, `t16`, 495 tes; `tools/test-windows.mjs` dan `test-android.mjs` ditambah (CI).
- **Belum terbukti**: apakah file yang dibuat lewat client Web terlihat lewat client Android/Desktop di proyek Google yang sama. Petunjuk: `setAppId` Google Picker memakai nomor proyek untuk `drive.file`. Kalau ternyata tidak, foldernya terpisah, tidak ada naskah yang hilang.
- **Butuh pemilik**: (1) client **Android**: paket `app.kinotura` + SHA-1 sertifikat; (2) client **Desktop app**: ID dan secret-nya ke GitHub Secrets `KINOTURA_GOOGLE_ID` dan `KINOTURA_GOOGLE_SECRET`.
- CI `334ece6`: **Windows 16 cek dan Android 18 cek lolos semua**. Android di emulator tanpa akun Google: jendela Google muncul, ditutup, kembali ke Kinotura. Run sebelumnya gagal karena "Pixel Launcher isn't responding" milik emulator menutupi layar; dialog itu kini disembunyikan dan macet milik Kinotura dicari di log.
- SHA-1 sertifikat (tidak rahasia): `AA:61:EE:9F:6F:49:E7:E5:06:8D:8B:60:49:09:D5:96:62:5E:24:48`.
- **Langkah berikutnya**: tunggu pemilik membuat dua client, lalu jalankan `rilis.yml` mode coba lagi (peringatan "Tanpa Client ID Google" harus hilang), baru terbit sesudah "siap".

### Pesan pemilik no. 27 (2 Jan 2027)
   > udah gw buat dua client nya, lanjut uji coba rilis. siap

- Kata "siap" sudah diucapkan: **boleh terbit** sesudah uji coba lolos (versi 1.0.0). Hasil mencoba Google Drive di web dan status Audience belum disebut pemilik.
- **TERBIT: Kinotura 1.0.0** (run 53247557365, `94313fc`, rilis `v1.0.0`): `Kinotura.apk` (4,1 MB, SHA-256 `1d2103b6…e06ff3`) dan `Kinotura-Setup.exe` (2,3 MB, `a3517410…2dbd81`). Uji coba sebelumnya (run 53247087356) lolos; Google mengenali client Windows (`invalid_grant` untuk kode palsu, bukan `invalid_client`). Diunduh balik tanpa login: sidik jari cocok, tidak bisa di-debug, kunci tidak ada di dalamnya.
- Client secret Windows memang ikut di dalam .exe; dokumentasi Google menyebut aplikasi desktop tidak bisa menyimpan rahasia. Yang melindungi adalah PKCE dan alamat lokal.
- .exe belum ditandatangani Microsoft, jadi Windows akan memperingatkan saat dipasang (sertifikatnya berbayar).
- Client Android tidak bisa diperiksa dari sini: baru ketahuan waktu pemilik menekan Hubungkan di HP. Galat `Android 10` berarti paket atau SHA-1 di client itu tidak cocok.
- **Langkah berikutnya**: hasil pemilik mencoba Google Drive di web, APK, dan .exe (terutama: naskah yang sama muncul di semuanya atau tidak).

## 25. Penyimpanan sesudah rilis 1.0.0 (2 Jan 2027, 05.01 UTC)
**Posisi: Kinotura 1.0.0 terbit (APK dan .exe). Tidak ada kerjaan setengah jalan. `main` = situs = `c772649`; sesudahnya hanya catatan. Yang tersisa hanya yang menunggu pemilik.**

### EVENT TERAKHIR TERCATAT
- Baris .jsonl 11671, id `ed4a9baa-0756-4250-be7b-be7e0982c299`, 2027-01-02T05:01:52.515Z (assistant). Sesudah compact, baca mulai baris 11672. Sesudah ini hanya commit, push, salinan, dan laporan penyimpanan.

### Pesan pemilik sejak poin 24, kutipan persis (tidak ada dialog pilihan)
- No. 24 (baris 11237, 03.15.55 UTC): "uji bechdel apaan?"
- No. 25 (baris 11245, 03.26.59): "coret aja uji bechdel nya / udah gw pasang di github, trs next nya?"
- No. 26 (baris 11324, 03.33.56): "yahh masa drive nggak bisa ada di apk dan exe sih?"
- No. 27 (baris 11595, 04.16.53): "udah gw buat dua client nya, lanjut uji coba rilis. siap"
- No. 28 (baris 11660, id `fe31ae9b-61f2-80e2-8ebd-b70bc15b4447`, 05.01.07): "oke aman ya, simpen dlu semuanya". Tidak disebut apakah Google Drive atau aplikasinya sudah dicoba, jadi **jangan dianggap terbukti**.

### Hasil tes terakhir
- `c772649`: 495/495 tes, typecheck bersih, `live.sh` cocok. CI aplikasi `334ece6`: Windows 16 cek, Android 18 cek. Rilis: run 53247557365 (`94313fc`).
- Uji browser di kode web yang sama: e2e, loss, t2, en, dlg (iPad 11" gelap), t16, t17, t20. t1–t15, t18, t19: di `6bf02e5` (sesudahnya hanya Drive, `native.ts`, dan pengingat cadangan yang berubah).

### File yang diubah sejak `54d4578` dan tes yang wajib diulang bila disentuh
| Bagian | File | Tes |
| --- | --- | --- |
| Google Drive di aplikasi | `src/native.ts`, `src/drive.ts`, `src/drivesync.ts`, `android/.../MainActivity.java`, `windows/Google.cs`, `windows/Program.cs` | `t16`, `t17`, `t20`, `sync.test`, CI `aplikasi.yml` |
| Rilis | `.github/workflows/rilis.yml`, `tools/test-apk.sh` | jalankan `rilis.yml` tanpa `terbitkan` |
| Kebijakan privasi | `public/tentang/privasi.html` | `priv.cjs` |

### Error + solusi (tambahan)
- Claude bilang Drive tidak bisa ada di APK/.exe: keliru, lihat poin 24.
- CI Android gagal karena launcher emulator macet → `hide_error_dialogs`. `live.sh` menunggu workflow yang salah → kini khusus `pages.yml`.

### Belum terbukti
- Login Google sungguhan di web, APK, dan .exe; naskah web terlihat di APK/.exe; client Android cocok atau tidak; APK dan .exe di perangkat pemilik; status Audience.
- Yang lama tetap berlaku: poin 23 "Belum terbukti".

### Langkah berikutnya
1. `cd /home/user/kinotura && git status -sb && npx tsc --noEmit && npx vitest run` (495/495).
2. Tanya: masalah waktu menulis? Naskah dari browser muncul di APK dan .exe? Galat `Android 10` = paket atau SHA-1 client Android tidak cocok. Kalau file tidak terlihat antar client: cari jalan supaya semua memakai client yang sama.
3. Perbaikan di halaman web langsung sampai ke APK/.exe. Rilis baru hanya perlu kalau `android/` atau `windows/` berubah: `rilis.yml` dengan versi naik, **sesudah pemilik setuju**.
4. Menunggu pemilik: dua file WriterDuet (446/446, 538/538), trial Final Draft, coba Mind Map dan layar terbagi di iPad, jawaban GPT/Gemini.

### Daftar tugas lengkap (salinan `docs/TUGAS.md`)
| # | Tugas | Status |
| --- | --- | --- |
| 0 | Masalah dari pemakaian nyata pemilik (selalu duluan) | 🔒 belum ada laporan baru |
| 0b | Temuan review GPT dan Gemini (pesan no. 13): simpanan, jangkar komentar, id ganda, hitungan kata, bandingkan versi, gabung komentar, seret kartu di Safari lama | ✅ (rincian `PROGRESS.md` poin 16) |
| 1 | Alat menulis di tengah (THE END) | ✅ |
| 2 | File proyek .kinotura + pengingat cadangan | ✅ |
| 3 | Ganti nama tokoh | ✅ |
| 4 | Beat Board, tampilannya bisa diatur; jalur outline (Outline Editor) di atas naskah | ✅ |
| 5 | Tokoh (profil + catatan, perkiraan screen time, siapa sering bareng siapa, jejak kemunculan per halaman, suara per tokoh), tempo, setup/payoff, inklusivitas, sunting judul scene dan outline langsung di navigator; Navigator: filter, pilih kolom, CSV | ✅ Tokoh, tempo, setup/payoff; ✅ suara per tokoh, tabel scene |
| 6 | Structure lines (Acts, Sequences, Scenes + penggaris; bisa ikut dicetak ke PDF), header/footer di editor (termasuk yang dibawa file .fdx: sekarang hanya disimpan, belum dipakai) | ✅ (bentuk header .fdx menunggu file Final Draft asli) |
| 7 | Komentar di naskah, warna per peran | ✅ (ScriptNote .fdx menunggu bukti format; ScriptNote dari .fdx dibaca jadi komentar; komentar Kinotura belum ditulis ke .fdx) |
| 8 | Folder **dan proyek** berisi beberapa naskah, bandingkan versi, target/statistik/sprint | ✅ |
| 9 | Produksi naskah: 12A, omit, (CONTINUED) di atas dan bawah halaman, warna halaman revisi, dialog alternatif. Rancangan dulu: nomor halaman = `{dasar, akhiran}`, batas halaman terkunci terpisah dari pagination biasa (Gemini) | ✅ |
| 10 | Breakdown, stripboard, DOOD, call sheet (rincian: H, I, J); peta lokasi (jumlah scene, INT/EXT, siang/malam per lokasi); ekspor CSV, PDF dan kalender .ics | ✅ |
| 11 | Impor/ekspor lebih luas (.docx, .txt, .rtf, .html, Celtx, PDF dengan tahap tinjau, Highland, Fade In/OSF), opsi per jenis file | ✅ |
| 12 | Cek konsistensi (termasuk lokasi/waktu), kamus nama, tips, aksesibilitas | ✅ |
| 12b | Bahasa EN/ID di seluruh app, tepat sebelum 13 (keputusan 37) | ✅ |
| A | Kunci halaman + halaman A/B | ✅ |
| B | PDF: kata sandi buka, cegah cetak/salin (jelaskan batasnya) | ✅ |
| C | Bookmark di naskah | ✅ |
| D | Cast list sitkom | ✅ |
| E | Format AV dua kolom (iklan) | ✅ |
| F | Highlight per tokoh untuk latihan baca | ✅ |
| G | Rapikan semua dialog + setelan default terbaik + ukuran huruf tampilan app | ✅ |
| H | Rincian tugas 10: cast ID, day break, 3 peringatan (jadwal berubah, naskah berubah, call sheet basi) | ✅ |
| I | Isi call sheet: jam panggil umum + per pemain + per departemen; lokasi + parkir + rumah sakit terdekat; cuaca + matahari terbit/terbenam (boleh manual); scene hari itu + panjang halaman + pemain; kontak kru; catatan khusus; jadwal besok. Jadi PDF dan dibagikan dari HP | ✅ |
| J | Ekspor jadwal .sex/.mmsx, kalau formatnya bisa dibuktikan | ❌ tidak bisa dibuktikan (format tertutup) |
| K | Halaman judul: draf/tanggal sebaris dengan kontak | ✅ PDF; .fdx tetap bertumpuk sampai terbukti di Final Draft |
| L | PDF: aksara Arab, Thai, Devanagari | ✅ |
| M | Sync Google Drive: siapkan kodenya, lalu pandu pemilik membuat akunnya | ✅ menyala dengan Client ID pemilik (2 Jan 2027); 🔒 pemilik mencoba masuk sungguhan di dua perangkat |
| M2 | Google Drive di APK dan .exe (permintaan pemilik 2 Jan 2027) | ✅ ada di v1.0.0; 🔒 pemilik mencoba login sungguhan di APK dan .exe |
| N | File uji + panduan trial Final Draft 30 hari. Isi yang diminta GPT/Gemini: ScriptNote (Action, Dialogue, rentang kata, dua di satu paragraf, tanpa jangkar), baris judul dua sisi dengan tab, rata tengah, token coret, dialog berdampingan tak sama panjang, potong di luar kalimat, Summary/Color/Outline, 12A, omit, (CONTINUED), satu revisi; selalu .fdx + PDF | ✅ file uji + panduan; 🔒 pemilik memakai trial |
| O | APK Android dan .exe Windows | ✅ **terbit: v1.0.0** (2 Jan 2027, sesudah pemilik bilang "siap"); 🔒 pemilik mencoba di HP dan laptop |
| P | Halaman perkenalan + pilihan domain (jangan beli apa pun) | ✅ halaman `/tentang/` dan kebijakan privasi `/tentang/privasi.html` live; alamat tetap github.io (pemilik, 2 Jan 2027) |
| R | Track Changes: lihat, terima, tolak perubahan | ✅ |
| S | Cek kesalahan format naskah (Format Assistant) | ✅ (di Cek kesehatan naskah) |
| T | PDF berwarna sesuai tema | ✅ |
| U | Penanda "terakhir diekspor" + peringatan versi basi antar perangkat | ✅ |
| V | Riset fitur WriterDuet sampai tuntas, lalu cocokkan lagi ke daftar ini | ✅ `RISET-WRITERDUET.md` (105 artikel resmi). Pemilik memilih layar terbagi dua (AE) dan mind map (AF); elemen dan margin buatan sendiri tidak dipilih; uji Bechdel dicoret pemilik (2 Jan 2027) |
| AA | Sides: ekspor scene atau halaman pilihan, atau semua scene satu tokoh; komentar ikut di PDF bila dicentang | ✅ |
| AB | Laci potongan: simpan teks yang dibuang, ambil lagi kapan saja | ✅ |
| AC | Pendekkan naskah: cari kata menggantung yang menambah satu baris atau halaman | ✅ |
| AD | Versi bernama di Riwayat; riwayat satu baris | ✅ |
| AE | Layar terbagi dua: naskah di satu sisi, catatan atau bagian lain naskah di sisi lain (iPad dan laptop) | ✅ (pemilik memilih 2 Jan 2027) |
| AF | Mind map: kartu ide bebas yang dihubungkan garis | ✅ (pemilik memilih 2 Jan 2027) |
| W | Kolaborasi realtime (mengetik bareng di saat yang sama; BUKAN sync Google Drive, itu M) | ⏸ ditunda (pemilik setuju, 1 Jan 2027). Gantinya: bergantian kirim file `.kinotura` + komentar (7) + bandingkan versi (8). Bila pemilik butuh, cek dulu batas layanan server gratis |
| X | Uji di HP/iPad/laptop asli, lalu pemilik menulis satu naskah utuh tanpa hambatan (syarat v1) | 🔒 baru |
| Y | Kronologi cerita: tandai hari/flashback per scene, tunjukkan urutan waktu cerita dan yang tidak nyambung; dipakai juga oleh jadwal syuting | ✅ |
| 13 | Pengecekan akhir seluruh Kinotura dengan cara uji berbeda + laporan + pesan GPT/Gemini lengkap. Ikut dicek (dari review GPT/Gemini 1 Jan 2027): kolom isian di bawah 16 px saat tulisan aplikasi Kecil bisa memicu zoom otomatis di iPad; Split View/Stage Manager dan rotasi dengan panel terbuka; tinggi kolom (`field-sizing`) dan gambar tertunda (`content-visibility`) di Safari iPad; kelambatan p95/p99, bukan hanya median; HP mode gelap untuk fitur sesudah `738ccd6`; README diperbarui (masih v0.9). Tambahan 1 Jan 2027 malam: semua layar dalam bahasa Inggris; apa pun yang memakai angka acak diuji ratusan kali (pelajaran PDF bersandi); tiap deploy dibuktikan dengan `live.sh`; PDF bersandi dicoba di Acrobat dan Pratinjau Apple; sisa kecil tugas 7 (jumlah komentar yang perlu dilihat sesudah menggabung file); **cek ulang kerjaan yang terpotong compact** (pesan no. 17: Story Map, tugas 1–5, B, L); contoh .fdx berisi note di paket `afterwriting` untuk ScriptNote | ✅ selain yang butuh perangkat/file pemilik (`PROGRESS.md` poin 20) |
| Q | Setelah 13: font Kinotura sendiri (turunan Courier Prime, lebar huruf sama persis), kasih pilihan bentuk dulu | ✅ pemilik memilih **A. Tinta**; "Kinotura Tinta" dipakai di layar dan PDF (`tools/tinta.py`) |

### Pesan pemilik no. 29 (sesudah penyimpanan ini)
   > gabungin lah ke main, aman kan? gk ganggu dan nabrak yg lain?

- Dicek lalu digabung ke `main` di kedua repo (maju lurus, tanpa konflik, tanpa menimpa riwayat). Di making-something hanya folder `sesi/2027-01-01-kinotura/` yang bertambah; tidak ada workflow proyek lain yang terpicu.
