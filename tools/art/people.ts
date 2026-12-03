/**
 * Hand-drawn walk sheets for the combat-room "person" flexymon whose generic chibi look
 * (`tools/art/characters.ts › PERSON_LOOKS`) is not recognisable enough. Unlike the 16 × 16 ×2 templates, these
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

/** Hand-drawn sheets by flexymon id. */
export const PERSON_ART: Readonly<Record<string, PersonArt>> = { ferrando: FERRANDO };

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
