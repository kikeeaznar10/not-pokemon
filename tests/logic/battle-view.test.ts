import { describe, expect, it } from 'vitest';
import { createT } from '../../src/i18n';
import es from '../../src/i18n/es.json';
import {
  chooseAction,
  createBattle,
  introEvents,
  type BattleEvent,
  type BattleState,
} from '../../src/logic/battle';
import {
  ATTACK_ICON_KINDS,
  attackIconKind,
  attackMenu,
  catchMessages,
  hpColor,
  itemMenu,
  itemNeedsTarget,
  itemTargetMenu,
  mainMenu,
  teamMenu,
  viewSteps,
  type ViewContext,
} from '../../src/logic/battle-view';
import { gameData, inst, scriptedRng } from './helpers';
import type { Attack } from '../../src/data/schemas';

const data = gameData();
const t = createT(es);
const ctx = (state: BattleState): ViewContext => ({ data, kind: state.kind, state, t });
const texts = (steps: ReturnType<typeof viewSteps>) =>
  steps.flatMap((s) => (s.type === 'message' ? [s.text] : []));

describe('battle-view: intro', () => {
  it('shows the wild opponent, then sends out the player, with cries', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    const steps = viewSteps(introEvents(s), ctx(s));
    expect(steps).toEqual([
      {
        type: 'show',
        who: 'opponent',
        uid: 'w',
        speciesId: 'raton',
        name: 'Ratón salvaje',
        hp: 30,
        maxHp: 30,
      },
      { type: 'sound', key: 'assets/audio/sfx/cry_raton.ogg' },
      { type: 'message', text: '¡Un Ratón salvaje aparece!' },
      { type: 'show', who: 'player', uid: 'p', speciesId: 'portatil', name: 'Portátil', hp: 40, maxHp: 40 },
      { type: 'sound', key: 'assets/audio/sfx/cry_portatil.ogg' },
      { type: 'message', text: '¡Adelante, Portátil!' },
    ]);
  });

  it('names NPC flexymon "rival"', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'npc');
    const steps = viewSteps(introEvents(s), ctx(s));
    expect(texts(steps)[0]).toBe('¡El rival saca a Ratón!');
    expect(steps[0]).toMatchObject({ name: 'Ratón rival' });
  });
});

describe('battle-view: a round', () => {
  it('plays attack message, sound, hit and HP from the events (no maths here)', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    // Ratón (faster) uses pulsacion: 10 damage; Portátil compila: 18 damage.
    const rng = scriptedRng({ pick: [0], int: [50, 50], float: [1, 1] });
    const step = chooseAction(s, { type: 'attack', attackId: 'compilar' }, { data, rng });
    expect(viewSteps(step.events, ctx(s))).toEqual([
      { type: 'message', text: '¡Ratón salvaje usa Pulsación!' },
      { type: 'sound', key: 'assets/audio/sfx/pulsacion.ogg' },
      { type: 'hit', who: 'player' },
      { type: 'hp', who: 'player', hp: 30, maxHp: 40 },
      { type: 'message', text: '¡Portátil usa Compilar!' },
      { type: 'sound', key: 'assets/audio/sfx/compilar.ogg' },
      { type: 'hit', who: 'opponent' },
      { type: 'hp', who: 'opponent', hp: 12, maxHp: 30 },
    ]);
  });

  it('an HP swap becomes a message and both HP bars', () => {
    const s = createBattle([inst('raton', 'p', { currentHp: 3 })], [inst('portatil', 'w')], 'wild');
    const events: BattleEvent[] = [
      { type: 'swap_hp', who: 'player', uid: 'p', hp: 30, maxHp: 30, foeUid: 'w', foeHp: 3, foeMaxHp: 40 },
    ];
    expect(viewSteps(events, ctx(s))).toEqual([
      { type: 'message', text: '¡Ratón se cambia los PS con su rival!' },
      { type: 'hp', who: 'player', hp: 30, maxHp: 30 },
      { type: 'hp', who: 'opponent', hp: 3, maxHp: 40 },
    ]);
  });

  it('recoil becomes a message before its damage', () => {
    const s = createBattle([inst('raton', 'p')], [inst('portatil', 'w')], 'wild');
    const events: BattleEvent[] = [{ type: 'recoil', who: 'player', uid: 'p', attackId: 'pantallazo_azul' }];
    expect(viewSteps(events, ctx(s))).toEqual([{ type: 'message', text: '¡Ratón se hace daño a sí mismo!' }]);
  });

  it('an attack can word its own recoil message', () => {
    const s = createBattle([inst('raton', 'p')], [inst('portatil', 'w')], 'wild');
    const base = data.attacks.get('pantallazo_azul')!;
    const own = { ...base, recoil: 10, recoilMessage: '¡{name} se lo carga todo!' };
    const custom: ViewContext = {
      ...ctx(s),
      data: { ...data, attacks: new Map(data.attacks).set(base.id, own) },
    };
    const events: BattleEvent[] = [{ type: 'recoil', who: 'player', uid: 'p', attackId: base.id }];
    expect(texts(viewSteps(events, custom))).toEqual(['¡Ratón se lo carga todo!']);
  });

  it("a transform shows the attack's own message", () => {
    const s = createBattle([inst('raton', 'p')], [inst('portatil', 'w')], 'wild');
    const base = data.attacks.get('pulsacion')!;
    const own = { ...base, transform: { uses: 2, into: 'compilar', message: '¡{name} ya no puede más!' } };
    const custom: ViewContext = {
      ...ctx(s),
      data: { ...data, attacks: new Map(data.attacks).set(base.id, own) },
    };
    const events: BattleEvent[] = [
      { type: 'transform', who: 'player', uid: 'p', attackId: base.id, into: 'compilar' },
    ];
    expect(texts(viewSteps(events, custom))).toEqual(['¡Ratón ya no puede más!']);
  });

  it('a miss, a debuff and its end become messages', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    const evs: BattleEvent[] = [
      { type: 'miss', who: 'player', uid: 'p' },
      { type: 'modifier', who: 'opponent', uid: 'w', kind: 'debuff', stat: 'defense', percent: 25, turns: 3 },
      { type: 'modifier', who: 'player', uid: 'p', kind: 'buff', stat: 'attack', percent: 25, turns: 3 },
      { type: 'modifier_end', who: 'player', uid: 'p', kind: 'buff', stat: 'attack' },
    ];
    expect(texts(viewSteps(evs, ctx(s)))).toEqual([
      '¡Ha fallado!',
      '¡Defensa de Ratón salvaje baja!',
      '¡Ataque de Portátil sube!',
      'Ataque de Portátil vuelve a la normalidad.',
    ]);
  });

  it('a buff or debuff attack can word its own effect message, with the turns filled in', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    const base = data.attacks.get('pantallazo_azul')!;
    const own = { ...base, effectMessage: 'Nadie lo pidió, pero {name} bajó su {stat} {turns} turnos' };
    const custom: ViewContext = {
      ...ctx(s),
      data: { ...data, attacks: new Map(data.attacks).set(base.id, own) },
    };
    const evs: BattleEvent[] = [
      { type: 'attack', who: 'player', uid: 'p', attackId: base.id },
      { type: 'modifier', who: 'opponent', uid: 'w', kind: 'debuff', stat: 'defense', percent: 25, turns: 3 },
      // A modifier that does not follow an attack (an item, say) keeps the generic message.
      { type: 'modifier', who: 'opponent', uid: 'w', kind: 'debuff', stat: 'defense', percent: 25, turns: 3 },
    ];
    expect(texts(viewSteps(evs, custom))).toEqual([
      `¡Portátil usa ${base.name}!`,
      'Nadie lo pidió, pero Ratón salvaje bajó su Defensa 3 turnos',
      '¡Defensa de Ratón salvaje baja!',
    ]);
  });

  it('heal, revive, item and flee messages', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    const evs: BattleEvent[] = [
      { type: 'item', who: 'player', itemId: 'cafe', targetUid: 'p' },
      { type: 'heal', who: 'player', uid: 'p', amount: 12, hp: 40, maxHp: 40 },
      { type: 'revive', who: 'player', uid: 'p', hp: 20, maxHp: 40 },
      { type: 'flee', who: 'player' },
      { type: 'end', result: 'fled' },
    ];
    const steps = viewSteps(evs, ctx(s));
    expect(texts(steps)).toEqual([
      'Usas Café con Portátil.',
      'Portátil recupera 12 PS.',
      '¡Portátil vuelve a estar en pie!',
      '¡Escapas sin problemas!',
    ]);
    expect(steps.filter((x) => x.type === 'hp')).toEqual([
      { type: 'hp', who: 'player', hp: 40, maxHp: 40 },
      { type: 'hp', who: 'player', hp: 20, maxHp: 40 },
    ]);
    expect(steps.at(-1)).toEqual({ type: 'end', result: 'fled' });
  });

  it('faint, win and lose', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    const win = viewSteps(
      [
        { type: 'faint', who: 'opponent', uid: 'w' },
        { type: 'end', result: 'win' },
      ],
      ctx(s),
    );
    expect(win).toEqual([
      { type: 'faint', who: 'opponent' },
      { type: 'message', text: '¡Ratón salvaje se ha debilitado!' },
      { type: 'message', text: '¡Has ganado el combate!' },
      { type: 'end', result: 'win' },
    ]);
    const lose = viewSteps([{ type: 'end', result: 'lose' }], ctx(s));
    expect(texts(lose)).toEqual(['No te quedan flexymon en pie...']);
  });
});

describe('battle-view: switches', () => {
  it('a voluntary switch calls the old one back and shows the new one with the HP it has then', () => {
    const s = createBattle(
      [inst('portatil', 'p'), inst('teclado', 'k', { currentHp: 20 })],
      [inst('raton', 'w')],
      'wild',
    );
    // Teclado comes in, then Ratón hits it for 7 (35×10/12×0.3 = 8.75 → 8 at r = 1.0).
    const rng = scriptedRng({ pick: [0], int: [50], float: [1] });
    const step = chooseAction(s, { type: 'switch', uid: 'k' }, { data, rng });
    const steps = viewSteps(step.events, ctx(s));
    expect(steps.slice(0, 5)).toEqual([
      { type: 'message', text: '¡Vuelve, Portátil!' },
      { type: 'withdraw', who: 'player' },
      { type: 'show', who: 'player', uid: 'k', speciesId: 'teclado', name: 'Teclado', hp: 20, maxHp: 38 },
      { type: 'sound', key: 'assets/audio/sfx/cry_teclado.ogg' },
      { type: 'message', text: '¡Adelante, Teclado!' },
    ]);
    const hp = steps.find((x) => x.type === 'hp');
    expect(hp).toEqual({ type: 'hp', who: 'player', hp: 12, maxHp: 38 });
  });

  it('after a faint: need_switch, and the free switch does not call back the fainted one', () => {
    const s = createBattle(
      [inst('portatil', 'p', { currentHp: 5 }), inst('teclado', 'k')],
      [inst('raton', 'w')],
      'wild',
    );
    // Ratón first: pulsacion, 10 damage → Portátil faints.
    const r1 = chooseAction(
      s,
      { type: 'attack', attackId: 'compilar' },
      { data, rng: scriptedRng({ pick: [0], int: [50], float: [1] }) },
    );
    const steps = viewSteps(r1.events, ctx(s));
    expect(steps.slice(-3)).toEqual([
      { type: 'faint', who: 'player' },
      { type: 'message', text: '¡Portátil se ha debilitado!' },
      { type: 'need_switch' },
    ]);
    const r2 = chooseAction(r1.state, { type: 'switch', uid: 'k' }, { data, rng: scriptedRng({}) });
    expect(texts(viewSteps(r2.events, ctx(r1.state)))).toEqual(['¡Adelante, Teclado!']);
  });

  it("an NPC's next flexymon comes in with a message", () => {
    const s = createBattle(
      [inst('portatil', 'p')],
      [inst('raton', 'w', { currentHp: 1 }), inst('teclado', 'k')],
      'npc',
    );
    const evs: BattleEvent[] = [{ type: 'switch', who: 'opponent', fromUid: 'w', toUid: 'k' }];
    const steps = viewSteps(evs, ctx(s));
    expect(steps[0]).toMatchObject({ type: 'show', who: 'opponent', name: 'Teclado rival', hp: 38 });
    expect(texts(steps)).toEqual(['¡El rival saca a Teclado!']);
  });

  it('throws on an unknown uid', () => {
    const s = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild');
    expect(() => viewSteps([{ type: 'faint', who: 'player', uid: 'nobody' }], ctx(s))).toThrow();
  });
});

describe('battle-view: menus', () => {
  it('main menu: Huir only against wild flexymon', () => {
    const wild = createBattle([inst('portatil')], [inst('raton')], 'wild');
    const npc = createBattle([inst('portatil')], [inst('raton')], 'npc');
    expect(mainMenu(wild, data, t)).toEqual([
      { id: 'attack', label: 'Atacar', enabled: true },
      { id: 'item', label: 'Objeto', enabled: true },
      { id: 'switch', label: 'Cambiar', enabled: true },
      { id: 'flee', label: 'Huir', enabled: true },
    ]);
    expect(mainMenu(npc, data, t)[3]).toMatchObject({ id: 'flee', enabled: false });
  });

  it('attack menu lists the species attacks with accuracy', () => {
    const s = createBattle([inst('portatil')], [inst('raton')], 'wild');
    expect(attackMenu(s, data, t)).toEqual([
      { id: 'compilar', label: 'Compilar', enabled: true, accuracy: 'Precisión 95 %', effect: 'damage' },
      {
        id: 'pantallazo_azul',
        label: 'Pantallazo azul',
        enabled: true,
        accuracy: 'Precisión 80 %',
        effect: 'debuff_defense',
      },
      {
        id: 'actualizacion',
        label: 'Actualización',
        enabled: true,
        accuracy: 'Precisión 100 %',
        effect: 'heal',
      },
    ]);
  });

  it('attackIconKind names what an attack does: damage, heal, swap, or the stat a buff / debuff moves', () => {
    const a = (effect: Attack['effect']): Attack => ({ ...data.attacks.get('compilar')!, effect });
    expect(attackIconKind(a({ type: 'damage', power: 40 }))).toBe('damage');
    expect(attackIconKind(a({ type: 'heal', percent: 20 }))).toBe('heal');
    expect(attackIconKind(a({ type: 'swap_hp' }))).toBe('swap_hp');
    expect(attackIconKind(a({ type: 'buff', stat: 'speed', percent: 20, turns: 2 }))).toBe('buff_speed');
    expect(attackIconKind(a({ type: 'debuff', stat: 'attack', percent: 20, turns: 2 }))).toBe(
      'debuff_attack',
    );
    for (const kind of ['damage', 'heal', 'swap_hp', 'buff_speed', 'debuff_attack'] as const)
      expect(ATTACK_ICON_KINDS).toContain(kind);
  });

  it('attack menu shows a transformed slot as the attack it has become', () => {
    const base = data.attacks.get('actualizacion')!;
    const own = { ...base, transform: { uses: 2, into: 'compilar', message: 'x' } };
    const custom = { ...data, attacks: new Map(data.attacks).set(base.id, own) };
    const s = createBattle([inst('portatil', 'p')], [inst('raton')], 'wild');
    expect(attackMenu(s, custom, t)[2]).toMatchObject({ id: 'actualizacion', label: 'Actualización' });
    const used = { ...s, uses: { 'player:p:actualizacion': 2 } };
    expect(attackMenu(used, custom, t)[2]).toEqual({
      id: 'actualizacion',
      label: 'Compilar',
      enabled: true,
      accuracy: 'Precisión 95 %',
      effect: 'damage',
    });
  });

  it('team menu greys out the active and fainted members', () => {
    const s = createBattle(
      [inst('portatil', 'p', { currentHp: 31 }), inst('teclado', 'k', { currentHp: 0 }), inst('raton', 'r')],
      [inst('raton')],
      'wild',
    );
    const rows = teamMenu(s, data, t);
    expect(rows.map((r) => [r.id, r.enabled, r.active, r.fainted, r.hpText])).toEqual([
      ['p', false, true, false, 'PS 31/40'],
      ['k', false, false, true, 'PS 0/38'],
      ['r', true, false, false, 'PS 30/30'],
    ]);
    expect(rows[0]?.icon).toBe('assets/sprites/flexymon/portatil_icon.png');
  });
});

describe('battle-view: hpColor', () => {
  it('green from 50 %, yellow from 20 %, red below', () => {
    expect(hpColor(40, 40)).toBe('green');
    expect(hpColor(20, 40)).toBe('green');
    expect(hpColor(19, 40)).toBe('yellow');
    expect(hpColor(8, 40)).toBe('yellow');
    expect(hpColor(7, 40)).toBe('red');
    expect(hpColor(0, 40)).toBe('red');
    expect(hpColor(0, 0)).toBe('red');
  });
});

describe('battle-view: catching', () => {
  it('words every outcome of taking a wild flexymon', () => {
    expect(catchMessages({ type: 'added', to: 'team', uid: 'u' }, 'Ratón', t)).toEqual([
      '¡Ratón se une a tu equipo!',
    ]);
    expect(catchMessages({ type: 'added', to: 'storage', uid: 'u' }, 'Ratón', t)).toEqual([
      'Tu equipo está lleno. Ratón se ha enviado a la caja.',
    ]);
    expect(catchMessages({ type: 'merged', uid: 'u', stat: 'attack', amount: 1 }, 'Ratón', t)).toEqual([
      '¡Ratón se ha fusionado! Ataque +1',
    ]);
    expect(catchMessages({ type: 'merged', uid: 'u', stat: 'hp', amount: 3 }, 'Ratón', t)).toEqual([
      '¡Ratón se ha fusionado! PS +3',
    ]);
    expect(catchMessages({ type: 'maxed', uid: 'u' }, 'Ratón', t)).toEqual(['Ratón ya está al máximo']);
  });
});

describe('battle-view: Objeto lists', () => {
  it('lists battle items in the bag with counts; greyed when no target accepts it', () => {
    const s = createBattle([inst('portatil', 'p', { currentHp: 10 })], [inst('raton', 'w')], 'wild', {
      cafe: 3,
      regleta: 1,
      redbull: 2,
    });
    expect(itemMenu(s, data, t).map((o) => [o.id, o.label, o.countText, o.enabled])).toEqual([
      ['cafe', 'Café', 'x3', true],
      ['redbull', 'Lata energética', 'x2', true],
    ]);
    expect(itemMenu(s, data, t)[0]!.description).toBe('Recupera 20 PS.');
    const full = createBattle([inst('portatil', 'p')], [inst('raton', 'w')], 'wild', { cafe: 1 });
    expect(itemMenu(full, data, t)[0]!.enabled).toBe(false); // nobody to heal
  });

  it('targets: team members the item would help; buffs need no target', () => {
    const s = createBattle(
      [
        inst('portatil', 'p'),
        inst('teclado', 't', { currentHp: 5 }),
        inst('raton', 'down', { currentHp: 0 }),
      ],
      [inst('raton', 'w')],
      'wild',
      { cafe: 1 },
    );
    expect(itemTargetMenu(s, 'cafe', data, t).map((o) => [o.id, o.enabled, o.hpText])).toEqual([
      ['p', false, 'PS 40/40'],
      ['t', true, 'PS 5/38'],
      ['down', false, `PS 0/${data.flexymon.get('raton')!.stats.hp}`],
    ]);
    expect(itemNeedsTarget(data.items.get('cafe')!)).toBe(true);
    expect(itemNeedsTarget(data.items.get('redbull')!)).toBe(false);
  });

  it('a Café in battle shows "Usas Café con Portátil", the heal, then the opponent attacks', () => {
    const s = createBattle([inst('portatil', 'p', { currentHp: 10 })], [inst('raton', 'w')], 'wild', {
      cafe: 1,
    });
    const step = chooseAction(
      s,
      { type: 'item', itemId: 'cafe', targetUid: 'p' },
      {
        data,
        rng: scriptedRng({ pick: [0], int: [1], float: [1] }),
      },
    );
    expect(texts(viewSteps(step.events, ctx(s)))).toEqual([
      'Usas Café con Portátil.',
      'Portátil recupera 20 PS.',
      '¡Ratón salvaje usa Pulsación!',
    ]);
  });
});
