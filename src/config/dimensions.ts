/**
 * Screen dimensions in base pixels. A dependency-free leaf module: scenes and UI read these without pulling in
 * the scene list, so there is no `config/game ↔ scene` import cycle around them. `config/game.ts` re-exports these
 * names, so importing them from either module gives the same (fully initialised) values in dev and in production.
 * Everything in the game is positioned in units of this 512 × 288 base (16 × 9 tiles of 32 px).
 */

/** Size of one map tile in base pixels. */
export const TILE_SIZE = 32;
/** Base width in pixels (16 tiles). */
export const GAME_WIDTH = 16 * TILE_SIZE;
/** Base height in pixels (9 tiles). */
export const GAME_HEIGHT = 9 * TILE_SIZE;
