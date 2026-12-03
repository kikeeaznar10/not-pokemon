/**
 * A character in the combat room (Sala de combate): the chosen fighter you drive, or a rival standing
 * in the room. Wraps the pure grid-movement rules (`src/logic/movement.ts`) and draws a flexymon's
 * overworld sprite. This class only draws; the scene decides what is blocked.
 *
 * Sprite: the species' optional `sprite.overworld` 64 × 128 walk sheet (2 columns stand/stride × 4 rows
 * down/left/right/up, the player's layout) shows facing and walk frames; without one the 64 × 64 `front`
 * sprite is drawn as a still token standing on the tile.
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

/** One flexymon walking around (or standing in) the room. */
export class RoomCharacter {
  readonly sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
  private move: MoveState;
  /** True when drawing from a 64 × 128 walk sheet (otherwise a still `front` token). */
  private readonly sheet: boolean;
  readonly species: Readonly<Species>;

  constructor(scene: Phaser.Scene, species: Readonly<Species>, x: number, y: number, facing: Facing) {
    this.species = species;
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
  }
}
