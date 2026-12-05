# Kinotura

Free screenwriting app (film first; later series, sitcom, stage, radio). TypeScript + Vite + ProseMirror,
shipped as a PWA on GitHub Pages; APK (Android) and .exe (Windows) wrappers come after v1, not before.
The owner writes in casual Indonesian; reply the same way. UI text is Indonesian.

Read `docs/KEPUTUSAN.md` first: agreed decisions, the Final Draft parity plan, open questions, roadmap.

## Working rules
- The owner wants a sparring partner. ChatGPT and Gemini are also sparring partners: the owner relays
  their messages. Evaluate their claims on evidence, mark technical claims VERIFIED (source or test) or
  UNVERIFIED, and give the owner a copy-paste block when replying to them. The owner decides.
- When asking the owner to choose, use the choice dialog (AskUserQuestion), not a wall of text.
- The owner's scripts, reference PDFs and Final Draft files never go into git (`private/` is ignored).
  Test fixtures use made-up content.
- `.fdx` is the owner-facing file; the app's own model is canonical. Never put Kinotura-only data inside
  `.fdx`. Anything from an imported `.fdx` that Kinotura does not understand must survive a save.
- Pagination is computed on the character grid in `src/layout/paginate.ts`, never from the DOM. Element
  geometry lives in `src/model/elements.ts` and is unverified against Final Draft until calibrated.
- Never re-render paragraphs while an IME composition is active (`view.composing`): it breaks phone
  keyboards.

## Commands
- `npm test` (vitest), `npm run typecheck`, `npm run build`.
- After UI changes, check phone (390px), iPad (820px), desktop widths and dark mode with Playwright
  (preview with `KINOTURA_BASE=/ npx vite build` + `vite preview`).
- Push to `main` deploys to https://tendorethane-code.github.io/kinotura/ (needs the repo public and
  Pages source set to GitHub Actions).
