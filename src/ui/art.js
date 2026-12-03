// Hand-drawn inline SVG. Colors live in styles/main.css (classes), so the palette stays in CSS.
const NS = 'http://www.w3.org/2000/svg';

function node(tag, attrs = {}, children = []) {
  const el = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, String(value));
  }
  el.append(...children);
  return el;
}
const rect = (cls, x, y, width, height, extra = {}) =>
  node('rect', { class: cls, x, y, width, height, ...extra });
const circle = (cls, cx, cy, r) => node('circle', { class: cls, cx, cy, r });
const ellipse = (cls, cx, cy, rx, ry) => node('ellipse', { class: cls, cx, cy, rx, ry });
const path = (cls, d) => node('path', { class: cls, d });
const group = (cls, children, extra = {}) => node('g', { class: cls, ...extra }, children);

/** Gradients and clip paths shared by every drawing. Mount once, in the page body. */
export function artDefs() {
  const gradient = (id, stops) =>
    node('radialGradient', { id }, stops.map(([cls, offset]) => node('stop', { class: cls, offset })));
  return node('svg', { class: 'art-defs', width: 0, height: 0, 'aria-hidden': 'true', focusable: 'false' }, [
    node('defs', {}, [
      gradient('hh-warm', [['stop-warm-a', '0'], ['stop-warm-b', '0.35'], ['stop-warm-c', '1']]),
      gradient('hh-cold', [['stop-cold-a', '0'], ['stop-cold-b', '0.4'], ['stop-cold-c', '1']]),
      gradient('hh-attic', [['stop-warm-a', '0'], ['stop-warm-b', '0.3'], ['stop-warm-c', '1']]),
      gradient('hh-moon', [['stop-moon-a', '0'], ['stop-moon-b', '0.5'], ['stop-moon-c', '1']]),
      node('clipPath', { id: 'hh-roof-clip' }, [
        node('polygon', { points: '0,160 300,14 600,160' }),
      ]),
    ]),
  ]);
}

/** Furniture on the left of a room, drawn between y=42 and y=82. */
const FURNITURE = [
  // Bookshelf
  () => [
    rect('art-furn', 8, 44, 46, 38),
    rect('art-furn-inner', 11, 47, 40, 32),
    rect('art-furn', 11, 58, 40, 2),
    rect('art-furn', 11, 69, 40, 2),
    ...[[13, 4, 'a'], [18, 3, 'b'], [22, 5, 'c'], [28, 4, 'a'], [33, 3, 'b'], [37, 5, 'a'], [43, 4, 'c']]
      .map(([x, w, tone]) => rect(`art-book-${tone}`, x, 49, w, 9)),
    ...[[13, 5, 'b'], [19, 4, 'c'], [24, 3, 'a'], [38, 5, 'b']]
      .map(([x, w, tone]) => rect(`art-book-${tone}`, x, 60, w, 9)),
    circle('art-bone', 20, 74, 3.5),
    rect('art-brass', 36, 72, 8, 6, { rx: 1.5 }),
  ],
  // Grandfather clock
  () => [
    rect('art-furn', 18, 42, 24, 40),
    rect('art-furn-inner', 21, 45, 18, 16),
    circle('art-clock-face', 30, 53, 6.5),
    path('art-clock-hand', 'M30 53 V48.5 M30 53 L33.5 55'),
    rect('art-furn-inner', 25, 64, 10, 15),
    circle('art-brass', 30, 73, 3),
  ],
  // Armchair
  () => [
    path('art-furn', 'M14 82 V56 Q14 47 24 47 H34 Q44 47 44 56 V82 Z'),
    rect('art-furn-inner', 14, 68, 30, 10),
    rect('art-furn', 8, 62, 8, 20, { rx: 3 }),
    rect('art-furn', 42, 62, 8, 20, { rx: 3 }),
    rect('art-furn-dark', 17, 52, 24, 12, { rx: 4 }),
  ],
  // Bed
  () => [
    rect('art-furn', 8, 48, 6, 34),
    rect('art-furn', 52, 62, 4, 20),
    rect('art-furn-inner', 14, 66, 38, 10),
    rect('art-blanket', 24, 62, 28, 14, { rx: 3 }),
    ellipse('art-pillow', 20, 63, 6, 3.5),
  ],
  // Cauldron
  () => [
    rect('art-furn-dark', 16, 78, 3, 6),
    rect('art-furn-dark', 41, 78, 3, 6),
    path('art-furn', 'M12 66 Q12 82 30 82 Q48 82 48 66 Z'),
    ellipse('art-furn-inner', 30, 66, 18, 4),
    circle('art-bubble', 26, 61, 3),
    circle('art-bubble', 34, 57, 2),
    circle('art-bubble', 31, 51, 1.5),
  ],
  // Piano
  () => [
    rect('art-furn-inner', 6, 50, 50, 5),
    rect('art-furn', 8, 55, 46, 27),
    rect('art-keys', 12, 58, 38, 8),
    path('art-key-line', 'M16 58 V66 M21 58 V66 M26 58 V66 M31 58 V66 M36 58 V66 M41 58 V66 M46 58 V66'),
    rect('art-furn-dark', 12, 72, 38, 2),
  ],
];

export const FURNITURE_COUNT = FURNITURE.length;

const windowArt = () =>
  group('art-window', [
    rect('art-frame', 10, 8, 34, 30),
    rect('art-glass', 13, 11, 28, 24),
    circle('art-moon', 33, 19, 4.2),
    circle('art-star', 19, 17, 0.7),
    circle('art-star', 24, 28, 0.6),
    rect('art-frame', 26, 11, 2, 24),
    rect('art-frame', 13, 22, 28, 2),
    rect('art-frame', 8, 38, 38, 3),
  ]);

const cobweb = () =>
  path(
    'art-web',
    'M120 0 L94 0 M120 0 L99 14 M120 0 L108 27 M120 0 L120 34 '
      + 'M99 3 Q107 8 110 17 M107 2 Q113 8 116 19 M96 1 Q104 10 111 23',
  );

/** Steady, flickering or snuffed candle on a small table. The flame sits at about (88, 47). */
export function candle(status) {
  const base = [
    rect('art-table', 74, 70, 28, 3),
    rect('art-table', 86, 73, 4, 9),
    rect('art-table', 80, 80, 16, 2),
    ellipse('art-brass', 88, 70, 9, 2.2),
    rect('art-wax', 84.5, 56, 7, 14, { rx: 1 }),
    path('art-wax', 'M91.5 58 v5 q0 2 -1.2 0 v-5z'),
    rect('art-wick', 87.6, 52.5, 0.9, 4),
  ];
  if (status === 'down') {
    return group('candle candle--out', [
      ...base,
      circle('art-ember', 88, 52.5, 0.9),
      path('art-smoke', 'M88 51 q-3 -5 0 -9 q3 -4 0 -9'),
    ]);
  }
  const mood = status === 'degraded' ? 'flame--flicker' : 'flame--steady';
  return group('candle', [
    ...base,
    group(`flame ${mood}`, [
      path('art-flame', 'M88 41 C92.5 46 92.5 51 88 53.5 C83.5 51 83.5 46 88 41Z'),
      path('art-flame-core', 'M88 46 C90 48.5 90 51 88 52.5 C86 51 86 48.5 88 46Z'),
    ]),
  ]);
}

/** A sheet ghost centered on (0, 0). The caller places and animates it. */
export function ghost() {
  return group('ghost', [
    circle('ghost-glow', 0, -4, 30),
    path(
      'art-ghost',
      'M-14 16 V-6 C-14 -22 -7 -30 0 -30 C7 -30 14 -22 14 -6 V16 '
        + 'Q10.5 22 7 16 Q3.5 10 0 16 Q-3.5 22 -7 16 Q-10.5 10 -14 16 Z',
    ),
    ellipse('art-ghost', -15.5, 3, 4.5, 2.4),
    ellipse('art-ghost', 15.5, 3, 4.5, 2.4),
    ellipse('art-ghost-eye', -5, -11, 2.3, 3.4),
    ellipse('art-ghost-eye', 5, -11, 2.3, 3.4),
    ellipse('art-ghost-eye', 0, -1, 2, 2.8),
  ]);
}

/**
 * One room scene. `status` picks candle, flicker or ghost.
 * @param {'up'|'degraded'|'down'} status
 * @param {number} variant picks the furniture
 */
export function roomArt(status, variant) {
  const wall = [rect('art-wall', 0, 0, 120, 100)];
  for (let x = 4; x < 120; x += 12) {
    wall.push(rect('art-stripe', x, 0, 3, 82));
  }
  const floor = [
    rect('art-floor', 0, 82, 120, 18),
    rect('art-baseboard', 0, 80, 120, 3),
    path('art-plank', 'M0 90 H120 M40 82 V90 M84 90 V100 M18 90 V100'),
  ];
  const lit = status !== 'down';
  const light = lit
    ? circle(`glow ${status === 'degraded' ? 'glow--flicker' : 'glow--steady'}`, 88, 52, 50)
    : circle('glow glow--cold', 66, 48, 44);
  const layers = [
    ...wall,
    windowArt(),
    ...FURNITURE[Math.abs(variant) % FURNITURE.length](),
    ...floor,
    cobweb(),
    candle(status),
  ];
  if (!lit) {
    layers.push(rect('art-dim', 0, 0, 120, 100));
  }
  layers.push(light);
  if (!lit) {
    layers.push(group('ghost-wrap', [ghost()], { transform: 'translate(66 52)' }));
  }
  return node(
    'svg',
    {
      class: 'room-art',
      viewBox: '0 0 120 100',
      preserveAspectRatio: 'xMidYMid slice',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    layers,
  );
}

const STARS = [
  [130, 26, 1.4, 'a'], [190, 62, 1, 'b'], [250, 22, 1.2, 'a'], [350, 34, 1.5, 'b'],
  [395, 70, 1, 'a'], [540, 38, 1.3, 'b'], [575, 82, 1, 'a'], [20, 110, 1, 'b'],
  [500, 20, 1.2, 'a'], [110, 76, 1.1, 'b'], [440, 8, 1, 'b'], [590, 14, 1.2, 'a'],
];
const BAT = 'M-12 0 Q-6 -8 0 -2 Q6 -8 12 0 Q6 -2 0 5 Q-6 -2 -12 0 Z';

/** The roof, chimney, moon and attic window above the rooms. */
export function roofArt() {
  const edge = (y) => (300 * (160 - y)) / 146;
  const shingles = [50, 76, 102, 128, 154].map((y) => {
    let d = `M${edge(y)} ${y}`;
    for (let x = edge(y); x < 600 - edge(y) + 20; x += 20) {
      d += ' q10 9 20 0';
    }
    return path('art-shingle', d);
  });
  return node(
    'svg',
    {
      class: 'roof-art',
      viewBox: '0 0 600 160',
      preserveAspectRatio: 'xMidYMax meet',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    [
      circle('moon-halo', 68, 52, 62),
      circle('art-moon', 68, 52, 24),
      circle('art-crater', 60, 46, 5),
      circle('art-crater', 76, 60, 4),
      circle('art-crater', 74, 42, 2.5),
      ...STARS.map(([x, y, r, phase]) => circle(`art-star star--${phase}`, x, y, r)),
      group('bat bat--1', [path('art-bat', BAT)], { transform: 'translate(170 58)' }),
      group('bat bat--2', [path('art-bat', BAT)], { transform: 'translate(520 54)' }),
      rect('art-brick', 430, 26, 46, 84),
      rect('art-brick-cap', 424, 18, 58, 10),
      circle('art-puff puff--1', 453, 8, 7),
      circle('art-puff puff--2', 456, 8, 5),
      circle('art-puff puff--3', 450, 8, 6),
      node('polygon', { class: 'art-roof', points: '0,160 300,14 600,160' }),
      group('shingles', shingles, { 'clip-path': 'url(#hh-roof-clip)' }),
      rect('art-eave', 0, 152, 600, 8),
      circle('attic-glow', 300, 98, 54),
      circle('art-attic', 300, 98, 17),
      path('art-attic-bar', 'M300 81 V115 M283 98 H317'),
    ],
  );
}

/** Ground, headstones, a dead tree and a pumpkin below the rooms. */
export function yardArt() {
  const stone = (x, w, h) =>
    path('art-stone', `M${x} 46 v${-h} q${w / 2} ${-w * 0.8} ${w} 0 v${h} z`);
  return node(
    'svg',
    {
      class: 'yard-art',
      viewBox: '0 0 600 70',
      preserveAspectRatio: 'xMidYMax meet',
      'aria-hidden': 'true',
      focusable: 'false',
    },
    [
      path('art-ground', 'M0 44 Q150 34 300 42 T600 40 V70 H0 Z'),
      stone(28, 26, 22),
      path('art-stone-mark', 'M41 18 V32 M35 24 H47'),
      stone(74, 20, 14),
      path('art-fence', 'M120 46 V22 M134 46 V22 M148 46 V22 M162 46 V22 M114 30 H168 M114 40 H168'),
      path('art-tree', 'M560 46 V10 M560 26 L542 12 M560 20 L578 4 M542 12 L534 2 M578 4 L590 0 M560 34 L572 26'),
      circle('art-pumpkin', 492, 34, 14),
      rect('art-stem', 489, 16, 5, 6),
      path('art-pumpkin-face', 'M484 30 l4 -5 l4 5z M494 30 l4 -5 l4 5z M482 38 q10 8 20 0'),
    ],
  );
}
