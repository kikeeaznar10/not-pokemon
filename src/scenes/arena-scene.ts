/**
 * ArenaScene — the combat room (Sala de combate), the whole game in this build: a single screen where the
 * player picks a flexymon to fight with and a custom rival to fight against, then battles it. The world,
 * story realm, shops and intro are set aside (their scenes stay registered but are never entered).
 *
 * Flow (`ui`):
 * - `fighter`: "Elige tu flexymon" — a full-screen menu of the custom flexymon (`arenaFighters`; only species
 *   flagged `arena: true`, not the built-in ones), icon + name. A chooses; B does nothing (nowhere to go back to).
 * - `rival`: "Elige tu rival" — a menu of the same custom flexymon (`arenaRivals`). A starts the
 *   battle; B goes back to the fighter menu.
 * - `battle`: a BattleScene (`kind: 'arena'`, `arena: true`) runs over this sleeping scene. On `battle:ended`
 *   the scene wakes and shows the rival menu again (same fighter), so the player can fight the next one.
 *
 * The match uses a throwaway game state (the chosen fighter alone, no euros, no items): see `startDuel`. The
 * arena battle writes nothing back and never saves (BattleScene's `arena` branch), so nothing persists between
 * matches. Text comes from `src/i18n/es.json`; no rule is computed here (menus come from `src/logic/arena.ts`).
 */
import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { events } from '../core/events';
import { log } from '../core/log';
import { rng } from '../core/rng';
import { setGameState } from '../core/session';
import { getGameData } from '../data/game-data';
import type { Species } from '../data/schemas';
import { t } from '../i18n';
import { arenaFighters, arenaRivals } from '../logic/arena';
import { createInstance } from '../logic/instance';
import { GridMenu, type GridMenuState } from '../ui/grid-menu';
import { BATTLE_SCENE, type BattleSceneData } from './battle-scene';

/** Scene key of {@link ArenaScene}. */
export const ARENA_SCENE = 'Arena';

/** What the room is showing: the fighter picker, the rival picker, or a battle running over it. */
export type ArenaUi = 'fighter' | 'rival' | 'battle';

/** The room as plain data (for the E2E hooks). */
export interface ArenaView {
  ui: ArenaUi;
  /** Species id of the chosen fighter, or `null` before one is picked. */
  fighter: string | null;
  /** Species ids offered as rivals (those flagged `arena: true`). */
  rivals: string[];
  /** The open pick menu, or `null` (e.g. during a battle). */
  menu: GridMenuState | null;
}

const FLASH_MS = 160;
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
/** Backdrop bands from the top: `[y, colour]`, each drawn to the bottom of the screen. */
const BACKDROP_BANDS: readonly (readonly [number, number])[] = [
  [0, 0x2a2340],
  [120, 0x3a3158],
  [200, 0x4a4068],
];

/** The combat room. */
export class ArenaScene extends Phaser.Scene {
  private ui: ArenaUi = 'fighter';
  private fighter: Species | null = null;
  private menu!: GridMenu;
  private message!: Phaser.GameObjects.Text;

  constructor() {
    super(ARENA_SCENE);
  }

  create(): void {
    this.ui = 'fighter';
    this.fighter = null;
    this.drawBackdrop();
    this.menu = new GridMenu(this);
    this.message = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 16, '', MESSAGE_STYLE)
      .setOrigin(0.5)
      .setVisible(false);

    // The battle runs over this sleeping scene; coming back shows the rival menu again (same fighter).
    const off = events.on('battle:ended', () => this.returnFromDuel());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, off);

    log('Arena: open');
    this.openFighter();
  }

  override update(): void {
    if (this.menu.isOpen) this.menu.update();
  }

  /** A dark arena backdrop with the room's title. */
  private drawBackdrop(): void {
    BACKDROP_BANDS.forEach(([y, colour]) =>
      this.add.rectangle(0, y, GAME_WIDTH, GAME_HEIGHT - y, colour).setOrigin(0),
    );
    this.add.text(GAME_WIDTH / 2, 30, t('arena.title'), TITLE_STYLE).setOrigin(0.5);
  }

  /** "Elige tu flexymon": the custom flexymon. B does nothing (top level). */
  private openFighter(): void {
    this.ui = 'fighter';
    this.message.setVisible(false);
    const species = arenaFighters(getGameData().flexymon);
    // No custom flexymon at all (e.g. the test world): show the message instead of an empty menu.
    if (species.length === 0) {
      this.message.setText(t('arena.no_rivals')).setVisible(true);
      return;
    }
    this.menu.open(this.rows(species), this.fullScreen(t('arena.pick_fighter')), {
      cancelable: false,
      onChoose: (i) => {
        const chosen = i === null ? undefined : species[i];
        if (!chosen) return;
        this.fighter = chosen;
        this.openRival();
      },
    });
  }

  /** "Elige tu rival": the species flagged `arena: true`. B goes back to the fighter menu. */
  private openRival(): void {
    const rivals = arenaRivals(getGameData().flexymon);
    if (rivals.length === 0) {
      this.message.setText(t('arena.no_rivals')).setVisible(true);
      this.openFighter();
      return;
    }
    this.ui = 'rival';
    this.message.setVisible(false);
    this.menu.open(this.rows(rivals), this.fullScreen(t('arena.pick_rival')), {
      onChoose: (i) => {
        const rival = i === null ? undefined : rivals[i];
        if (!rival) return this.openFighter();
        this.startDuel(rival);
      },
    });
  }

  /** Build a throwaway game state (the chosen fighter alone), flash, then launch the battle and sleep. */
  private startDuel(rival: Species): void {
    const fighter = this.fighter;
    if (!fighter) return this.openFighter();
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

  /** Wake after a battle and offer the rival menu again (keeping the chosen fighter). */
  private returnFromDuel(): void {
    if (!this.scene.isSleeping()) return;
    this.scene.wake();
    this.openRival();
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
    return {
      ui: this.ui,
      fighter: this.fighter?.id ?? null,
      rivals: arenaRivals(getGameData().flexymon).map((s) => s.id),
      menu: this.menu.state(),
    };
  }
}
