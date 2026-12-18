/**
 * A character in the combat room (Sala de combate): the chosen fighter you drive, or a rival standing
 * in the room. Wraps the pure grid-movement rules (`src/logic/movement.ts`) and draws a flexymon's
 * overworld sprite. This class only draws; the scene decides what is blocked.
 *
 * Sprite: the species' optional `sprite.overworld` 64 × 128 walk sheet (2 columns stand/stride × 4 rows
 * down/left/right/up, the player's layout) shows facing and walk frames; without one the 64 × 64 `front`
 * sprite is drawn as a still token standing on the tile.
 *
 * A rival already beaten in this run is marked "done" ({@link RoomCharacter.setDone}): drawn greyed out with a green
 * tick floating over its head, so the player sees at a glance who is still left to fight.
 */
import Phaser from 'phaser';
import { TILE_SIZE } from '../config/game';
import type { Direction } from '../core/input';
import type { Facing, Species } from '../data/schemas';
import {
  createMoveState,
  haltAt,
  renderPosition,
  updateMovement,
  walkFrame,
  type BlockedFn,
  type MoveEvent,
  type MoveState,
} from '../logic/movement';
import type { Point } from '../logic/npc-state';
import { npcFrame, prepareSheet } from './npc';
import { playerFrame } from './player';

/** Still-token size in base pixels: a tile wide, 1.5 tiles tall, feet on the tile. */
const STILL_W = TILE_SIZE;
const STILL_H = Math.round(TILE_SIZE * 1.5);

/** Tint of a beaten ("done") character: a dull grey wash. */
const DONE_TINT = 0x8c8c8c;
/** Texture key of the "done" tick drawn over a beaten character. */
const DONE_BADGE = 'room-done-badge';
/** The tick, one character per pixel (drawn ×2): O outline, G green disc, W white tick, '.' transparent. */
const DONE_GRID = [
  '..OOOO..',
  '.OGGGGO.',
  'OGGGGWGO',
  'OGGGWGGO',
  'OWGWGGGO',
  'OGWGGGGO',
  '.OGGGGO.',
  '..OOOO..',
];
const DONE_COLOURS: Record<string, number> = { O: 0x202028, G: 0x38b048, W: 0xf8f8f8 };
/** Gap between the top of the sprite and the tick (base pixels). */
const DONE_GAP = 1;

/** One flexymon walking around (or standing in) the room. */
export class RoomCharacter {
  readonly sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  private move: MoveState;
  /** True when drawing from a 64 × 128 walk sheet (otherwise a still `front` token). */
  private readonly sheet: boolean;
  readonly species: Readonly<Species>;
  /** The green tick over a beaten character, or `null`. */
  private badge: Phaser.GameObjects.Image | null = null;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene, species: Readonly<Species>, x: number, y: number, facing: Facing) {
    this.species = species;
    this.scene = scene;
    this.move = createMoveState(x, y, facing);
    const walk = species.sprite.overworld;
    this.sheet = walk ? prepareSheet(scene, walk) : false;
    if (this.sheet && walk) {
      this.sprite = scene.add
        .sprite(0, 0, walk, npcFrame(playerFrame(facing, 0)))
        .setOrigin(0)
        .setDepth(2);
    } else {
      this.sprite = scene.add
        .image(0, 0, species.sprite.front)
        .setOrigin(0.5, 1)
        .setDisplaySize(STILL_W, STILL_H)
        .setDepth(2);
    }
    this.sprite.setName(`room:${species.id}`);
    this.draw();
  }

  /** Current movement state (tile, facing, step in progress). */
  get state(): Readonly<MoveState> {
    return this.move;
  }

  /** Advance by `dtMs` with `dir` held (`fresh` = pressed this frame); returns what happened. */
  update(dir: Direction | null, dtMs: number, blocked: BlockedFn, fresh = false): MoveEvent[] {
    const r = updateMovement(this.move, dir, dtMs, blocked, fresh);
    this.move = r.state;
    this.draw();
    return r.events;
  }

  /** Stand still on tile (x, y), dropping a step that just started. */
  halt(x: number, y: number): void {
    this.move = haltAt(this.move, x, y);
    this.draw();
  }

  /** Turn to `facing` (ignored mid-step). */
  face(facing: Facing): void {
    if (this.move.step) return;
    this.move = createMoveState(this.move.x, this.move.y, facing);
    this.draw();
  }

  /**
   * Start one step onto the adjacent tile `to`, facing that way (a patrolling rival; the caller checked the tile is
   * free). Ignored mid-step. The step then runs on {@link update} calls with no direction held.
   */
  stepTo(to: Point): void {
    if (this.move.step) return;
    const from = { x: this.move.x, y: this.move.y };
    const facing: Facing = to.x > from.x ? 'right' : to.x < from.x ? 'left' : to.y < from.y ? 'up' : 'down';
    this.move = { ...this.move, facing, hold: null, step: { from, to: { x: to.x, y: to.y }, elapsed: 0 } };
    this.draw();
  }

  /** The tile it stands on once its current step ends. */
  arrival(): Point {
    return this.move.step ? this.move.step.to : { x: this.move.x, y: this.move.y };
  }

  /** Whether it is marked as beaten in this run. */
  get done(): boolean {
    return this.badge !== null;
  }

  /** Mark it as beaten (greyed out, a green tick over its head) or not. */
  setDone(done: boolean): void {
    if (done === this.done) return;
    if (done) {
      ensureDoneBadge(this.scene);
      this.sprite.setTint(DONE_TINT);
      this.badge = this.scene.add
        .image(0, 0, DONE_BADGE)
        .setOrigin(0.5, 1)
        .setDepth(this.sprite.depth + 1);
    } else {
      this.sprite.clearTint();
      this.badge?.destroy();
      this.badge = null;
    }
    this.draw();
  }

  /** Remove its sprite (and tick) from the scene. */
  destroy(): void {
    this.sprite.destroy();
    this.badge?.destroy();
    this.badge = null;
  }

  /** True if it stands on, or is stepping into, tile (x, y). */
  occupies(x: number, y: number): boolean {
    const s = this.move;
    return (s.x === x && s.y === y) || (s.step !== null && s.step.to.x === x && s.step.to.y === y);
  }

  private draw(): void {
    const pos = renderPosition(this.move);
    if (this.sheet) {
      this.sprite.setPosition(Math.round(pos.x * TILE_SIZE), Math.round(pos.y * TILE_SIZE));
      (this.sprite as Phaser.GameObjects.Sprite).setFrame(
        npcFrame(playerFrame(this.move.facing, walkFrame(this.move))),
      );
    } else {
      // Still token: feet centred on the tile.
      this.sprite.setPosition(Math.round((pos.x + 0.5) * TILE_SIZE), Math.round((pos.y + 1) * TILE_SIZE));
    }
    if (this.badge) {
      const top = this.sprite.getTopCenter();
      this.badge.setPosition(Math.round(top.x ?? 0), Math.round((top.y ?? 0) - DONE_GAP));
    }
  }
}

/** Paint the "done" tick into a texture (once per game). */
function ensureDoneBadge(scene: Phaser.Scene): void {
  if (scene.textures.exists(DONE_BADGE)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  DONE_GRID.forEach((line, y) =>
    [...line].forEach((c, x) => {
      const colour = DONE_COLOURS[c];
      if (colour === undefined) return;
      g.fillStyle(colour);
      g.fillRect(x * 2, y * 2, 2, 2);
    }),
  );
  g.generateTexture(DONE_BADGE, DONE_GRID[0]!.length * 2, DONE_GRID.length * 2);
  g.destroy();
}
