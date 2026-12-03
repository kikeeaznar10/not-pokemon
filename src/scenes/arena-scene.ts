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
  ROOM_SIZE,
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
/** The shared world tileset (`docs/MAPS.md`): 8 columns of 32 px tiles; the few indices the room draws. */
const WORLD_TILESET = 'assets/tilesets/world.png';
const TILESET_COLS = 8;
const TILE = { grass: 0, path: 1, treeCrown: 5 } as const;
/** Grass green used if the tileset is not loaded (e.g. a world without it). */
const GRASS_FALLBACK = 0x5aa23c;

/** The combat room. */
export class ArenaScene extends Phaser.Scene {
  private ui: ArenaUi = 'select';
  private fighter: Species | null = null;
  private menu!: GridMenu;
  private dialog!: DialogBox;
  private message!: Phaser.GameObjects.Text;
  /** Objects making up the room (tiles, characters), destroyed when leaving it. */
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

  /**
   * Draw the room as a grassy clearing in a forest, using the shared world tileset: grass everywhere, a
   * dirt path (a plaza row and a lane up the middle), and a tree-crown border around the walkable floor.
   * Falls back to a plain green floor if the tileset is not loaded.
   */
  private drawRoom(): void {
    const f = ROOM_FLOOR;
    if (!this.textures.exists(WORLD_TILESET)) {
      this.track(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, GRASS_FALLBACK).setOrigin(0).setDepth(-1));
      return;
    }
    for (let y = 0; y < ROOM_SIZE.rows; y += 1)
      for (let x = 0; x < ROOM_SIZE.cols; x += 1) {
        this.drawTile(x, y, TILE.grass, -1);
        // Everything outside the walkable floor is forest (crowns read as dense foliage from above).
        if (x < f.x0 || x > f.x1 || y < f.y0 || y > f.y1) this.drawTile(x, y, TILE.treeCrown, 1);
      }
    // A dirt path: a plaza strip on the spawn row and a lane up the middle of the clearing.
    for (let x = f.x0; x <= f.x1; x += 1) this.drawTile(x, f.y1, TILE.path, -0.5);
    for (let y = f.y0; y <= f.y1; y += 1) this.drawTile(ROOM_SPAWN.x, y, TILE.path, -0.5);
  }

  /** Draw tile `index` of the world tileset at tile (tileX, tileY), at `depth` (kept for cleanup). */
  private drawTile(tileX: number, tileY: number, index: number, depth: number): void {
    this.track(
      this.add
        .image(tileX * TILE_SIZE, tileY * TILE_SIZE, WORLD_TILESET, this.worldFrame(index))
        .setOrigin(0)
        .setDepth(depth),
    );
  }

  /** Ensure a named frame for tileset `index` exists (added once) and return its name. */
  private worldFrame(index: number): string {
    const key = `w${index}`;
    const tex = this.textures.get(WORLD_TILESET);
    if (!tex.has(key)) {
      const col = index % TILESET_COLS;
      const row = Math.floor(index / TILESET_COLS);
      tex.add(key, 0, col * TILE_SIZE, row * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
    return key;
  }

  /** Destroy the room's objects (tiles and characters). */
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
