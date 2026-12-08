# Kinotura

Aplikasi nulis naskah gratis: film, series, sitkom, teater, radio/podcast.
Naskah dibuka dan disimpan sebagai `.fdx`, jadi tetap bisa dibuka di Final Draft.

Status: **v0.6**. Dites di HP Android, iPad, dan laptop Windows (ukuran layar disimulasikan di Chromium;
perangkat asli diuji pemilik).

## Yang udah bisa (v0.6)

**Format naskah** (dipilih waktu bikin naskah baru, bisa diganti di Pengaturan):
Film · Series/TV (babak, akhir babak) · Sitkom multi-kamera (dialog spasi ganda, aksi kapital, adegan di
halaman baru) · Teater/panggung (babak, adegan, tokoh di tengah, petunjuk laku) · Radio/podcast (SFX, musik).
Konvensi format selain film itu default umum yang bisa beda antar produksi.

**Nulis**
- Ngetik ala Final Draft: Enter pindah ke elemen berikutnya, Tab ganti elemen, Ctrl+1…9 pilih elemen,
  toolbar elemen di HP/iPad (isinya sesuai format).
- **Saran otomatis**: nama tokoh dari naskah (paling sering dulu) + (V.O.), (O.S.)...; judul adegan:
  INT./EXT./EKST., lokasi yang pernah dipakai, waktu (PAGI, SIANG, SORE, MALAM...); transisi (POTONG KE:,
  CUT TO:, LAYAR GELAP....). Panah + Enter/Tab, atau tap di HP.
- Deteksi otomatis: `INT.`/`EXT.`/`EKST.` → Adegan, `POTONG KE:`/`CUT TO:` → Transisi, baris kapital +
  Enter → Tokoh, `BUDI:` + Enter → Tokoh lalu Dialog, `(` di baris dialog → Kurung.
- Preferensi per perangkat: saran dan deteksi bisa dimatikan, **mode mesin tik** (baris yang diketik
  selalu di tengah layar), tema terang/gelap/ikut perangkat.
- Teks rata tengah, mulai halaman baru, bold/miring/garis bawah dari file ikut tampil.
- **Tampilan halaman** (seperti PDF, mirip Page View Final Draft): tinggi halaman asli, margin, nomor
  halaman, `(MORE)` dan `NAMA (CONT'D)` di batas halaman. **Tampilan alir** untuk HP (teks mengalir
  selebar layar). Tombol di bar atas; pilihan diingat per perangkat.
- **Zoom**: cubit dua jari di HP/iPad, Ctrl+scroll/cubit trackpad di laptop, tombol − % + (ketuk % =
  pas lebar).
- **Kartu adegan**: satu kartu per adegan (judul adegan, judul kartu, ringkasan, halaman, panjang 1/8,
  tokoh, warna). Urutkan adegan dengan seret ⠿ (sentuh atau mouse) atau Naik/Turun; Ctrl+Z membatalkan.
- **Dialog berdampingan** (Ctrl+D atau menu): dua ucapan berurutan dicetak dua kolom; di editor tampil
  berdampingan, ketuk untuk mengedit.

**Fitur Pro** (di Final Draft/WriterDuet berbayar)
- **Cari & ganti** (Ctrl+F), semua hasil disorot.
- **Laporan naskah**: adegan (halaman, panjang 1/8 halaman, tokoh), tokoh (jumlah dialog, kata, adegan,
  muncul pertama), lokasi (INT/EXT, waktu), perkiraan durasi; unduh CSV.
- **Baca naskah dengan suara**: tiap tokoh suaranya beda, narator untuk aksi, baris yang dibaca disorot
  (pakai suara bawaan perangkat; kualitas dan suara bahasa Indonesia tergantung perangkat).
- **Mode revisi**: set warna (Biru, Merah muda, Kuning, ...), paragraf yang diubah (teks, elemen, gaya)
  ditandai, baris tempat paragraf dihapus juga (seperti Final Draft), undo membawa tanda bersama teksnya;
  PDF memberi `*` di margin kanan dan nama revisi di header; tersimpan di .fdx sebagai RevisionID (per
  potongan teks dijaga) dan `<Revisions>` (set aktif dibaca dari file).
- Watermark per penerima dan mode mesin tik (Pro di WriterDuet).

**Halaman**
- Pagination di kisi karakter dengan setting elemen dari file `.fdx` (margin, jarak, rata, halaman baru).
- Judul adegan nggak sendirian di bawah halaman; dialog dipotong di akhir kalimat (singkatan seperti
  "Dr.", "Pak.", "Jl." nggak dihitung akhir kalimat); `(MORE)`/`(CONT'D)` sesuai setting file;
  `(CONT'D)` otomatis kalau tokoh lanjut bicara setelah aksi (bisa dimatikan).
- Gaya halaman: Standar Final Draft (10 huruf/inci) atau **Seperti WriterDuet** (lebar baris + aturan
  potong halaman WriterDuet): identik baris per baris dengan dua PDF WriterDuet pemilik (446/446 dan
  538/538 baris).
- Nomor adegan opsional: kiri, kanan, atau dua-duanya; mulai dari nomor berapa pun.
- Kertas US Letter atau **A4**; nomor halaman di halaman 1 (opsional); header/footer dengan {TITLE},
  {DATE}, {PAGE}; dialog/aksi boleh atau nggak boleh berlanjut ke halaman berikutnya.

**File**
- Buka/simpan `.fdx` (data Final Draft yang nggak dipahami tetap tersimpan; halaman judul, setting elemen,
  setting MORE/CONT'D dibaca). Naskah baru ditulis lengkap dengan setting elemen sesuai formatnya.
- Buka/ekspor **Fountain** (`.fountain`), termasuk kunci halaman judul bahasa Indonesia (Judul, Kredit,
  Penulis, Kontak...).
- **PDF**: halaman judul, bold/miring/garis bawah, nomor halaman, nomor adegan, dan **watermark per
  penerima** dengan gaya pola penuh satu halaman, satu besar di tengah, atau keduanya + catatan siapa
  pernah dikirimi.
- Halaman judul bisa diisi lewat Pengaturan naskah.
- Autosave lokal, riwayat tiap 5 menit, jalan offline (PWA).

## Belum ada (jujur)

Kunci halaman/nomor adegan (12A), (CONTINUED) antar halaman untuk adegan, kata sandi/kunci cetak PDF,
papan beat, header/footer di tampilan halaman editor, warna halaman revisi di PDF, catatan/komentar, bandingkan draf, breakdown produksi,
naskah AV dua kolom (iklan), sync antar perangkat, kolaborasi, APK/.exe. Urutan rencana di `docs/KEPUTUSAN.md`.

## Penting soal data

Naskah disimpan **di perangkat itu sendiri** (IndexedDB browser), bukan di server mana pun, dan nggak
otomatis pindah antar perangkat. Untuk pindah perangkat atau bikin cadangan: **Simpan .fdx**. Kalau browser
belum menjamin penyimpanan permanen, app ngasih peringatan di menu Naskah.

## Cara jalanin (developer)

```bash
npm install
npm run dev        # http://localhost:5173/kinotura/
npm test           # tes otomatis (vitest)
npm run build      # hasil di dist/
```

Push ke `main` → GitHub Actions ngetes, build, dan deploy ke GitHub Pages
(`https://tendorethane-code.github.io/kinotura/`). Pages gratis butuh repo publik.

## Struktur

| Folder | Isi |
| --- | --- |
| `src/model/` | Model naskah milik Kinotura + spesifikasi elemen (margin, jarak, urutan Enter/Tab) |
| `src/fdx/` | Baca/tulis `.fdx`, menjaga data yang nggak dikenal |
| `src/fountain/` | Baca/tulis Fountain |
| `src/layout/` | Pagination berbasis kisi karakter |
| `src/pdf/` | Export PDF + watermark |
| `src/editor/` | Editor (ProseMirror): skema, perintah Enter/Tab, deteksi otomatis, penanda halaman |
| `src/storage/` | Penyimpanan lokal + riwayat |
| `tools/` | Render PDF dan bandingkan layout dengan PDF referensi baris per baris |
| `docs/` | Keputusan desain, rencana uji vs Final Draft, catatan keluhan pemilik |

Keputusan dan alasan lengkap: [`docs/KEPUTUSAN.md`](docs/KEPUTUSAN.md).
