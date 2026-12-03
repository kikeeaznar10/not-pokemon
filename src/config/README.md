# src/config — Phaser game configuration (resolution, scaling, scene list).

| File | What it holds |
| --- | --- |
| `dimensions.ts` | The base screen size (`TILE_SIZE`, `GAME_WIDTH`, `GAME_HEIGHT`). A dependency-free leaf so scenes can import these without the `config/game ↔ scene` cycle; `game.ts` re-exports them. |
| `game.ts` | `createGameConfig()` (512 × 288, pixel art, `FIT` scaling, input/physics off) and the scene list; re-exports the dimensions. |
