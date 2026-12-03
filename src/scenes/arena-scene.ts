/**
 * ArenaScene — the combat room (Sala de combate), the whole game in this build: pick a character, then
 * walk around a single-screen room where the other custom flexymon stand as rivals, step up to one and
 * talk to fight it. The world, story realm, shops and intro are set aside (their scenes stay registered
 * but are never entered).
 *
 * Flow (`ui`):
 * - `select`: "Elige tu personaje" — a full-screen menu of the custom flexymon (`arenaFighters`; only
 *   species flagged `arena: true`), icon + name. A chooses and enters the room; B does nothing.
 * - `room`: the chosen character walks around (arrows/WASD; `src/world/room-character.ts`). The OTHER
 *   arena species stand on fixed tiles (`src/logic/arena-room.ts`, option A: never a copy of yourself).
 *   A while facing a rival starts a talk; B goes back to the character select.
 * - talk: the rival turns to the player and says its two lines (`taunt`, with its `cry` as the typing
 *   voice and its optional `taunt.sound` played once); when the last box closes the battle starts.
 * - `battle`: a BattleScene (`kind: 'arena'`, `arena: true`) runs over this sleeping scene. On
 *   `battle:ended` the scene wakes, the player stays where they were and can fight the next rival.
 *
 * Each match uses a throwaway game state (the chosen character alone at full HP, no euros, no items):
 * see `startDuel`. The arena battle writes nothing back and never saves (BattleScene's `arena` branch),
 * so a character is always fresh for the next fight. Text comes from `src/i18n/es.json`; the roster,
 * layout and lines come from `src/logic/arena*.ts` (no rule is computed here).
 */
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, TILE_SIZE } from '../config/game';
import { events } from '../core/events';
import { input } from '../core/input';
import { log } from '../core/log';
import { sfxVolume } from '../core/options';
import { rng } from '../core/rng';
import { setGameState } from '../core/session';
import { getGameData } from '../data/game-data';
import type { Facing, Species } from '../data/schemas';
import { t } from '../i18n';
import { arenaFighters } from '../logic/arena';
import {
  placeRivals,
  ROOM_FLOOR,
  ROOM_SPAWN,
  roomBlocked,
  roomRivals,
  tauntLines,
} from '../logic/arena-room';
import { createInstance } from '../logic/instance';
import { FACING_DELTA, type Point } from '../logic/npc-state';
import { DialogBox, type DialogState } from '../ui/dialog-box';
import { GridMenu, type GridMenuState } from '../ui/grid-menu';
import { RoomCharacter } from '../world/room-character';
import { BATTLE_SCENE, type BattleSceneData } from './battle-scene';

/** Scene key of {@link ArenaScene}. */
export const ARENA_SCENE = 'Arena';

/** What the room is showing: the character picker, walking the room, or a battle running over it. */
export type ArenaUi = 'select' | 'room' | 'battle';

/** A rival as plain data (for the E2E hooks). */
export interface ArenaRivalView {
  id: string;
  x: number;
  y: number;
}

/** The room as plain data (for the E2E hooks). */
export interface ArenaView {
  ui: ArenaUi;
  /** Species id of the chosen character, or `null` before one is picked. */
  fighter: string | null;
  /** Species ids pickable as characters (those flagged `arena: true`). */
  roster: string[];
  /** The rivals placed in the room (empty before a character is picked). */
  rivals: ArenaRivalView[];
  /** The chosen character's tile, facing and whether a step is in progress while in the room, else `null`. */
  player: { x: number; y: number; facing: Facing; moving: boolean } | null;
  /** The open character-select menu, or `null` (while in the room or a battle). */
  menu: GridMenuState | null;
  /** The open talk box, or `null`. */
  dialog: DialogState | null;
}

const FLASH_MS = 160;
/** Longest frame time fed to movement (ms), so a stalled tab does not jump the character. */
const MAX_FRAME_MS = 250;
const TITLE_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'monospace',
  fontSize: '28px',
  fontStyle: 'bold',
  color: '#f8f8f0',
  stroke: '#202028',
  strokeThickness: 5,
};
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
/** Room colours: wall (behind everything) and floor (inside {@link ROOM_FLOOR}), plus the tile grid line. */
const ROOM_WALL = 0x3a3158;
const ROOM_FLOOR_COLOUR = 0x6a5a48;
const ROOM_GRID = 0x5a4c3c;

/** The combat room. */
export class ArenaScene extends Phaser.Scene {
  private ui: ArenaUi = 'select';
  private fighter: Species | null = null;
  private menu!: GridMenu;
  private dialog!: DialogBox;
  private message!: Phaser.GameObjects.Text;
  /** Objects making up the room (floor, grid, characters), destroyed when leaving it. */
  private roomLayer: Phaser.GameObjects.GameObject[] = [];
  private player: RoomCharacter | null = null;
  private rivals: RoomCharacter[] = [];
  /** True while a talk box is up or a battle is launching: the character cannot move. */
  private locked = false;

  constructor() {
    super(ARENA_SCENE);
  }

  create(): void {
    this.ui = 'select';
    this.fighter = null;
    this.roomLayer = [];
    this.player = null;
    this.rivals = [];
    this.locked = false;

    this.drawSelectBackdrop();
    this.menu = new GridMenu(this);
    this.dialog = new DialogBox(this);
    this.message = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 16, '', MESSAGE_STYLE)
      .setOrigin(0.5)
      .setDepth(50)
      .setVisible(false);

    // The battle runs over this sleeping scene; coming back drops the player back in the room.
    const off = events.on('battle:ended', () => this.returnFromDuel());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    log('Arena: open');
    this.openSelect();
  }

  override update(_time: number, delta: number): void {
    if (this.ui === 'select') {
      if (this.menu.isOpen) this.menu.update();
      return;
    }
    if (this.ui !== 'room' || !this.player) return;
    const dt = Math.min(delta, MAX_FRAME_MS);
    if (this.dialog.isOpen) this.dialog.update(dt);
    const frozen = this.locked || this.dialog.isOpen;
    const dir = frozen ? null : input.direction();
    const fresh = dir !== null && input.justPressed(dir);
    this.player.update(dir, dt, (x, y) => this.blockedForPlayer(x, y), fresh);
    if (frozen || this.player.state.step) return;
    if (input.justPressed('a')) this.tryTalk();
    else if (input.justPressed('b')) this.openSelect();
  }

  /** A dark backdrop with the room's title, behind the character-select menu. */
  private drawSelectBackdrop(): void {
    BACKDROP_BANDS.forEach(([y, colour]) =>
      this.add
        .rectangle(0, y, GAME_WIDTH, GAME_HEIGHT - y, colour)
        .setOrigin(0)
        .setDepth(-1),
    );
    this.add
      .text(GAME_WIDTH / 2, 30, t('arena.title'), TITLE_STYLE)
      .setOrigin(0.5)
      .setDepth(-1);
  }

  /** "Elige tu personaje": the custom flexymon. B does nothing (top level). */
  private openSelect(): void {
    this.ui = 'select';
    this.clearRoom();
    this.fighter = null;
    this.message.setVisible(false);
    const species = arenaFighters(getGameData().flexymon);
    // No custom flexymon at all (e.g. the test world): show the message instead of an empty menu.
    if (species.length === 0) {
      this.message.setText(t('arena.no_rivals')).setVisible(true);
      return;
    }
    this.menu.open(this.rows(species), this.fullScreen(t('arena.select')), {
      cancelable: false,
      onChoose: (i) => {
        const chosen = i === null ? undefined : species[i];
        if (chosen) this.enterRoom(chosen);
      },
    });
  }

  /** Pick done: build the room and drop the chosen character in at the spawn. */
  private enterRoom(fighter: Species): void {
    this.fighter = fighter;
    this.ui = 'room';
    this.menu.close();
    this.message.setVisible(false);
    this.drawRoom();
    this.player = this.addCharacter(
      new RoomCharacter(this, fighter, ROOM_SPAWN.x, ROOM_SPAWN.y, ROOM_SPAWN.facing),
    );
    const rivals = placeRivals(roomRivals(fighter.id, getGameData().flexymon));
    this.rivals = rivals.map((r) =>
      this.addCharacter(new RoomCharacter(this, r.species, r.x, r.y, r.facing)),
    );
    log(`Arena: ${fighter.id} enters, rivals ${rivals.map((r) => r.species.id).join(', ')}`);
  }

  /** A in the room: if a rival stands on the tile the player faces, talk to it (then fight). */
  private tryTalk(): void {
    const s = this.player?.state;
    if (!s) return;
    const d = FACING_DELTA[s.facing];
    const front: Point = { x: s.x + d.x, y: s.y + d.y };
    const rival = this.rivals.find((r) => r.state.x === front.x && r.state.y === front.y);
    if (rival) this.talkTo(rival);
  }

  /** The rival turns to the player and says its lines (voice + optional clip); then the duel starts. */
  private talkTo(rival: RoomCharacter): void {
    const player = this.player;
    if (!player) return;
    this.locked = true;
    rival.face(this.facingTo(rival.state, player.state));
    player.face(this.facingTo(player.state, rival.state));
    const species = rival.species;
    if (species.taunt?.sound && this.cache.audio.exists(species.taunt.sound)) {
      this.sound.play(species.taunt.sound, { volume: sfxVolume() });
    }
    log(`Arena: talking to ${species.id}`);
    this.dialog.open(
      tauntLines(species, (name) => t('arena.taunt_default', { name })),
      {
        voice: species.cry,
        onClose: () => this.startDuel(species),
      },
    );
  }

  /** Build a throwaway game state (the chosen character alone, full HP), flash, launch the battle, sleep. */
  private startDuel(rival: Species): void {
    const fighter = this.fighter;
    if (!fighter) return this.openSelect();
    const spawn = getGameData().start.spawn;
    setGameState({
      player: { name: t('player.default_name'), ...structuredClone(spawn) },
      euros: 0,
      teamSlots: 1,
      team: [createInstance(fighter, rng)],
      storage: [],
      items: {},
      npcs: {},
    });
    this.ui = 'battle';
    log(`Arena: ${fighter.id} vs ${rival.id}`);
    const data: BattleSceneData = { kind: 'arena', opponent: [createInstance(rival, rng)], arena: true };
    this.cameras.main.flash(FLASH_MS, 255, 255, 255, true);
    this.time.delayedCall(FLASH_MS, () => {
      this.scene.launch(BATTLE_SCENE, data);
      this.scene.sleep();
    });
  }

  /** Wake after a battle: the player is back in the room (same tile), free to move again. */
  private returnFromDuel(): void {
    if (!this.scene.isSleeping()) return;
    this.scene.wake();
    this.cameras.main.resetFX();
    this.locked = false;
    this.ui = 'room';
  }

  /** Draw the room: the wall backdrop, the floor rectangle and its tile grid (kept for cleanup). */
  private drawRoom(): void {
    const f = ROOM_FLOOR;
    this.track(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, ROOM_WALL).setOrigin(0).setDepth(-1));
    const px = f.x0 * TILE_SIZE;
    const py = f.y0 * TILE_SIZE;
    const pw = (f.x1 - f.x0 + 1) * TILE_SIZE;
    const ph = (f.y1 - f.y0 + 1) * TILE_SIZE;
    this.track(this.add.rectangle(px, py, pw, ph, ROOM_FLOOR_COLOUR).setOrigin(0).setDepth(0));
    const grid = this.add.graphics().setDepth(0.5);
    grid.lineStyle(1, ROOM_GRID, 0.6);
    for (let x = f.x0; x <= f.x1 + 1; x += 1) grid.lineBetween(x * TILE_SIZE, py, x * TILE_SIZE, py + ph);
    for (let y = f.y0; y <= f.y1 + 1; y += 1) grid.lineBetween(px, y * TILE_SIZE, px + pw, y * TILE_SIZE);
    this.track(grid);
  }

  /** Destroy the room's objects (floor, grid, characters). */
  private clearRoom(): void {
    this.roomLayer.forEach((o) => o.destroy());
    this.roomLayer = [];
    this.player = null;
    this.rivals = [];
  }

  /** Remember a room object so {@link clearRoom} destroys it. */
  private track<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.roomLayer.push(o);
    return o;
  }

  /** Remember a character (by its sprite) so {@link clearRoom} destroys it. */
  private addCharacter(c: RoomCharacter): RoomCharacter {
    this.roomLayer.push(c.sprite);
    return c;
  }

  /** Player blocking: outside the floor, or a rival's tile. */
  private blockedForPlayer(x: number, y: number): boolean {
    return roomBlocked(
      x,
      y,
      this.rivals.map((r) => ({ x: r.state.x, y: r.state.y })),
    );
  }

  /** Which way `from` must face to look at the adjacent tile `to`. */
  private facingTo(from: Point, to: Point): Facing {
    return to.x > from.x ? 'right' : to.x < from.x ? 'left' : to.y > from.y ? 'down' : 'up';
  }

  /** Menu rows for a list of species: the icon and the name. */
  private rows(species: readonly Species[]) {
    return species.map((s) => ({ label: s.name, enabled: true, icon: s.sprite.icon }));
  }

  /** A full-screen menu layout with a title (so the backdrop does not show around it). */
  private fullScreen(title: string) {
    return { x: 0, y: 0, width: GAME_WIDTH, height: GAME_HEIGHT, cols: 2, rowH: 26, title };
  }

  /** The room as plain data (for the E2E hooks). */
  view(): ArenaView {
    const p = this.player?.state;
    return {
      ui: this.ui,
      fighter: this.fighter?.id ?? null,
      roster: arenaFighters(getGameData().flexymon).map((s) => s.id),
      rivals: this.rivals.map((r) => ({ id: r.species.id, x: r.state.x, y: r.state.y })),
      player: p ? { x: p.x, y: p.y, facing: p.facing, moving: p.step !== null } : null,
      menu: this.menu.isOpen ? this.menu.state() : null,
      dialog: this.dialog?.state() ?? null,
    };
  }
}
