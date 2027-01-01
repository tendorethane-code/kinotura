# Kinotura

**START HERE: read `docs/PROGRESS.md` (highest-numbered point first), then `docs/TUGAS.md` (the work list in force), then
`docs/SESI-LANJUTAN.md` completely before doing anything.** The last one is the older handoff: owner, protocols, history.

Free screenwriting app (film, series, sitcom, stage, radio). TypeScript + Vite + ProseMirror,
shipped as a PWA on GitHub Pages; APK (Android) and .exe (Windows) wrappers are part of v1, done last
(decision 65).
The owner writes in casual Indonesian; reply the same way. UI text is Indonesian.

Then read `docs/KEPUTUSAN.md`: agreed decisions, the Final Draft parity plan, open questions, roadmap.

## Working rules
- The owner wants a sparring partner. ChatGPT and Gemini are also sparring partners: the owner relays
  their messages. Evaluate their claims on evidence, mark technical claims VERIFIED (source or test) or
  UNVERIFIED, and give the owner a copy-paste block when replying to them. The owner decides.
- When asking the owner to choose, use the choice dialog (AskUserQuestion), not a wall of text.
- Never promise to "report back later": work only happens during your turn. After any context compaction, reread
  `docs/SESI-LANJUTAN.md` (section ★) fully before acting. Check every UI change on phone, iPad Pro M4 11"/13" (both
  orientations), laptop and dark mode; no native browser dialogs or `<select>` pickers in owner-facing UI.
- The owner never opens the repo or Markdown files: show status, the work list (`docs/TUGAS.md`) and
  step-by-step test instructions in chat. The owner relays to ChatGPT/Gemini, checks the live site and decides.
- The owner's scripts, reference PDFs and Final Draft files never go into git (`private/` is ignored).
  Test fixtures use made-up content.
- `.fdx` is the owner-facing file; the app's own model is canonical. Never put Kinotura-only data inside
  `.fdx`. Anything from an imported `.fdx` that Kinotura does not understand must survive a save.
- Pagination is computed on the character grid in `src/layout/paginate.ts`, never from the DOM. Element
  geometry: format profiles in `src/model/elements.ts`, overridden by the imported .fdx ElementSettings and
  paragraph attributes. Unverified against Final Draft until calibrated with Final Draft PDFs.
- Layout regression check against a reference PDF: `npx tsx tools/dump-layout.ts x.fdx > l.json &&
  python3 tools/compare_pdf.py ref.pdf l.json --skip <title pages>` (owner's files live in `private/`).
  With `AUTO_CONTD=off WD=1` the owner's two WriterDuet PDFs must stay 446/446 (naskah-a) and 538/538
  (naskah-b-writerduet, `--skip 2`).
- Never re-render paragraphs while an IME composition is active (`view.composing`): it breaks phone
  keyboards.

## Commands
- `npm test` (vitest), `npm run typecheck`, `npm run build`.
- After UI changes, check phone (390px), iPad (820px), desktop widths and dark mode with Playwright
  (preview with `KINOTURA_BASE=/ npx vite build` + `vite preview`).
- Push to `main` deploys to https://tendorethane-code.github.io/kinotura/ (needs the repo public and
  Pages source set to GitHub Actions).
