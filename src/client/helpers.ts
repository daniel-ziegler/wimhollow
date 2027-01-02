// Players that the computer plays, to try a fight for several people alone. Only for a world that runs in this page (alone.ts).
import type { Adventure } from '../rules/adventure';
import { STEP_MS } from '../rules/config';
import { bossesOf } from '../rules/features/bosses';
import { isIn, outOf, type Mark } from '../rules/features/bosses/marks';
import { wornBy } from '../rules/features/gear';
import { chainOf, drainPlayer, healthOf, impsIn, isDown, WEAPONS, weaponOf } from '../rules/features/combat';
import { kindOf } from '../rules/features/kinds';
import { Party } from './allies/party';
import { placesFor, type Group } from './allies/roles';
import { GREAT, HUNT, isTucked, LOB, TOAD, toadOf, type ToadNews } from '../rules/features/toad';
import type { IsleNews } from '../rules/features/camp-grounds/stage';
import type { ServerMessage } from '../rules/protocol';
import { LEAVES_NOTHING } from '../rules/features/storage';
import type { Player, World } from '../rules/world';

interface Helper { player: Player; seq: number; freeAt: number; blows: number; /** In a camp: where they were a moment ago, to notice that a fence holds them up. */ was?: { x: number; z: number; at: number } }
/** Somewhere that hurts. `seen` is when a person would have noticed it. */
interface Danger { x: number; z: number; radius: number; seen: number; until: number }

/** How long they need to notice an attack, in milliseconds. */
const NOTICES = 350;
const FAR = 14, HUNTS_WITHIN = 9, CLOSE = 10;

/** Where each of them walks in a camp: behind their leader as seen on the screen, so that they fit through a gate. */
const BESIDE = [[1.5, 0.3], [0.3, 1.5], [1.7, 1.7]] as const;

export class Helpers {
  private readonly all: Helper[] = [];
  private dangers: Danger[] = [];
  /** They stand still and are hurt again and again, to practice healing on. */
  practice = false;
  /** While they practice, every second one runs in a circle around their leader, to try healing somebody who moves. */
  runs = false;
  /** Set to let them fight every enemy nearby, and not only bosses. It lets whoever joins into the adventure, with their gear. */
  hunts: ((player: Player) => void) | null = null;

  /** They fight beside their leader, whomever that one fights. */
  close = false;

  /** In the camps on islands (isles/): they keep closer, leave sleepers alone and step out of red ground. */
  camps = false;
  private marks: { mark: Mark; seen: number; until: number }[] = [];

  /** leader: whom they follow, and whose weapon they copy. */
  constructor(private readonly world: World, private readonly adventure: Adventure, private readonly leader: Player, private readonly tell: (message: ServerMessage) => void) {}

  get count() { return this.all.length; }

  /** A tank, a healer and people who deal damage, who play their roles (allies/). They are here in place of the helpers. */
  private party: Party | null = null;
  /** Brings such a group, or sends it away with null. */
  gather(group: Group | null) {
    this.set(0);
    if (!group) return;
    this.practice = this.runs = false;
    const party = this.party = new Party(this.world, this.adventure, this.leader, { ...group }, this.camps);
    for (const place of placesFor(group)) { const player = this.join(place.name, 1.8); this.adventure.joined(player); party.add(player, place); }
  }
  /** Everyone in the group, with what their place is called. */
  get members(): readonly { player: Player; place: string }[] { return this.party?.allies.map(({ player }, i) => ({ player, place: this.party!.places[i]! })) ?? []; }
  /** One more beside the leader. */
  private join(name: string, beside: number): Player {
    const n = this.all.length + 1, { x, z } = this.leader, { land } = this.adventure, wants = { x: x + (n % 2 ? beside : -beside), z: z + 0.5 }, at = land.canWalk(wants.x, wants.z) ? wants : { x, z }, player = this.world.join(name, n * 3, { ...at, facing: 0 });
    LEAVES_NOTHING.add(player);
    this.all.push({ player, seq: 0, freeAt: 0, blows: 0 });
    this.tell({ t: 'joined', player: { id: player.id, name: player.name, look: player.look, x: player.x, z: player.z, facing: 0 } });
    return player;
  }

  /** Lets helpers join or leave until there are this many. */
  set(count: number) {
    if (this.party) { this.party = null; this.set(0); }
    while (this.all.length > count) {
      const { player } = this.all.pop()!;
      this.world.leave(player.id); this.adventure.left(player);
      this.tell({ t: 'left', id: player.id });
    }
    while (this.all.length < count) {
      const player = this.join(`Helper ${this.all.length + 1}`, this.practice ? 3 : 1.5);
      if (this.hunts) this.hunts(player); else this.adventure.joined(player);
    }
  }

  /** Everything the world tells people, so that they see fire coming. */
  hear(message: ServerMessage) {
    if (this.party) { this.party.hear(message); return; }
    if (this.camps && message.t === 'news' && message.feature === 'isles') { const m = message.news as unknown as IsleNews, { now } = this.adventure; if (m.t === 'mark') this.marks.push({ mark: m.mark, seen: now + NOTICES, until: now + m.ms + 150 }); else if (m.t === 'begin') this.marks = []; return; }
    if (message.t !== 'news' || message.feature !== 'toad' || !this.all.length) return;
    const m = message.news as unknown as ToadNews, { now } = this.adventure;
    const add = (x: number, z: number, radius: number, lasts: number, notices = NOTICES) => this.dangers.push({ x, z, radius, seen: now + notices, until: now + lasts });
    if (m.t === 'ball') add(m.to[0], m.to[1], TOAD.fire.blast, 1500);
    else if (m.t === 'burst') add(m.x, m.z, TOAD.burn.radius, TOAD.burn.lasts * 1000, 0);
    else if (m.t === 'drop') add(m.x, m.z, m.r ?? TOAD.rain.radius, (TOAD.rain.falls + (m.burns ?? TOAD.rain.burns)) * 1000, m.r ? 100 : NOTICES);
  }

  /** Call before each step of the world. */
  step() {
    if (this.party) { this.party.step(); return; }
    const { now } = this.adventure;
    if (this.practice) { this.all.forEach((h, i) => { this.stand(h, now); if (this.runs && i % 2) this.circle(h, now); }); return; }
    this.dangers = this.dangers.filter(d => d.until > now); this.marks = this.marks.filter(m => m.until > now);
    this.all.forEach((helper, i) => this.play(helper, i, now));
  }

  private stand(h: Helper, now: number) {
    const { adventure, leader } = this, me = h.player, { health, most } = healthOf(adventure, me);
    if (Math.hypot(me.x - leader.x, me.z - leader.z) > FAR) adventure.moveTo(me, leader.x + 1.2, leader.z + 0.5);
    // Once they are well, it begins again after a moment.
    if (health < most) { h.freeAt = now + 2000; return; }
    if (now >= h.freeAt) { drainPlayer(adventure, me, most * 0.75); h.freeAt = now + 2000; }
  }

  private circle(h: Helper, now: number) {
    const { leader, adventure } = this, me = h.player;
    if (isDown(adventure, me)) return;
    const way = now / 1400, dx = leader.x + Math.sin(way) * 3.2 - me.x, dz = leader.z + Math.cos(way) * 3.2 - me.z, long = Math.max(1, Math.hypot(dx, dz));
    if (long > 0.1) this.world.receive(me, ++h.seq, [{ dx: dx / long, dz: dz / long }]);
  }

  /** The closest enemy that is near the leader too. */
  private nearest(me: Player) {
    const gap = (i: { x: number; z: number }, to: Player) => Math.hypot(i.x - to.x, i.z - to.z);
    const imp = [...impsIn(this.adventure).values()].filter(i => i.state !== 'dead' && !(this.camps && i.rests) && gap(i, this.leader) < HUNTS_WITHIN).sort((a, b) => (this.close ? gap(a, this.leader) - gap(b, this.leader) : gap(a, me) - gap(b, me)))[0];
    return imp ? { x: imp.x, z: imp.z, radius: kindOf(imp).target, near: kindOf(imp).target + 0.5 } : null;
  }

  private play(h: Helper, i: number, now: number) {
    const { adventure, leader } = this, me = h.player, boss = toadOf(adventure);
    if (isDown(adventure, me)) return;
    const mine = weaponOf(wornBy(adventure, me)), wanted = weaponOf(wornBy(adventure, leader)) === 'fists' ? 'fists' : 'thorn_sword';
    if (!this.hunts && mine !== wanted) { if (wanted === 'thorn_sword') adventure.give(me, { thorn_sword: 1 }); else adventure.take(me, { thorn_sword: 1 }); }
    if (Math.hypot(me.x - leader.x, me.z - leader.z) > (this.camps ? CLOSE : FAR)) { const beside = this.camps && !adventure.land.canWalk(leader.x + 1.5, leader.z + 0.5) ? 0 : 1; adventure.moveTo(me, leader.x + 1.5 * beside, leader.z + 0.5 * beside); return; }

    let dx = 0, dz = 0, flees = false;
    const flee = (from: { x: number; z: number }, much = 1) => { const d = Math.hypot(me.x - from.x, me.z - from.z) || 0.01; dx += (me.x - from.x) / d * much; dz += (me.z - from.z) / d * much; flees = true; };
    const near = (at: { x: number; z: number }, radius: number) => Math.hypot(me.x - at.x, me.z - at.z) < radius + 0.2;
    for (const d of this.dangers) if (now >= d.seen && near(d, d.radius)) flee(d, 2);

    for (const m of this.marks) if (now >= m.seen && isIn(m.mark, me, 0.45)) { const way = outOf(m.mark, me); dx += Math.sin(way); dz += Math.cos(way); flees = true; }

    const alive = boss && boss.act !== 'beaten' && boss.act !== 'rise' && !isTucked(boss.act) ? boss : null, weapon = WEAPONS[this.hunts ? mine : wanted];
    if (alive) {
      const age = alive.age * STEP_MS, sweeps = alive.act === 'slash' ? TOAD.slash.lands : TOAD.double.lands[1];
      if (alive.act === 'smash' && age > NOTICES && age < TOAD.smash.lands * 1000 + 250 && near(alive.aim, TOAD.shock.reach)) { flee(alive.aim); flee(alive, 0.5); }
      // Fireballs, once the circle has stopped following anyone.
      if (alive.act === 'fire' && age < TOAD.fire.lands * 1000 + 200) for (const { x, z } of [...alive.balls.filter(f => f.stopped).map(f => f.to), ...(alive.stopped || age > TOAD.fire.aims * 1000 - 100 ? [alive.aim] : [])]) if (near({ x, z }, TOAD.fire.blast)) flee({ x, z }, 2);
      // With a circle at their feet they run away from the others, out of the lane of its rush, and from its great fire if it can't be put out any more.
      if (alive.lob && alive.lob.age * STEP_MS > NOTICES) for (const p of adventure.players.values()) if (p !== me && !isDown(adventure, p) && near(p, LOB.radius * 2)) flee(p);
      if (alive.act === 'hunt' && age > NOTICES && age < HUNT.aims * 1000 + 500) { const sx = Math.cos(alive.facing), sz = -Math.sin(alive.facing), side = (me.x - alive.x) * sx + (me.z - alive.z) * sz; if (Math.abs(side) < HUNT.wide + 0.6 && (me.x - alive.x) * Math.sin(alive.facing) + (me.z - alive.z) * Math.cos(alive.facing) > 0) { dx += sx * (side < 0 ? -2 : 2); dz += sz * (side < 0 ? -2 : 2); flees = true; } }
      if (alive.act === 'great' && age > (GREAT.lands - 2.2) * 1000 && age < GREAT.lands * 1000 && alive.fire > 40 && near(alive, GREAT.radius)) flee(alive, 2);
      if ((alive.act === 'slash' || alive.act === 'double') && age > NOTICES && age < sweeps * 1000 && near(alive, TOAD.slash.radius)) flee(alive);
    }
    // The later bosses say themselves what is about to hurt.
    const other = bossesOf(adventure).find(b => b.act !== 'beaten' && b.act !== 'rise' && b.act !== 'home' && Math.hypot(b.x - leader.x, b.z - leader.z) < FAR * 2) ?? null, foe = alive ? { x: alive.x, z: alive.z, radius: TOAD.radius, near: 1.9 } : other && { x: other.x, z: other.z, radius: other.radius, near: other.body + 0.55 } || (this.hunts && this.nearest(me));
    for (const { mark, since } of other?.dangers ?? []) {
      if (since * 1000 < NOTICES || !isIn(mark, me, 0.45)) continue;
      // Behind a boulder if one is close, and else straight out.
      const rock = mark.shape === 'ring' ? mark.rocks.map(r => { const d = Math.hypot(r.x - mark.x, r.z - mark.z), k = (d + r.radius + 0.6) / d; return { x: mark.x + (r.x - mark.x) * k, z: mark.z + (r.z - mark.z) * k }; }).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0] : undefined;
      const way = rock && Math.hypot(rock.x - me.x, rock.z - me.z) < 3.5 ? Math.atan2(rock.x - me.x, rock.z - me.z) : outOf(mark, me);
      dx += Math.sin(way); dz += Math.cos(way); flees = true;
    }
    // What it called first, when one is close.
    const small = other?.small.filter(l => Math.hypot(l.x - me.x, l.z - me.z) < 2.6).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0], aim = small ?? foe;
    const busy = now < h.freeAt;
    if (!flees) {
      // Each one comes from its own side.
      const way = foe ? Math.atan2(leader.x - foe.x, leader.z - foe.z) + (i % 2 ? -1 : 1) * 1.9 : 0;
      const goal = small ? { x: small.x, z: small.z } : foe ? { x: foe.x + Math.sin(way) * foe.near, z: foe.z + Math.cos(way) * foe.near } : this.camps ? { x: leader.x + BESIDE[i % 3]![0], z: leader.z + BESIDE[i % 3]![1] } : { x: leader.x + (i % 2 ? -1.8 : 1.8), z: leader.z + 0.8 };
      const away = Math.hypot(goal.x - me.x, goal.z - me.z);
      if (away > 0.5) { dx = (goal.x - me.x) / away; dz = (goal.z - me.z) / away; }
      if (aim && !busy && Math.hypot(aim.x - me.x, aim.z - me.z) < weapon.reach + aim.radius + 0.2) {
        adventure.receive(me, { t: 'ask', feature: 'combat', ask: { punch: Math.atan2(aim.x - me.x, aim.z - me.z), seen: now } });
        // Too long after the last blow, the combo starts again, as it does in the rules.
        if (now > h.freeAt + chainOf(this.hunts ? mine : wanted)) h.blows = 0;
        h.freeAt = now + weapon.moves[h.blows++ % weapon.moves.length]!.time + 40;
      }
    }
    if (this.camps && now >= (h.was?.at ?? 0)) {
      const stuck = h.was && !busy && !flees && (dx || dz) && Math.hypot(me.x - h.was.x, me.z - h.was.z) < 0.3;
      h.was = { x: me.x, z: me.z, at: now + 1000 };
      if (stuck) { adventure.moveTo(me, leader.x, leader.z); return; }
    }
    const long = Math.max(1, Math.hypot(dx, dz)) / (busy ? 0.6 : 1);
    if (dx || dz) this.world.receive(me, ++h.seq, [{ dx: dx / long, dz: dz / long }]);
  }
}
