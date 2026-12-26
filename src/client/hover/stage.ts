// What stands around on the page that tries out hovering (SHOW=hover): friends whom this page moves, enemies, things on the ground, and two spells that always reach their target.
import type { Adventure } from '../../rules/adventure';
import { impsIn, harm, healthOf, isDown, drainPlayer, heal as giveHealth, keepSafe, removeImp, spawnFoe, touched } from '../../rules/features/combat';
import { heal } from '../../rules/features/healing';
import { bringHog } from '../../rules/features/hogs';
import type { ImpKind } from '../../rules/features/kinds';
import { endToad, toadOf, wakeToad } from '../../rules/features/toad';
import type { ServerMessage } from '../../rules/protocol';
import type { Player, World } from '../../rules/world';

interface Spot { x: number; z: number }
/** Across and up the screen, in tiles along the ground. */
const DOWN = { x: 0.669, z: 0.743 }, RIGHT = { x: 0.743, z: -0.669 };
const beside = (from: Spot, across: number, up: number): Spot => ({ x: from.x + RIGHT.x * across - DOWN.x * up, z: from.z + RIGHT.z * across - DOWN.z * up });

const FRIENDS = [
  { name: 'Juniper', look: 5, across: -2.3, up: 3.3, hurt: 0.32 }, // hurt, with the next one right in front of them
  { name: 'Moss', look: 2, across: -1.35, up: 2.0, hurt: 1 },
  { name: 'Fennel', look: 7, across: -4.0, up: -0.4, hurt: 0.7 },
] as const;
const FOES: readonly (readonly [ImpKind, across: number, up: number])[] = [['imp', 3.6, 2.6], ['imp', 4.5, 1.7], ['totter', 4.3, 3.9], ['whirl', -4.8, 3.4], ['imp', -3.6, -2.6]];
const THINGS = [['branch', -1.7, -1.6], ['stone', 2.4, -1.4], ['glowcap', 2.7, 0.1], ['gem_seed', -2.6, 0.7], ['branch', 3.2, -1.9]] as const;
/** In milliseconds: a healed friend is hurt again, and a beaten enemy comes back. */
const HURT_AGAIN = 7000, BACK = 4500;
export const MEND = 40, SEEK = 9;

interface Friend { player: Player; seq: number; post: Spot; hurt: number; since: number; freeAt: number }

export class Stage {
  private readonly friends: Friend[] = [];
  private gone = 0;
  fighting = false;
  boss = false;
  private readonly middle: Spot;

  constructor(private readonly adventure: Adventure, private readonly world: World, private readonly you: Player, tell: (message: ServerMessage) => void) {
    this.middle = { x: you.x, z: you.z };
    for (let across = -5; across <= 5; across++) for (let up = -3; up <= 5; up++) { const s = beside(this.middle, across, up); adventure.clearGround(s.x, s.z); }
    for (const f of FRIENDS) {
      const post = this.free(beside(this.middle, f.across, f.up)), player = world.join(f.name, f.look, { ...post, facing: 0.7 });
      this.friends.push({ player, seq: 0, post, hurt: f.hurt, since: 0, freeAt: 0 });
      tell({ t: 'joined', player: { id: player.id, name: player.name, look: player.look, x: player.x, z: player.z, facing: 0.7 } });
      adventure.joined(player); adventure.give(player, { thorn_sword: 1 });
    }
    adventure.give(you, { thorn_sword: 1, leather_boots: 1 });
    for (const [item, across, up] of THINGS) { const s = beside(this.middle, across, up); adventure.add('pickup', s.x, s.z, { item }); }
    const plant = beside(this.middle, 4.6, -0.4), bench = beside(this.middle, -5.6, 1.2);
    adventure.add('gem_plant', plant.x, plant.z, { stage: 3 }); adventure.add('workbench', bench.x, bench.z);
    const lantern = adventure.thingsOf('wim_lantern')[0];
    if (lantern) adventure.change(lantern, { lit: true });
    const hog = beside(this.middle, 1.2, -2.4); bringHog(adventure, hog);
    this.people();
  }
  private free(at: Spot): Spot { for (let r = 0; r < 2; r += 0.2) for (let a = 0; a < 6.28; a += 0.8) { const s = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r }; if (this.adventure.land.isFree(s.x, s.z, 0.35)) return s; } return at; }
  private people() { for (const [kind, across, up] of FOES) { const s = this.free(beside(this.middle, across, up)); spawnFoe(this.adventure, kind, s.x, s.z); } }
  private clear() { for (const imp of [...impsIn(this.adventure).values()]) removeImp(this.adventure, imp); }

  /** The enemies come for everyone, or go back to standing around. */
  fight(on: boolean) {
    this.fighting = on; this.clear();
    if (!on) { this.people(); return; }
    const kinds: ImpKind[] = ['imp', 'cub', 'imp', 'whirl', 'hive', 'imp', 'totter', 'cub'];
    kinds.forEach((kind, i) => { const a = i / kinds.length * 6.283, s = this.free({ x: this.you.x + Math.sin(a) * 4.6, z: this.you.z + Math.cos(a) * 4.6 }), foe = spawnFoe(this.adventure, kind, s.x, s.z), by = [this.you, ...this.friends.map(f => f.player)][i % 4]!; if (foe) harm(this.adventure, by, foe, 1); });
  }
  callBoss(on: boolean) { this.boss = on; if (on) { this.clear(); this.fighting = false; wakeToad(this.adventure, this.you); } else { endToad(this.adventure); this.fight(false); } }

  /** Health for someone, or for yourself with null. */
  mend(who: number | null) {
    const to = who === null ? this.you : this.friends.find(f => f.player.id === who)?.player;
    if (to && !isDown(this.adventure, to)) heal(this.adventure, this.you, to, MEND, 'lantern', null);
    const friend = this.friends.find(f => f.player === to);
    if (friend) friend.since = this.adventure.now;
  }
  /** A blow for an enemy by its number, 0 for the boss. Returns whether it was still there. */
  seek(foe: number): boolean {
    const imp = impsIn(this.adventure).get(foe);
    if (imp && imp.state !== 'dead') { harm(this.adventure, this.you, imp, SEEK); return true; }
    const toad = foe <= 0 && toadOf(this.adventure), at = toad && touched(this.adventure, toad, 1);
    if (at) harm(this.adventure, this.you, at, SEEK);
    return !!at;
  }
  /** Where a shot straight ahead stops: at the first enemy, or as far as it flies. */
  along(from: Spot, dir: number, far: number): Spot & { foe: number | null } {
    for (let d = 0.5; d < far; d += 0.15) {
      const at = { x: from.x + Math.sin(dir) * d, z: from.z + Math.cos(dir) * d }, hit = touched(this.adventure, at, 0.25);
      if (hit) return { ...at, foe: 'kind' in hit ? hit.id : 0 };
    }
    return { x: from.x + Math.sin(dir) * far, z: from.z + Math.cos(dir) * far, foe: null };
  }

  step() {
    const { adventure, you } = this, { now } = adventure, foes = [...impsIn(adventure).values()].filter(i => i.state !== 'dead'), toad = toadOf(adventure);
    if (!this.fighting && !this.boss) for (const p of [you, ...this.friends.map(f => f.player)]) keepSafe(adventure, p, 500);
    if (!foes.length && !this.boss) { this.gone ||= now; if (now - this.gone > BACK) { this.gone = 0; this.fight(this.fighting); } } else this.gone = 0;
    // Nobody has to lie down here, or the page would have to be started again.
    for (const p of [you, ...this.friends.map(f => f.player)]) { const { health, most } = healthOf(adventure, p); if (health < most * 0.22 && !isDown(adventure, p)) giveHealth(adventure, p, 6); }
    for (const f of this.friends) {
      const me = f.player, { health, most } = healthOf(adventure, me), busy = this.fighting || this.boss;
      if (f.hurt < 1 && !busy && now - f.since > HURT_AGAIN && health > most * f.hurt + 1) drainPlayer(adventure, me, Math.min(health - most * f.hurt, 3));
      const foe = busy ? [...foes, ...(toad ? [toad] : [])].sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0] : undefined;
      const near = foe && ('kind' in foe ? 1.25 : 2), goal = foe && Math.hypot(foe.x - me.x, foe.z - me.z) < 9 ? foe : f.post, dx = goal.x - me.x, dz = goal.z - me.z, away = Math.hypot(dx, dz);
      if (away > (goal === f.post ? 0.35 : near!)) this.world.receive(me, ++f.seq, [{ dx: dx / away * 0.8, dz: dz / away * 0.8 }]);
      else if (goal !== f.post && now > f.freeAt) { adventure.receive(me, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(dx, dz), seen: now } }); f.freeAt = now + 900; }
    }
  }
}
/** Fells the trees whose tops would cover what there is to point at. Before anyone is told about the land. */
export function openUp(world: World, middle: Spot) {
  const trees = (world as unknown as { choppable: ReadonlyMap<number, Spot> }).choppable;
  for (const [id, tree] of trees) {
    const dx = tree.x - middle.x, dz = tree.z - middle.z, across = dx * RIGHT.x + dz * RIGHT.z, up = -(dx * DOWN.x + dz * DOWN.z);
    if (Math.abs(across) < 9 && up < 2.5 && up > -19) world.land.felled.add(id);
  }
}
/** The one on this page, once it is there. */
export const stage: { now: Stage | null } = { now: null };
