# Riset: fitur struktur Final Draft 13 dan alat produksi (2026-12-08)

Sumber dibaca langsung; kb.finaldraft.com menolak akses otomatis (403), jadi isi KB belum terbaca.

## Final Draft 13 (VERIFIED)
- Panduan resmi FD13 (§1.18 Outline Editor, §1.8.12.2 Structure Lines, §1.19 Navigator, §1.21 Tagging):
  - Outline Editor: jalur (lanes) tak terbatas, penanda beat bisa ditarik/dilebarkan per halaman; lebar penanda
    mengubah "Goal" halaman beat di Beat Board; jalur Script (read-only) berisi awal judul scene berwarna.
  - Outline Elements: Summary, Outline 1, Outline 2, Outline 3, Note (paragraf naskah tingkat header).
  - Structure Lines: garis vertikal berwarna di kiri halaman per Outline element (act/sequence/scene); default
    tersembunyi; warna scene dari Navigator; bisa ikut dicetak ke PDF.
  - Navigator > Characters: Character (rename dari tabel), Dialogues (per paragraf), Highlight Color/Dialogues,
    Scenes, Speaking Scenes, Non-Speaking Scenes, Voice (aktor TTS), Traits (Age, Disability, Ethnicity, Gender,
    Occupation, Orientation, Role, bisa ditambah); Inclusivity Analysis: 3 grafik (Characters, Dialogue, Scenes),
    dua trait, "Scenes with N or more ..."; ekspor CSV, filter.
  - Navigator > Script: Order, Color, Intro, Length (1/8), Location, Page, Scene #, Title, Script, Summary, Tags,
    Tag Categories, Characters, Character Arcs; filter; CSV.
  - Tagging (breakdown): kategori bisa diubah bebas; "There is no need for a separate program"; tag juga untuk
    penulis (A/B/C story, fungsi, emosi). Ekspor **Scheduling Export (.sex)** untuk EP Scheduling.
- finaldraft.com/learn/final-draft-quick-start: FD13 baru = Navigator 2.0, Typewriter, Emoji, Midnight Mode,
  Structure Lines, Custom Color PDFs, Writing Stats (sprint, bagikan ke sosial). Navigator 2.0 (Characters):
  "Track how much screen time each character gets, see how often different characters interact, even assign
  characters voices" → interaksi tokoh VERIFIED sebagai fitur iklan; **cara hitungnya UNVERIFIED**.
  Fitur FD12+: Collaboration (naskah + Beat Board realtime), PDF Import, Focus Mode, Track Changes, Flow Lines di
  Beat Board, ScriptNotes popover. FD Cloud: ScriptNotes berbalas, peran & izin, Vault.
- finaldraft.com/products/final-draft: USD 249,99; Windows 11/macOS 12; **tidak ada untuk iPad/iPhone** (app terpisah
  Final Draft Go). Celah Kinotura: semua perangkat, gratis.
- Video resmi (untuk dirangkum Gemini): -EUksm04ov4 (What's New), nk73fnWxx_s (Outline Elements), eGY4JQ77oWU
  (Outline Editor), 3eUwfuu2IcI (Beat Board), IUxYt0UrnI8 (ScriptNotes), Zhxw-pDGUbk (1-2-3 Workflow),
  bzMgRoAX1i4 (Structure Lines), Xcb8j5rKfto (Typewriter), -fcvGetFg4g (Navigator Script), tis7MnjQc7o (Writing
  Stats), GUrb55-iJ3E (Custom Color PDFs), TUIs7PsAudU (Navigator Characters), KaNDvz-ENA4 (Collaboration),
  Xvdtd6e-QmU (PDF Import), 2owyLjFylqM (Track Changes), NSDrWpQal1k (Flow Lines), co0AOcKLbWw (dari pemilik).

## Produksi: breakdown, stripboard, call sheet
- StudioBinder (studiobinder.com/script-breakdown-software, /film-scheduling-software, /blog/what-is-a-call-sheet):
  - Breakdown: kategori bisa dibuat sendiri, warna standar industri, cast ID otomatis untuk tokoh berdialog,
    Element Manager, gabung tokoh, catatan scene, estimasi waktu (prep/shoot), omit scene. Impor PDF/FDX/Fountain/TXT.
    Ekspor CSV + PDF; laporan breakdown summary, element list, DOOD, shooting schedule.
  - Stripboard: strip per scene, banner (makan, pindah lokasi, catatan), boneyard, duplikat jadwal, day break
    otomatis per jumlah halaman/estimasi waktu, sortir otomatis per setting, siang/malam, INT/EXT. Laporan:
    shooting schedule, one-liner, DOOD (Day Out of Days: grid kerja/hold/off pemain), breakdown sheet, daily sides.
  - Call sheet (umumnya dibuat 1st AD): judul & perusahaan, tanggal/jam, call time (umum, pemain, kru), cuaca +
    terbit/terbenam, rumah sakit terdekat (UGD 24 jam), parkir, kontak penting (UPM, 1st AD, sutradara), lokasi,
    jadwal hari itu (scene, makan, pindah lokasi), daftar pemain & kru + kontak, catatan departemen, kanal HT.
    Singkatan: SW, W, WF, SWF, O/C, N/C, PU, HMU/MUA/WD, BG, D/N, I/E.
- Movie Magic Scheduling (mms-docs.ep.com): file asli .mmsx; .msd = MMS6 lama (masih bisa diekspor); .mbl ke Movie
  Magic Budgeting. Dukungan .sex/.fdx tidak disebut di halaman itu (sumber lain bilang MMS bisa impor .fdx dan .sex):
  **format .sex/.msd/.mmsx tidak terdokumentasi publik → UNVERIFIED, jangan janji kompatibel**. Yang aman: CSV, PDF,
  iCal, dan .fdx bertag.

## Kesimpulan untuk Kinotura
- FD13 punya tagging + ekspor .sex, tapi stripboard/DOOD/call sheet ada di program lain (Movie Magic Scheduling,
  StudioBinder berbayar). Peluang: naskah → breakdown → stripboard → DOOD → call sheet dalam satu app gratis, di HP.
- Data inti harus satu: scene ID stabil (sama dengan fitur struktur), elemen breakdown sebagai tag pada rentang teks.
- Data pribadi kru/pemain (nomor HP) di call sheet: simpan lokal/di Drive pemilik, jangan pernah di .fdx.

## Tambahan 2026-12-08 (blog + halaman fitur resmi)
- finaldraft.com/blog/final-draft-13-is-here: Navigator 2.0 = tambah/ubah/urutkan tab, pilih kolom, filter per tab,
  ekspor tabel, edit di sel, **urutkan baris = ubah urutan naskah**, tab Characters, suara tokoh, warna sorot, rename
  tokoh di Beat Board + naskah. Outline Editor bisa diatur (tambah/ubah nama/indent lane). Structure Lines: warna dari
  naskah, Navigator, lane Script; bisa ikut PDF; beat dikirim ke naskah membawa warnanya. Writing Stats: waktu menulis,
  halaman ditambah, per hari/minggu/bulan/tahun, Sprint Timer.
- finaldraft.com/blog/the-big-picture-how-to-navigate-every-element-of-your-script: tab Script menggabungkan Scenes +
  Tags lama; kolom Script = daftar isi paragraf struktur; filter nama tokoh → semua tempat ia muncul; "one page equates to
  one minute of screen time" (aturan umum, bukan rumus Navigator yang terbukti).
- finaldraft.com/blog/importing-a-pdf-into-final-draft (FD12): PDF berbasis teks → naskah + halaman judul; perbaikan lewat
  Change Element To, Tools > Reformat, Format Assistant (cek pelanggaran format, Fix/Next).
- finaldraft.com/products/features + /products/whats-new-fd13: SmartType, **dialog alternatif ("multiple versions of
  dialogue")**, Track Changes + komentar, kolaborasi realtime naskah + Beat Board, autosave, Sprint, Goals & Stats,
  Tagging untuk produksi (props, wardrobe), laporan untuk breakdown/budget, Revision Mode (warna, lock pages, omit
  scenes). FD13 hanya Mac/Windows, tidak di Chromebook/iPad; Final Draft Go hanya iPhone.
- kb.finaldraft.com: 403 untuk akses otomatis. Judul artikel dari mesin pencari: "Using the Characters Navigator",
  "How do I manage tabs and columns in the Navigator in Final Draft 13?", "How do I generate and modify a Cast List?",
  "Can Final Draft generate a Shot List?". Isi artikel belum terbaca (pemilik bisa copas bila perlu).
- Blog: hanya halaman 1 indeks yang bisa dibaca (147 halaman indeks; ?p=2 redirect loop), isinya kebanyakan artikel
  penulisan, bukan fitur.
