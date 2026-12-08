// One icon set for the whole app: 24×24, 1.8px rounded strokes, no fills except dots. Drawn for
// Kinotura (not copied from any product).

const P: Record<string, string> = {
  // elements
  scene: '<path d="M4 10h16v8.5A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M4 10l1.2-4.2A1.5 1.5 0 0 1 7 4.7l12.3 2.1-.7 3.2"/><path d="M9.5 5.6 8 10M14.3 6.4 12.8 10"/>',
  action: '<path d="M4 6h16M4 10.5h16M4 15h16M4 19.5h9"/>',
  character: '<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20c1.1-3.9 3.9-5.8 7.2-5.8s6.1 1.9 7.2 5.8"/>',
  parenthetical: '<path d="M9 4.5c-3.3 4.2-3.3 10.8 0 15M15 4.5c3.3 4.2 3.3 10.8 0 15"/>',
  dialogue: '<path d="M5.5 5h13A1.5 1.5 0 0 1 20 6.5v8a1.5 1.5 0 0 1-1.5 1.5H11l-4.5 3.5V16h-1A1.5 1.5 0 0 1 4 14.5v-8A1.5 1.5 0 0 1 5.5 5z"/><path d="M8 9.2h8M8 12h5"/>',
  transition: '<path d="M4 8.5h14l-3.5-3.5M20 15.5H6l3.5 3.5"/>',
  shot: '<rect x="3" y="7" width="12.5" height="10" rx="2"/><path d="M15.5 11 21 8v8l-5.5-3"/>',
  general: '<path d="M6 6h12M12 6v13M9.5 19h5"/>',
  act: '<path d="M5.5 21V4.5h11.5l-2 3.8 2 3.7H5.5"/>',
  endact: '<path d="M5.5 21V4.5h11.5l-2 3.8 2 3.7H5.5"/><path d="M9 8.3l1.6 1.6 3-3.1"/>',
  lyrics: '<path d="M9 17.5V6.2l10-2.2v11.2"/><circle cx="6.8" cy="17.6" r="2.3"/><circle cx="16.8" cy="15.3" r="2.3"/>',
  sfx: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6M18.3 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  music: '<path d="M10 17.5V5l8-1.5v11"/><circle cx="7.8" cy="17.6" r="2.3"/><circle cx="15.8" cy="15" r="2.3"/><path d="M10 9l8-1.5"/>',
  // tools
  undo: '<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3"/>',
  redo: '<path d="M15 14l4.5-4.5L15 5"/><path d="M19.5 9.5H10a5.5 5.5 0 0 0 0 11h3"/>',
  find: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  dual: '<rect x="3.5" y="5" width="7.5" height="14" rx="1.5"/><rect x="13" y="5" width="7.5" height="14" rx="1.5"/><path d="M5.8 9h3M5.8 12h3M15.3 9h3M15.3 12h3"/>',
  revision: '<path d="M12 4v8M8.5 6l7 4M15.5 6l-7 4"/><path d="M5 18.5h14"/>',
  read: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6"/>',
  swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
  // rail / documents
  docs: '<path d="M7 3.5h7l4.5 4.5v12.5H7z"/><path d="M14 3.5V8h4.5"/><path d="M4.5 7v15h11"/>',
  scenes: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r="1.3"/><circle cx="4.8" cy="12" r="1.3"/><circle cx="4.8" cy="17.5" r="1.3"/>',
  cards: '<rect x="3.5" y="4" width="7.5" height="7" rx="1.6"/><rect x="13" y="4" width="7.5" height="7" rx="1.6"/><rect x="3.5" y="13" width="7.5" height="7" rx="1.6"/><rect x="13" y="13" width="7.5" height="7" rx="1.6"/>',
  report: '<path d="M5 20V11M10 20V5M15 20v-6M20 20V8"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  script: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M9 11.5h6M9 14.5h6M9 17.5h3.5"/>',
  titlepage: '<rect x="5.5" y="3.5" width="13" height="17" rx="1.5"/><path d="M9 9h6M10 12h4"/>',
  pad: '<path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12.5 6.5l5 5"/>',
  note: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
};

export function icon(name: string, cls = ''): string {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] ?? P.general}</svg>`;
}
