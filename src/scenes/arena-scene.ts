/**
 * ArenaScene — the combat room (Sala de combate), the whole game in this build: pick a character, then walk around
 * a small town where the other custom flexymon stroll along their routes, catch up with one and talk to fight it.
 * The world, story realm, shops and intro are set aside (their scenes stay registered but are never entered).
 *
 * Flow (`ui`):
 * - `select`: "Elige tu personaje" — a full-screen menu of the custom flexymon (`arenaFighters`; only
 *   species flagged `arena: true`), icon + name, then the locked ones (`arenaLocked`), greyed out with a padlock and
 *   not choosable. A chooses and enters the town; B does nothing. A locked character never walks the town either.
 * - `room`: the town map `arena.json › map` (a zone, drawn once with `drawZoneMap`; its solid tiles block), the
 *   camera following the chosen character from `arena.json › spawn` (arrows/WASD, `src/world/room-character.ts`).
 *   The OTHER arena species (option A: never a copy of yourself) each walk one `arena.json › routes` loop
 *   (`src/logic/arena-room.ts` + `src/logic/patrol.ts`): one tile at a time, pausing at every point, holding still
 *   while the player is within `ARENA_HOLD_DISTANCE` tiles, never stepping onto the player or another rival.
 *   A while facing a rival (the tile it stands on or is arriving at) starts a talk; B goes back to the select.
 * - talk: the player turns to the rival; the rival finishes its step, turns to the player and says its lines
 *   (`taunt.lines`, or `taunt.rematch` once you have beaten it; its `cry` as the typing voice and its optional
 *   `taunt.sound` played once). The other rivals keep walking. When the last box closes the battle starts.
 * - `battle`: a BattleScene (`kind: 'arena'`, `arena: true`) runs over this sleeping scene. On `battle:ended` the
 *   scene wakes: everyone is where they were and the rival walks on once the player moves away.
 * - A facing an `arena.json › healer` tile (the Horno Isa's door) heals the character fully; facing a `board` tile
 *   reads the "Empleado del mes" board (wins and titles per character, `src/logic/arena-run.ts`).
 * - Clocking in (`arena.json › clock`, optional): the machine's picture hangs on its wall tiles under a "FICHAR"
 *   label. A facing it clocks the run in. Until then, talking to a rival or the boss starts no duel: management's
 *   email (`clock.email`) fills the screen until A, then a line says where to clock in. The HUD shows "Sin fichar"
 *   until the run clocks in.
 *
 * The character's HP carries from fight to fight (a HUD shows it): each duel runs on a throwaway game state holding
 * the character's instance (see `startDuel`), and the battle hands the team back. Losing means it fainted: it wakes
 * up at `arena.json › respawn`, healed. Beating every rival of the run opens the Ahora door: the boss
 * (`arena.json › boss`) appears on its `stand` tile and waits to be talked to; beating it shows the "¡EMPLEADO DEL
 * MES!" screen (once per run; without a boss, beating every rival does).
 * Wins and titles are kept in their own storage slot (`src/core/arena-store.ts`); the game save is never written.
 * Picking a character again (B → select) starts a new run at full HP.
 *
 * Entering the town emits `arena:entered` (main.ts plays the town zone's music) — never `zone:entered`, which would
 * start auto-saving.
 * Text comes from `src/i18n/es.json`; roster, routes and lines come from `src/logic/arena*.ts` and `patrol.ts`.
 */
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, TILE_SIZE } from '../config/game';
import { events } from '../core/events';
import { input } from '../core/input';
import { log } from '../core/log';
import { sfxVolume } from '../core/options';
import { rng } from '../core/rng';
import { arenaRecordStore } from '../core/arena-store';
import { gameState, setGameState } from '../core/session';
import { uiSound } from '../core/ui-sound';
import { getGameData } from '../data/game-data';
import type { Facing, Species } from '../data/schemas';
import { isBlocked, type MapInfo } from '../data/tiled';
import { t } from '../i18n';
import { arenaFighters, arenaLocked } from '../logic/arena';
import { assignRoutes, rivalLines, roomRivals } from '../logic/arena-room';
import {
  afterDuel,
  boardRows,
  clockIn,
  isBeaten,
  mustClockIn,
  newRun,
  type ArenaRun,
} from '../logic/arena-run';
import { createInstance, healFull, maxHp, type FlexymonInstance } from '../logic/instance';
import { FACING_DELTA, type Point } from '../logic/npc-state';
import { createPatrol, updatePatrol, type Patrol, type PatrolRoute } from '../logic/patrol';
import { DialogBox, type DialogState } from '../ui/dialog-box';
import { CharacterPicker } from '../ui/character-picker';
import { framedBox } from '../ui/frame';
import type { GridMenuState } from '../ui/grid-menu';
import { RoomCharacter } from '../world/room-character';
import { drawZoneMap } from '../world/zone-map';
import { BATTLE_SCENE, type BattleSceneData } from './battle-scene';

/** Scene key of {@link ArenaScene}. */
export const ARENA_SCENE = 'Arena';

/** What the room is showing: the character picker, walking the town, or a battle running over it. */
export type ArenaUi = 'notice' | 'select' | 'room' | 'battle';

/** A rival as plain data (for the E2E hooks). */
export interface ArenaRivalView {
  id: string;
  x: number;
  y: number;
  /** True while a step is in progress. */
  moving: boolean;
  /** True once beaten in this run (drawn greyed out with a green tick). */
  done: boolean;
}

/** The room as plain data (for the E2E hooks). */
export interface ArenaView {
  ui: ArenaUi;
  /** Species id of the chosen character, or `null` before one is picked. */
  fighter: string | null;
  /** Species ids pickable as characters (those flagged `arena: true`). */
  roster: string[];
  /** The rivals walking the town (empty before a character is picked). */
  rivals: ArenaRivalView[];
  /** The chosen character's tile, facing and whether a step is in progress while in the town, else `null`. */
  player: { x: number; y: number; facing: Facing; moving: boolean } | null;
  /** The open character-select menu, or `null` (while in the town or a battle). */
  menu: GridMenuState | null;
  /** The open talk box, or `null`. */
  dialog: DialogState | null;
  /** The chosen character's HP in the town, else `null`. */
  hp: { current: number; max: number } | null;
  /** Rivals the character has beaten in this run. */
  beaten: string[];
  /** True while the "¡EMPLEADO DEL MES!" screen is up. */
  titleScreen: boolean;
  /** The final boss once it has appeared (after every rival is beaten), else `null`. */
  boss: { id: string; x: number; y: number } | null;
  /** True once the run has clocked in at the machine (`arena.json › clock`). */
  clockedIn: boolean;
  /** True while management's "clock in" email fills the screen. */
  email: boolean;
  /** True while the goal sign ("derrota a todos los rivales…") shows over the town. */
  goalSign: boolean;
}

/** A rival walking its route. */
interface Rival {
  char: RoomCharacter;
  route: PatrolRoute;
  patrol: Patrol;
}

const FLASH_MS = 160;
/** Size of the character's portrait on the "¡EMPLEADO DEL MES!" screen (base pixels). */
const TITLE_PORTRAIT = 128;
/** Height of the character's big `portrait` on that screen (base pixels). */
const TITLE_PORTRAIT_H = 176;
/** Longest frame time fed to movement (ms), so a stalled tab does not jump the characters. */
const MAX_FRAME_MS = 250;
/** The opening notice: room left on each side for a headphones icon, and the icon's look (base pixels, colours). */
const NOTICE = {
  side: 96,
  icon: { radius: 20, band: 5, cupW: 14, cupH: 22 },
  outline: 0x202028,
  band: 0xf8f8f0,
  cup: 0x68a8d8,
} as const;
/** How long the goal sign stays over the town after a pick, then how long it takes to fade (ms). */
const GOAL_SIGN_MS = 4000;
const GOAL_SIGN_FADE_MS = 600;
/** The goal sign: width, top edge and text padding (base pixels). */
const GOAL_SIGN = { width: 360, top: 44, pad: 10 } as const;
const GOAL_SIGN_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'monospace',
  fontSize: '13px',
  fontStyle: 'bold',
  color: '#283048',
  align: 'center',
};
const TITLE_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'monospace',
  fontSize: '28px',
  fontStyle: 'bold',
  color: '#f8f8f0',
  stroke: '#202028',
  strokeThickness: 5,
};
/** Depth of the clock-in machine and its label: over the buildings, under the characters. */
const CLOCK_DEPTH = 1.8;
const CLOCK_LABEL_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'monospace',
  fontSize: '9px',
  fontStyle: 'bold',
  color: '#f8e048',
  stroke: '#202028',
  strokeThickness: 3,
};
/** The email screen: a dark mail app (base pixels and colours). */
const EMAIL = {
  margin: 16,
  barHeight: 34,
  avatar: 32,
  font: 'sans-serif',
  bg: 0x000000,
  bar: 0x262626,
  text: '#f2f2f2',
  dim: '#bdbdbd',
  accent: '#29a8ff',
  urgent: '#e83030',
} as const;
const MESSAGE_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'monospace',
  fontSize: '12px',
  color: '#f8f8f0',
  stroke: '#202028',
  strokeThickness: 3,
};
/** Select-screen backdrop bands from the top: `[y, colour]`, each drawn to the bottom of the screen. */
const BACKDROP_BANDS: readonly (readonly [number, number])[] = [
  [0, 0x2a2340],
  [120, 0x3a3158],
  [200, 0x4a4068],
];

/** The combat room. */
export class ArenaScene extends Phaser.Scene {
  private ui: ArenaUi = 'select';
  private fighter: Species | null = null;
  private menu!: CharacterPicker;
  private dialog!: DialogBox;
  private message!: Phaser.GameObjects.Text;
  /** The town map's rule data once drawn (it is drawn once and kept), else `null`. */
  private town: MapInfo | null = null;
  private player: RoomCharacter | null = null;
  private rivals: Rival[] = [];
  /** The rival being talked to (it stops and faces the player), or `null`. */
  private talking: Rival | null = null;
  /** True while a talk box is up or a battle is launching: the character cannot move. */
  private locked = false;
  /** The chosen character's instance: its HP carries from fight to fight. */
  private mine: FlexymonInstance | null = null;
  private run: ArenaRun = newRun();
  /** Species id of the rival in the battle running now. */
  private dueling: string | null = null;
  private hud!: Phaser.GameObjects.Text;
  /** The final boss (`arena.json › boss`) once the run has unlocked it. */
  private boss: RoomCharacter | null = null;
  /** The "¡EMPLEADO DEL MES!" screen while it is up. */
  private titleScreen: Phaser.GameObjects.Container | null = null;
  /** The "clock in" email while it is up. */
  private emailScreen: Phaser.GameObjects.Container | null = null;
  /** The opening notice (headphones), shown before the character select until A. */
  private noticeScreen: Phaser.GameObjects.Container | null = null;
  /** The goal sign over the town after a pick, while it shows. */
  private goalSign: Phaser.GameObjects.Container | null = null;

  constructor() {
    super(ARENA_SCENE);
  }

  create(): void {
    this.ui = 'select';
    this.fighter = null;
    this.town = null;
    this.player = null;
    this.rivals = [];
    this.talking = null;
    this.locked = false;
    this.mine = null;
    this.run = newRun();
    this.dueling = null;
    this.titleScreen = null;
    this.emailScreen = null;
    this.noticeScreen = null;
    this.goalSign = null;

    this.drawSelectBackdrop();
    this.menu = new CharacterPicker(this);
    this.dialog = new DialogBox(this);
    this.message = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 16, '', MESSAGE_STYLE)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50)
      .setVisible(false);
    this.hud = this.add.text(6, 6, '', MESSAGE_STYLE).setScrollFactor(0).setDepth(40).setVisible(false);

    // The battle runs over this sleeping scene; coming back drops the player back in the town.
    const off = events.on('battle:ended', ({ result }) => this.returnFromDuel(result));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    log('Arena: open');
    this.showNotice();
  }

  override update(_time: number, delta: number): void {
    if (this.ui === 'notice') {
      if (input.justPressed('a')) this.closeNotice();
      return;
    }
    if (this.ui === 'select') {
      if (this.menu.isOpen) this.menu.update();
      return;
    }
    const player = this.player;
    if (this.ui !== 'room' || !player) return;
    if (this.titleScreen) {
      if (input.justPressed('a')) this.closeTitle();
      return;
    }
    if (this.emailScreen) {
      if (input.justPressed('a')) this.closeEmail();
      return;
    }
    const dt = Math.min(delta, MAX_FRAME_MS);
    // Busy at the start of the frame: the A that closes a box must not also start a new talk.
    const busy = this.locked || this.dialog.isOpen;
    if (this.dialog.isOpen) this.dialog.update(dt);
    this.updateRivals(dt);
    const frozen = busy || this.locked || this.dialog.isOpen;
    const dir = frozen ? null : input.direction();
    const fresh = dir !== null && input.justPressed(dir);
    player.update(dir, dt, (x, y) => this.blockedForPlayer(x, y), fresh);
    if (frozen || player.state.step) return;
    if (input.justPressed('a')) this.tryTalk();
    else if (input.justPressed('b')) this.openSelect();
  }

  /** A dark backdrop with the room's title, behind the character-select menu (fixed to the camera). */
  private drawSelectBackdrop(): void {
    BACKDROP_BANDS.forEach(([y, colour]) =>
      this.add
        .rectangle(0, y, GAME_WIDTH, GAME_HEIGHT - y, colour)
        .setOrigin(0)
        .setScrollFactor(0)
        .setDepth(-1),
    );
    this.add
      .text(GAME_WIDTH / 2, 30, t('arena.title'), TITLE_STYLE)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(-1);
  }

  /** The opening notice: a dark screen recommending headphones or a loud volume, until A. */
  private showNotice(): void {
    this.ui = 'notice';
    const veil = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x101018).setOrigin(0);
    const text = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 12, t('arena.notice'), {
        ...MESSAGE_STYLE,
        fontSize: '16px',
        align: 'center',
        wordWrap: { width: GAME_WIDTH - NOTICE.side * 2 },
      })
      .setOrigin(0.5);
    const y = GAME_HEIGHT / 2 - 12;
    const left = this.headphones(NOTICE.side / 2, y);
    const right = this.headphones(GAME_WIDTH - NOTICE.side / 2, y);
    const press = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 26, t('arena.title_press'), MESSAGE_STYLE)
      .setOrigin(0.5);
    this.noticeScreen = this.add
      .container(0, 0, [veil, left, right, text, press])
      .setScrollFactor(0)
      .setDepth(70);
  }

  /** A headphones icon centred on (x, y): a headband arc over two ear cups, drawn in code. */
  private headphones(x: number, y: number): Phaser.GameObjects.Graphics {
    const { radius, band, cupW, cupH } = NOTICE.icon;
    const g = this.add.graphics({ x, y });
    g.lineStyle(band + 4, NOTICE.outline);
    g.beginPath();
    g.arc(0, 0, radius, Math.PI, 0);
    g.strokePath();
    g.lineStyle(band, NOTICE.band);
    g.beginPath();
    g.arc(0, 0, radius, Math.PI, 0);
    g.strokePath();
    for (const side of [-1, 1]) {
      const cx = side * radius - cupW / 2;
      g.fillStyle(NOTICE.outline);
      g.fillRoundedRect(cx - 2, -4, cupW + 4, cupH + 4, 5);
      g.fillStyle(NOTICE.cup);
      g.fillRoundedRect(cx, -2, cupW, cupH, 4);
      g.fillStyle(NOTICE.band);
      g.fillRect(cx + 3, 1, 3, cupH - 8);
    }
    return g;
  }

  /** Close the opening notice and open the character select. */
  private closeNotice(): void {
    this.noticeScreen?.destroy();
    this.noticeScreen = null;
    uiSound('confirm');
    this.openSelect();
  }

  /**
   * The goal sign: a framed box at the top of the town ("derrota a todos los rivales para enfrentarte al jefe
   * final"), shown after a pick when the room has a boss; it fades out on its own and never blocks the character.
   */
  private showGoalSign(): void {
    this.goalSign?.destroy();
    this.goalSign = null;
    if (!getGameData().arena.boss) return;
    const { width, top, pad } = GOAL_SIGN;
    const text = this.add
      .text(GAME_WIDTH / 2, top + pad, t('arena.goal'), {
        ...GOAL_SIGN_STYLE,
        wordWrap: { width: width - pad * 2 },
      })
      .setOrigin(0.5, 0);
    const box = framedBox(this, (GAME_WIDTH - width) / 2, top, width, text.height + pad * 2);
    const sign = this.add
      .container(0, 0, [...box, text])
      .setScrollFactor(0)
      .setDepth(45);
    this.goalSign = sign;
    this.tweens.add({
      targets: sign,
      alpha: 0,
      delay: GOAL_SIGN_MS,
      duration: GOAL_SIGN_FADE_MS,
      onComplete: () => {
        sign.destroy();
        if (this.goalSign === sign) this.goalSign = null;
      },
    });
  }

  /** "Elige tu personaje": the custom flexymon. B does nothing (top level). */
  private openSelect(): void {
    this.ui = 'select';
    this.clearCharacters();
    this.fighter = null;
    this.message.setVisible(false);
    const species = arenaFighters(getGameData().flexymon);
    // Locked characters (`arenaLocked`) come last, drawn locked; the picker never chooses them.
    const locked = arenaLocked(getGameData().flexymon);
    // No custom flexymon at all (e.g. the test world): show the message instead of an empty menu.
    if (species.length === 0) {
      this.message.setText(t('arena.no_rivals')).setVisible(true);
      return;
    }
    this.menu.open(
      [...species, ...locked].map((s, i) => ({
        label: s.name,
        image: s.sprite.portrait ?? s.sprite.front,
        smooth: s.sprite.portrait !== undefined,
        locked: i >= species.length,
      })),
      t('arena.select'),
      (i) => {
        const chosen = species[i];
        if (chosen) this.enterRoom(chosen);
      },
    );
  }

  /** Pick done: draw the town (once), drop the chosen character at the spawn and put the rivals on their routes. */
  private enterRoom(fighter: Species): void {
    const data = getGameData();
    const zone = data.zones.get(data.arena.map);
    if (!zone) return;
    this.fighter = fighter;
    this.ui = 'room';
    this.menu.close();
    this.message.setVisible(false);
    if (!this.town) {
      this.town = drawZoneMap(this, zone);
      this.drawClock();
    }
    this.mine = createInstance(fighter, rng);
    this.run = newRun();
    const { spawn } = data.arena;
    this.placePlayer(spawn.x, spawn.y, spawn.facing);
    this.rivals = assignRoutes(roomRivals(fighter.id, data.flexymon), data.arena.routes).map((p) => ({
      char: new RoomCharacter(this, p.species, p.x, p.y, p.facing),
      route: p.route,
      patrol: createPatrol(p.route, rng),
    }));
    this.updateHud();
    this.showGoalSign();
    events.emit('arena:entered');
    log(`Arena: ${fighter.id} enters, rivals ${this.rivals.map((r) => r.char.species.id).join(', ')}`);
  }

  /** Hang the clock-in machine (`arena.json › clock`) on its wall tiles, each under a "FICHAR" label. */
  private drawClock(): void {
    const clock = getGameData().arena.clock;
    if (!clock) return;
    for (const tile of clock.tiles) {
      const x = tile.x * TILE_SIZE;
      const y = tile.y * TILE_SIZE;
      this.add.image(x, y, clock.image).setOrigin(0).setDepth(CLOCK_DEPTH);
      this.add
        .text(x + TILE_SIZE / 2, y + 2, t('arena.clock_label'), CLOCK_LABEL_STYLE)
        .setOrigin(0.5, 1)
        .setDepth(CLOCK_DEPTH);
    }
  }

  /**
   * Each frame in the town: finish the rivals' steps in progress; a standing rival either faces the player (the
   * one being talked to) or asks its patrol what to do next.
   */
  private updateRivals(dt: number): void {
    const p = this.player?.state;
    if (!p) return;
    for (const r of this.rivals) {
      r.char.update(null, dt, () => true);
      const s = r.char.state;
      if (s.step) continue;
      if (r === this.talking) {
        r.char.face(this.facingTo(s, p));
        continue;
      }
      const res = updatePatrol(
        r.patrol,
        r.route,
        dt,
        {
          at: { x: s.x, y: s.y },
          player: { x: p.x, y: p.y },
          blocked: (x, y) => this.blockedForRival(r, x, y),
        },
        rng,
      );
      r.patrol = res.patrol;
      if (res.step) r.char.stepTo(res.step);
    }
  }

  /**
   * A in the town, on the tile the player faces: a rival standing on it (or arriving at it) → talk, then fight (or,
   * before clocking in, management's email); the clock-in machine → clock in; the Horno Isa's door → heal; the
   * board → read it.
   */
  private tryTalk(): void {
    const s = this.player?.state;
    if (!s) return;
    const d = FACING_DELTA[s.facing];
    const front: Point = { x: s.x + d.x, y: s.y + d.y };
    const at = (tiles: readonly Point[]) => tiles.some((t) => t.x === front.x && t.y === front.y);
    const rival = this.rivals.find((r) => {
      const a = r.char.arrival();
      return a.x === front.x && a.y === front.y;
    });
    const { arena } = getGameData();
    const boss = this.boss;
    const foe = rival ?? (boss && boss.state.x === front.x && boss.state.y === front.y ? boss : null);
    if (foe && mustClockIn(this.run, arena.clock !== undefined)) this.showEmail();
    else if (rival) this.talkTo(rival.char, rival);
    else if (boss && foe === boss) this.talkTo(boss, null);
    else if (arena.clock && at(arena.clock.tiles)) this.clockInAtMachine();
    else if (at(arena.healer)) this.healAtOven();
    else if (at(arena.board)) this.readBoard();
  }

  /** The clock-in machine: the run clocks in at the current time (or is told it already has). */
  private clockInAtMachine(): void {
    if (this.run.clockedIn) {
      this.say([t('arena.clock_already')]);
      return;
    }
    this.run = clockIn(this.run);
    this.updateHud();
    uiSound('confirm');
    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    log('Arena: clocked in');
    this.say([t('arena.clock_in'), t('arena.clock_done', { time })]);
  }

  /** Management's email (`arena.json › clock.email`) over the whole screen, until A. */
  private showEmail(): void {
    const mail = getGameData().arena.clock?.email;
    if (!mail) return;
    this.locked = true;
    uiSound('error');
    log('Arena: duel refused, not clocked in');
    const { margin: m, barHeight, avatar: size } = EMAIL;
    const style = (
      fontSize: number,
      color: string,
      bold = false,
    ): Phaser.Types.GameObjects.Text.TextStyle => ({
      fontFamily: EMAIL.font,
      fontSize: `${fontSize}px`,
      fontStyle: bold ? 'bold' : 'normal',
      color,
    });
    const parts: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, EMAIL.bg).setOrigin(0),
      this.add.rectangle(0, 0, GAME_WIDTH, barHeight, EMAIL.bar).setOrigin(0),
      this.add.text(m, barHeight / 2, t('arena.email_back'), style(16, EMAIL.text)).setOrigin(0, 0.5),
      this.add.text(m + 28, barHeight / 2, mail.subject, style(15, EMAIL.text, true)).setOrigin(0, 0.5),
    ];
    const top = barHeight + 10;
    // The avatar is a smooth photo, not pixel art.
    if (this.textures.exists(mail.avatar))
      this.textures.get(mail.avatar).setFilter(Phaser.Textures.FilterMode.LINEAR);
    parts.push(
      this.add.image(m, top, mail.avatar).setOrigin(0).setDisplaySize(size, size),
      this.add.text(m + size + 10, top, mail.from, style(13, EMAIL.text)),
      this.add.text(m + size + 10, top + 17, mail.to, style(11, EMAIL.dim)),
      this.add.text(GAME_WIDTH - m, top, mail.date, style(11, EMAIL.dim)).setOrigin(1, 0),
      this.add.text(GAME_WIDTH - m - 6, top + 16, '!', style(13, EMAIL.urgent, true)).setOrigin(1, 0),
    );
    const body = this.add.text(m, top + size + 14, mail.body.join('\n\n'), {
      ...style(11, EMAIL.text),
      wordWrap: { width: GAME_WIDTH - 2 * m },
      lineSpacing: 2,
    });
    parts.push(body);
    const sigTop = body.y + body.height + 12;
    const [sigName, ...sigRest] = mail.signature;
    if (sigName) {
      const lines = 1 + sigRest.length;
      parts.push(
        this.add
          .rectangle(m + 4, sigTop, 2, lines * 14, Number.parseInt(EMAIL.accent.slice(1), 16))
          .setOrigin(0),
        this.add.text(m + 12, sigTop, sigName, style(12, EMAIL.accent, true)),
        ...sigRest.map((line, i) =>
          this.add.text(m + 12, sigTop + 14 * (i + 1), line, style(11, EMAIL.text, true)),
        ),
      );
    }
    parts.push(
      this.add.text(GAME_WIDTH - m, GAME_HEIGHT - 8, t('arena.title_press'), MESSAGE_STYLE).setOrigin(1, 1),
    );
    this.emailScreen = this.add.container(0, 0, parts).setScrollFactor(0).setDepth(60);
  }

  /** Close the email and say where to clock in. */
  private closeEmail(): void {
    this.emailScreen?.destroy();
    this.emailScreen = null;
    this.say([t('arena.clock_hint')]);
  }

  /** The Horno Isa: a slice of cake heals the character fully (or Isa says it does not need one). */
  private healAtOven(): void {
    const fighter = this.fighter;
    const mine = this.mine;
    if (!fighter || !mine) return;
    if (mine.currentHp >= maxHp(fighter, mine)) {
      this.say([t('arena.heal_full')]);
      return;
    }
    this.mine = healFull(fighter, mine);
    this.updateHud();
    uiSound('confirm');
    log(`Arena: healed ${fighter.id} at the Horno Isa`);
    this.say([t('arena.heal'), t('arena.heal_done', { name: fighter.name })]);
  }

  /** The "Empleado del mes" board: every character's titles and wins, best first. */
  private readBoard(): void {
    const data = getGameData();
    const roster = arenaFighters(data.flexymon);
    const rows = boardRows(
      arenaRecordStore.load(),
      roster.map((s) => s.id),
    );
    const lines = rows.every((r) => r.wins === 0 && r.titles === 0)
      ? [t('arena.board_empty')]
      : rows.map((r, i) =>
          t('arena.board_row', {
            rank: i + 1,
            name: data.flexymon.get(r.id)?.name ?? r.id,
            titles: r.titles,
            wins: r.wins,
          }),
        );
    this.say([t('arena.board_title'), ...lines]);
  }

  /** Show `lines` in the talk box; the character cannot move until it closes. */
  private say(lines: string[], onClose?: () => void): void {
    this.locked = true;
    this.dialog.open(lines, {
      onClose: () => {
        this.locked = false;
        onClose?.();
      },
    });
  }

  /**
   * A rival (`rival` set: it stops and turns to the player) or the boss (`rival` null: it turns at once) says its
   * lines (voice + optional clip); then the duel starts.
   */
  private talkTo(char: RoomCharacter, rival: Rival | null): void {
    const player = this.player;
    if (!player) return;
    this.locked = true;
    this.talking = rival;
    player.face(this.facingTo(player.state, char.arrival()));
    if (!rival) char.face(this.facingTo(char.state, player.state));
    const species = char.species;
    if (species.taunt?.sound && this.cache.audio.exists(species.taunt.sound)) {
      this.sound.play(species.taunt.sound, { volume: sfxVolume() });
    }
    log(`Arena: talking to ${species.id}`);
    this.dialog.open(
      rivalLines(species, isBeaten(this.run, species.id), (name) => t('arena.taunt_default', { name })),
      {
        voice: species.cry,
        onClose: () => this.startDuel(species),
      },
    );
  }

  /**
   * Build a throwaway game state holding the character's instance (with the HP it has left), flash, launch the
   * battle, sleep.
   */
  private startDuel(rival: Species): void {
    const fighter = this.fighter;
    const mine = this.mine;
    if (!fighter || !mine) return this.openSelect();
    const spawn = getGameData().start.spawn;
    setGameState({
      player: { name: t('player.default_name'), ...structuredClone(spawn) },
      euros: 0,
      teamSlots: 1,
      team: [mine],
      storage: [],
      items: {},
      npcs: {},
    });
    this.ui = 'battle';
    this.dueling = rival.id;
    log(`Arena: ${fighter.id} (${mine.currentHp} HP) vs ${rival.id}`);
    const data: BattleSceneData = { kind: 'arena', opponent: [createInstance(rival, rng)], arena: true };
    this.cameras.main.flash(FLASH_MS, 255, 255, 255, true);
    this.time.delayedCall(FLASH_MS, () => {
      this.scene.launch(BATTLE_SCENE, data);
      this.scene.sleep();
    });
  }

  /**
   * Wake after a battle: everyone is where they were. The character keeps the HP it ended with; a win is recorded
   * (and may earn the title), a loss sends it, healed, to the respawn in front of the Horno Isa.
   */
  private returnFromDuel(result: 'win' | 'lose' | 'fled'): void {
    if (!this.scene.isSleeping()) return;
    this.scene.wake();
    this.cameras.main.resetFX();
    this.locked = false;
    this.talking = null;
    this.ui = 'room';
    const fighter = this.fighter;
    const rivalId = this.dueling;
    this.dueling = null;
    if (!fighter || !rivalId) return;
    this.mine = gameState().team[0] ?? this.mine;
    const outcome = afterDuel(
      this.run,
      arenaRecordStore.load(),
      fighter.id,
      rivalId,
      this.rivals.map((r) => r.char.species.id),
      result,
      this.bossSpecies()?.id ?? null,
    );
    this.run = outcome.run;
    this.markBeaten();
    if (result === 'win') arenaRecordStore.write(outcome.record);
    if (outcome.fainted && this.mine) {
      this.mine = healFull(fighter, this.mine);
      const { respawn } = getGameData().arena;
      this.placePlayer(respawn.x, respawn.y, respawn.facing);
      log(`Arena: ${fighter.id} fainted, wakes at the Horno Isa`);
      this.say([t('arena.fainted', { name: fighter.name }), t('arena.fainted_rescue')]);
    }
    this.updateHud();
    if (outcome.bossUnlocked) this.spawnBoss();
    if (outcome.title) this.showTitle(fighter);
  }

  /** Grey out (with a green tick) every rival already beaten in this run, so the player sees who is left. */
  private markBeaten(): void {
    this.rivals.forEach((r) => r.char.setDone(isBeaten(this.run, r.char.species.id)));
  }

  /** The boss species of `arena.json › boss`, if the room has one. */
  private bossSpecies(): Species | null {
    const boss = getGameData().arena.boss;
    return boss ? (getGameData().flexymon.get(boss.species) ?? null) : null;
  }

  /** Every rival is beaten: the Ahora door opens and the boss stands outside it, waiting. */
  private spawnBoss(): void {
    const stand = getGameData().arena.boss?.stand;
    const species = this.bossSpecies();
    if (!stand || !species || this.boss) return;
    this.boss = new RoomCharacter(this, species, stand.x, stand.y, stand.facing);
    log(`Arena: the boss ${species.id} appears`);
    this.say([t('arena.boss_appears'), t('arena.boss_waits', { name: species.name })]);
  }

  /** Put the chosen character on tile (x, y) (replacing its sprite) and have the camera follow it. */
  private placePlayer(x: number, y: number, facing: Facing): void {
    const fighter = this.fighter;
    if (!fighter) return;
    this.player?.destroy();
    this.player = new RoomCharacter(this, fighter, x, y, facing);
    this.cameras.main.startFollow(this.player.sprite, true, 1, 1, -TILE_SIZE / 2, -TILE_SIZE / 2);
  }

  /** "Name  PS hp/max" in the corner while in the town. */
  private updateHud(): void {
    const fighter = this.fighter;
    const mine = this.mine;
    if (!fighter || !mine) {
      this.hud.setVisible(false);
      return;
    }
    const hp = t('arena.hp', { name: fighter.name, hp: mine.currentHp, max: maxHp(fighter, mine) });
    const unclocked = mustClockIn(this.run, getGameData().arena.clock !== undefined);
    this.hud.setText(unclocked ? `${hp}\n${t('arena.unclocked')}` : hp).setVisible(true);
  }

  /** The "¡EMPLEADO DEL MES!" screen: the character's portrait over a dark veil, until A. */
  private showTitle(fighter: Species): void {
    this.locked = true;
    uiSound('money');
    log(`Arena: ${fighter.id} is Empleado del mes`);
    const veil = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x101018, 0.95).setOrigin(0);
    const banner = this.add.text(GAME_WIDTH / 2, 34, t('arena.title_banner'), TITLE_STYLE).setOrigin(0.5);
    // The big `portrait` when the species has one (smoothly scaled to TITLE_PORTRAIT tall), else the `front` sprite.
    const big = fighter.sprite.portrait;
    if (big && this.textures.exists(big)) this.textures.get(big).setFilter(Phaser.Textures.FilterMode.LINEAR);
    const portrait = this.add.image(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 4, big ?? fighter.sprite.front);
    if (big) portrait.setScale(TITLE_PORTRAIT_H / portrait.height);
    else portrait.setDisplaySize(TITLE_PORTRAIT, TITLE_PORTRAIT);
    const sub = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 50, t('arena.title_sub', { name: fighter.name }), MESSAGE_STYLE)
      .setOrigin(0.5);
    const press = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 26, t('arena.title_press'), MESSAGE_STYLE)
      .setOrigin(0.5);
    this.titleScreen = this.add
      .container(0, 0, [veil, banner, portrait, sub, press])
      .setScrollFactor(0)
      .setDepth(60);
  }

  /** Close the title screen and give the character back. */
  private closeTitle(): void {
    this.titleScreen?.destroy();
    this.titleScreen = null;
    if (!this.dialog.isOpen) this.locked = false;
  }

  /** Remove the characters (the town map stays drawn for the next pick) and stop following the player. */
  private clearCharacters(): void {
    this.cameras.main.stopFollow();
    this.player?.destroy();
    this.rivals.forEach((r) => r.char.destroy());
    this.boss?.destroy();
    this.boss = null;
    this.player = null;
    this.rivals = [];
    this.talking = null;
    this.locked = false;
    this.mine = null;
    this.closeTitle();
    this.goalSign?.destroy();
    this.goalSign = null;
    this.emailScreen?.destroy();
    this.emailScreen = null;
    this.hud?.setVisible(false);
  }

  /** Player blocking: the town's solid tiles and map edges, and any tile a rival stands on or steps into. */
  private blockedForPlayer(x: number, y: number): boolean {
    if (!this.town || isBlocked(this.town, x, y)) return true;
    if (this.boss?.occupies(x, y)) return true;
    return this.rivals.some((r) => r.char.occupies(x, y));
  }

  /** Rival blocking: solid tiles and map edges, the player's tiles, and the other rivals' tiles. */
  private blockedForRival(self: Rival, x: number, y: number): boolean {
    if (!this.town || isBlocked(this.town, x, y)) return true;
    if (this.player?.occupies(x, y) || this.boss?.occupies(x, y)) return true;
    return this.rivals.some((r) => r !== self && r.char.occupies(x, y));
  }

  /** Which way `from` must face to look at the adjacent tile `to`. */
  private facingTo(from: Point, to: Point): Facing {
    return to.x > from.x ? 'right' : to.x < from.x ? 'left' : to.y > from.y ? 'down' : 'up';
  }

  /** The room as plain data (for the E2E hooks). */
  view(): ArenaView {
    const p = this.player?.state;
    return {
      ui: this.ui,
      fighter: this.fighter?.id ?? null,
      roster: arenaFighters(getGameData().flexymon).map((s) => s.id),
      rivals: this.rivals.map((r) => ({
        id: r.char.species.id,
        x: r.char.state.x,
        y: r.char.state.y,
        moving: r.char.state.step !== null,
        done: r.char.done,
      })),
      player: p ? { x: p.x, y: p.y, facing: p.facing, moving: p.step !== null } : null,
      menu: this.menu.state(),
      boss: this.boss ? { id: this.boss.species.id, x: this.boss.state.x, y: this.boss.state.y } : null,
      dialog: this.dialog?.state() ?? null,
      hp:
        this.fighter && this.mine
          ? { current: this.mine.currentHp, max: maxHp(this.fighter, this.mine) }
          : null,
      beaten: [...this.run.beaten],
      titleScreen: this.titleScreen !== null,
      clockedIn: this.run.clockedIn,
      email: this.emailScreen !== null,
      goalSign: this.goalSign !== null,
    };
  }

  /**
   * Test hook: put the character on tile (x, y) facing `facing`, optionally with `hp` HP left. False if not in
   * the town.
   */
  debugPlace(x: number, y: number, facing: Facing, hp?: number): boolean {
    if (this.ui !== 'room' || !this.fighter || !this.mine) return false;
    this.placePlayer(x, y, facing);
    if (hp !== undefined) this.mine = { ...this.mine, currentHp: Math.max(0, Math.floor(hp)) };
    this.updateHud();
    return true;
  }

  /** Test hook: count the rival `id` as beaten in this run (as after a won duel). False if not in the town. */
  debugBeat(id: string): boolean {
    if (this.ui !== 'room' || !this.rivals.some((r) => r.char.species.id === id)) return false;
    if (!isBeaten(this.run, id)) this.run = { ...this.run, beaten: [...this.run.beaten, id] };
    this.markBeaten();
    return true;
  }
}
