/**
 * Attack icons: the 16 × 16 pictures drawn left of each attack in the battle's attack menu, so the player sees at a
 * glance what an attack does (`AttackIconKind` from `src/logic/battle-view.ts`):
 * - `damage`: a sword; `heal`: a heart; `swap_hp`: two arrows swapping;
 * - `buff_<stat>` / `debuff_<stat>`: the stat's symbol (a small sword for Ataque, a shield for Defensa, a bolt for
 *   Velocidad) with a green arrow up (the user's stat rises) or a red arrow down (the target's stat drops).
 * They are pixel art painted in code from character grids into textures the first time a scene asks for them.
 */
import type Phaser from 'phaser';
import type { AttackIconKind } from '../logic/battle-view';

/** Icon size (base pixels). */
const SIZE = 16;

/** Palette: one character per colour; '.' is transparent. */
const PALETTE: Record<string, number> = {
  O: 0x202028, // outline
  W: 0xf8f8f8, // blade shine
  L: 0xb8c0d0, // blade
  G: 0xe0b030, // guard (gold)
  B: 0x8a5a2a, // grip (brown)
  R: 0xd83838, // heart / down arrow
  P: 0xf8a0a0, // heart shine
  S: 0x3878c8, // shield
  Y: 0xf8d830, // bolt / swap arrows
  U: 0x38b048, // up arrow
};

const SWORD = [
  '................',
  '............OOO.',
  '...........OWLO.',
  '..........OWLO..',
  '.........OWLO...',
  '........OWLO....',
  '.......OWLO.....',
  '..OO..OWLO......',
  '..OGOOWLO.......',
  '...OGWLO........',
  '....OGO.........',
  '...OBOGO........',
  '..OBO.OGO.......',
  '.OBO...OO.......',
  '.OO.............',
  '................',
];

const HEART = [
  '................',
  '................',
  '..OOO.....OOO...',
  '.ORRRO...ORRRO..',
  'ORPPRRO.ORRRRRO.',
  'ORPRRRRORRRRRRO.',
  'ORRRRRRRRRRRRRO.',
  'ORRRRRRRRRRRRRO.',
  '.ORRRRRRRRRRRO..',
  '..ORRRRRRRRRO...',
  '...ORRRRRRRO....',
  '....ORRRRRO.....',
  '.....ORRRO......',
  '......ORO.......',
  '.......O........',
  '................',
];

const SWAP = [
  '................',
  '................',
  '..........O.....',
  '..........OO....',
  '..OOOOOOOOOYO...',
  '..OYYYYYYYYYYO..',
  '..OOOOOOOOOYO...',
  '..........OO....',
  '.....O....O.....',
  '....OO..........',
  '...OYOOOOOOOOO..',
  '..OYYYYYYYYYYO..',
  '...OYOOOOOOOOO..',
  '....OO..........',
  '.....O..........',
  '................',
];

/** Stat symbols, 11 wide, drawn at the top left of a buff / debuff icon. */
const STAT: Record<'attack' | 'defense' | 'speed', string[]> = {
  attack: [
    '........OO.',
    '.......OWO.',
    '......OWO..',
    '.....OWO...',
    '....OWO....',
    '.O.OWO.....',
    '.OGWO......',
    '..OGO......',
    '.OBOGO.....',
    'OBO..O.....',
    'OO.........',
  ],
  defense: [
    '.OOOOOOOOO.',
    '.OSSSWSSSO.',
    '.OSSSWSSSO.',
    '.OWWWWWWWO.',
    '.OSSSWSSSO.',
    '.OSSSWSSSO.',
    '..OSSWSSO..',
    '..OSSWSSO..',
    '...OSWSO...',
    '....OWO....',
    '.....O.....',
  ],
  speed: [
    '......OOOO.',
    '.....OYYO..',
    '....OYYO...',
    '...OYYO....',
    '..OYYYOOO..',
    '.OYYYYYYO..',
    '..OOOYYO...',
    '....OYO....',
    '...OYO.....',
    '...OO......',
    '..O........',
  ],
};

/** The up arrow (7 × 8), drawn at the bottom right of a buff icon; a debuff uses it flipped and red. */
const ARROW_UP = ['...O...', '..OUO..', '.OUUUO.', 'OUUUUUO', 'OOUUUOO', '..OUO..', '..OUO..', '..OOO..'];

/** The texture key of an attack icon. */
export function attackIconKey(kind: AttackIconKind): string {
  return `attack-icon-${kind}`;
}

/** The 16 × 16 character grid of an icon. */
function grid(kind: AttackIconKind): string[] {
  if (kind === 'damage') return SWORD;
  if (kind === 'heal') return HEART;
  if (kind === 'swap_hp') return SWAP;
  const [mode, stat] = kind.split('_') as ['buff' | 'debuff', keyof typeof STAT];
  const rows = Array.from({ length: SIZE }, () => '.'.repeat(SIZE).split(''));
  STAT[stat].forEach((line, y) => [...line].forEach((c, x) => (rows[y + 1]![x] = c)));
  const arrow = mode === 'buff' ? ARROW_UP : [...ARROW_UP].reverse().map((l) => l.replaceAll('U', 'R'));
  arrow.forEach((line, y) =>
    [...line].forEach((c, x) => {
      if (c !== '.') rows[y + SIZE - arrow.length]![x + SIZE - line.length] = c;
    }),
  );
  return rows.map((r) => r.join(''));
}

/** Paint every attack icon into a texture (once per game), so menus can use {@link attackIconKey}. */
export function ensureAttackIcons(scene: Phaser.Scene, kinds: readonly AttackIconKind[]): void {
  for (const kind of kinds) {
    const key = attackIconKey(kind);
    if (scene.textures.exists(key)) continue;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    grid(kind).forEach((line, y) =>
      [...line].forEach((c, x) => {
        const colour = PALETTE[c];
        if (colour === undefined) return;
        g.fillStyle(colour);
        g.fillRect(x, y, 1, 1);
      }),
    );
    g.generateTexture(key, SIZE, SIZE);
    g.destroy();
  }
}
