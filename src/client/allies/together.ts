// Several people in one camp (/?test=together). It runs on the server, beside the Room: who wears which build, which camp it is, and the computer's allies who fill the group.
import type { Adventure } from '../../rules/adventure';
import { isDown, impsIn } from '../../rules/features/combat';
import { prepareFeel } from '../../rules/features/feel-try';
import { CAMPS, enter, stageOf } from '../../rules/features/isles';
import { setHarder } from '../../rules/features/kinds/ranks';
import { boardOf, freely } from '../../rules/features/patchwork';
import { isIsle, onIsle, GROUNDS, type IsleId } from '../../rules/isles-land';
import type { ServerMessage } from '../../rules/protocol';
import { FIRST_ISLE, isBuild, type BuildId, type TogetherNews } from '../../rules/together';
import type { Player, World } from '../../rules/world';
import { ROLE_OF, wearBuild } from './builds';
import { wearKit } from './kits';
import { Party } from './party';
import { missingPlaces, placesOf, ROLES, type Place, type Role } from './roles';

/** Each has a side of their own to stand at, whoever else is there. */
const NTH = ['Tank', 'Healer', 'Sword', 'Archer'];
/** laid: their patchwork just after a ready-made build went on, to see whether they changed anything since. */
interface Person { build: BuildId; next: BuildId | null; wears: string; laid: string }

export class Together {
  private readonly people = new Map<Player, Person>();
  private isle: IsleId = FIRST_ISLE; private ranks = 0; 
  /** Which allies the computer plays: as many as the camp is made for, or the roles that somebody switched on. */
  private allies: 'fill' | Role[] = 'fill';
  private party: Party | null = null;
  private began = 0; private first = 0;

  constructor(private readonly world: World, private readonly adventure: Adventure, private readonly tell: (message: ServerMessage) => void) {
    setHarder(1);
    // Here people try things, so the patchwork opens during a fight too.
    freely.add(adventure);
    // Known before anybody comes, so that no card about a new recipe lies over the fight.
    for (const recipe of ['ladybird', 'cloth_heart', 'branch'] as const) adventure.learn(recipe);
  }

  /** There is gear for 5, 7 and 10. */
  private get level() { const { level } = CAMPS[this.isle]; return level === 9 ? 10 : level; }
  /** Whether anybody has started to fight here. */
  private get fights() { const all = [...impsIn(this.adventure).values()]; return !!stageOf(this.adventure) && (all.some(i => i.target !== null) || all.filter(i => i.hp > 0).length < this.first); }

  joined(player: Player) {
    prepareFeel(this.adventure, player);
    this.people.set(player, { build: 'damage', next: null, wears: '', laid: '' });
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
      else { me.build = ask.build; me.next = null; me.laid = ''; this.go(this.isle); }
      return true;
    }
    if (isIsle(ask.isle)) {
      if (typeof ask.ranks === 'number' && Number.isFinite(ask.ranks)) this.ranks = Math.max(-2, Math.min(2, Math.round(ask.ranks)));
      this.go(ask.isle); return true;
    }
    if (typeof ask.fills === 'boolean') { this.allies = ask.fills ? 'fill' : []; this.gather(); this.say(); return true; }
    // One role on or off. It starts from who is there now, and they come and go without the camp starting over.
    const role = ROLES.find(r => r === ask.ally);
    if (role && typeof ask.on === 'boolean') { const there = this.party?.allies.map(a => a.role) ?? []; this.allies = ROLES.filter(r => (r === role ? ask.on : there.includes(r))); this.gather(); this.say(); return true; }
    return false;
  }

  /** Everyone goes to the way into this camp, and it is as if nobody had been there. */
  private go(isle: IsleId) {
    this.isle = isle;
    for (const [player, person] of this.people) { if (person.next) { person.build = person.next; person.next = null; person.laid = ''; } this.dress(player, person); }
    this.gather(true);
    enter(this.adventure, isle, this.ranks);
    this.began = this.adventure.now; this.first = impsIn(this.adventure).size;
    this.say();
  }
  private sewn(player: Player) { return JSON.stringify(boardOf(this.adventure, player)); }
  /** Only when it changes. What somebody put on or sewed there themselves stays in every camp, until they pick a ready-made build again. */
  private dress(player: Player, person: Person) {
    const wears = `${person.build} ${this.level}`;
    if (person.laid && (person.wears === wears || person.laid !== this.sewn(player))) return;
    person.wears = wears; wearBuild(this.adventure, player, person.build, this.level); person.laid = this.sewn(player);
  }

  // ---- the computer's allies ----
  private get leader(): Player { const all = [...this.people.keys()]; return all.find(p => !isDown(this.adventure, p)) ?? all[0]!; }
  private sendAway(stay: (name: string) => boolean = () => false) {
    const { party } = this;
    if (!party) return;
    for (let i = party.allies.length - 1; i >= 0; i--) {
      if (stay(party.places[i]!)) continue;
      const { player } = party.allies[i]!;
      party.allies.splice(i, 1); party.places.splice(i, 1);
      this.world.leave(player.id); this.adventure.left(player); this.tell({ t: 'left', id: player.id });
    }
    if (!party.allies.length) this.party = null;
  }
  private get wanted(): Place[] { return this.allies === 'fill' ? missingPlaces([...this.people.values()].map(p => ROLE_OF[p.build]), CAMPS[this.isle].group) : placesOf(this.allies); }
  /** Whoever is there already and still wanted stays as they are. */
  private gather(anew = false) {
    const { world, adventure, wanted } = this;
    this.sendAway(name => wanted.some(p => p.name === name));
    if (!wanted.length) return;
    const { leader } = this, party = this.party ??= new Party(world, adventure, leader, { mine: ROLE_OF[this.people.get(leader)!.build], size: 4, skill: 'good', gear: 'later' }, true);
    for (const [i, place] of wanted.entries()) if (!party.places.includes(place.name)) {
      const wantsAt = { x: leader.x + (i % 2 ? -1.5 : 1.5), z: leader.z + 0.5 }, at = adventure.land.canWalk(wantsAt.x, wantsAt.z) ? wantsAt : leader, player = world.join(`${place.name} (computer)`, (i + 1) * 3, { x: at.x, z: at.z, facing: 0 });
      this.tell({ t: 'joined', player: { id: player.id, name: player.name, look: player.look, x: player.x, z: player.z, facing: 0 } });
      adventure.joined(player); party.add(player, place, NTH.indexOf(place.name)); wearKit(adventure, player, place.name, this.level);
    }
    if (anew) for (const [i, ally] of party.allies.entries()) wearKit(adventure, ally.player, party.places[i]!, this.level);
    party.people = new Map([...this.people].map(([p, { build }]) => [p, ROLE_OF[build]]));
  }

  hear(message: ServerMessage) { this.party?.hear(message); }
  /** Call before each step of the world. */
  step() { if (!this.party || !this.people.size) return; this.party.leader = isDown(this.adventure, this.party.leader) || !this.people.has(this.party.leader) ? this.leader : this.party.leader; this.party.step(); }

  private say() {
    const news: TogetherNews = { t: 'together', isle: this.isle, ranks: this.ranks, fills: this.allies === 'fill', allies: [...this.party?.places ?? []], roles: [...new Set(this.party?.allies.map(a => a.role))], since: this.adventure.now - this.began, people: [...this.people].filter(([, p]) => p.wears).map(([{ id, name }, { build, next }]) => ({ id, name, build, next })) };
    this.adventure.news('isles', news as never);
  }
}
