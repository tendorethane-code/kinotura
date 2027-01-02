# Keputusan desain Kinotura

Pemilik yang memutuskan. Claude, ChatGPT, dan Gemini jadi sparring partner: pemilik nyampein (copas)
argumen antar-AI. Klaim teknis ditandai **VERIFIED** (ada sumber/tes) atau **UNVERIFIED**.

## Disepakati (Desember 2026)

| # | Keputusan | Alasan singkat |
| --- | --- | --- |
| 1 | Nama **Kinotura** (pilihan pemilik) | Nggak ketemu produk lain dengan nama ini |
| 2 | Kualitas target: setara atau lebih baik dari Final Draft, termasuk pagination presisi, (MORE)/(CONT'D), dual dialogue, revision mode, FDX | Permintaan pemilik |
| 3 | File yang dipegang pemilik: **`.fdx`**. Di dalam app: model milik Kinotura (id stabil per paragraf) | Kompatibel dengan PH yang pakai Final Draft, tanpa menggantungkan data pada format yang nggak terdokumentasi |
| 4 | Data tambahan (beat, versi adegan, watermark, log penerima) **tidak** ditaruh di `.fdx`. Nanti ada "file proyek" (zip: `.fdx` + metadata) | Belum terbukti Final Draft menjaga XML asing waktu menyimpan (UNVERIFIED) |
| 5 | Data Final Draft yang lewat Kinotura dijaga utuh (arah FD → Kinotura → FD) | Bisa dikontrol dan dites; tes semantik, bukan byte |
| 6 | Scope: naskah satu kolom dulu (film → series/sitkom → teater → radio). AV dua kolom (iklan) belakangan. **Novel/buku dicoret** | Novel itu prosa, bukan naskah, dan nggak cocok di FDX |
| 7 | Sitkom/teater/radio = **profil format** di atas lapisan semantik bersama, bukan sekadar ganti margin | Kritik GPT & Gemini, diterima |
| 8 | Selama pengembangan semua perangkat pakai versi web (PWA). **APK (HP) dan .exe (laptop) dibungkus setelah v1** | Pemilik nggak mau install ulang berulang. v1 = pemilik nyaman nulis satu naskah utuh di Kinotura |
| 9 | iPad tetap PWA (gratis). App iOS native butuh akun Apple $99/tahun + Mac | VERIFIED (dokumentasi Apple/Tauri) |
| 10 | Pagination dihitung di **kisi karakter** (10 cpi, 6 lpi), tidak dari ukuran tampilan | Hasil sama di semua perangkat. Apakah Final Draft juga persis begitu: UNVERIFIED, dites dengan kunci jawaban |
| 11 | Editor berbasis ProseMirror (contenteditable), bukan canvas | Canvas = bikin ulang keyboard HP, autocorrect, seleksi dari nol |
| 12 | Penanda halaman dihitung di luar jalur ngetik dan tidak pernah saat IME/autocorrect sedang menyusun kata | Risiko glitch keyboard HP (kritik Gemini) |
| 13 | Simpan lokal: status "Tersimpan" baru muncul setelah transaksi IndexedDB selesai; minta `persist()`; riwayat tiap 5 menit | Kehilangan naskah = kegagalan paling fatal (kritik GPT) |
| 14 | Watermark = **pencegah + pelacak bocor** (nama penerima per PDF), bukan bukti kepemilikan | Bukti kepemilikan: email PDF ke diri sendiri / pencatatan DJKI |
| 16 | Format pertama yang dipakai pemilik: **film panjang**. Prioritas: kualitas skenario film + kesamaan dengan Final Draft sebelum format lain | Jawaban pemilik |
| 17 | Profil format: film, series, sitkom multi-kamera, teater, radio/podcast. AV dua kolom (iklan) belum: butuh editor berbentuk tabel | Permintaan pemilik; urutan dari jawaban "film panjang dulu" |
| 18 | Layout per paragraf = profil format → setting elemen dari .fdx (ElementSettings) → atribut paragraf (Alignment, LeftIndent, StartsNewPage...) | File pemilik membawa setting sendiri; harus dihormati |
| 19 | (MORE)/(CONT'D) dan (CONT'D) otomatis ikut setting file (MoresAndContinueds) | WriterDuet ternyata tidak menerapkan (CONT'D) otomatis walau file bilang Yes; Kinotura ikut setting (perilaku Final Draft, UNVERIFIED), bisa dimatikan |
| 20 | Lebar baris default 10 huruf/inci; opsi "Seperti WriterDuet" (+1 huruf per baris) | PDF WriterDuet dicetak Chromium dengan huruf ±0,097 in (bukan 0,1 in). Dengan opsi itu layout cocok 446/446 baris dan 16/16 halaman. Mana yang dipakai Final Draft: UNVERIFIED |
| 21 | Tampilan **halaman** (seperti PDF/Page View Final Draft) bawaan di iPad/laptop; tampilan **alir** bawaan di HP; bisa diganti per perangkat. Zoom = ganti ukuran huruf (bukan scale), saat mencubit pakai transform | Permintaan pemilik (v0.5). Teks pas-lebar di HP cuma ±7 px, jadi alir tetap bawaan HP |
| 22 | Dual dialogue: berdampingan saat dibaca, bertumpuk saat kursor di dalamnya; tidak dipotong antar halaman | Perilaku Final Draft (panduan FD13 §1.9.18, VERIFIED); dua kolom contenteditable rawan di keyboard HP |
| 23 | Kartu adegan menulis `SceneProperties` hanya bila kartunya diubah | Title VERIFIED di file Final Draft; Summary/Color UNVERIFIED, jadi file yang tidak diubah tetap persis |
| 24 | Toolbar elemen: HP/iPad di bawah (dekat keyboard, jangkauan jempol), laptop di atas | Keputusan pemilik 8 Des 2026 |
| 25 | Kunci ketik (gembok) hanya di perangkat sentuh | Usul Claude, disetujui pemilik |
| 26 | Trial Final Draft (30 hari) dipakai sekali sebelum v1, dengan file uji yang disiapkan Claude | Keputusan pemilik; untuk kalibrasi saja, bukan untuk menulis |
| 27 | Pemilik tidak membuka repo/Markdown: semua status, daftar kerja, dan langkah uji disampaikan di chat | Permintaan pemilik |
| 28 | Panel kiri seperti sidebar iPad: tidak menutup sendiri, mendorong kertas di iPad/laptop; di HP laci yang menutup saat memilih adegan/dokumen | Permintaan pemilik |
| 29 | Laptop selalu tampilan halaman; pilihan halaman/alir hanya di layar sentuh | Usul pemilik |
| 30 | Toolbar: ikon + nama, grup Elemen dan Alat; bila tak muat, satu grup dengan tombol tukar (pola WriterDuet). Letak toolbar bisa dipilih (Otomatis/Atas/Bawah) untuk perangkat hibrida | Pemilik + review GPT/Gemini |
| 31 | Nomor di halaman pertama naskah: bawaan mati (Final Draft: header tidak tampil di halaman pertama, FD13 User Guide); halaman judul tidak dihitung | VERIFIED dari panduan FD13 |
| 32 | Sync antar perangkat lewat **Google Drive milik pemilik** (login Google, file proyek di Drive pemilik), bukan server Kinotura | Pilihan pemilik 8 Des 2026. Gratis, data milik pemilik. Butuh proyek Google Cloud + OAuth client yang dibuat pemilik (Claude memandu). Kuota/izin scope belum dicek: UNVERIFIED |
| 33 | Ekspor terpadu: tombol Ekspor (PDF cepat = halaman judul + naskah; Ekspor… = jenis file, nama file, opsi per jenis). Catatan boleh ikut PDF **hanya bila dicentang** (bawaan mati); tidak pernah ke .fdx | Permintaan pemilik 8 Des 2026 (mengubah "catatan tidak pernah di PDF") |
| 34 | Nomor di halaman pertama naskah bawaan **nyala** (pemilik); bisa dimatikan ala Final Draft | Pilihan pemilik, mengganti keputusan 31 |
| 35 | Tampilan alir hanya di HP; iPad dan laptop selalu halaman | Usul Claude, setelah pemilik bingung dengan pita "Halaman 2" di iPad |
| 36 | Semua ikon digambar sendiri (src/icons.ts), tanpa emoji/simbol huruf | Permintaan pemilik |
| 37 | Istilah naskah pakai English (Scene, Action, Character, Parenthetical/Parens, Dialogue, Transition, Shot, General, Lyrics, New Act, End Act, Stage Direction, Scenes, Cards); tombol umum dan penjelasan tetap Indonesia. Opsi bahasa EN/ID lengkap di akhir, sebelum v1 | Pilihan pemilik 8 Des 2026 |
| 38 | **Nomor halaman 1 kembali bawaan MATI** (pemilik berubah pikiran 9 Des), menyala hanya bila dinyalakan | Mengganti keputusan 34; sama dengan Final Draft |
| 39 | Identitas: logo **K2 "Clapper Atas"** (batang K = kursor, lengan atas tongkat clapper), palet **Amber Malam**, huruf UI **Inter** | Pilihan pemilik 8–9 Des |
| 40 | Default naskah baru: **Letter**, nomor scene **mati** sampai produksi, pergantian halaman **standar Final Draft** | Pilihan pemilik; A4 ±7% lebih sedikit halaman (131 vs 122) |
| 41 | Halaman judul: versi draf/tanggal **kanan bawah**, kontak **kiri bawah** (blok bertumpuk, belum sebaris) | Konvensi umum (blog Final Draft, Celtx, StudioBinder); pilihan pemilik |
| 42 | Di HP, dialog panjang = **layar penuh, satu area scroll** (tanpa sudut bulat + scroll bersarang) | Dialog kosong di Android pemilik hilang setelah ini; akar masalah UNVERIFIED |
| 43 | Tidak ada dialog/pemilih bawaan browser di UI (confirm/prompt → `src/ask.ts`; `<select>` → segmen/chip) | Permintaan pemilik ("jelek") |
| 44 | Urungkan/Ulangi = tombol mengambang kanan bawah di atas bar zoom | Permintaan pemilik |
| 45 | Laci HP terbuka **di atas** Cards (Cards tetap); Cards tutup hanya saat memilih item lain | Alur kerja pemilik; GPT mengoreksi usul sebelumnya |
| 46 | Panel Dokumen: kartu proyek + **Lanjut nulis** + **Cek kesehatan naskah**; "Naskah terbaru" dihapus | Pilihan pemilik (ide 1 + 3) |
| 47 | Urutan kerja: sisa kualitas/desain → fitur struktur (Story Map dll.) → fitur produksi (breakdown, jadwal, call sheet) | Keputusan pemilik 8–9 Des |
| 48 | Bahasa UI: Indonesia profesional, natural, tidak kaku; istilah naskah English | Permintaan pemilik |
| 49 | Urungkan/Ulangi hanya di tombol mengambang (tidak di toolbar); tombol **redup saat mengetik/scroll**, tampil penuh lagi setelah jeda, saat disentuh atau di-hover | Pilihan pemilik 9 Des (tombol sempat menutupi TRANSITION di alir HP) |
| 50 | Toolbar di layar lebar (tidak terbagi) **rata tengah**, sama dengan iPad 11" dan tampilan terbagi | Pilihan pemilik 9 Des |
| 51 | Toolbar **2 baris** (**Alat di atas, Elemen di bawah**, keduanya di tengah; dibalik atas pilihan pemilik 9 Des malam) di laptop/desktop dan iPad tegak; iPad mendatar 1 baris; HP gonta-ganti grup. Baris Alat: ikon di samping label bila muat, ikon di atas label bila sempit (iPad 11" tegak) | Pilihan pemilik 9 Des (menggantikan sebagian 50) |
| 52 | Dialog Ekspor memakai bahasa visual Pengaturan: opsi = baris bersaklar dalam kartu, judul dan tombol Ekspor menempel saat isi digulir | Pemilik: desain Ekspor belum rapi |
| 53 | Pembaruan app **tidak pernah memuat ulang sendiri**: muncul bar "Versi baru Kinotura siap. Perbarui"; Perbarui menyimpan dulu dan memuat ulang hanya bila simpanan berhasil | Review GPT (autoUpdate bisa memuat ulang sebelum ketikan terakhir tersimpan) |
| 54 | Di layar sentuh, app **tidak pernah memunculkan keyboard sendiri** (loncat scene, Lanjut nulis, buka naskah, tutup panel); keyboard muncul saat pemilik mengetuk teks | Pemilik 10 Des (sedang menulis naskah) |
| 55 | Toolbar bisa **disembunyikan/ditampilkan** (tombol di bar atas + Ctrl/⌘+\\), diingat per perangkat; laptop & tablet saja | Pemilik 10 Des: laptop mendatar kehabisan ruang |
| 56 | Nama naskah yang sedang dibuka diganti **hanya di judul bar atas**; kartu proyek ikut berubah langsung saat diketik. Naskah lain bisa diganti namanya dari Naskah saya; dokumen tambahan dari daftarnya | Pemilik 11 Des (mengoreksi pensil di kartu & baris Naskah dari 10 Des) |
| 57 | PDF: karakter di luar Courier (CJK seperti 囍, panah, centang, simbol, huruf beraksen non-WinAnsi, Korea, emoji) dicetak dengan **font cadangan tertanam** (DejaVu Mono untuk simbol selebar Courier; Noto SC/KR; emoji Noto digambar sebagai vektor). Teks biasa tetap Courier: halaman & pagination tidak berubah. Font diunduh saat pertama dibutuhkan lalu disimpan untuk offline; bila gagal, karakter jadi "?" dan muncul pesan | Pemilik 11 Des ("penting") |
| 58 | PDF **menanam Courier Prime** (regular/bold/italic/bold italic, subset) untuk teks naskah, menggantikan Courier bawaan PDF yang diganti sendiri oleh tiap aplikasi pembaca (OneDrive/Windows: Courier New tipis). Metrik 0,5996 em ≈ Courier; teks & jumlah halaman identik (tes). Bila font gagal dimuat → Courier bawaan + pesan. Watermark tetap Helvetica bawaan | Pemilik 11 Des (naskah tipis di OneDrive/laptop); mengganti keputusan 15 untuk PDF |
| 59 | **Keamanan PDF** dipilih tiap ekspor (dialog Ekspor dan PDF cepat; diingat per perangkat; bawaan Terlindungi): **Biasa** (teks bisa disalin), **Terlindungi** (tampilan identik, ToUnicode diacak → salin/ekstrak/cari jadi acak), **Maksimal** (halaman jadi gambar 300 dpi, abu-abu 16 tingkat 4-bit Flate, lewat pdf.js; ±125 KB/halaman; versi awal JPEG 144 dpi dinilai pemilik kurang tajam). Watermark selalu digambar sebagai garis (Inter Bold, form XObject), bukan teks, jadi tidak bisa disaring per font | Pemilik 11 Des (sesi Claude lain mengambil naskah bersih dengan menyaring teks Helvetica) |
| 60 | **Jejak tersembunyi** di setiap PDF: kode 8 huruf (40 bit + CRC-8) di info file + 50 titik abu-abu samar di margin bawah tiap halaman; tercatat di "Riwayat PDF yang dikirim" (nama penerima, tanggal, tingkat, kode); **Cek PDF bocor** (menu ⋯ dan dialog Ekspor) membaca kode dari info atau, bila dibuang, dari titik pada halaman yang dirender | Pemilik 11 Des. Tidak tahan foto/scan/ketik ulang (dijelaskan ke pemilik) |
| 61 | Font khas Kinotura (turunan Courier Prime, lisensi OFL, nama sendiri) **setelah v1** | Pilihan pemilik 11 Des |
| 62 | **Story Map**: awal Act/Sequence adalah batas, bukan milik scene. Scene pertamanya dipindah atau dihapus → scene berikutnya mengambil alih; Urungkan mengembalikan keduanya. Act yang berikutnya belum punya awal tidak dinilai "lebih" | Default Claude 1 Jan 2027, belum ditinjau pemilik. Rencana lama (act = ID scene) membuat satu Act mengecil dan Act sebelumnya membengkak saat satu scene digeser |
| 63 | File proyek = **`.kinotura`, satu file JSON** (bukan zip seperti keputusan 4). Isi: naskah + semua data Kinotura, termasuk data asing dari .fdx | Dibangun 1 Jan 2027; disarankan ke pemilik untuk tetap JSON, tidak ada keberatan. Bolak-balik dites utuh |
| 64 | Membuka `.kinotura` tidak pernah menimpa diam-diam: versi berbeda → dialog pilihan; cadangan semua naskah → yang terbaru menang, yang lain masuk riwayat | Default Claude 1 Jan 2027 |
| 65 | **APK (Android) dan .exe (Windows) masuk v1**, dikerjakan paling akhir sebelum pengecekan akhir. Kunci tanda tangan hanya di GitHub Secrets | Pemilik 1 Jan 2027; mengganti waktu di keputusan 8 |
| 66 | **Font Kinotura sendiri masuk daftar v1, paling akhir** (sesudah pengecekan akhir); pemilik memilih bentuknya dulu | Pemilik 1 Jan 2027; mengganti waktu di keputusan 61 |
| 67 | **Kata sandi PDF + cegah cetak/salin tetap dibuat**, di samping tingkat keamanan keputusan 59; batasnya dijelaskan di app | Pemilik 1 Jan 2027 |
| 68 | Sebelum live: tiap bagian diuji di HP, iPad 11" dan 13", laptop, terang dan gelap. Pembagian halaman naskah lama tidak berubah kecuali pemilik menyalakan fitur yang mengubahnya. Mengetik dan membuka app diukur sebelum dan sesudah di naskah 120 halaman | Pemilik 1 Jan 2027 |
| 69 | Ganti nama tokoh: nama lebih panjang (PAK BUDI, PELAYAN 2) dianggap orang lain; kata huruf kecil hanya dihitung; satu langkah Urungkan; isi Cards dan Beat Board tidak ikut diganti | Default Claude, belum ditinjau pemilik |
| 70 | Scene baru dari beat selalu masuk ke Act/Sequence beat itu; lama tampil tokoh ditulis sebagai perkiraan | Default Claude, belum ditinjau pemilik |
| 71 | Kolaborasi realtime **ditunda**; gantinya bergantian kirim `.kinotura` + komentar + bandingkan versi. Sync Google Drive (keputusan 32) tetap dikerjakan | Pemilik setuju 1 Jan 2027 |
| 72 | Kronologi cerita **masuk** daftar; peta lokasi digabung ke breakdown; keadaan tokoh per scene **ditunda** | Pemilik setuju 1 Jan 2027 |
| 73 | Riwayat commit lama **tidak ditulis ulang** | Pemilik setuju 1 Jan 2027: hanya nama, bukan isi cerita |
| 74 | Komentar/penanda lewat tombol di grup mengambang, bukan toolbar; iPad mendatar tetap satu baris toolbar | Default Claude 1 Jan 2027, menjaga keputusan 51 |
| 75 | Folder di Naskah saya = proyek, satu tingkat; menghapus folder tidak menghapus naskah | Default Claude 1 Jan 2027 |
| 76 | Statistik menulis per naskah; teks tempelan tidak dihitung, menghapus tidak mengurangi | Default Claude 1 Jan 2027 |
| 77 | Draf/tanggal sebaris dengan kontak di PDF (bawaan menyala, mengganti bentuk bertumpuk di keputusan 41); .fdx tetap bertumpuk | Permintaan pemilik (tugas K); bentuk .fdx UNVERIFIED |
| 78 | Komentar yang letak katanya tidak pasti **bilang tidak pasti**, tidak pernah menebak | Review GPT; default Claude 1 Jan 2027 |
| 79 | Naskah yang sama di dua tab: tab lain melanjutkan dari simpanan terbaru; diketik bersamaan → versi lain masuk Riwayat | Default Claude 1 Jan 2027 |
| 80 | Membuka `.kinotura` naskah yang sudah ada: bisa mengambil **komentarnya saja**; teks naskah tidak pernah digabung otomatis | Review GPT/Gemini; default Claude 1 Jan 2027 |
| 81 | Kata yang dihitung sebagai tulisan dinilai per suntingan (ketik/dikte ya; tempel, Urungkan, ganti nama tidak) | Mengganti batas 60 kata per simpanan di keputusan 76 |
| 82 | Cek kesehatan boleh membetulkan hanya bila ditekan; "Abaikan" diingat per naskah | Default Claude 1 Jan 2027 |
| 83 | Bahasa EN/ID dikerjakan tepat sebelum pengecekan akhir, bukan bersama tugas 12 | Mengikuti keputusan 37; supaya teks fitur baru tidak diterjemahkan dua kali |
| 84 | Versi yang diberi nama dan isi laci potongan tidak pernah terhapus sendiri | Default Claude 1 Jan 2027 |
| 85 | Garis struktur di atas naskah **bawaan mati**; dinyalakan per perangkat | Default Claude 1 Jan 2027: pemilik butuh tinggi layar di laptop; Final Draft juga menyembunyikannya |
| 86 | Beat bisa dikelompokkan per **jalur cerita** (A/B story); jalur = baris di garis struktur | Default Claude 1 Jan 2027, pengganti jalur bebas Outline Editor |
| 87 | Scene yang disisipkan: 12A, 12B; sebelum 12A yang sudah terkunci: A12A. Halaman: 10A, 10AA, 10-11 | Panduan Final Draft 13 §1.13 untuk halaman; bentuk A12A konvensi umum (UNVERIFIED di Final Draft) |
| 88 | Lacak perubahan membandingkan dengan salinan awal, tidak menandai teksnya | Default Claude 1 Jan 2027: .fdx tetap bersih, mengetik tidak melambat |
| 89 | (CONTINUED) dari file impor tidak dinyalakan otomatis | Default Claude 1 Jan 2027 |
| 90 | File yang tidak menyimpan jenis barisnya selalu lewat layar Cek hasil baca sebelum jadi naskah | Default Claude 1 Jan 2027, sesuai permintaan pemilik "PDF dengan tahap tinjau" |
| 91 | .sex/.mmsx tidak dibuat; gantinya CSV, PDF, .ics | Syarat pemilik: "kalau formatnya bisa dibuktikan"; tidak terbukti (1 Jan 2027) |
| 92 | Versi mana yang lebih baru ditentukan hitungan simpanan per perangkat, bukan jam | Default Claude 1 Jan 2027: jam perangkat bisa salah, dan dua perangkat bisa sama-sama berubah |
| 93 | Sync Drive: izin `drive.file` saja; hapus tidak menyebar; kalau bertabrakan, satu versi di depan dan yang lain masuk Riwayat kedua perangkat | Default Claude 1 Jan 2027: tidak ada tulisan yang boleh hilang |
| 94 | APK dan .exe adalah pembungkus tipis yang membuka situs live (ikut ter-update sendiri), bukan salinan app | Default Claude 1 Jan 2027: pemilik tidak mau pasang ulang berulang (keputusan 8) |
| 95 | Google Drive disembunyikan di dalam APK dan .exe | Kebijakan Google: login OAuth tidak boleh di dalam WebView |
| 96 | Bahasa Inggris dipasang saat build dari satu kamus (`src/i18n/en.json`); kode tetap berbahasa Indonesia; bawaan tetap Indonesia walau perangkatnya berbahasa Inggris | Default Claude 1 Jan 2027: satu sumber teks, uji gagal kalau ada yang belum diterjemahkan |
| 97 | Naskah yang belum tersimpan saat halaman ditinggalkan dititipkan ke localStorage, lalu dipulihkan saat app dibuka | Default Claude 1 Jan 2027: IndexedDB tidak sempat selesai (16 dari 24 kali hilang), dan di Safari bisa mengunci database |
| 98 | ScriptNote di dalam paragraf .fdx ditampilkan sebagai komentar, XML-nya tetap apa adanya; komentar Kinotura belum ditulis ke .fdx | Bentuknya terbukti dari file Final Draft lama saja |
| 99 | Rilis APK/.exe hanya lewat workflow yang dijalankan tangan, sesudah pemilik bilang siap dan domain dipilih | Aturan pemilik: tidak ada rilis sebelum selesai |
| 100 | Font naskah Kinotura = bentuk **A. Tinta** (turunan Courier Prime, lebar sama persis, sedikit lebih tebal, sudut membulat) | Pilihan pemilik 2 Jan 2027 |
| 101 | Alamat tetap `tendorethane-code.github.io/kinotura`, domain sendiri nanti saja | Pilihan pemilik 2 Jan 2027 |
| 102 | Dari WriterDuet yang ditambahkan: **layar terbagi dua** dan **mind map**. Elemen/margin buatan sendiri dan uji Bechdel tidak dipilih | Pemilik 2 Jan 2027: "tolong dibuat semenarik mungkin, rapi, nyaman ya" |
| 103 | Layar terbagi dua: sisi kedua tidak pernah jadi editor kedua untuk naskah yang sama; layar tegak dibagi atas-bawah; di HP tidak ada; panel kiri menepi sementara | Default Claude 2 Jan 2027: dua editor bisa saling menimpa; lebar iPad tidak cukup untuk tiga kolom |
| 104 | Mind Map: satu peta per naskah, Urungkan sendiri, hanya di `.kinotura`; memulihkan versi lama tidak menghapus petanya | Default Claude 2 Jan 2027: ide tidak terikat pada teks naskah |
| 105 | Kebijakan privasi di `/tentang/privasi.html` (Indonesia dan Inggris), tanpa nama atau email pemilik, kontak lewat GitHub Issues; logo **tidak** diunggah ke Google | Default Claude 2 Jan 2027: tautannya diminta Google untuk aplikasi production; mengunggah logo memicu verifikasi |
| 106 | Skrip Google baru dimuat sesudah "Hubungkan" ditekan, dengan penjelasan dulu (Lanjut ke Google / Batal) | Default Claude 2 Jan 2027: supaya cocok dengan kebijakan privasi |
| 107 | Google Drive **ada** di APK dan .exe, lewat jalur login resmi tiap platform: layanan Google di HP (AuthorizationClient), dan browser + alamat lokal + PKCE di Windows | Pemilik 2 Jan 2027 ("masa drive nggak bisa ada di apk dan exe sih?"); mengganti keputusan 95, yang benar hanya untuk login di dalam WebView |
| 108 | "Putuskan" hanya melupakan izin di perangkat itu, tidak mencabutnya di Google | Default Claude 2 Jan 2027: mencabut di Google memutus semua perangkat sekaligus (dokumentasi Google) |
| 109 | Uji Bechdel **dicoret** | Pemilik 2 Jan 2027 |
| 15 | Font layar Courier Prime (OFL). PDF pakai Courier bawaan PDF. Kesamaan dengan "Courier Final Draft" = hipotesis | UNVERIFIED |

## Kunci jawaban vs Final Draft (belum dilakukan)

Pemilik belum punya Final Draft. Rencana:
1. Claude menyiapkan korpus `.fdx` uji (dialog panjang yang kepotong, judul adegan di dasar halaman,
   parenthetical, dual dialogue, transisi, halaman judul).
2. Pemilik pakai trial Final Draft (kalau masih ada) di laptop Windows, buka tiap file, export PDF, kirim
   balik. Siapkan semua file dulu baru aktifkan trial.
3. Bandingkan per baris: posisi teks, pemotongan baris, letak page break, (MORE)/(CONT'D), nomor halaman.
   Kalibrasi `src/model/elements.ts` (margin, jarak) dari hasilnya.

Simpan PDF referensi dan naskah pribadi pemilik di `private/` (di-ignore git). **Jangan pernah di-commit.**

## Hasil uji vs WriterDuet (5 Des 2026)

Naskah pemilik (naskah A, .fdx + PDF dari WriterDuet; file di `private/`, tidak di-commit),
dibandingkan dengan `tools/dump-layout.ts` + `tools/compare_pdf.py`:

| Varian | Halaman sama | Baris identik (halaman, baris, posisi) |
| --- | --- | --- |
| v0.1 (sebelum) | 16 vs 18 di naskah lain | – |
| v0.2, standar, (CONT'D) otomatis on | 16/16 | 84,3% |
| v0.2, lebar ala WriterDuet, (CONT'D) otomatis off | 16/16 | **100% (446/446)** |

Temuan yang mengubah aturan: dialog yang tidak muat di dasar halaman dipindah utuh bila baris (MORE) tidak
muat (baris itu tetap dihitung walau tidak dicetak); baris boleh pecah setelah tanda hubung ("sela-|sela").

## Review GPT (kode v0.1/v0.2) dan perbaikannya di v0.3

GPT membaca kode dari repo publik dan menemukan 7 cacat nyata; semua dicek ke kode dan diperbaiki dengan tes
regresi di `tests/integrity.test.ts`:

| # | Temuan | Perbaikan |
| --- | --- | --- |
| P3 | Elemen asing langsung di `<Content>` dibuang | Disimpan dan ditulis balik di tempatnya (`extraBefore`, `contentTail`) |
| P4 | Atribut/elemen pembungkus `<DualDialogue>` dibuang | `dualWrapper` di paragraf pertama grup |
| P5 | Atribut `<Text>` hilang saat copy-paste di editor | Mark `fdx` ditulis ke DOM (`data-fdx-run`) dan dibaca balik; diuji di browser |
| P6 | Salinan dual dialogue bergabung dengan aslinya | Salinan dapat grup baru; saat simpan, maksimal 2 penutur per DualDialogue |
| P7 | Urutan elemen asing vs `<Text>` berubah | `childOrder` dicatat bila elemen datang setelah teks |
| P1 | Emoji/aksen bisa terpotong separuh di batas baris | Satu sel kisi = satu grafem (`Intl.Segmenter`), offset tetap UTF-16 |
| P2 | Huruf kapital mengubah panjang (ß → SS), offset page break meleset | Kapital tanpa mengubah panjang |

Gemini tidak bisa membaca repo; poin-poinnya (data basi saat split, undo/redo id, aksi 3 baris di dasar
halaman) dicek: perilaku sudah benar atau sudah dites.

## Catatan bukti (Desember 2026)

- PDF `naskah B` 18 halaman ternyata **buatan Claude di percakapan lain**, bukan alat profesional. Isinya
  1 halaman judul + 17 halaman naskah; Kinotura v0.3 juga 17 halaman. Tidak dipakai untuk kalibrasi.
  (Klaim "16 vs 18 karena spasi" di v0.2 dibandingkan dengan PDF ini, jadi bukan bukti.)
- Referensi profesional yang ada: naskah A (WriterDuet) → 446/446 baris dengan mode WriterDuet.
- Perlu: PDF WriterDuet untuk `Tes1.fdx` (naskah B versi WriterDuet) sebagai referensi kedua yang lebih
  banyak dialog, dan PDF Final Draft asli.
- HAR WriterDuet pemilik berisi kode JavaScript WriterDuet dan token login (refresh token) di isi respons.
  Kode WriterDuet tidak dipakai/ditiru; perilakunya dipelajari dari PDF dan setting yang terlihat.

## Referensi WriterDuet kedua (v0.4)

`Tes1.fdx` (naskah B, ekspor WriterDuet) + PDF-nya dari WriterDuet. Setelah alat banding mengabaikan nomor
adegan di margin: halaman 1–13 identik; sisanya beda di potongan dialog. Aturan WriterDuet yang
disimpulkan dari tiga potongan dialog di dua naskah (bukan dokumentasi WriterDuet):

1. Kurung (`(beat)`) boleh di baris terakhir halaman.
2. Kalau "(MORE)" mati, tidak ada baris yang dicadangkan untuknya.
3. Paragraf dialog pertama setelah nama tokoh tidak dipotong di tengah; ucapan dipindah utuh.
4. `TopOfNext="No"` (opsi "Tambahkan karakter di halaman berikutnya" mati) = nama tokoh tidak diulang.

Hasil mode WriterDuet: naskah A 446/446, naskah B 538/538. Mode standar tetap konvensi Final Draft
(kurung ikut dialognya, satu baris untuk (MORE), nama tokoh diulang).

`(CONT'D)` otomatis: WriterDuet tidak mencetaknya di dua PDF itu, walau opsinya dicentang dan ada kasus
jelas (TOKOH (V.O.) → aksi → TOKOH (V.O.)). Dugaan: WriterDuet menambahkannya saat mengetik (jadi teks),
bukan saat mencetak; naskah impor tidak kena. Belum dicek.

## Riset Final Draft & WriterDuet (8 Des 2026)

Sumber utama: **Final Draft 13 User Guide (Mac)**, PDF resmi
`https://www.finaldraft.com/downloads/manuals/fd13-user-guide-mac-exported.pdf` (dibaca utuh lewat
pdftotext; nomor halaman = halaman panduan). Halaman bantuan kb.finaldraft.com menolak akses otomatis (403),
jadi tidak dipakai. WriterDuet: halaman harga dan blog resmi (cuplikan pencarian; pembagian tier tidak jelas).

| Topik | Isi (kutipan/ringkasan) | Status | Di Kinotura |
| --- | --- | --- | --- |
| Revisi, teks dihapus | "Any lines from which text has been deleted will have a revision mark … next to them" (§1.13.5) | VERIFIED | v0.5: paragraf yang dihapus utuh menandai paragraf di tempatnya; Backspace (gabung) tidak |
| Revisi, warna halaman | Set revisi punya warna; opsi Show Page Colors mewarnai margin, PDF mewarnai seluruh halaman (§1.16.5) | VERIFIED | belum (PDF berwarna per set) |
| Kunci halaman, halaman "A", nomor adegan 12A, Omit Scene | Ada di menu Production (§1.13.1–1.13.12) | VERIFIED (ada) | belum |
| Page View | "realistic-looking pages … page numbers, dialogue breaks, mores, continueds, headers and footers"; tampilan bawaan (§1.8.3). Speed View = teks bersambung tanpa itu (§1.8.4) | VERIFIED | v0.5: tampilan halaman (tanpa header/footer di editor) dan tampilan alir |
| (MORE)/(CONT'D) | (MORE) di bawah dialog di dasar halaman, nama tokoh + (CONT'D) di atas halaman berikutnya (§1.11.3) | VERIFIED | sudah |
| (CONT'D) otomatis | Saat ucapan tokoh disela Action/General; "not inserted if a character's speech is continued from one scene to the next" (§1.11.3) | VERIFIED | sudah (reset tiap adegan) |
| (CONTINUED) adegan | Bawah: (CONTINUED), atas: (CONTINUED:) + nomor adegan, opsi nomor (2),(3); "not recommended for spec scripts" (§1.11.3) | VERIFIED | belum |
| Potong di kalimat | "Break Dialogue and Action at Sentences": mati = kalimat boleh terpotong di dasar halaman (§1.11.1) | VERIFIED | v0.5: dibaca dari PageLayout dan dipakai pagination |
| Scene heading/Shot | "never orphaned at the bottom of a page"; Shot "paginate just like scene headings" (§1.17) | VERIFIED | sudah |
| Dual Dialogue | "Positions two consecutive dialogue paragraphs side by side"; kursor di nama tokoh pertama, Format > Dual Dialogue (Cmd+D); ikon un-dual untuk membatalkan (§1.9.18) | VERIFIED | lebar kolom tidak disebut di panduan: UNVERIFIED |
| Index Cards | Kartu per adegan: judul adegan, ringkasan (Summary), sampai 9 kolom; Scene View menampilkan baris aksi pertama / judul / ringkasan (§1.8.6–1.8.9) | VERIFIED | v0.5: kartu adegan |
| Fitur lain | Beat Board + Outline Editor, Navigator, ScriptNotes, Alternate Dialogue (§1.10.1), Script Compare (§1.12.10), Tagging/breakdown, Reports, Speech Control, Watermark, Macros, Writing Stats, Sprint Timer, Collaboration, Bookmarks, Cast List (sitkom) | VERIFIED (ada) | sebagian; lihat daftar Pro |
| Format .fdx SceneProperties | Dua file contoh (rsdoiel/fdx, wildwinter/screenplay-tools): `<SceneProperties Length="2/8" Page="1" Title="">` | Title VERIFIED; `<Summary>` dan `Color` di dalamnya UNVERIFIED (hanya disebut kode pihak ketiga) | kartu menulis Title/Summary/Color hanya bila diisi pemilik |
| WriterDuet | Kartu per adegan, seret untuk mengurutkan; revisi dengan teks terhapus dicoret merah; watermark, PDF security, read-only lines di daftar fitur berbayar | sebagian VERIFIED (blog/pricing resmi), tier UNVERIFIED | |

## Pertanyaan terbuka

- Apakah Final Draft menjaga elemen/atribut XML asing waktu menyimpan ulang `.fdx`? (UNVERIFIED, tes
  dengan trial)
- Nilai `Version` di `<FinalDraft>` yang ditulis Final Draft versi sekarang (sementara `4`).
- `showOpenFilePicker` di Chrome Android: GPT bilang didukung sejak Chrome 132 (ngasih sumber: dokumen
  Chrome dan data kompatibilitas MDN), Gemini bilang jangan diandalkan. Kinotura cek dulu fiturnya ada
  atau nggak: kalau ada dipakai (tanpa filter tipe file di Android), kalau nggak ada pakai impor/ekspor.
  Yang terjadi beneran di HP pemilik: belum dites.
- Pengaturan Final Draft di luar `<Content>` (MoresAndContinueds, HeaderAndFooter, PrintSettings) ikut
  tersimpan tapi belum dipakai untuk layout/PDF Kinotura (kritik Gemini).
- Risiko versi basi antar perangkat (tanpa sync): impor .fdx selalu bikin naskah baru, nggak menimpa.
  Perlu penanda "terakhir diekspor" (kritik Gemini).
- Lebar kolom dual dialogue (sekarang 1.5–4.4 in dan 4.6–7.5 in) belum dicek dengan PDF Final Draft.
- Bentuk `<Summary>` dan atribut `Color` di `<SceneProperties>` untuk kartu adegan: UNVERIFIED (tes dengan
  trial Final Draft: buka file Kinotura yang kartunya diisi).
- Kecepatan di HP asli: diukur di Chromium dengan CPU 4x lebih lambat (naskah 131 halaman: median ketukan
  ±35–50 ms, jeda pagination ±60–80 ms di luar jalur ngetik). Perlu dicoba pemilik di HP-nya.
- Konvensi naskah Indonesia: `EXT.` vs `EKST.`, `CUT TO:` vs `POTONG KE:`. Kinotura menerima dua-duanya.
- Keluhan pribadi pemilik terhadap Final Draft/WriterDuet: belum ada, dicatat di `docs/CATATAN-KESEL.md`.

## Setting WriterDuet (dari screenshot pemilik) vs Kinotura v0.3

Sudah: kertas Letter/A4, nomor halaman di halaman 1, nomor adegan kiri/kanan + mulai dari, pisah dialog/
aksi, MORE/CONT'D, CONT'D otomatis, header/footer dengan isian, deteksi INT./EXT., TO:, nama tokoh,
"NAMA:", "(", saran otomatis, Enter/Tab tradisional, Ctrl+angka, mode mesin tik (Pro di WriterDuet),
watermark (Pro di WriterDuet), halaman judul, editor gelap.
Belum: (CONTINUED) adegan atas/bawah halaman, nomor lanjutan adegan, penomoran huruf (12A) otomatis,
kunci nomor adegan, kata sandi/kunci cetak PDF, spasi baris ketat/longgar (bukan standar), komentar,
multikolom (AV).

## Fitur Pro/Premium: sudah vs berikutnya (per v0.5)

Sudah: watermark per penerima, mode mesin tik, cari & ganti, laporan (adegan/tokoh/lokasi/durasi, CSV),
baca naskah bersuara per tokoh, mode revisi (set warna, *, RevisionID per potongan, <Revisions>), halaman
judul, nomor adegan, A4, header/footer, profil format (series, sitkom, teater, radio), Fountain,
**tampilan halaman + zoom, kartu adegan (seret untuk mengurutkan), dual dialogue berdampingan** (v0.5).

Berikutnya (urutan usulan): papan beat, catatan/komentar (ScriptNote FDX), kunci nomor adegan (12A) dan halaman (A/B),
(CONTINUED) adegan, bandingkan dua draf, dialog alternatif (Alternates Final Draft), outline/sekuens,
breakdown produksi (tag properti/kostum/lokasi + laporan), profil tokoh, target kata/halaman.
Butuh server (tidak gratis tanpa biaya hosting): kolaborasi realtime, sync awan. PDF berpassword butuh
pustaka enkripsi PDF (pdf-lib tidak punya).

## Rencana berikutnya (urutan kasar, per v0.2)

1. Pemilik uji v0.2 di HP, iPad, laptop dengan naskah asli.
2. Revision mode (warna halaman, tanda *, kunci halaman, nomor adegan terkunci A/B).
3. Dual dialogue berdampingan (editor dan PDF), mode baca halaman.
4. Cari & ganti, papan beat / kartu adegan, catatan.
5. Naskah AV dua kolom (iklan, video korporat).
6. Laporan tokoh/adegan, statistik.
7. Kalibrasi dengan PDF Final Draft asli (trial).
8. v1 → bungkus APK dan .exe.

## Rencana lama (v0.1)

1. Uji v0.1 di HP Android, iPad, laptop. Catat yang aneh.
2. Saran nama tokoh otomatis (SmartType), nomor adegan, halaman judul (edit + PDF), bold/italic di PDF.
3. (CONT'D) otomatis saat tokoh lanjut bicara setelah aksi, dual dialogue berdampingan.
4. Kalibrasi pagination dengan kunci jawaban Final Draft.
5. Revision mode (warna halaman, tanda *), cari & ganti, file proyek.
6. Profil format: series, sitkom single-cam dan multi-cam (dipisah), teater, radio. Istilah (CUT TO / POTONG
   KE, EXT. / EKST.) bisa diatur, elemennya tetap sama.
7. v1, lalu bungkus jadi APK dan .exe.
