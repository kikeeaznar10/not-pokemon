/**
 * ArenaScene — the combat room (Sala de combate), the whole game in this build: pick a character, then walk around
 * a small town where the other custom flexymon stroll along their routes, catch up with one and talk to fight it.
 * The world, story realm, shops and intro are set aside (their scenes stay registered but are never entered).
 *
 * Flow (`ui`):
 * - `select`: "Elige tu personaje" — a full-screen menu of the custom flexymon (`arenaFighters`; only
 *   species flagged `arena: true`), icon + name. A chooses and enters the town; B does nothing.
 * - `room`: the town map `arena.json › map` (a zone, drawn once with `drawZoneMap`; its solid tiles block), the
 *   camera following the chosen character from `arena.json › spawn` (arrows/WASD, `src/world/room-character.ts`).
 *   The OTHER arena species (option A: never a copy of yourself) each walk one `arena.json › routes` loop
 *   (`src/logic/arena-room.ts` + `src/logic/patrol.ts`): one tile at a time, pausing at every point, holding still
 *   while the player is within `ARENA_HOLD_DISTANCE` tiles, never stepping onto the player or another rival.
 *   A while facing a rival (the tile it stands on or is arriving at) starts a talk; B goes back to the select.
 * - talk: the player turns to the rival; the rival finishes its step, turns to the player and says its lines
 *   (`taunt`, its `cry` as the typing voice and its optional `taunt.sound` played once). The other rivals keep
 *   walking. When the last box closes the battle starts.
 * - `battle`: a BattleScene (`kind: 'arena'`, `arena: true`) runs over this sleeping scene. On `battle:ended` the
 *   scene wakes: everyone is where they were and the rival walks on once the player moves away.
 *
 * Entering the town emits `arena:entered` (main.ts plays the town zone's music) — never `zone:entered`, which would
 * start auto-saving. Each match uses a throwaway game state (the chosen character alone at full HP, no euros, no
 * items): see `startDuel`. The arena battle writes nothing back and never saves (BattleScene's `arena` branch).
 * Text comes from `src/i18n/es.json`; roster, routes and lines come from `src/logic/arena*.ts` and `patrol.ts`.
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
import { isBlocked, type MapInfo } from '../data/tiled';
import { t } from '../i18n';
import { arenaFighters } from '../logic/arena';
import { assignRoutes, roomRivals, tauntLines } from '../logic/arena-room';
import { createInstance } from '../logic/instance';
import { FACING_DELTA, type Point } from '../logic/npc-state';
import { createPatrol, updatePatrol, type Patrol, type PatrolRoute } from '../logic/patrol';
import { DialogBox, type DialogState } from '../ui/dialog-box';
import { GridMenu, type GridMenuState } from '../ui/grid-menu';
import { RoomCharacter } from '../world/room-character';
import { drawZoneMap } from '../world/zone-map';
import { BATTLE_SCENE, type BattleSceneData } from './battle-scene';

/** Scene key of {@link ArenaScene}. */
export const ARENA_SCENE = 'Arena';

/** What the room is showing: the character picker, walking the town, or a battle running over it. */
export type ArenaUi = 'select' | 'room' | 'battle';

/** A rival as plain data (for the E2E hooks). */
export interface ArenaRivalView {
  id: string;
  x: number;
  y: number;
  /** True while a step is in progress. */
  moving: boolean;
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
}

/** A rival walking its route. */
interface Rival {
  char: RoomCharacter;
  route: PatrolRoute;
  patrol: Patrol;
}

const FLASH_MS = 160;
/** Longest frame time fed to movement (ms), so a stalled tab does not jump the characters. */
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

/** The combat room. */
export class ArenaScene extends Phaser.Scene {
  private ui: ArenaUi = 'select';
  private fighter: Species | null = null;
  private menu!: GridMenu;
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

    this.drawSelectBackdrop();
    this.menu = new GridMenu(this);
    this.dialog = new DialogBox(this);
    this.message = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 16, '', MESSAGE_STYLE)
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(50)
      .setVisible(false);

    // The battle runs over this sleeping scene; coming back drops the player back in the town.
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
    const player = this.player;
    if (this.ui !== 'room' || !player) return;
    const dt = Math.min(delta, MAX_FRAME_MS);
    if (this.dialog.isOpen) this.dialog.update(dt);
    this.updateRivals(dt);
    const frozen = this.locked || this.dialog.isOpen;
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

  /** "Elige tu personaje": the custom flexymon. B does nothing (top level). */
  private openSelect(): void {
    this.ui = 'select';
    this.clearCharacters();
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

  /** Pick done: draw the town (once), drop the chosen character at the spawn and put the rivals on their routes. */
  private enterRoom(fighter: Species): void {
    const data = getGameData();
    const zone = data.zones.get(data.arena.map);
    if (!zone) return;
    this.fighter = fighter;
    this.ui = 'room';
    this.menu.close();
    this.message.setVisible(false);
    this.town ??= drawZoneMap(this, zone);
    const { spawn } = data.arena;
    this.player = new RoomCharacter(this, fighter, spawn.x, spawn.y, spawn.facing);
    this.rivals = assignRoutes(roomRivals(fighter.id, data.flexymon), data.arena.routes).map((p) => ({
      char: new RoomCharacter(this, p.species, p.x, p.y, p.facing),
      route: p.route,
      patrol: createPatrol(p.route, rng),
    }));
    this.cameras.main.startFollow(this.player.sprite, true, 1, 1, -TILE_SIZE / 2, -TILE_SIZE / 2);
    events.emit('arena:entered');
    log(`Arena: ${fighter.id} enters, rivals ${this.rivals.map((r) => r.char.species.id).join(', ')}`);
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

  /** A in the town: if a rival stands on (or is arriving at) the tile the player faces, talk to it (then fight). */
  private tryTalk(): void {
    const s = this.player?.state;
    if (!s) return;
    const d = FACING_DELTA[s.facing];
    const front: Point = { x: s.x + d.x, y: s.y + d.y };
    const rival = this.rivals.find((r) => {
      const at = r.char.arrival();
      return at.x === front.x && at.y === front.y;
    });
    if (rival) this.talkTo(rival);
  }

  /** The rival stops and turns to the player, then says its lines (voice + optional clip); then the duel starts. */
  private talkTo(rival: Rival): void {
    const player = this.player;
    if (!player) return;
    this.locked = true;
    this.talking = rival;
    player.face(this.facingTo(player.state, rival.char.arrival()));
    const species = rival.char.species;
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

  /** Wake after a battle: everyone is where they were, and the player is free to move again. */
  private returnFromDuel(): void {
    if (!this.scene.isSleeping()) return;
    this.scene.wake();
    this.cameras.main.resetFX();
    this.locked = false;
    this.talking = null;
    this.ui = 'room';
  }

  /** Remove the characters (the town map stays drawn for the next pick) and stop following the player. */
  private clearCharacters(): void {
    this.cameras.main.stopFollow();
    this.player?.sprite.destroy();
    this.rivals.forEach((r) => r.char.sprite.destroy());
    this.player = null;
    this.rivals = [];
    this.talking = null;
    this.locked = false;
  }

  /** Player blocking: the town's solid tiles and map edges, and any tile a rival stands on or steps into. */
  private blockedForPlayer(x: number, y: number): boolean {
    if (!this.town || isBlocked(this.town, x, y)) return true;
    return this.rivals.some((r) => r.char.occupies(x, y));
  }

  /** Rival blocking: solid tiles and map edges, the player's tiles, and the other rivals' tiles. */
  private blockedForRival(self: Rival, x: number, y: number): boolean {
    if (!this.town || isBlocked(this.town, x, y)) return true;
    if (this.player?.occupies(x, y)) return true;
    return this.rivals.some((r) => r !== self && r.char.occupies(x, y));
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
      rivals: this.rivals.map((r) => ({
        id: r.char.species.id,
        x: r.char.state.x,
        y: r.char.state.y,
        moving: r.char.state.step !== null,
      })),
      player: p ? { x: p.x, y: p.y, facing: p.facing, moving: p.step !== null } : null,
      menu: this.menu.isOpen ? this.menu.state() : null,
      dialog: this.dialog?.state() ?? null,
    };
  }
}
