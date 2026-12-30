// Several people in one camp (/?test=together). It runs on the server, beside the Room: who wears which build, which camp it is, and the computer's allies who fill the group.
import type { Adventure } from '../../rules/adventure';
import { isDown, impsIn } from '../../rules/features/combat';
import { prepareFeel } from '../../rules/features/feel-try';
import { CAMPS, enter, stageOf } from '../../rules/features/isles';
import { setHarder } from '../../rules/features/kinds/ranks';
import { isIsle, onIsle, GROUNDS, type IsleId } from '../../rules/isles-land';
import type { ServerMessage } from '../../rules/protocol';
import { FIRST_ISLE, isBuild, type BuildId, type TogetherNews } from '../../rules/together';
import type { Player, World } from '../../rules/world';
import { ROLE_OF, wearBuild } from './builds';
import { wearKit } from './kits';
import { Party } from './party';
import { missingPlaces } from './roles';

interface Person { build: BuildId; next: BuildId | null; wears: string }

export class Together {
  private readonly people = new Map<Player, Person>();
  private isle: IsleId = FIRST_ISLE; private ranks = 0; private fills = true;
  private party: Party | null = null;
  private began = 0; private first = 0;

  constructor(private readonly world: World, private readonly adventure: Adventure, private readonly tell: (message: ServerMessage) => void) {
    setHarder(1);
    // Known before anybody comes, so that no card about a new recipe lies over the fight.
    for (const recipe of ['ladybird', 'cloth_heart', 'branch'] as const) adventure.learn(recipe);
  }

  private get level() { return CAMPS[this.isle].level; }
  /** Whether anybody has started to fight here. */
  private get fights() { const all = [...impsIn(this.adventure).values()]; return !!stageOf(this.adventure) && (all.some(i => i.target !== null) || all.filter(i => i.hp > 0).length < this.first); }

  joined(player: Player) {
    prepareFeel(this.adventure, player);
    this.people.set(player, { build: 'damage', next: null, wears: '' });
  }
  left(player: Player) {
    if (!this.people.delete(player)) return;
    if (!this.people.size) { this.sendAway(); return; }
    this.gather(); this.say();
  }

  /** What the panel asks for. Whether it was something of this page. */
  ask(player: Player, ask: Record<string, unknown>): boolean {
    const me = this.people.get(player);
    if (!me) return false;
    if (isBuild(ask.build)) {
      const { fights } = this, isNew = !me.wears;
      if (fights && isNew) { // They walk into a fight that is on.
        me.build = ask.build; this.dress(player, me);
        const { x, z } = onIsle(this.isle, GROUNDS[this.isle].begins); this.adventure.moveTo(player, x, z);
        this.gather(); stageOf(this.adventure)?.tellAgain(); this.say();
      } else if (fights) { me.next = ask.build === me.build ? null : ask.build; this.say(); }
      else { me.build = ask.build; me.next = null; this.go(this.isle); }
      return true;
    }
    if (isIsle(ask.isle)) {
      if (typeof ask.ranks === 'number' && Number.isFinite(ask.ranks)) this.ranks = Math.max(-2, Math.min(2, Math.round(ask.ranks)));
      this.go(ask.isle); return true;
    }
    if (typeof ask.fills === 'boolean') { this.fills = ask.fills; this.go(this.isle); return true; }
    return false;
  }

  /** Everyone goes to the way into this camp, and it is as if nobody had been there. */
  private go(isle: IsleId) {
    this.isle = isle;
    for (const [player, person] of this.people) { if (person.next) { person.build = person.next; person.next = null; } this.dress(player, person); }
    this.gather();
    enter(this.adventure, isle, this.ranks);
    this.began = this.adventure.now; this.first = impsIn(this.adventure).size;
    this.say();
  }
  /** Only when it changes, so that what somebody sews there themselves stays. */
  private dress(player: Player, person: Person) {
    const wears = `${person.build} ${this.level}`;
    if (person.wears === wears) return;
    person.wears = wears; wearBuild(this.adventure, player, person.build, this.level);
  }

  // ---- the computer's allies ----
  private get leader(): Player { const all = [...this.people.keys()]; return all.find(p => !isDown(this.adventure, p)) ?? all[0]!; }
  private sendAway() {
    for (const { player } of this.party?.allies ?? []) { this.world.leave(player.id); this.adventure.left(player); this.tell({ t: 'left', id: player.id }); }
    this.party = null;
  }
  /** Whatever a group of this camp's size still lacks beside the people. Those who are there already stay when they still fit. */
  private gather() {
    const { world, adventure } = this, roles = [...this.people.values()].map(p => ROLE_OF[p.build]), places = this.fills ? missingPlaces(roles, CAMPS[this.isle].group) : [], wants = places.map(p => p.name).join();
    if (this.party && this.party.places.join() === wants) for (const [i, ally] of this.party.allies.entries()) wearKit(adventure, ally.player, this.party.places[i]!, this.level);
    else {
      this.sendAway();
      if (!places.length) return;
      const { leader } = this, party = this.party = new Party(world, adventure, leader, { mine: ROLE_OF[this.people.get(leader)!.build], size: 4, skill: 'good', gear: 'later' }, true);
      for (const [i, place] of places.entries()) {
        const wantsAt = { x: leader.x + (i % 2 ? -1.5 : 1.5), z: leader.z + 0.5 }, at = adventure.land.canWalk(wantsAt.x, wantsAt.z) ? wantsAt : leader, player = world.join(`${place.name} (computer)`, (i + 1) * 3, { x: at.x, z: at.z, facing: 0 });
        this.tell({ t: 'joined', player: { id: player.id, name: player.name, look: player.look, x: player.x, z: player.z, facing: 0 } });
        adventure.joined(player); party.add(player, place); wearKit(adventure, player, place.name, this.level);
      }
    }
    if (this.party) this.party.people = new Map([...this.people].map(([p, { build }]) => [p, ROLE_OF[build]]));
  }

  hear(message: ServerMessage) { this.party?.hear(message); }
  /** Call before each step of the world. */
  step() { if (!this.party || !this.people.size) return; this.party.leader = isDown(this.adventure, this.party.leader) || !this.people.has(this.party.leader) ? this.leader : this.party.leader; this.party.step(); }

  private say() {
    const news: TogetherNews = { t: 'together', isle: this.isle, ranks: this.ranks, fills: this.fills, allies: [...this.party?.places ?? []], since: this.adventure.now - this.began, people: [...this.people].filter(([, p]) => p.wears).map(([{ id, name }, { build, next }]) => ({ id, name, build, next })) };
    this.adventure.news('isles', news as never);
  }
}
