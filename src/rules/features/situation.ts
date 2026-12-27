// One thing to test, by itself: what you wear and have, whom you fight, what stands around you. Only for a world that runs in one page (client/alone.ts), never on a server.
import type { Adventure } from '../adventure';
import { isItemId, isRecipeId, recipesOf, type ItemId, type Items } from '../items';
import { isPatch, wornIn } from '../patchwork';
import { FIRST, WITH_NEEDLE } from '../teaches';
import { isThingKind } from '../things';
import type { Player } from '../world';
import { growHealth, heal, healthOf, impsIn, isDown, removeImp, spawnFoe } from './combat';
import { bag } from './bag';
import { noFirstBench } from './crafting';
import { wornBy } from './gear';
import { grudgesOf } from './grudges';
import type { Imp } from './imps';
import { IMP_KIND_IDS, type ImpKind } from './kinds';
import { boardFor, provoke, type Choice } from './offhands-try';
import { freely, lay, liftPockets } from './patchwork';
import { endToad, toadOf, wakeToad } from './toad';

/** The next ones come this long after the last one fell, in milliseconds. */
const AGAIN_MS = 2500;
const MOST = 30;
/** The health of someone who only stands there: more than any combo takes. */
const STANDS = 600;

/** Reads "imp*5,cub" as pairs of a name and how many. */
const listOf = (text: string | null): [name: string, count: number][] => (text ?? '').split(',').filter(Boolean).map(part => {
  const [name = '', count = '1'] = part.split('*');
  return [name.trim(), Math.min(999, Math.max(1, Math.floor(Number(count)) || 1))];
});

export class Situation {
  private foes: (Imp | null)[] = [];
  private readonly hurt = new WeakMap<Imp, { hp: number; at: number }>();
  private down = false;
  private clearAt: number | null = null;
  private readonly kinds: ImpKind[] = [];
  private boss: boolean;
  /** They only stand there and take it, for looking at your own blows. */
  private still = false;
  /** How much further apart than usual they begin. */
  private space: number;
  /** Names in the address that the game doesn't know. */
  readonly unknown: string[] = [];

  /** apart: nothing else is in this world, so whatever lives or lies there goes. */
  constructor(private readonly adventure: Adventure, private readonly player: Player, private readonly asked: { get(key: string): string | null }, private readonly apart: boolean) {
    const foes = listOf(asked.get('foes'));
    this.still = asked.get('still') !== null;
    this.space = Math.max(0.5, Math.min(3, Number(asked.get('space')) || 1));
    this.boss = foes.some(([name]) => name === 'wartlock');
    for (const [name, count] of foes) {
      const kind = IMP_KIND_IDS.find(id => id === name);
      if (kind) for (let i = 0; i < count && this.kinds.length < MOST; i++) this.kinds.push(kind); else if (name !== 'wartlock') this.unknown.push(name);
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
    if (knows !== null) { for (const [name] of listOf(knows)) if (isRecipeId(name)) adventure.learn(name); else this.unknown.push(name); }
    else for (const recipe of quiet ? recipesOf(adventure.gear) : adventure.gear && worn.length ? [...WITH_NEEDLE, ...FIRST] : []) adventure.learn(recipe);
    for (const [name] of listOf(asked.get('learn'))) if (isRecipeId(name)) adventure.learn(name); else this.unknown.push(name);
    if (adventure.gear && worn.length) has.needle = 1;
    adventure.give(player, has);
    freely.add(adventure);
    if (adventure.gear && worn.length) {
      const at = (slot: ReturnType<typeof wornIn>) => worn.find(item => wornIn(item) === slot) ?? null;
      liftPockets(adventure, player, 11);
      lay(adventure, player, boardFor({ weapon: at('weapon') ?? 'thorn_sword', offhand: at('offhand'), pendant: at('pendant'), patch: worn.find(isPatch) ?? null } as Choice));
      const on = Object.values(wornBy(adventure, player));
      for (const item of worn) if (wornIn(item) && !on.includes(item)) this.unknown.push(`${item} (not worn)`);
    }
    const hearts = Number(asked.get('hearts'));
    if (hearts) growHealth(adventure, player, Math.max(-10, Math.min(50, Math.floor(hearts))));
  }

  /** Once you are there. */
  begin() {
    const { adventure, player } = this, isNew = listOf(this.asked.get('new')).map(([name]) => name);
    this.unknown.push(...isNew.filter(name => !isRecipeId(name)));
    // Nothing says "New!" but what the link names.
    if (this.quiet) bag.ask!(adventure, player, { old: recipesOf(adventure.gear).filter(id => !isNew.includes(id)) });
    listOf(this.asked.get('put')).flatMap(([name, count]) => Array<string>(Math.min(count, MOST)).fill(name)).forEach((name, i, all) => {
      if (!isThingKind(name)) { this.unknown.push(name); return; }
      // Around you, from the top of the screen, further out the more there are. A single one is close enough to use.
      const way = Math.PI * 1.25 + (i - (all.length - 1) / 2) * 0.7, far = (all.length > 1 ? 2.6 : 1.7) + Math.floor(i / 9) * 1.6, spot = adventure.spotFor(name, player.x + Math.sin(way) * far, player.z + Math.cos(way) * far);
      if (!spot) return;
      adventure.clearGround(spot.x, spot.z);
      // Wim is out of its lantern there, so that it can speak.
      adventure.add(name, spot.x, spot.z, { ...(spot.turn !== undefined && { turn: spot.turn }), ...(name === 'wim_lantern' && { lit: true }) });
    });
    // Down the screen from you, so that it isn't in the way of what stands there.
    listOf(this.asked.get('lies')).forEach(([item, count], i, all) => {
      if (!isItemId(item)) { this.unknown.push(item); return; }
      const way = Math.PI * 0.25 + (i - (all.length - 1) / 2) * 0.6, x = player.x + Math.sin(way) * 2.6, z = player.z + Math.cos(way) * 2.6;
      adventure.clearGround(x, z);
      adventure.add('loot', x, z, { item, count, placed: true });
    });
    this.fight();
  }

  /** Others from now on. still: they stand there, never hit back and never fall. */
  meet(kinds: readonly ImpKind[], still: boolean, boss = false, space = 1) {
    this.kinds.splice(0, Infinity, ...kinds); this.still = still; this.boss = boss; this.space = space;
    this.fight();
  }

  get fights() { return this.boss || this.kinds.length > 0; }

  /** Everyone comes anew, up the screen from you. */
  fight() {
    const { adventure, player } = this;
    for (const foe of this.foes) if (foe) removeImp(adventure, foe);
    this.foes = [];
    endToad(adventure);
    if (!this.fights) return;
    this.clearAt = null; this.down = false;
    const { health, most } = healthOf(adventure, player);
    if (health < most) heal(adventure, player, most - health);
    const { x, z } = player, { kinds } = this;
    this.mow();
    this.foes = kinds.map((kind, i) => {
      const way = -2.356 + (i - (kinds.length - 1) / 2) * Math.min(0.42, 5 / kinds.length) * this.space, far = this.still ? 2.2 + (i % 2) * 1.2 : 4.8 + (i % 2);
      return this.come(kind, x + Math.sin(way) * far, z + Math.cos(way) * far);
    });
    if (this.boss) wakeToad(adventure, { x: x - 4, z: z - 4 }, true);
  }

  private come(kind: ImpKind, x: number, z: number) {
    const { adventure, player } = this, foe = spawnFoe(adventure, kind, x, z);
    if (foe && this.still) { foe.hp = STANDS; foe.rests = true; } else if (foe) { foe.hitBy.add(adventure.key(player)); foe.target = player.id; grudgesOf(adventure).add(player, foe.id, 1); }
    return foe;
  }

  /** One more, while the others go on. */
  add(kind: ImpKind) {
    if (this.kinds.length >= MOST) return;
    const { x, z } = this.player, i = this.kinds.length, way = -2.356 + (i % 2 ? 1 : -1) * Math.ceil((i % 9) / 2) * 0.5, far = (this.still ? 3 : 4.8) + Math.floor(i / 9) * 1.1;
    if (!this.fights) this.mow();
    this.kinds.push(kind);
    // While everyone is down, it comes with the others.
    if (this.clearAt === null || i === 0) { this.clearAt = null; this.foes.push(this.come(kind, x + Math.sin(way) * far, z + Math.cos(way) * far)); }
  }

  /** It walks back to its spot after a blow, and is whole again as soon as you let it be. */
  private hold(foe: Imp) {
    const { now } = this.adventure;
    if (foe.hp !== this.hurt.get(foe)?.hp) this.hurt.set(foe, { hp: foe.hp, at: now });
    if (foe.hp < STANDS && now - this.hurt.get(foe)!.at > 1500) foe.hp = STANDS;
    foe.target = null;
    if (foe.state !== 'sprout' && foe.state !== 'hurt' && foe.state !== 'stunned' && foe.state !== 'dead' && foe.state !== 'idle') { foe.state = 'idle'; foe.since = now; }
    foe.stroll = { ...foe.home, until: now + 5000 };
  }

  /** Call it once for each step. */
  step() {
    const { adventure, player } = this;
    if (!this.fights) return;
    if (this.still) { for (const foe of this.foes) if (foe) this.hold(foe); return; }
    // Imps are peaceful until someone hits them, but not here.
    for (const foe of this.foes) if (foe) provoke(adventure, player, foe);
    if (isDown(adventure, player)) { this.down = true; return; }
    const left = this.foes.some(foe => foe && impsIn(adventure).has(foe.id) && foe.state !== 'dead') || (this.boss && toadOf(adventure) !== null);
    if (left && !this.down) { this.clearAt = null; return; }
    this.clearAt ??= adventure.now + AGAIN_MS;
    if (this.down || adventure.now >= this.clearAt) this.fight();
  }
}
