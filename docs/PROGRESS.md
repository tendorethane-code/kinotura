# PROGRESS (disimpan sebelum pemadatan, 1 Jan 2027)

Baca file ini dulu, lalu `docs/SESI-LANJUTAN.md` bagian ★, lalu lanjut dari poin 9.

## 1. Pesan dan koreksi pemilik (kutipan persis)
1. "cek keseluruhan repo, branch dll. lanjutin kerjaan Kinotura"
2. (jawaban dialog) "Push ke main (Recommended)"
3. (jawaban dialog) "mulai dri 1 dlu boleh, 2 dan 3 itu ada dlm daftar kerjaan ya apa gmna? sama di tools kinotura nih blm ada tools buat nulis di tengah gitu, kek misal mau the end atau apa gtu, gak ada opsi buat nulis di tengah. jadi tambahin ke daftar kerjaan aja ya"
4. "buat gpt sama gemini tolong lengkap semua, detail, semuanya. lgsg push live aja, sama daftar kerjaan lu banyak kan? gw minta tolong digarap semua sekaligus ya, kerjain secara maksimal semuanya. setelah semua pekerjaan selesai, lakukan pengecekan ulang terhadap Kinotura saat ini dan semua pengerjaan yang sudah diselesaikan, pastiin terbaik, udah bener, pas, berfungsi dengan baik dan benar semua, nyaman, lancar, bagus."
5. "ehh tahan simpen dulu, mau gw compact, konteks udah mepet. Jangan mulai kerjaan baru. gw mau set autocompact di konteks lebih gede juga. SIMPAN DULU, baru nunggu tes: catat inti poin 1, 2, 3, dan 9 ke docs/PROGRESS.md, langsung commit + push. Habis itu baru lengkapin sisanya, commit + push lagi. Tes yang masih jalan: tunggu kalau sebentar, kalau lama catat perintah + lokasi hasilnya."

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
- Live (`main`) = `0620c3a`: Story Map, deploy sukses, tombol Story Map terlihat di situs live.
- Semua yang sesudah itu hanya ada di branch `claude/amazing-lamport-fgjxl8`, belum live.
- 257 tes unit lolos, dijalankan sebelum `src/people.ts` ditulis. Typecheck bersih setelah `src/people.ts` ditulis.

## 9. Langkah berikutnya
1. `cd /home/user/kinotura && git checkout claude/amazing-lamport-fgjxl8 && npm ci && npx vitest run && npm run typecheck`
2. Sambungkan layar `beats` dan `people` ke `index.html`, `src/main.ts`, `src/workspace.ts`, `src/icons.ts`, lalu tulis CSS-nya di `src/features.css`.
3. Cek tugas 1–5 di browser pada semua perangkat, push ke main, cek live, lalu lanjut tugas 6.
