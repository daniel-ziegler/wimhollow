// One thing to test, by itself: what you wear and have, whom you fight, what stands around you. Only for a world that runs in one page (client/alone.ts), never on a server.
import type { Adventure } from '../adventure';
import { isItemId, isRecipeId, recipesOf, type ItemId, type Items } from '../items';
import { isPatch, wornIn } from '../patchwork';
import { FIRST, WITH_NEEDLE } from '../teaches';
import { isThingKind } from '../things';
import type { Player } from '../world';
import { growHealth, heal, healthOf, impsIn, isDown, removeImp, spawnFoe } from './combat';
import { trickBoard, TRICKS } from '../element-tricks';
import { areaBoard, CAT_BOARD, HEART_BOARD, IDEA_BOARDS, IDEA_POCKETS, RADIANT_BOARD, TANK, TANK_BOARD } from '../tank-trial';
import { layoutFor, NEW, NEW_POCKETS } from '../new-board';
import { bag } from './bag';
import { boardWith } from './build';
import { noFirstBench } from './crafting';
import { wearAll, wornBy } from './gear';
import { grudgesOf } from './grudges';
import type { Imp } from './imps';
import { comerOf, type Comer } from './feel-try';
import { boardFor, provoke, type Choice } from './offhands-try';
import { freely, lay, liftPockets } from './patchwork';
import { called, knownAt, openTour, playingOf, prepareTour, type Playing } from './patch-tour';
import { attackOf, holdBack, isGiant, showOnly, type GiantId, type OneAttack } from './one-attack';
import { bossesOf, callBoss, sendBossesOff } from './bosses';
import { fullHealth, kindOf } from './kinds';
import { lastsHere } from './kinds/lasting';
import { endToad, halveToad, toadOf, wakeToad } from './toad';
import { setLinked } from './first-energy';
import { isCraft, isKnack } from '../professions';
import { beginWith, keepPicked } from './skills';

/** The next ones come this long after the last one fell, in milliseconds. */
const AGAIN_MS = 2500;
const MOST = 30;
/** The health of someone who only stands there: more than any combo takes. */
const STANDS = 600;

/** Reads "imp*5,cub.veteran" as pairs of a name and how many. */
const listOf = (text: string | null): [name: string, count: number][] => (text ?? '').split(',').filter(Boolean).map(part => {
  const [name = '', count = '1'] = part.split('*');
  return [name.trim(), Math.min(999, Math.max(1, Math.floor(Number(count)) || 1))];
});

/** What someone has learned in each profession and picked there, as `learned=` and `picks=` say. Stages take both too. Gives back the names that the game doesn't know. */
export function trainAs(adventure: Adventure, player: Player, asked: { get(key: string): string | null }): string[] {
  const crafts = listOf(asked.get('learned')), picks = listOf(asked.get('picks')).map(([name]) => name);
  for (const [name, points] of crafts) if (isCraft(name)) beginWith(adventure, player, name, points);
  if (picks.length) keepPicked(adventure, player, picks.filter(isKnack));
  return [...crafts.map(([name]) => name).filter(name => !isCraft(name)), ...picks.filter(name => !isKnack(name))];
}

/** Which way from you enemies come, 0.785 being down the screen and 2.356 to the right. Pages with something at the top of the screen change it. */
export const COMES = { from: -2.356 };
export class Situation {
  private foes: (Imp | null)[] = [];
  private readonly hurt = new WeakMap<Imp, { hp: number; at: number }>();
  private down = false;
  private clearAt: number | null = null;
  private readonly comers: Comer[] = [];
  private boss: GiantId | null = null;
  /** They do only this, and nobody falls. */
  private only: OneAttack | null = null;
  /** They only stand there and take it, for looking at your own blows. */
  private still = false;
  /** How much further apart than usual they begin. */
  private space: number;
  /** An order of the patches that is played from one of its steps. */
  private readonly tour: Playing | null;
  /** Names in the address that the game doesn't know. */
  readonly unknown: string[] = [];

  /** apart: nothing else is in this world, so whatever lives or lies there goes. */
  constructor(private readonly adventure: Adventure, private readonly player: Player, private readonly asked: { get(key: string): string | null }, private readonly apart: boolean) {
    this.tour = playingOf(asked);
    const foes = listOf(asked.get('foes'));
    this.still = asked.get('still') !== null;
    this.space = Math.max(0.5, Math.min(3, Number(asked.get('space')) || 1));
    for (const [name, count] of foes) {
      // The lab's buttons write it among the enemies.
      if (name === 'still') { this.still = true; continue; }
      const comer = comerOf(name);
      if (comer) for (let i = 0; i < count && this.comers.length < MOST; i++) this.comers.push(comer); else if (isGiant(name)) this.boss = name; else if (name.startsWith('only.')) this.only = attackOf(name.slice(5)); else this.unknown.push(name);
    }
  }

  /** Tall grass would hide enemies. Clearing it takes a moment, so it is done before anybody looks. */
  private mow() { const { x, z } = this.player; for (let dz = -9; dz <= 9; dz += 3) for (let dx = -9; dx <= 9; dx += 3) this.adventure.clearGround(x + dx, z + dz); }

  /** Whether every recipe is known and nothing is news. */
  private get quiet() { return this.apart || this.asked.get('quiet') !== null; }

  /** Before anybody looks, so that nothing is announced. */
  prepare() {
    const { adventure, player, asked } = this;
    if (this.fights) this.mow();
    if (this.apart) for (const thing of [...adventure.things.values()]) adventure.remove(thing);
    const has: Items = {}, worn: ItemId[] = [];
    for (const key of ['wear', 'bag']) for (const [name, count] of listOf(asked.get(key))) {
      if (!isItemId(name)) { this.unknown.push(name); continue; }
      has[name] = (has[name] ?? 0) + count;
      if (key === 'wear') worn.push(name);
    }
    const { quiet } = this;
    if (quiet || worn.length) noFirstBench(adventure, player);
    // Now, so that no scroll with new recipes comes up later.
    const knows = asked.get('knows');
    if (knows !== null) { for (const [name] of listOf(knows)) if (isRecipeId(name)) adventure.learnAll(name); else this.unknown.push(name); }
    else for (const recipe of this.tour ? knownAt(this.tour) : quiet ? recipesOf(adventure.gear) : adventure.gear && worn.length ? [...WITH_NEEDLE, ...FIRST] : []) adventure.learnAll(recipe);
    for (const [name] of listOf(asked.get('learn'))) if (isRecipeId(name)) adventure.learnAll(name); else this.unknown.push(name);
    this.unknown.push(...trainAs(adventure, player, asked));
    if (adventure.gear && worn.length) has.needle = 1;
    adventure.give(player, has);
    freely.add(adventure);
    if (adventure.land.map.empty && worn.length) setLinked(adventure, player, asked.get('first') === null);
    // As it is right after the first giant: two pockets, and nothing on them.
    if (asked.get('first') !== null) wearAll(adventure, player, Object.fromEntries(worn.map(item => [wornIn(item), item])));
    else if (adventure.gear && worn.length) {
      const at = (slot: ReturnType<typeof wornIn>) => worn.find(item => wornIn(item) === slot) ?? null;
      liftPockets(adventure, player, TANK.ideas || TANK.areas ? IDEA_POCKETS : 11);
      lay(adventure, player, boardFor({ weapon: at('weapon') ?? 'thorn_sword', offhand: at('offhand'), pendant: at('pendant'), patch: worn.find(isPatch) ?? null } as Choice));
      if (TANK.on) lay(adventure, player, TANK.ideas ? boardWith(IDEA_BOARDS.pinwheel.begins, IDEA_POCKETS) : TANK.areas ? boardWith(areaBoard('candle', 'begins'), IDEA_POCKETS) : boardWith(TRICKS.on ? trickBoard(TRICKS.of, 'moonsliver', TRICKS.of === 'radiance') : TANK.cat ? CAT_BOARD : TANK.hearts ? HEART_BOARD : TANK.radiant ? RADIANT_BOARD : TANK_BOARD));
      if (NEW.on) { liftPockets(adventure, player, NEW_POCKETS); lay(adventure, player, boardWith(layoutFor('damage', 'moonsliver'), NEW_POCKETS)); }
      const on = Object.values(wornBy(adventure, player));
      for (const item of worn) if (wornIn(item) && !on.includes(item)) this.unknown.push(`${item} (not worn)`);
    }
    if (this.tour) prepareTour(adventure, player, this.tour);
    const hearts = Number(asked.get('hearts'));
    if (hearts) growHealth(adventure, player, Math.max(-10, Math.min(50, Math.floor(hearts))));
  }

  /** Once you are there. */
  begin() {
    const { adventure, player } = this, isNew = listOf(this.asked.get('new')).map(([name]) => name);
    this.unknown.push(...isNew.filter(name => !isRecipeId(name)));
    // Nothing says "New!" but what the link names.
    if (this.quiet) bag.ask!(adventure, player, { old: (this.tour ? knownAt(this.tour) : recipesOf(adventure.gear)).filter(id => !isNew.includes(id)) });
    listOf(this.asked.get('put')).flatMap(([name, count]) => Array<string>(Math.min(count, MOST)).fill(name)).forEach((name, i, all) => {
      if (!isThingKind(name)) { this.unknown.push(name); return; }
      // Around you, from the top of the screen, further out the more there are. A single one is close enough to use.
      const way = Math.PI * 1.25 + (i - (all.length - 1) / 2) * 0.7, far = (all.length > 1 ? 2.6 : 1.7) + Math.floor(i / 9) * 1.6, spot = adventure.spotFor(name, player.x + Math.sin(way) * far, player.z + Math.cos(way) * far);
      if (!spot) return;
      adventure.clearGround(spot.x, spot.z);
      adventure.add(name, spot.x, spot.z, spot.turn === undefined ? {} : { turn: spot.turn });
    });
    // Down the screen from you, so that it isn't in the way of what stands there.
    listOf(this.asked.get('lies')).forEach(([item, count], i, all) => {
      if (!isItemId(item)) { this.unknown.push(item); return; }
      const way = Math.PI * 0.25 + (i - (all.length - 1) / 2) * 0.6, x = player.x + Math.sin(way) * 2.6, z = player.z + Math.cos(way) * 2.6;
      adventure.clearGround(x, z);
      adventure.add('loot', x, z, { item, count, placed: true });
    });
    this.fight();
    if (this.tour) openTour(adventure, player, this.tour);
  }

  /** Others from now on. still: they stand there, never hit back and never fall. */
  private half = false;
  meet(comers: readonly Comer[], still: boolean, boss: GiantId | null = null, space = 1, only: OneAttack | null = null, half = false) {
    this.half = half; this.comers.splice(0, Infinity, ...comers); this.still = still; this.boss = boss; this.space = space; this.only = only;
    this.fight();
  }

  get fights() { return this.boss !== null || this.comers.length > 0; }

  /** Everyone comes anew, up the screen from you. */
  fight() {
    const { adventure, player } = this;
    for (const foe of this.foes) if (foe) removeImp(adventure, foe);
    this.foes = [];
    endToad(adventure); sendBossesOff(adventure); showOnly(adventure, this.only);
    if (!this.fights) return;
    this.clearAt = null; this.down = false;
    const { health, most } = healthOf(adventure, player);
    if (health < most) heal(adventure, player, most - health);
    const { x, z } = player, { comers } = this;
    this.mow();
    // To compare many: in two rows from left to right, the first below you and the longer one above, where no text covers them.
    const rows = this.still && this.space > 1 && comers.length > 4, front = Math.floor(comers.length / 2);
    this.foes = comers.map((comer, i) => {
      if (rows) {
        const back = i >= front, many = back ? comers.length - front : front, side = ((back ? i - front : i) - (many - 1) / 2) * (back ? 2.7 : 2.9), up = back ? 3.4 : -2;
        return this.come(comer, x + (side - up) * Math.SQRT1_2, z + (-side - up) * Math.SQRT1_2);
      }
      const way = COMES.from + (i - (comers.length - 1) / 2) * Math.min(0.42, 5 / comers.length) * this.space, far = this.still ? 2.2 + (i % 2) * 1.2 : 4.8 + (i % 2);
      return this.come(comer, x + Math.sin(way) * far, z + Math.cos(way) * far);
    });
    if (this.boss === 'wartlock') { wakeToad(adventure, { x: x - 4, z: z - 4 }, true); if (this.half) halveToad(adventure); } else if (this.boss) callBoss(adventure, this.boss, { x: x - 4, z: z - 4 });
  }

  private come({ kind, rank }: Comer, x: number, z: number) {
    const { adventure, player } = this, foe = spawnFoe(adventure, kind, x, z, null, rank, lastsHere(kind, rank));
    if (foe && this.still) { foe.hp = STANDS; foe.rests = true; } else if (foe) { foe.hitBy.add(adventure.key(player)); foe.target = player.id; grudgesOf(adventure).add(player, foe.id, 1); }
    return foe;
  }

  /** One more, while the others go on. */
  add(comer: Comer) {
    if (this.comers.length >= MOST) return;
    const { x, z } = this.player, i = this.comers.length, way = -2.356 + (i % 2 ? 1 : -1) * Math.ceil((i % 9) / 2) * 0.5, far = (this.still ? 3 : 4.8) + Math.floor(i / 9) * 1.1;
    if (!this.fights) this.mow();
    this.comers.push(comer);
    // While everyone is down, it comes with the others.
    if (this.clearAt === null || i === 0) { this.clearAt = null; this.foes.push(this.come(comer, x + Math.sin(way) * far, z + Math.cos(way) * far)); }
  }

  /** It walks back to its spot after a blow, and is whole again as soon as you let it be. */
  private hold(foe: Imp) {
    const { now } = this.adventure;
    if (foe.hp !== this.hurt.get(foe)?.hp) this.hurt.set(foe, { hp: foe.hp, at: now });
    // Also in the middle of many blows, so that it never falls.
    if (foe.hp < STANDS / 2 || (foe.hp < STANDS && now - this.hurt.get(foe)!.at > 1500)) foe.hp = STANDS;
    foe.target = null;
    if (foe.state !== 'sprout' && foe.state !== 'hurt' && foe.state !== 'stunned' && foe.state !== 'dead' && foe.state !== 'idle') { foe.state = 'idle'; foe.since = now; }
    foe.stroll = { ...foe.home, until: now + 5000 };
  }

  /** For looking at one attack for as long as you like: nobody falls. */
  private show() {
    const { adventure, player } = this, { health, most } = healthOf(adventure, player);
    if (health < most) heal(adventure, player, most - health);
    for (const foe of this.foes) if (foe && foe.state !== 'dead') { const full = fullHealth(kindOf(foe), foe, adventure.gear); foe.hp = full; holdBack(adventure, foe, full); }
    for (const boss of bossesOf(adventure)) if (boss.act !== 'beaten') boss.health = boss.full;
  }

  /** Call it once for each step. */
  step() {
    const { adventure, player } = this, call = called.get(adventure);
    if (call !== undefined) { called.delete(adventure); this.meet(listOf(call).flatMap(([name, count]) => { const comer = comerOf(name); return comer ? Array<Comer>(Math.min(count, MOST)).fill(comer) : []; }), false, listOf(call).map(([name]) => name).find(isGiant) ?? null); }
    if (!this.fights) return;
    if (this.still) { for (const foe of this.foes) if (foe) this.hold(foe); return; }
    if (this.only) this.show();
    // Imps are peaceful until someone hits them, but not here.
    for (const foe of this.foes) if (foe) provoke(adventure, player, foe);
    if (isDown(adventure, player)) { this.down = true; return; }
    const left = this.foes.some(foe => foe && impsIn(adventure).has(foe.id) && foe.state !== 'dead') || (this.boss === 'wartlock' ? toadOf(adventure) !== null : this.boss !== null && bossesOf(adventure).length > 0);
    if (left && !this.down) { this.clearAt = null; return; }
    this.clearAt ??= adventure.now + AGAIN_MS;
    if (this.down || adventure.now >= this.clearAt) this.fight();
  }
}
