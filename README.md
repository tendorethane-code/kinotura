# Kinotura

Aplikasi nulis naskah (skenario film dulu, nanti series, sitkom, teater, radio) yang gratis.
Naskah dibuka dan disimpan sebagai `.fdx`, jadi tetap bisa dibuka di Final Draft.

Status: **prototipe v0.1**. Lagi diuji di HP Android, iPad, dan laptop Windows.

## Yang udah bisa (v0.1)

- Editor naskah film: Adegan, Aksi, Tokoh, Kurung, Dialog, Transisi (plus Shot dan Umum dari file .fdx).
- Ngetik ala Final Draft: Enter pindah ke elemen berikutnya (Tokoh → Dialog, Adegan → Aksi), Tab ganti
  elemen, Ctrl+1…6 langsung pilih elemen. Di HP/iPad ada toolbar elemen di atas keyboard.
- Deteksi otomatis: ketik `INT.` / `EXT.` / `EKST.` jadi Adegan, `CUT TO:` / `POTONG KE:` jadi Transisi,
  baris huruf kapital semua + Enter jadi Tokoh.
- Penanda halaman di editor, dihitung dengan kisi karakter (10 huruf/inci, 54 baris/halaman), plus aturan:
  judul adegan nggak boleh sendirian di bawah halaman, dialog kepotong di akhir kalimat dengan `(MORE)` dan
  `TOKOH (CONT'D)`.
- Buka dan simpan `.fdx`. Data Final Draft yang belum dipahami Kinotura (halaman judul, setting elemen,
  SmartType, dual dialogue, properti adegan, atribut teks) tetap ikut tersimpan.
- Export PDF (US Letter, Courier 12pt, nomor halaman) dengan **watermark per penerima**:
  `KONFIDENSIAL · Untuk: Budi · tanggal` di tiap halaman, dan catatan siapa pernah dikirimi.
- Daftar adegan dengan nomor halaman, autosave lokal, riwayat otomatis tiap 5 menit (30 terakhir).
- Jalan offline (PWA). Bisa di-install ke layar utama iPad / HP dan sebagai app di Chrome/Edge.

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
| `src/layout/` | Pagination berbasis kisi karakter |
| `src/pdf/` | Export PDF + watermark |
| `src/editor/` | Editor (ProseMirror): skema, perintah Enter/Tab, deteksi otomatis, penanda halaman |
| `src/storage/` | Penyimpanan lokal + riwayat |
| `docs/` | Keputusan desain, rencana uji vs Final Draft, catatan keluhan pemilik |

Keputusan dan alasan lengkap: [`docs/KEPUTUSAN.md`](docs/KEPUTUSAN.md).
