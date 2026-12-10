/**
 * Hand-drawn walk sheets for the combat-room "person" flexymon, so each is recognisable (a generic chibi from
 * `tools/art/characters.ts › PERSON_LOOKS` is only the fallback for a new person). Unlike the 16 × 16 ×2 templates, these
 * are drawn at the full 32 × 32 frame size, so faces, hairstyles and clothes can carry the person's signature
 * traits. Same sheet layout as every character: 2 columns (stand, stride) × 4 rows (down, left, right, up); the
 * right-facing row is the left row mirrored.
 */
import { hex, Pix, type Rgba } from './pixels';

/** One person's frames, each 32 rows of 32 characters (`.` = transparent), and the colour of each character. */
interface PersonArt {
  pal: Readonly<Record<string, Rgba>>;
  down: readonly string[];
  downStep: readonly string[];
  left: readonly string[];
  leftStep: readonly string[];
  up: readonly string[];
  upStep: readonly string[];
}

/** Mirror 16-character left halves into symmetric 32-character rows. */
function sym(halves: readonly string[]): string[] {
  return halves.map((h) => h + [...h].reverse().join(''));
}

/** Copy of `rows` with `text` written over row `y` from column `x`. */
function patch(rows: readonly string[], edits: readonly [number, number, string][]): string[] {
  const out = [...rows];
  for (const [y, x, text] of edits) {
    const row = out[y]!;
    out[y] = row.slice(0, x) + text + row.slice(x + text.length);
  }
  return out;
}

// ── Ferrando: long auburn hair with caramel ends, side parting swept to her left, blue eyes, big smile,
//    black turtleneck, blue jeans, brown boots.
const FERRANDO_PAL: Record<string, Rgba> = {
  O: hex('#2a1a1e'), // outline
  h: hex('#5a2216'), // hair shadow
  H: hex('#8c3a1e'), // hair
  R: hex('#b0582a'), // hair, lighter
  L: hex('#d68c48'), // caramel ends
  Y: hex('#f0b872'), // hair shine
  S: hex('#f8cca8'), // skin
  s: hex('#e2a482'), // skin shade
  e: hex('#1e2440'), // lashes
  E: hex('#3c86d8'), // blue eyes
  W: hex('#ffffff'), // eye shine / teeth
  M: hex('#b8424a'), // mouth
  B: hex('#2e2c3a'), // turtleneck
  b: hex('#4c4a60'), // turtleneck highlight
  J: hex('#4a70b0'), // jeans
  j: hex('#34528a'), // jeans shade
  K: hex('#74402a'), // boots
};

const FERRANDO_DOWN = [
  '................................',
  '................................',
  '...........OOOOOOOOOO...........',
  '.........OOHHHHHHHHHHOO.........',
  '........OHHHHRRRHHHHHHHO........',
  '.......OHHHRRYYRRHHHHHHHO.......',
  '.......OHHRRYYRRRHHHHHHHO.......',
  '......OhHHHRRRRHHHHHHHHHHO......',
  '......OhHHHHHHHHRRRHHHHHHO......',
  '......OhHHhSSSHHHHRRHHHhHO......',
  '......OhHhSSSSSSHHHHHHhHhO......',
  '......OhHhSSSSSSSSSHHHhHhO......',
  '......OhHhSeeeSSSSeeeShHhO......',
  '......OhHhSEWESSSSEWEShHhO......',
  '......OhHhSEEESSSSEEEShHhO......',
  '......OhHhsSSSSSSSSSSshHhO......',
  '......ORHhOsSSMWWMSSsOhHRO......',
  '......ORRHhhOOsSSsOOhhHRRO......',
  ...sym([
    '.....ORRLRhOOBBB',
    '.....ORLLRhObBBB',
    '.....OLLLRObBBBB',
    '....OLLLLObBBBBB',
    '....OLYLLObBBBBB',
    '.....OLLOObBBBBB',
    '......OOOSOBBBBB',
    '........OSOJJJJJ',
    '.........OJJJJJj',
    '.........OJJJJjO',
    '.........OJJJJjO',
    '.........OKKKKKO',
    '.........OKKKKKO',
    '..........OOOOO.',
  ]),
];
const FERRANDO_DOWN_STEP = patch(FERRANDO_DOWN, [
  [28, 9, 'OKKKKKO'],
  [29, 9, 'OKKKKKO'],
  [30, 9, '.OOOOO.'],
  [31, 16, '.OOOOO.'],
  [30, 16, 'OKKKKKO'],
  [31, 9, '.......'],
]);

const FERRANDO_UP = sym([
  '................',
  '................',
  '...........OOOOO',
  '.........OOHHHHH',
  '........OHHHHHRR',
  '.......OHHHRRYYR',
  '.......OHHRRRYRR',
  '......OhHHHRRRHH',
  '......OhHHHHRRHH',
  '......OhHHhHHRHH',
  '......OhHHhHHHRH',
  '......OhHhHHHHRH',
  '......OhHhHHHHHR',
  '......OhHhHHhHHR',
  '......OhHhHHhHHH',
  '......OhRhHHhHHH',
  '......ORRhHHhRHH',
  '......ORRhRHhRRH',
  '.....ObRRRRHhRRR',
  '.....ObRLRRRhRLR',
  '....OBbLLRLRRLLR',
  '....OBbLLLLLRLLL',
  '....OBBLYLLLLLYL',
  '.....OBOLLLOLLLO',
  '......OSOOBBBBBB',
  '........OOJJJJJJ',
  '.........OJJJJJj',
  '.........OJJJJjO',
  '.........OJJJJjO',
  '.........OKKKKKO',
  '.........OKKKKKO',
  '..........OOOOO.',
]);
const FERRANDO_UP_STEP = patch(FERRANDO_UP, [
  [28, 9, 'OKKKKKO'],
  [29, 9, 'OKKKKKO'],
  [30, 9, '.OOOOO.'],
  [31, 16, '.OOOOO.'],
  [30, 16, 'OKKKKKO'],
  [31, 9, '.......'],
]);

const FERRANDO_LEFT = [
  '................................',
  '................................',
  '...........OOOOOOOO.............',
  '.........OOHHHHHHHHOO...........',
  '........OHHHRRRHHHHHHO..........',
  '.......OHHRRYYRRHHHHHHO.........',
  '.......OHRRRRRRHHHHHHHHO........',
  '......OHHHHHHHHHHHhHHHHO........',
  '......OHHHHHHHHHHHHhHHHHO.......',
  '......OhHHHHHHHHHHHHhHHHO.......',
  '......OSSShHHHHHHHHHHhHHO.......',
  '.....OSSSSShHHHHHHHHHhHHO.......',
  '.....OSeeSSShHHHHHHHHhHHO.......',
  '.....OSEWSSSshHHHHHHHhHHO.......',
  '....OSSEESSSsShHHHHHHhRHO.......',
  '.....OSSSSSSsSHHHHHHhRRHO.......',
  '.....OMWSSSSsOhHHHHHhRRRO.......',
  '......OSSSSsOOhHHHHhRRRLO.......',
  '.......OOsOBBOhRHHRRRLLO........',
  '........OBBBBBBOhRRRLLLLO.......',
  '........OBBBBbBBOhRLLLYLO.......',
  '........OBBBBbBBOLLLYLLO........',
  '........OBBBBbBBOOLLLLO.........',
  '........OBBSSBBBO.OLLO..........',
  '........OBBSSBBBO..OO...........',
  '.........OJJJJJJO...............',
  '.........OJJJJJJO...............',
  '.........OJJJjJJO...............',
  '..........OJjJJO................',
  '..........OJjJJO................',
  '.........OKKKKKO................',
  '..........OOOOOO................',
];
const FERRANDO_LEFT_STEP = patch(FERRANDO_LEFT, [
  [23, 8, 'OBBBBbSSO'],
  [24, 8, 'OBBBBBSSO'],
  [26, 7, '..OJJJOJJJJO'],
  [27, 7, '.OJJJO.OJJJO'],
  [28, 7, 'OJJJO...OJJJO'],
  [29, 7, 'OKKKO...OJJJO'],
  [30, 6, 'OKKKKO...OKKKKO'],
  [31, 6, '.OOOO.....OOOO.'],
]);

export const FERRANDO: PersonArt = {
  pal: FERRANDO_PAL,
  down: FERRANDO_DOWN,
  downStep: FERRANDO_DOWN_STEP,
  left: FERRANDO_LEFT,
  leftStep: FERRANDO_LEFT_STEP,
  up: FERRANDO_UP,
  upStep: FERRANDO_UP_STEP,
};

// ── The men share a body and a side/back head shape; each gets his own face, hair, colours and details.
//    Body letters: C top, c its shade, N collar / shirt front, P trousers, p their shade, K shoes, S/s skin.

/** Pad short rows (the drawing on the left) to 32 characters with transparent pixels. */
function pad(rows: readonly string[]): string[] {
  return rows.map((r) => r.padEnd(32, '.'));
}

/** Front body, rows 18–31: a top with sleeves and hands, trousers, shoes. */
const MAN_DOWN_BODY = sym([
  '..........OOOCCN',
  '........OOCCCCCN',
  '.......OCCCCCCCC',
  '.......OCcOCCCCC',
  '.......OCcOCCCCC',
  '.......OCcOCCCCC',
  '.......OSSOCCCCC',
  '.......OSSOPPPPP',
  '........OOOPPPPP',
  '.........OPPPPPp',
  '.........OPPPPpO',
  '.........OPPPPpO',
  '.........OKKKKKO',
  '..........OOOOO.',
]);
/** Back body, rows 18–31 (no hands in front, the same legs). */
const MAN_UP_BODY = sym([
  '..........OOOCCC',
  '........OOCCCCCC',
  '.......OCCCCCCCC',
  '.......OCcOCCCCC',
  '.......OCcOCCCCC',
  '.......OCcOCCCCc',
  '.......OSSOCCCCc',
  '.......OSSOPPPPP',
  '........OOOPPPPP',
  '.........OPPPPPp',
  '.........OPPPPpO',
  '.........OPPPPpO',
  '.........OKKKKKO',
  '..........OOOOO.',
]);
/** Side body (facing left), rows 18–31. */
const MAN_LEFT_BODY = pad([
  '..........OOCCNNO',
  '........OCCCCCCCCO',
  '........OCCCCCCCcO',
  '........OCCCcCCCcO',
  '........OCCCcCCCcO',
  '........OCCCcCCCcO',
  '........OCCCSSCCcO',
  '........OPPPSSPPPO',
  '........OPPPPPPPpO',
  '.........OPPPPPpO',
  '.........OPPPPPpO',
  '..........OPPPpO',
  '.........OKKKKKKO',
  '..........OOOOOO',
]);
/** Walking: the left foot lifted (front and back views). */
const MAN_FRONT_STEP: [number, number, string][] = [
  [28, 9, 'OKKKKKO'],
  [29, 9, '.OOOOO.'],
  [30, 9, '.......'],
  [31, 9, '.......'],
  [29, 16, 'OPPPPpO'],
  [30, 16, 'OKKKKKO'],
  [31, 16, '.OOOOO.'],
];
/** Walking, side view: legs apart, the arm swung forward. */
const MAN_SIDE_STEP: [number, number, string][] = [
  [24, 8, 'OCCCCcSSO'],
  [25, 8, 'OPPPPPSSO'],
  [27, 7, '..OPPPPOPPPPO'],
  [28, 7, '.OPPPO..OPPPO'],
  [29, 7, 'OPPPO....OPPPO'],
  [30, 6, 'OKKKKO...OKKKKO'],
  [31, 6, '.OOOO.....OOOO.'],
];

/** Back of the head from the front head: everything inside the outline above `nape` becomes hair. */
function backHead(front: readonly string[], nape: number, hair = 'H'): string[] {
  const face = /[SsEeWgGMXbd]/g;
  return front.map((r, y) => (y < nape ? r.replace(face, hair) : r.replace(face, 's')));
}

/** Assemble a man's frames from his front and side heads (rows 0–17) and per-view body details. */
function man(spec: {
  pal: Record<string, Rgba>;
  down: readonly string[];
  left: readonly string[];
  up: readonly string[];
  downBody?: [number, number, string][];
  leftBody?: [number, number, string][];
  upBody?: [number, number, string][];
}): PersonArt {
  const down = patch([...spec.down, ...MAN_DOWN_BODY], spec.downBody ?? []);
  const left = patch([...pad(spec.left), ...MAN_LEFT_BODY], spec.leftBody ?? []);
  const up = patch([...spec.up, ...MAN_UP_BODY], spec.upBody ?? []);
  return {
    pal: spec.pal,
    down,
    downStep: patch(down, MAN_FRONT_STEP),
    left,
    leftStep: patch(left, MAN_SIDE_STEP),
    up,
    upStep: patch(up, MAN_FRONT_STEP),
  };
}

// ── Ferri: big dark curly hair, glasses, salt-and-pepper stubble, grey polo with a blue lanyard and badge,
//    beige chinos.
const FERRI_DOWN = patch(
  sym([
    '................',
    '...........OO.OO',
    '.........OOHHOHH',
    '........OHHhHHhH',
    '.......OHhHHhHHh',
    '......OHHHhHHHhH',
    '......OhHHHHhHHH',
    '.....OHhHhHHHhHH',
    '.....OHHhHSSHSSS',
    '.....OhHhSSSSSSS',
    '.....OHhGGGGGSSS',
    '.....OHhGgEgGGGG',
    '.....OhSGGGGGSSS',
    '.....OsSSSSSSSSS',
    '.....OSbSSSSSSSS',
    '.....ObbSSSSbbMM',
    '......Obbbbbbbbb',
    '........OOObbbbb',
  ]),
  [[7, 18, 'hH']],
);
const FERRI_LEFT = patch(
  [
    '................................',
    '..........OO.OO.OO..............',
    '.........OHHOHHOHHOO............',
    '........OHHhHHhHHhHHO...........',
    '.......OHhHHhHHhHHhHHO..........',
    '......OHHHhHHHhHHHhHHHO.........',
    '......OhHHHHhHHHHhHHHHO.........',
    '.....OHhHhHHHhHHhHHHhHHO........',
    '.....OHSSHSSHHHHHHhHHHHO........',
    '.....OSSSSSSSHhHHHHhHHHO........',
    '....OSGGGGSSSShHHHHHHHO.........',
    '....OSGEgGGGGGssHHHhHHO.........',
    '....OSGGGGSSSsSsHHHHHO..........',
    '...OSSSSSSSSSSsHHHHHO...........',
    '....OSSSSSbSSSSHHHHO............',
    '....OMbbbbbbbbbbOO..............',
    '.....Obbbbbbbbbb................',
    '......OOOOOOOOO.................',
  ],
  [],
);
const FERRI_UP = backHead(FERRI_DOWN, 16);
const FERRI = man({
  pal: {
    O: hex('#241a1c'),
    H: hex('#3c2618'),
    h: hex('#22140e'),
    S: hex('#dca27a'),
    s: hex('#bc8058'),
    G: hex('#1c1c26'),
    g: hex('#c4d4e4'),
    E: hex('#3a2a20'),
    W: hex('#ffffff'),
    b: hex('#8c8480'),
    M: hex('#8a3a3a'),
    C: hex('#4c5262'),
    c: hex('#383c4a'),
    N: hex('#6c7284'),
    L: hex('#3a74cc'),
    w: hex('#a8c0e0'),
    P: hex('#cab692'),
    p: hex('#a8946e'),
    K: hex('#34302e'),
  },
  down: FERRI_DOWN,
  left: FERRI_LEFT,
  up: FERRI_UP,
  // The lanyard round the neck down to the badge.
  downBody: [
    [19, 13, 'L'],
    [19, 18, 'L'],
    [20, 14, 'L'],
    [20, 17, 'L'],
    [21, 15, 'LL'],
    [22, 14, 'WWWW'],
    [23, 14, 'WwwW'],
  ],
  leftBody: [
    [19, 10, 'L'],
    [20, 10, 'L'],
    [21, 10, 'W'],
    [22, 10, 'w'],
  ],
  upBody: [[18, 12, 'LLLLLLLL']],
});

// ── Manu: dark hair combed back, a full black beard, light grey suit over an open white shirt, brown shoes.
const MANU_DOWN = sym([
  '................',
  '................',
  '...........OOOOO',
  '.........OOHHHHH',
  '........OHHHHHHH',
  '.......OHHRRRHHH',
  '.......OHHHHHRRR',
  '.......OHHHHHHHH',
  '.......OHhSSSSSS',
  '.......OHSSSSSSS',
  '.......OhSXXXSSS',
  '.......OhSSeeSSS',
  '......OsSSSEWSSS',
  '......OsXSSSSSSS',
  '.......OXXXSSSSS',
  '.......OXXXXXXMM',
  '........OXXXXXXX',
  '.........OOXXXXX',
]);
const MANU_LEFT = [
  '................................',
  '................................',
  '...........OOOOOOO..............',
  '.........OOHHHHHHHOO............',
  '........OHHRRRHHHHHHO...........',
  '.......OHHHHRRRRHHHHHO..........',
  '.......OHHHHHHHHRRRHHO..........',
  '......OHHHHHHHHHHHHHHHO.........',
  '......OHSSSSHHHHHHHHHHO.........',
  '.....OSSSSSSShHHHHHHHHO.........',
  '.....OXXXSSSSSsHHHHHHO..........',
  '.....OSeeSSSSSssHHHHHO..........',
  '.....OSWESSSSXsSHHHHHO..........',
  '....OSSSSSSSXXXsHHHHO...........',
  '.....OXXSSXXXXXXHHHO............',
  '.....OMXXXXXXXXXXOO.............',
  '......OXXXXXXXXXO...............',
  '.......OOOOOOOOO................',
];
const MANU = man({
  pal: {
    O: hex('#221a1c'),
    H: hex('#30201a'),
    h: hex('#1c120e'),
    R: hex('#4c362a'),
    S: hex('#f2b9a0'),
    s: hex('#d6967a'),
    X: hex('#1c1416'),
    E: hex('#2c2020'),
    e: hex('#1c1416'),
    W: hex('#ffffff'),
    M: hex('#a04848'),
    C: hex('#acacb8'),
    c: hex('#84849a'),
    N: hex('#f4f4f4'),
    P: hex('#9a9aaa'),
    p: hex('#7a7a8c'),
    K: hex('#6c3c24'),
  },
  down: MANU_DOWN,
  left: MANU_LEFT,
  up: backHead(MANU_DOWN, 16),
  // The open white shirt between the lapels.
  downBody: [
    [18, 13, 'XXXXXX'],
    [19, 14, 'NNNN'],
    [20, 14, 'cNNc'],
    [21, 15, 'NN'],
    [22, 15, 'cc'],
  ],
  upBody: [[18, 13, 'NNNNNN']],
});

// ── Fran: short messy dark hair with a quiff, stubble, navy puffer jacket with a teal hood, dark jeans.
const FRAN_DOWN = patch(
  sym([
    '................',
    '.............OO.',
    '..........OOOHHO',
    '.........OHHHHHH',
    '........OHHRHHHH',
    '.......OHHHHHRHH',
    '.......OHHHHHHHH',
    '.......OHHHHHHHH',
    '.......OHHSHHSSS',
    '.......OHSSSSSSS',
    '.......OhSSSSSSS',
    '.......OSSeeSSSS',
    '......OsSSEWSSSS',
    '......OsSSSSSSSS',
    '.......OSdSSSSSS',
    '.......OdddSSSMM',
    '........Oddddddd',
    '.........OOOOOOO',
  ]),
  [
    [0, 13, 'OO'],
    [1, 12, 'OHRO'],
  ],
);
const FRAN_LEFT = [
  '................................',
  '..........OO..OO................',
  '.........OHHOOHHOO..............',
  '........OHRHHHHHHHO.............',
  '.......OHHHRHHHHHHHO............',
  '.......OHHHHHHRHHHHHO...........',
  '......OHHHHHHHHHHHHHHO..........',
  '......OHHHHHHHHHHHHHHHO.........',
  '......OHSSHSSHHHHHHHHHO.........',
  '.....OSSSSSSShHHHHHHHHO.........',
  '.....OSSSSSSSSsHHHHHHO..........',
  '.....OSeeSSSSSssHHHHHO..........',
  '.....OSEWSSSSSsSHHHHHO..........',
  '....OSSSSSSSSSssHHHHO...........',
  '.....OSdSSSSSSSSHHHO............',
  '.....OMddddSSSSSSOO.............',
  '......OddddddSSSO...............',
  '.......OOOOOOOOO................',
];
const FRAN = man({
  pal: {
    O: hex('#1e1a20'),
    H: hex('#2a1a18'),
    h: hex('#180e0c'),
    R: hex('#5c3226'),
    S: hex('#d8a07c'),
    s: hex('#b67e5e'),
    d: hex('#8e6a56'),
    E: hex('#2a2020'),
    e: hex('#1a1214'),
    W: hex('#ffffff'),
    M: hex('#8c3c3c'),
    C: hex('#2e3c5c'),
    c: hex('#202a44'),
    N: hex('#3a9098'),
    Z: hex('#c8ccd8'),
    P: hex('#2a3452'),
    p: hex('#1c2438'),
    K: hex('#262428'),
  },
  down: FRAN_DOWN,
  left: FRAN_LEFT,
  up: backHead(FRAN_DOWN, 16),
  // Teal hood round the neck, the zip and the puffer's quilted lines.
  downBody: [
    [18, 12, 'NNNNNNNN'],
    [19, 11, 'NN'],
    [19, 19, 'NN'],
    [20, 15, 'ZZ'],
    [21, 11, 'cccc'],
    [21, 15, 'ZZ'],
    [21, 17, 'cccc'],
    [22, 15, 'ZZ'],
    [23, 11, 'cccc'],
    [23, 15, 'ZZ'],
    [23, 17, 'cccc'],
  ],
  leftBody: [
    [18, 10, 'ONNNNO'],
    [19, 13, 'NNN'],
    [21, 10, 'cc'],
    [23, 10, 'cc'],
  ],
  // The hood lying on his back.
  upBody: [
    [18, 11, 'NNNNNNNNNN'],
    [19, 11, 'NNNNNNNNNN'],
    [20, 12, 'NNNNNNNN'],
    [21, 13, 'NNNNNN'],
  ],
});

// ── David (the final boss): bald and tanned with short grey hair round the sides, a big grin, black T-shirt with a
//    grey logo and a blue badge, dark grey trousers.
const DAVID_DOWN = sym([
  '................',
  '................',
  '...........OOOOO',
  '.........OOSSSSS',
  '........OSSSSYSS',
  '.......OSSSYYSSS',
  '.......OgSSSSSSS',
  '.......OggSSSSSS',
  '.......OggSSSSSS',
  '.......OgSSSSSSS',
  '.......OgSSeeSSS',
  '......OsgSSEWSSS',
  '......OsSSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSsSSSMWW',
  '........OsSSSSSS',
  '.........OOSSSSS',
  '..........OOOOOO',
]);
const DAVID_LEFT = [
  '................................',
  '................................',
  '...........OOOOOOO..............',
  '.........OOSSSSSSSOO............',
  '........OSSSSYYSSSSSO...........',
  '.......OSSSYYSSSSSSSSO..........',
  '.......OSSSSSSSSSSSSSO..........',
  '......OSSSSSSSSSSgggggO.........',
  '......OSSSSSSSSSsggggggO........',
  '.....OSSSSSSSSSsSsgggggO........',
  '.....OSSSSSSSSSssggggggO........',
  '.....OSeeSSSSSSsSgggggO.........',
  '.....OSEWSSSSSSSsggggO..........',
  '....OSSSSSSSSSSSSgggO...........',
  '.....OSSSSSSSSSSSSgO............',
  '.....OMWWSSSSSSSSSO.............',
  '......OSSSSSSSSSSO..............',
  '.......OOOOOOOOOO...............',
];
/** The back of his head: the bald crown, then the grey ring, then the neck. */
const DAVID_UP = DAVID_DOWN.map((r, y) =>
  y < 6 ? r : y < 16 ? r.replace(/[SsEeWMY]/g, 'g') : r.replace(/[EeWMg]/g, 's'),
);
const DAVID = man({
  pal: {
    O: hex('#2a1c1c'),
    S: hex('#e08c68'),
    s: hex('#c06c4c'),
    Y: hex('#f4b490'),
    g: hex('#9c9ca4'),
    e: hex('#2a1c1c'),
    E: hex('#3c5a5a'),
    W: hex('#ffffff'),
    M: hex('#8c2c2c'),
    C: hex('#2c2c34'),
    c: hex('#1c1c22'),
    N: hex('#2c2c34'),
    l: hex('#b8b8c0'),
    U: hex('#5a8cf0'),
    P: hex('#4a4a56'),
    p: hex('#383842'),
    K: hex('#262224'),
  },
  down: DAVID_DOWN,
  left: DAVID_LEFT,
  up: DAVID_UP,
  // Short sleeves (bare arms), the logo across the chest and the blue badge.
  downBody: [
    [21, 8, 'SS'],
    [22, 8, 'SS'],
    [23, 8, 'SS'],
    [21, 22, 'SS'],
    [22, 22, 'SS'],
    [23, 22, 'SS'],
    [20, 12, 'l.ll.ll'.replace(/\./g, 'C')],
    [22, 18, 'U'],
  ],
  leftBody: [
    [21, 12, 'S'],
    [22, 12, 'S'],
  ],
});

// ── Sandoval: long dark curly hair down to the shoulders, moustache and goatee, charcoal three-piece suit over a white
//    shirt and a black tie, brown shoes.
const SANDOVAL_DOWN = sym([
  '................',
  '..........OO.OOO',
  '........OOHHOHHH',
  '.......OHHhHHhHH',
  '......OHhHHhHHhH',
  '......OHHHhHHHHH',
  '.....OHhHHHSSSSS',
  '.....OHHhHSSSSSS',
  '.....OhHHSSSSSSS',
  '.....OHhHSSSSSSS',
  '.....OHHhSSeeSSS',
  '.....OhHHSSEWSSS',
  '.....OHhHSSSSSSS',
  '.....OhHHsSSSSSS',
  '.....OHhHSSSXXXX',
  '.....OhHhOSSSSMX',
  '.....OHhHOOSSSXX',
  '......OHhHOOOOXX',
]);
const SANDOVAL_LEFT = [
  '................................',
  '..........OO.OO.OO',
  '.........OHHOHHOHHOO',
  '........OHHhHHhHHhHHO',
  '.......OHhHHhHHhHHhHHO',
  '......OHHHhHHHhHHHhHHHO',
  '......OHSSSSHHHHHhHHHHO',
  '.....OSSSSSSSHhHHHHhHHHO',
  '.....OSSSSSSSSHHhHHHHHHO',
  '.....OSSSSSSSShHHHhHHHHO',
  '....OSeeSSSSSssHHHHHhHHO',
  '....OSEWSSSSSsSHhHHHHHHO',
  '....OSSSSSSSSssHHHHhHHHO',
  '...OSSSSSSSSSsHHhHHHHHO',
  '....OXXXSSSSSSHHHHhHHO',
  '....OMXSSSSSSHhHHHHHHO',
  '.....OXXSSSSOHHhHHHO',
  '......OOOOOOOHHHHHO',
];
const SANDOVAL = man({
  pal: {
    O: hex('#1c1416'),
    H: hex('#2e1c14'),
    h: hex('#1a0f0a'),
    S: hex('#c8906a'),
    s: hex('#a8704e'),
    E: hex('#3a2a20'),
    e: hex('#1a1214'),
    W: hex('#ffffff'),
    X: hex('#1c1210'),
    M: hex('#8a4038'),
    C: hex('#3a3c48'),
    c: hex('#2a2c36'),
    N: hex('#eceae4'),
    T: hex('#141418'),
    P: hex('#34363f'),
    p: hex('#26272e'),
    K: hex('#6a3c20'),
  },
  down: SANDOVAL_DOWN,
  left: SANDOVAL_LEFT,
  up: backHead(SANDOVAL_DOWN, 18),
  // The curls falling on the shoulders, the white shirt and the black tie.
  downBody: [
    [18, 6, 'OHhH'],
    [18, 22, 'HhHO'],
    [19, 6, 'OH'],
    [19, 24, 'HO'],
    [18, 13, 'NNNNNN'],
    [19, 14, 'NTTN'],
    [20, 15, 'TT'],
    [21, 15, 'TT'],
    [22, 15, 'TT'],
  ],
  leftBody: [[18, 15, 'HHO']],
  // The long hair down his back.
  upBody: [
    [18, 10, 'OHHHHHHHHHHO'],
    [19, 10, 'HHHHHHHHHHHH'],
  ],
});

// ── Orts: dark brown hair pulled up into a small high ponytail, a brown beard and a big grin, a beige shirt with
//    rolled sleeves and a green lanyard, blue jeans, brown boots.
const ORTS_DOWN = sym([
  '..............OO',
  '.............OHH',
  '.............Ohh',
  '.........OOOOHHH',
  '........OHHHhHHH',
  '.......OHHhHHHHH',
  '.......OHHHHHhHH',
  '.......OHHHSSSSS',
  '.......OHHSSSSSS',
  '.......OHSSSSSSS',
  '.......OHSSeeSSS',
  '......OsHSSEWSSS',
  '......OsSSSSSSSS',
  '.......OBBSSBBBB',
  '.......OBBBBMWWW',
  '........OBBBBBBB',
  '.........OOBBBBB',
  '..........OOOOOO',
]);
const ORTS_LEFT = [
  '...............OOO',
  '..............OHHHO',
  '..............OhhO',
  '..........OOOOOHHOO',
  '........OOHHHHHHhHHO',
  '.......OHHHhHHHHHHHHO',
  '.......OHHHHHHHhHHHHO',
  '......OHHHHHHHHHHhHHHO',
  '......OSSSSSSHHHHHHHHO',
  '.....OSSSSSSSSsSHHHHHHO',
  '.....OSSSSSSSSssHHHHHHO',
  '.....OSeeSSSSSSsSHHHHHO',
  '.....OSEWSSSSSSSsHHHHO',
  '....OBBBSSSSSSSBBHHHO',
  '.....OBMWWBBBBBBBHHO',
  '.....OBBBBBBBBBBBBO',
  '......OBBBBBBBBBBO',
  '.......OOOOOOOOOO',
];
/** The back of his head: hair all over (the ponytail on top), then the neck. */
const ORTS_UP = ORTS_DOWN.map((r, y) =>
  y < 16 ? r.replace(/[SsEeWMB]/g, 'H') : r.replace(/[EeWMHB]/g, 's'),
);
const ORTS = man({
  pal: {
    O: hex('#2a1c1a'),
    S: hex('#e09070'),
    s: hex('#c07050'),
    H: hex('#3a281e'),
    h: hex('#22160f'),
    B: hex('#6a4a32'),
    e: hex('#2a1c1a'),
    E: hex('#3c5a6a'),
    W: hex('#ffffff'),
    M: hex('#8c2c2c'),
    C: hex('#bcb49a'),
    c: hex('#948c74'),
    N: hex('#d8d0b8'),
    L: hex('#3c8a3c'),
    w: hex('#e8b048'),
    P: hex('#2e4c80'),
    p: hex('#1e345c'),
    K: hex('#7a4a24'),
  },
  down: ORTS_DOWN,
  left: ORTS_LEFT,
  up: ORTS_UP,
  // Rolled-up sleeves (bare forearms) and the green lanyard down to its badge.
  downBody: [
    [22, 8, 'SS'],
    [23, 8, 'SS'],
    [22, 22, 'SS'],
    [23, 22, 'SS'],
    [19, 13, 'L'],
    [19, 18, 'L'],
    [20, 14, 'L'],
    [20, 17, 'L'],
    [21, 15, 'LL'],
    [22, 15, 'LL'],
    [23, 15, 'ww'],
  ],
  leftBody: [
    [19, 10, 'L'],
    [20, 10, 'L'],
    [21, 10, 'L'],
  ],
  upBody: [[18, 12, 'LLLLLLLL']],
});

// ── Enrique (product manager): short dark grey hair, a serious frown, a grey stubble beard, a charcoal T-shirt with
//    a small logo, dark trousers, brown shoes.
const ENRIQUE_DOWN = sym([
  '................',
  '................',
  '..........OOOOOO',
  '.........OHHHHHH',
  '........OHHhHHhH',
  '.......OHHHHHHHH',
  '.......OHHHSSSSS',
  '.......OHSSSSSSS',
  '.......OHSSSSSSS',
  '.......OSSXXXSSS',
  '.......OSSSeeSSS',
  '......OsSSSEWSSS',
  '......OsSSSSSSSS',
  '.......OgSSSSSSS',
  '.......OggSSgggg',
  '........OgggggMM',
  '.........OOggggg',
  '..........OOOOOO',
]);
const ENRIQUE_LEFT = [
  '................................',
  '................................',
  '...........OOOOOOO..............',
  '.........OOHHHHHHHOO............',
  '........OHHHhHHHHhHHO...........',
  '.......OHHHHHHHHHHHHHO..........',
  '.......OSSSSSHHHHhHHHO..........',
  '......OSSSSSSSSHHHHHHHO.........',
  '......OSSSSSSSSsHHhHHHHO........',
  '.....OSXXSSSSSssSHHHHHHO........',
  '.....OSeeSSSSSsSsHHHHHO.........',
  '.....OSEWSSSSSSssHHHHO..........',
  '....OSSSSSSSSSSSsHHHO...........',
  '.....OgSSSSSSSSSSHHO............',
  '.....OggggSSSSSSSSO.............',
  '.....OMMgggSSSSSSO..............',
  '......OgggggggggO...............',
  '.......OOOOOOOOOO...............',
];
const ENRIQUE = man({
  pal: {
    O: hex('#221a1a'),
    H: hex('#4a4a50'),
    h: hex('#34343a'),
    S: hex('#e0a07c'),
    s: hex('#bc7c5c'),
    X: hex('#3a3236'),
    g: hex('#a89890'),
    e: hex('#221a1a'),
    E: hex('#5a3c28'),
    W: hex('#ffffff'),
    M: hex('#7c4038'),
    C: hex('#44464e'),
    c: hex('#33353c'),
    N: hex('#44464e'),
    l: hex('#d0d4dc'),
    U: hex('#4a8cd0'),
    P: hex('#2e3038'),
    p: hex('#22242a'),
    K: hex('#6a3c20'),
  },
  down: ENRIQUE_DOWN,
  left: ENRIQUE_LEFT,
  up: backHead(ENRIQUE_DOWN, 16),
  // Short sleeves (bare arms) and the small logo on the chest.
  downBody: [
    [21, 8, 'SS'],
    [22, 8, 'SS'],
    [23, 8, 'SS'],
    [21, 22, 'SS'],
    [22, 22, 'SS'],
    [23, 22, 'SS'],
    [20, 18, 'lU'],
  ],
  leftBody: [
    [21, 12, 'S'],
    [22, 12, 'S'],
  ],
});

// ── Toni (implementation lead): swept dark grey-brown hair with grey temples, light stubble and a smile, a light blue
//    shirt with rolled sleeves, a brown belt, jeans, brown shoes.
const TONI_DOWN = sym([
  '................',
  '...........OOOOO',
  '.........OOHHHhH',
  '........OHHhHHHH',
  '.......OHHHHhHHH',
  '.......OHhHHHHHh',
  '.......OHHHSSSHH',
  '.......OHSSSSSSS',
  '.......OgSSSSSSS',
  '.......OgSSSSSSS',
  '.......OSSSeeSSS',
  '......OsSSSEWSSS',
  '......OsSSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSSSSdddd',
  '........OSddMWWW',
  '.........OOddddd',
  '..........OOOOOO',
]);
const TONI_LEFT = [
  '................................',
  '...........OOOOOO...............',
  '.........OOHHHhHHOO.............',
  '........OHHhHHHHhHHO............',
  '.......OHHHHHHHHHHHHO...........',
  '......OHHHHHhHHHHHhHHO..........',
  '......OSSSSHHHHHhHHHHO..........',
  '......OSSSSSSSSgHHHHHHO.........',
  '......OSSSSSSSSsgHhHHHHO........',
  '.....OSSSSSSSSssgHHHHHHO........',
  '.....OSeeSSSSSsSsHHHHHO.........',
  '.....OSEWSSSSSSssHHHHO..........',
  '....OSSSSSSSSSSSsHHHO...........',
  '.....OSSSSSSSSSSSHHO............',
  '.....OdddSSSSSSSSO..............',
  '.....OMWWdSSSSSSO...............',
  '......OdddddSSSO................',
  '.......OOOOOOOOO................',
];
const TONI = man({
  pal: {
    O: hex('#221a1a'),
    H: hex('#4c4038'),
    h: hex('#362c26'),
    g: hex('#9a948e'),
    S: hex('#e8a888'),
    s: hex('#c48466'),
    d: hex('#cc9a86'),
    e: hex('#221a1a'),
    E: hex('#4a3628'),
    W: hex('#ffffff'),
    M: hex('#8c3c34'),
    C: hex('#b8cce4'),
    c: hex('#8ea4c4'),
    N: hex('#dce6f2'),
    T: hex('#6a3c20'),
    w: hex('#d8b048'),
    P: hex('#34507c'),
    p: hex('#24385c'),
    K: hex('#6a3c20'),
  },
  down: TONI_DOWN,
  left: TONI_LEFT,
  up: backHead(TONI_DOWN, 16),
  // Rolled-up sleeves (bare forearms), the shirt's buttons and the brown belt with its buckle.
  downBody: [
    [22, 8, 'SS'],
    [23, 8, 'SS'],
    [22, 22, 'SS'],
    [23, 22, 'SS'],
    [20, 16, 'c'],
    [22, 16, 'c'],
    [25, 11, 'TTTTwwTTTT'],
  ],
  leftBody: [
    [21, 12, 'S'],
    [22, 12, 'S'],
    [25, 9, 'TTT'],
    [25, 14, 'TTT'],
  ],
  upBody: [[25, 11, 'TTTTTTTTTT']],
});

// ── Dani Lluc: messy dark hair, a short grey beard and a smile, a black T-shirt with a small grey label, a black belt,
//    light jeans, black shoes.
const DANI_DOWN = sym([
  '................',
  '..........OOOOOO',
  '........OOHHhHHH',
  '.......OHHHHHhHH',
  '.......OHhHHHHHH',
  '.......OHHHHhHHH',
  '.......OHHHSSSSS',
  '.......OHSSSSSSS',
  '.......OHSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSSSeeSSS',
  '......OsSSSEWSSS',
  '......OsSSSSSSSS',
  '.......OgSSSSSSS',
  '.......OggSSgggg',
  '........OgggMWWW',
  '.........OOggggg',
  '..........OOOOOO',
]);
const DANI_LEFT = [
  '................................',
  '...........OOOOOOO..............',
  '.........OOHHhHHHHOO............',
  '........OHHHHhHHHHhHO...........',
  '.......OHHhHHHHHHHHHHO..........',
  '.......OSSSSSHHHHhHHHO..........',
  '......OSSSSSSSSHHHHHHHO.........',
  '......OSSSSSSSSsHHhHHHHO........',
  '......OSSSSSSSSsHHHHHHHO........',
  '.....OSSSSSSSSssSHHHHHHO........',
  '.....OSeeSSSSSsSsHHHHHO.........',
  '.....OSEWSSSSSSssHHHHO..........',
  '....OSSSSSSSSSSSsHHHO...........',
  '.....OgSSSSSSSSSSHHO............',
  '.....OggggSSSSSSSSO.............',
  '.....OMWWggSSSSSSO..............',
  '......OgggggggggO...............',
  '.......OOOOOOOOOO...............',
];
const DANI = man({
  pal: {
    O: hex('#1e1614'),
    H: hex('#3a2c26'),
    h: hex('#261c18'),
    S: hex('#e4a682'),
    s: hex('#c08262'),
    g: hex('#b4aca6'),
    e: hex('#1e1614'),
    E: hex('#4a3628'),
    W: hex('#ffffff'),
    M: hex('#8c3c34'),
    C: hex('#2c2828'),
    c: hex('#1c1a1a'),
    N: hex('#2c2828'),
    l: hex('#c8c8cc'),
    t: hex('#6a7080'),
    T: hex('#1c1a1a'),
    w: hex('#c0c0c8'),
    P: hex('#7894bc'),
    p: hex('#56729c'),
    K: hex('#1a1a1e'),
  },
  down: DANI_DOWN,
  left: DANI_LEFT,
  up: backHead(DANI_DOWN, 16),
  // Short sleeves (bare arms, a tattoo on the right forearm), the small label on the chest and the black belt.
  downBody: [
    [21, 8, 'SS'],
    [22, 8, 'tS'],
    [23, 8, 'SS'],
    [21, 22, 'SS'],
    [22, 22, 'SS'],
    [23, 22, 'SS'],
    [20, 18, 'll'],
    [25, 11, 'TTTTwwTTTT'],
  ],
  leftBody: [
    [21, 12, 'S'],
    [22, 12, 'S'],
    [25, 9, 'TTT'],
    [25, 14, 'TTT'],
  ],
  upBody: [[25, 11, 'TTTTTTTTTT']],
});

// ── Rafa: short spiky light brown hair, light stubble and a big smile, a blue shirt with rolled sleeves, a brown belt,
//    dark jeans, brown shoes.
const RAFA_DOWN = sym([
  '..........O.O.OO',
  '.........OHOHOHh',
  '........OHhHHhHH',
  '.......OHHHHHHhH',
  '.......OHHhHHHHH',
  '.......OHHHSSSSS',
  '.......OHSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSSSeeSSS',
  '......OsSSSeESSS',
  '......OsSSSSSSSS',
  '.......OSSSSSSSS',
  '.......OSdSSdddd',
  '........OSddMWWW',
  '.........OOddddd',
  '..........OOOOOO',
]);
const RAFA_LEFT = [
  '..........O.O.O.................',
  '.........OHOHOHOO...............',
  '........OHhHHHhHHO..............',
  '.......OHHHHHHHHhHO.............',
  '......OHHHHhHHHHHHHO............',
  '......OSSSSHHHHHhHHHO...........',
  '......OSSSSSSSSsHHHHHO..........',
  '......OSSSSSSSSsHhHHHHO.........',
  '......OSSSSSSSSssHHHHHO.........',
  '.....OSSSSSSSSssSHHHHHO.........',
  '.....OSeeSSSSSsSsHHHHO..........',
  '.....OSeESSSSSSssHHHO...........',
  '....OSSSSSSSSSSSsHHO............',
  '.....OSSSSSSSSSSSHO.............',
  '.....OdddSSSSSSSSO..............',
  '.....OMWWdSSSSSSO...............',
  '......OdddddSSSO................',
  '.......OOOOOOOOO................',
];
const RAFA = man({
  pal: {
    O: hex('#2a1c14'),
    H: hex('#8a5c34'),
    h: hex('#6a4224'),
    S: hex('#eaa684'),
    s: hex('#c8825e'),
    d: hex('#c89070'),
    e: hex('#221a1a'),
    E: hex('#4aa0e0'),
    W: hex('#ffffff'),
    M: hex('#8c3c34'),
    C: hex('#88a4e0'),
    c: hex('#6280c0'),
    N: hex('#a8c0ee'),
    T: hex('#6a3c20'),
    w: hex('#d8d8e0'),
    P: hex('#28487c'),
    p: hex('#1c3460'),
    K: hex('#7a4424'),
  },
  down: RAFA_DOWN,
  left: RAFA_LEFT,
  up: backHead(RAFA_DOWN, 16),
  // Rolled-up sleeves (bare forearms), the shirt's buttons and the brown belt with its buckle.
  downBody: [
    [22, 8, 'SS'],
    [23, 8, 'SS'],
    [22, 22, 'SS'],
    [23, 22, 'SS'],
    [20, 16, 'c'],
    [22, 16, 'c'],
    [25, 11, 'TTTTwwTTTT'],
  ],
  leftBody: [
    [21, 12, 'S'],
    [22, 12, 'S'],
    [25, 9, 'TTT'],
    [25, 14, 'TTT'],
  ],
  upBody: [[25, 11, 'TTTTTTTTTT']],
});

/** Hand-drawn sheets by flexymon id. */
export const PERSON_ART: Readonly<Record<string, PersonArt>> = {
  ferri: FERRI,
  ferrando: FERRANDO,
  manu: MANU,
  fran: FRAN,
  david: DAVID,
  sandoval: SANDOVAL,
  orts: ORTS,
  enrique: ENRIQUE,
  toni: TONI,
  dani: DANI,
  rafa: RAFA,
};

/** Paint one 32 × 32 frame. */
function paint(rows: readonly string[], pal: Readonly<Record<string, Rgba>>): Pix {
  if (rows.length !== 32 || rows.some((r) => r.length !== 32))
    throw new Error(
      `person frame must be 32 rows of 32 characters (got ${rows.map((r) => r.length).join(',')})`,
    );
  return new Pix(32, 32).ascii(0, 0, rows, pal);
}

/** The 64 × 128 walk sheet of a hand-drawn person, or null if `id` has none. */
export function drawPersonSheet(id: string): Buffer | null {
  const art = PERSON_ART[id];
  if (!art) return null;
  const rows: [readonly string[], readonly string[], boolean][] = [
    [art.down, art.downStep, false],
    [art.left, art.leftStep, false],
    [art.left, art.leftStep, true],
    [art.up, art.upStep, false],
  ];
  const sheet = new Pix(64, 128);
  rows.forEach(([stand, step, flip], r) => {
    [stand, step].forEach((tpl, c) => {
      let f = paint(tpl, art.pal);
      if (flip) f = f.flipX();
      sheet.blit(f, c * 32, r * 32);
    });
  });
  return sheet.png();
}
