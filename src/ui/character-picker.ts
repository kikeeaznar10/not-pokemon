/**
 * Character picker: a row of cards, one per character, each showing a big picture of the character and its name
 * (shrunk when wider than the card), so the choice reads at a glance on a phone. At most `VISIBLE` cards show at once:
 * with more characters the row scrolls as the cursor moves past an edge (arrows mark the hidden ones), so the cards
 * keep their size however many characters there are. The picture is the species' `portrait` (a large full-body image, drawn
 * smoothly scaled to fit the card: the selected one fills it, the others are a little smaller and dimmed) or, without
 * one, its 64 × 64 `front` sprite (pixel-scaled ×1.5, the selected one ×2; one step smaller each when there are too
 * many characters for 128 px cards). The selected card is lit. A `locked` entry is drawn dark with a padlock: the
 * cursor can rest on it, but A only plays the error sound. Left/right (or up/down) move with wrap-around, A
 * chooses; B does nothing (it is the top level). Everything is fixed to the camera. Input comes from
 * `src/core/input.ts`.
 *
 * `state()` has the same shape as `GridMenu`'s (`options`, `cursor`), so tests read it the same way.
 */
import Phaser from 'phaser';
import { GAME_WIDTH } from '../config/game';
import { input } from '../core/input';
import { uiSound } from '../core/ui-sound';
import { FRAME } from './frame';
import type { GridMenuState } from './grid-menu';

/** One character on the picker. */
export interface PickerEntry {
  label: string;
  /** Texture key of the picture: the species' `portrait`, or its 64 × 64 `front`. */
  image: string;
  /** True for a `portrait`: scaled smoothly to fit the card instead of in whole pixel steps. */
  smooth?: boolean;
  /** True for a character that cannot be chosen yet: drawn dark with a padlock; A does nothing. */
  locked?: boolean;
}

/** Widest a card gets (base pixels). */
const CARD_MAX_W = 128;
/** Most cards on screen at once; more characters scroll. */
const VISIBLE = 5;
/** Room kept at each side for the scroll arrows when the row scrolls (base pixels). */
const ARROW_W = 14;
/** Card top and height (base pixels). */
const CARD_TOP = 64;
const CARD_H = 172;
/** Where the sprites stand (their feet) inside the card. */
const SPRITE_BASE = CARD_TOP + 146;
const SPRITE_SIZE = 64;
/** Tallest a portrait is drawn when selected; the others are drawn at OFF / ON of the selected size. */
const PORTRAIT_H_ON = 140;
const PORTRAIT_H_OFF = 116;
/** Tint of the cards not selected (portraits only), and of a locked character's picture. */
const DIM = 0xa8a8b8;
const LOCKED_TINT = 0x303040;
/** Padlock on a locked card: centre height and colours. */
const LOCK_Y = CARD_TOP + 78;
const LOCK_COLOR = 0xd8d8e0;
const LOCK_EDGE = 0x202028;
const CARD_FILL = 0x2a2340;
const CARD_FILL_ON = 0x4a4068;
/** Font size of the names (px), and the smallest a long name is set in to fit its card. */
const NAME_SIZE = 13;
const NAME_SIZE_MIN = 9;
const NAME_STYLE: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'monospace',
  fontSize: `${NAME_SIZE}px`,
  fontStyle: 'bold',
  color: '#f8f8f0',
  stroke: '#202028',
  strokeThickness: 3,
};
const DEPTH = 30;

/** The row of big character cards. */
export class CharacterPicker {
  private readonly scene: Phaser.Scene;
  private root: Phaser.GameObjects.Container | null = null;
  private cards: {
    card: Phaser.GameObjects.Container;
    box: Phaser.GameObjects.Rectangle;
    sprite: Phaser.GameObjects.Image;
  }[] = [];
  private arrows: { left: Phaser.GameObjects.Triangle; right: Phaser.GameObjects.Triangle } | null = null;
  private entries: PickerEntry[] = [];
  private cursor = 0;
  /** Index of the first card on screen. */
  private first = 0;
  /** Card width and the left edge of the first card on screen (base pixels). */
  private cardW = CARD_MAX_W;
  private left = 0;
  private onChoose: ((i: number) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** True while the picker is shown. */
  get isOpen(): boolean {
    return this.root !== null;
  }

  /** Show `entries` with `title` above; `onChoose(i)` runs when A picks entry `i` (the picker stays open). */
  open(entries: readonly PickerEntry[], title: string, onChoose: (i: number) => void): void {
    this.close();
    this.entries = [...entries];
    this.cursor = 0;
    this.first = 0;
    this.onChoose = onChoose;
    const n = Math.max(1, entries.length);
    const scrolls = n > VISIBLE;
    const shown = Math.min(n, VISIBLE);
    const cardW = Math.min(CARD_MAX_W, Math.floor((GAME_WIDTH - (scrolls ? 2 * ARROW_W : 0)) / shown));
    this.cardW = cardW;
    this.left = Math.round((GAME_WIDTH - cardW * shown) / 2);
    const items: Phaser.GameObjects.GameObject[] = [
      this.scene.add.text(GAME_WIDTH / 2, CARD_TOP - 14, title, NAME_STYLE).setOrigin(0.5),
    ];
    this.cards = entries.map((e) => {
      const box = this.scene.add
        .rectangle(0, CARD_TOP + CARD_H / 2, cardW - 6, CARD_H, CARD_FILL)
        .setStrokeStyle(2, FRAME.border);
      if (e.smooth && this.scene.textures.exists(e.image))
        this.scene.textures.get(e.image).setFilter(Phaser.Textures.FilterMode.LINEAR);
      const sprite = this.scene.add.image(0, SPRITE_BASE, e.image).setOrigin(0.5, 1);
      const name = this.scene.add.text(0, CARD_TOP + CARD_H - 13, e.label, NAME_STYLE).setOrigin(0.5);
      // A name wider than its card is set in a smaller font (crisp, unlike scaling) until it fits.
      for (let size = NAME_SIZE - 1; name.width > cardW - 4 && size >= NAME_SIZE_MIN; size--)
        name.setFontSize(size);
      const parts: Phaser.GameObjects.GameObject[] = [box, sprite, name];
      if (e.locked) {
        name.setAlpha(0.6);
        parts.push(this.padlock());
      }
      const card = this.scene.add.container(0, 0, parts);
      items.push(card);
      return { card, box, sprite };
    });
    this.arrows = null;
    if (scrolls) {
      const y = CARD_TOP + CARD_H / 2;
      const left = this.scene.add.triangle(ARROW_W / 2, y, 8, 0, 8, 14, 0, 7, FRAME.accent);
      const right = this.scene.add.triangle(GAME_WIDTH - ARROW_W / 2, y, 0, 0, 0, 14, 8, 7, FRAME.accent);
      items.push(left, right);
      this.arrows = { left, right };
    }
    this.root = this.scene.add.container(0, 0, items).setScrollFactor(0).setDepth(DEPTH);
    this.paint();
  }

  /** Hide the picker. */
  close(): void {
    this.root?.destroy();
    this.root = null;
    this.cards = [];
    this.arrows = null;
    this.onChoose = null;
  }

  /** Read input: move the cursor, or choose with A. */
  update(): void {
    if (!this.root || this.entries.length === 0) return;
    const n = this.entries.length;
    let step = 0;
    if (input.justPressed('right') || input.justPressed('down')) step = 1;
    else if (input.justPressed('left') || input.justPressed('up')) step = -1;
    if (step !== 0) {
      this.cursor = (this.cursor + step + n) % n;
      uiSound('cursor');
      this.paint();
      return;
    }
    if (input.justPressed('a')) {
      if (this.entries[this.cursor]?.locked) {
        uiSound('error');
        return;
      }
      uiSound('confirm');
      this.onChoose?.(this.cursor);
    }
  }

  /** The picker as data (the `GridMenu` state shape), or `null` when closed. */
  state(): GridMenuState | null {
    if (!this.root) return null;
    return {
      options: this.entries.map((e) => ({ label: e.label, enabled: !e.locked })),
      cursor: this.cursor,
    };
  }

  /** Scroll the row so the cursor's card is on screen, light it and size every picture (see the module comment). */
  private paint(): void {
    const n = this.cards.length;
    const shown = Math.min(n, VISIBLE);
    if (this.cursor < this.first) this.first = this.cursor;
    else if (this.cursor >= this.first + shown) this.first = this.cursor - shown + 1;
    this.arrows?.left.setVisible(this.first > 0);
    this.arrows?.right.setVisible(this.first + shown < n);
    this.cards.forEach(({ card, box, sprite }, i) => {
      const slot = i - this.first;
      card.setVisible(slot >= 0 && slot < shown).setX(this.left + this.cardW * slot + this.cardW / 2);
      const on = i === this.cursor;
      box
        .setFillStyle(on ? CARD_FILL_ON : CARD_FILL)
        .setStrokeStyle(on ? 3 : 2, on ? FRAME.accent : FRAME.border);
      if (this.entries[i]?.smooth) {
        // The selected size fits the card (height or width, whichever is tighter); the others are a fixed fraction
        // of it, so a wide portrait capped by the card's width still grows when selected.
        const full = Math.min(PORTRAIT_H_ON / sprite.height, (box.width - 6) / sprite.width);
        sprite.setScale(on ? full : (full * PORTRAIT_H_OFF) / PORTRAIT_H_ON);
        if (this.entries[i]?.locked) sprite.setTint(LOCKED_TINT);
        else if (on) sprite.clearTint();
        else sprite.setTint(DIM);
        return;
      }
      const big = box.width + 6 >= SPRITE_SIZE * 2 ? 2 : 1.5;
      const size = SPRITE_SIZE * (on ? big : big === 2 ? 1.5 : 1);
      sprite.setDisplaySize(size, size);
      if (this.entries[i]?.locked) sprite.setTint(LOCKED_TINT);
    });
  }

  /** A padlock drawn over a locked card's picture (card-local coordinates). */
  private padlock(): Phaser.GameObjects.Graphics {
    const g = this.scene.add.graphics();
    g.lineStyle(7, LOCK_EDGE)
      .beginPath()
      .arc(0, LOCK_Y - 8, 11, Math.PI, 0)
      .strokePath();
    g.lineStyle(4, LOCK_COLOR)
      .beginPath()
      .arc(0, LOCK_Y - 8, 11, Math.PI, 0)
      .strokePath();
    g.fillStyle(LOCK_EDGE).fillRoundedRect(-18, LOCK_Y - 10, 36, 30, 5);
    g.fillStyle(LOCK_COLOR).fillRoundedRect(-16, LOCK_Y - 8, 32, 26, 4);
    g.fillStyle(LOCK_EDGE)
      .fillCircle(0, LOCK_Y + 2, 4)
      .fillRect(-2, LOCK_Y + 2, 4, 9);
    return g;
  }
}
