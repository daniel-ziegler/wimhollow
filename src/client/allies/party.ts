// A group of allies that the computer plays, for trying fights that are made for three or four people. Only for a world that runs in this page (helpers.ts) and for the balance script (scripts/balance/allies.ts).
import type { Adventure } from '../../rules/adventure';
import { isDown } from '../../rules/features/combat';
import { prepareFeel, wearFeel } from '../../rules/features/feel-try';
import { levelOf, lift } from '../../rules/features/levels';
import type { ServerMessage } from '../../rules/protocol';
import { LEAVES_NOTHING } from '../../rules/features/storage';
import type { Player, World } from '../../rules/world';
import { far } from '../../rules/numbers';
import { Ally, foesIn, LOST, PLAYS, type Foe, type Scene } from './brain';
import { wearsIn, type Group, type Place, type Role, type Skill } from './roles';
import { Threats } from './threats';

export class Party {
  readonly allies: Ally[] = [];
  /** What each of them is called, for their gear. */
  readonly places: string[] = [];
  private readonly heard: Threats;
  /** For the balance scripts: who fell and is still on the way back, so nobody counts on them. */
  readonly gone = new Set<Player>();
  /** Where several people play: each of them, with their role. */
  people: ReadonlyMap<Player, Role> = new Map();
  /** leaves: whether those that sleep are left alone, as in a camp. */
  constructor(private readonly world: World, private readonly adventure: Adventure, public leader: Player, readonly group: Group, private readonly leaves: boolean, private readonly random: () => number = Math.random) { this.heard = new Threats(adventure); }

  /** Takes somebody in who has just joined, and gives them what their place wears. */
  add(player: Player, place: Place, nth = this.allies.length) {
    // Before they get their gear, or what has no room in their bag lies there each time somebody brings or sends them away.
    LEAVES_NOTHING.add(player);
    // As far as whoever leads: the bosses after the Tollstorm hit everybody harder who comes too early.
    lift(this.adventure, player, levelOf(this.adventure, this.leader));
    prepareFeel(this.adventure, player); wearFeel(this.adventure, player, wearsIn(place, this.group.gear));
    this.places.push(place.name); this.allies.push(new Ally(player, place.role, nth, PLAYS[this.group.skill]));
  }
  set skill(skill: Skill) { this.group.skill = skill; for (const a of this.allies) a.skill = PLAYS[skill]; }

  hear(message: ServerMessage) {
    this.heard.hear(message);
  }

  /** Whoever leads fell, and isn't back with the others yet. */
  private fell = false;
  /** Whom the others stay with. Whoever leads can wake up far away, and nobody leaves a fight for that: then it is a friend who still fights, until the fight is over or they are back. */
  private leads(allies: readonly Ally[], foes: readonly Foe[]): Player {
    const { adventure, leader, gone } = this, up = allies.filter(a => !isDown(adventure, a.player)).map(a => a.player);
    if (gone.has(leader)) return up[0] ?? leader;
    if (isDown(adventure, leader)) { this.fell = true; return leader; }
    if (!this.fell) return leader;
    const fights = up.find(p => foes.some(f => f.awake && f.target === p.id && far(f, p) < LOST));
    if (fights && far(fights, leader) > LOST) return fights;
    this.fell = false;
    return leader;
  }

  /** Call before each step of the world. */
  step() {
    const { adventure, world, heard, random, group, gone } = this, allies = this.allies.filter(a => !gone.has(a.player)), { now } = adventure, all = foesIn(adventure, false), leader = this.leads(allies, all);
    const foes = all.length || this.leaves ? all : foesIn(adventure, true), roles = new Map(allies.map(a => [a.player, a.role] as const));
    const scene: Scene = { adventure, world, now, leader, foes, threats: heard.now(), heard, allies, random, up: [...new Set([leader, ...this.people.keys(), ...allies.map(a => a.player)])].filter(p => !isDown(adventure, p) && !gone.has(p)), roleOf: p => roles.get(p) ?? this.people.get(p) ?? group.mine };
    // The balance scripts count that way themselves.
    for (const ally of this.allies) if (gone.has(ally.player)) ally.returns = false;
    for (const ally of allies) ally.step(scene);
  }
}
