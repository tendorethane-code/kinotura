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
  // Names between brackets.
  cast: '<path d="M7 5.5c-2.6 3.6-2.6 9.4 0 13M17 5.5c2.6 3.6 2.6 9.4 0 13"/><path d="M9.5 10h5M9.5 14h5"/>',
  video: '<rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M10.3 9.3v5.4l4.4-2.7z"/>',
  audio: '<path d="M12 4.5a2.6 2.6 0 0 1 2.6 2.6v4.4a2.6 2.6 0 0 1-5.2 0V7.1A2.6 2.6 0 0 1 12 4.5z"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3"/>',
  av: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M12 4.5v15"/><path d="M6.5 10v4l3-2zM15 9.5h3M15 12h3M15 14.5h2"/>',
  left: '<path d="M14.5 5.5 8 12l6.5 6.5"/>',
  right: '<path d="M9.5 5.5 16 12l-6.5 6.5"/>',
  warn: '<path d="M12 4.5 21 19.5H3z"/><path d="M12 10.2v4.3"/><circle class="dot" cx="12" cy="17" r=".9"/>',
  cloud: '<path d="M7.2 18.5a4.2 4.2 0 0 1-.5-8.4 5.6 5.6 0 0 1 10.8 1 3.8 3.8 0 0 1-.6 7.4z"/><path d="M12 16.5v-5M9.9 13.4l2.1-2.1 2.1 2.1"/>',
  // tools
  undo: '<path d="M9 14 4.5 9.5 9 5"/><path d="M4.5 9.5H14a5.5 5.5 0 0 1 0 11h-3"/>',
  redo: '<path d="M15 14l4.5-4.5L15 5"/><path d="M19.5 9.5H10a5.5 5.5 0 0 0 0 11h3"/>',
  bulb: '<path d="M9 17.5h6M10 20.5h4"/><path d="M12 3.5a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.1v1.1h5v-1.1c0-.8.4-1.6 1.1-2.1A6 6 0 0 0 12 3.5Z"/><path d="M12 13.5v4"/>',
  drawer: '<path d="M4 13.5h4.2l1.3 2.3h5l1.3-2.3H20V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1Z"/><path d="M4 13.5 6.3 6h11.4L20 13.5"/><path d="M9 9.5h6"/>',
  find: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  dual: '<rect x="3.5" y="5" width="7.5" height="14" rx="1.5"/><rect x="13" y="5" width="7.5" height="14" rx="1.5"/><path d="M5.8 9h3M5.8 12h3M15.3 9h3M15.3 12h3"/>',
  revision: '<path d="M12 4v8M8.5 6l7 4M15.5 6l-7 4"/><path d="M5 18.5h14"/>',
  read: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6"/>',
  swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
  // rail / documents
  docs: '<path d="M7 3.5h7l4.5 4.5v12.5H7z"/><path d="M14 3.5V8h4.5"/><path d="M4.5 7v15h11"/>',
  scenes: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle class="dot" cx="4.8" cy="6.5" r="1.3"/><circle class="dot" cx="4.8" cy="12" r="1.3"/><circle class="dot" cx="4.8" cy="17.5" r="1.3"/>',
  cards: '<rect x="3.5" y="4" width="7.5" height="7" rx="1.6"/><rect x="13" y="4" width="7.5" height="7" rx="1.6"/><rect x="3.5" y="13" width="7.5" height="7" rx="1.6"/><rect x="13" y="13" width="7.5" height="7" rx="1.6"/>',
  // Three acts on two lines: the plan above, the script below.
  story: '<path d="M3.5 8h4.5M10.5 8h6M19 8h1.5"/><path d="M3.5 15.5h6.5M12.5 15.5h3.5"/><path d="M9.2 4.5v5M11.2 13v5"/><circle class="dot" cx="19.2" cy="15.5" r="1.5"/>',
  // Three lanes over a page of text.
  lanes: '<path d="M3.5 5h8M14 5h6.5M3.5 9h4.5M10.5 9h10"/><path d="M6 13.5v7M10 14h10.5M10 17.2h10.5M10 20.4h6"/>',
  // Scenes climbing through time, with one step back.
  timeline: '<path d="M4 4v16h16.5"/><path d="M7.5 16.5l3.5-4 2.5 2.5 6-8"/><circle class="dot" cx="11" cy="12.5" r="1.3"/><circle class="dot" cx="19.5" cy="7" r="1.3"/>',
  // Beats pinned on a board, one of them being moved.
  beats: '<path d="M3.5 4.5h17"/><rect x="4" y="8" width="6.5" height="4.5" rx="1.3"/><rect x="4" y="15.5" width="6.5" height="4.5" rx="1.3"/><path d="M14.3 9.2l5.6-1.3 1 4.3-5.6 1.3z"/><path d="M13.5 20h6.5"/>',
  // Two people; the first one speaks.
  people: '<circle cx="8.5" cy="9" r="3"/><path d="M2.8 19.5c.7-3.4 2.9-5.1 5.7-5.1s5 1.7 5.7 5.1"/><path d="M15.2 11.6a2.7 2.7 0 1 0-.6-5"/><path d="M16.8 14.6c2.2.3 3.7 1.9 4.3 4.9"/>',
  // A schedule strip on a clapper: what the crew works from.
  production: '<path d="M4 9.5h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M4.3 9.5 3.6 6.4l15.6-3.2.7 3.1z"/><path d="M8.6 5.4l1.6 2.7M13.3 4.4l1.6 2.7"/><path d="M7.5 13h4M7.5 16.3h9"/>',
  report: '<path d="M5 20V11M10 20V5M15 20v-6M20 20V8"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>',
  script: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M9 11.5h6M9 14.5h6M9 17.5h3.5"/>',
  titlepage: '<rect x="5.5" y="3.5" width="13" height="17" rx="1.5"/><path d="M9 9h6M10 12h4"/>',
  pad: '<path d="M14.5 4.5l5 5L9 20H4v-5z"/><path d="M12.5 6.5l5 5"/>',
  note: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 11.5h7M8.5 15h4"/>',
  // controls
  play: '<path d="M8 5.5v13a.8.8 0 0 0 1.2.7l10.3-6.5a.8.8 0 0 0 0-1.4L9.2 4.8A.8.8 0 0 0 8 5.5z"/>',
  pause: '<rect x="6.5" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.2"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  up: '<path d="M6 14.5l6-6 6 6"/>',
  down: '<path d="M6 9.5l6 6 6-6"/>',
  more: '<circle class="dot" cx="5.5" cy="12" r="1.4"/><circle class="dot" cx="12" cy="12" r="1.4"/><circle class="dot" cx="18.5" cy="12" r="1.4"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h11"/>',
  drag: '<circle class="dot" cx="9" cy="6.5" r="1.3"/><circle class="dot" cx="15" cy="6.5" r="1.3"/><circle class="dot" cx="9" cy="12" r="1.3"/><circle class="dot" cx="15" cy="12" r="1.3"/><circle class="dot" cx="9" cy="17.5" r="1.3"/><circle class="dot" cx="15" cy="17.5" r="1.3"/>',
  export: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 13.5v5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-5"/>',
  open: '<path d="M3.5 7.5V18A1.5 1.5 0 0 0 5 19.5h14a1.5 1.5 0 0 0 1.5-1.5V9.5A1.5 1.5 0 0 0 19 8h-7l-2-2.5H5A1.5 1.5 0 0 0 3.5 7z"/><path d="M12 16.5v-6M9.5 13 12 10.5 14.5 13"/>',
  bolt: '<path d="M13.5 3 5.5 13.5h6L10.5 21l8-10.5h-6z"/>',
  pdf: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M8.5 16.5v-4h1.6a1.2 1.2 0 0 1 0 2.4H8.5M13 12.5v4h1a2 2 0 0 0 0-4z"/>',
  fdx: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M9 12.5h6M9 15.5h6M9 18h3.5"/><path d="M8.6 9.5h2.4"/>',
  // A folder box with the K2 clapper's slanted bar: everything of one script.
  project: '<path d="M4 9.5h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z"/><path d="M4 9.5 5.6 5A1.4 1.4 0 0 1 7 4h10a1.4 1.4 0 0 1 1.4 1L20 9.5"/><path d="M9.5 13h5"/><path d="M12 4v5.5"/>',
  doc: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M9 11.5h6M9 14.5h6M9 17.5h3.5"/>',
  fountain: '<path d="M6 3.5h8l4 4v13H6z"/><path d="M14 3.5v4h4"/><path d="M12 18.5c-1.8 0-3-1.2-3-2.8 0-1.8 3-4.7 3-4.7s3 2.9 3 4.7c0 1.6-1.2 2.8-3 2.8z"/>',
  center: '<path d="M4 6h16M7.5 10.5h9M4 15h16M8.5 19.5h7"/>',
  newpage: '<path d="M6 3.5h12v6H6zM6 14.5h12v6H6z"/><path d="M3 12h2M8 12h2M14 12h2M19 12h2"/>',
  caps: '<path d="M3.5 18 7.5 6l4 12M5 14h5"/><path d="M13.5 18 17 9l3.5 9M14.6 15.2h4.8"/>',
  // One line, two ways.
  alts: '<path d="M4 7h10M4 11h7"/><path d="M4 17.5h7"/><path d="M15.5 13.5l3-3 3 3M18.5 10.5v6a3 3 0 0 1-3 3H14"/>',
  // A word struck out, its successor underlined.
  track: '<path d="M4 7.5h9"/><path d="M5.5 5h6M5.5 10h6"/><path d="M11 15h8M11 18.8h8"/><path d="M16.5 4.5l1.6 1.6 3-3.2"/>',
  comment: '<path d="M5.5 4.5h13A1.5 1.5 0 0 1 20 6v9a1.5 1.5 0 0 1-1.5 1.5H13L8.5 20v-3.5h-3A1.5 1.5 0 0 1 4 15V6a1.5 1.5 0 0 1 1.5-1.5z"/><path d="M8.5 10.5h7"/>',
  bookmark: '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.3L6 20V5a1 1 0 0 1 1-1z"/>',
  // Pen leaving a note in the margin.
  mark: '<path d="M4 5.5h8M4 10h5M4 14.5h4"/><path d="M18.2 6.2l2.6 2.6-7.6 7.6-3.4.8.8-3.4z"/><path d="M12 20.5h8"/>',
  voice: '<path d="M5 10v4M8.5 7.5v9M12 4.5v15M15.5 8v8M19 10.5v3"/>',
  folder: '<path d="M3.5 7.5V18A1.5 1.5 0 0 0 5 19.5h14a1.5 1.5 0 0 0 1.5-1.5V9.5A1.5 1.5 0 0 0 19 8h-7l-2-2.5H5A1.5 1.5 0 0 0 3.5 7z"/>',
  timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 9.5v4l2.5 1.8M9.5 3.5h5M12 3.5v3M18 6.5l1.3 1.3"/>',
  compare: '<path d="M5 4.5h5.5v15H5zM13.5 4.5H19v15h-5.5z"/><path d="M7 8.5h1.5M7 12h1.5M15.5 12H17M15.5 15.5H17"/>',
  table: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 10h17M3.5 14.5h17M9.5 10v9"/>',
  trash: '<path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12.5a1 1 0 0 0 1 .9h7a1 1 0 0 0 1-.9l1-12.5"/><path d="M10 11v6M14 11v6"/>',
  history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/><path d="M12 8v4.2l2.8 1.8"/>',
  // One idea, three that grew from it.
  mind: '<rect x="3.5" y="9" width="7.5" height="6" rx="2"/><path d="M11 12h2.2M13.2 12c2 0 .8-6 3-6M13.2 12c2 0 .8 6 3 6M13.2 12h3"/><circle cx="18.3" cy="6" r="2"/><circle cx="18.3" cy="12" r="2"/><circle cx="18.3" cy="18" r="2"/>',
  branch: '<circle cx="5.8" cy="12" r="2.3"/><path d="M8.1 12h3M11.1 12c2.6 0 1.6-5.5 4.4-5.5M11.1 12c2.6 0 1.6 5.5 4.4 5.5"/><circle cx="17.8" cy="6.5" r="2.3"/><circle cx="17.8" cy="17.5" r="2.3"/>',
  link: '<circle cx="6" cy="17" r="2.6"/><circle cx="18" cy="7" r="2.6"/><path d="M8 15.4c4-3 2.6-5.2 7.8-7"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.6" cy="9.8" r="1.5"/><path d="M4 16.8l4.8-4 3.4 2.8 3.6-4.2 4.6 4.6"/>',
  tidy: '<rect x="3.5" y="9.5" width="5" height="5" rx="1.3"/><path d="M8.5 12h4M12.5 5.5v13M12.5 5.5H15M12.5 12H15M12.5 18.5H15"/><path d="M16.5 5.5h4M16.5 12h4M16.5 18.5h4"/>',
  // The script on the left, something else beside it.
  split: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M13 4.5v15"/><path d="M6.3 9h4M6.3 12h4M6.3 15h2.2"/><path d="M16 10.2h2M16 13.8h2"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/>',
  cursor: '<path d="M9 4.5h2a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H9M15 4.5h-2a1 1 0 0 0-1 1M15 19.5h-2a1 1 0 0 1-1-1M9.5 12h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M6.5 13.5h.01M17 13.5h.01M9.5 14h5"/>',
  library: '<path d="M5 4.5h4v15H5zM10.5 4.5h4v15h-4z"/><path d="m16.2 5.6 3.6-1 3.2 14.6-3.6.8z" transform="translate(-1.4 .4)"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  shield: '<path d="M12 3.5l7 2.8v5.4c0 4.2-2.9 7.4-7 8.8-4.1-1.4-7-4.6-7-8.8V6.3z"/><path d="M9 12l2.1 2.1L15.3 10"/>',
  // Toolbar: hide (chevron up under a bar) / show (chevron down)
  tbhide: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><path d="M3.5 9.5h17"/><path d="M9 15.5l3-3 3 3"/>',
  tbshow: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.2"/><path d="M3.5 9.5h17"/><path d="M9 12.5l3 3 3-3"/>',
  view: '<path d="M7 3.5h7l4.5 4.5v12.5H7z"/><path d="M14 3.5V8h4.5"/><path d="M9.5 12h6M9.5 15h6M9.5 18h3.5"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  unlock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/>',
  film: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M7.5 4.5v15M16.5 4.5v15M3.5 9h4M3.5 15h4M16.5 9h4M16.5 15h4"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 20.5h6M12 17v3.5"/>',
  sitcom: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8.5 10.5a1 1 0 1 0 0 .1M15.5 10.5a1 1 0 1 0 0 .1M9 13.5c1.7 1.3 4.3 1.3 6 0"/><path d="M9 20.5h6"/>',
  stage: '<path d="M3 4.5h18M4.5 4.5c0 5 1.5 8 4 9.5M19.5 4.5c0 5-1.5 8-4 9.5"/><path d="M3 19.5h18M6 19.5v-3h12v3"/>',
  radio: '<rect x="3.5" y="8" width="17" height="12" rx="2"/><path d="M7 8l9-4.5"/><circle cx="15.5" cy="14" r="2.6"/><path d="M6.5 12.5h4M6.5 15.5h4"/>',
};

export function icon(name: string, cls = ''): string {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] ?? P.general}</svg>`;
}
