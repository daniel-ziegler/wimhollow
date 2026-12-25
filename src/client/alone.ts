// A world that runs in this page only: no server, no family code, nothing saved. For trying things quickly.
import { Adventure, NEW_ADVENTURE } from '../rules/adventure';
import { STEP_MS } from '../rules/config';
import { bringHog } from '../rules/features/hogs';
import { tryRaid } from '../rules/features/raid-try';
import { ADVENTURES, LANDS, WORLDS, type WorldName } from '../rules/lands';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { endToad, toadOf, wakeToad } from '../rules/features/toad';
import { World } from '../rules/world';
import { Helpers } from './helpers';

export class Alone {
  private readonly world: World;
  private readonly you;
  private readonly adventure: Adventure | null;
  private readonly helpers: Helpers | null;
  private last = performance.now();

  constructor(name: WorldName, private readonly tell: (message: ServerMessage) => void, at?: { x: number; z: number }) {
    this.world = new World(LANDS[WORLDS[name]]());
    const extra = ADVENTURES[name], skip = () => {};
    let arrived = false;
    this.adventure = extra ? new Adventure(this.world, NEW_ADVENTURE, {
      now: () => Date.now(), random: Math.random, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
      // Copied, as a connection would, so that the page can't share memory with the rules.
      cleared: chunks => { if (arrived) tell({ t: 'cleared', chunks: structuredClone(chunks) }); },
      tell: (message, to) => { if (!arrived) return; this.helpers?.hear(message); if (!to || to === this.you) tell(structuredClone(message)); },
    }, extra.testing) : null;
    this.you = this.world.join('You', 0, at && { ...at, facing: 0 });
    this.helpers = this.adventure && new Helpers(this.world, this.adventure, this.you, tell);
    const { id, look, x, z, facing } = this.you;
    tell({ t: 'welcome', you: id, tick: 0, players: [{ id, name: 'You', look, x, z, facing }], objects: [], wild: { land: WORLDS[name], felled: [], cleared: structuredClone([...this.world.land.cleared.values()]) },
      ...(this.adventure && { adventure: structuredClone(this.adventure.welcome(this.you)) }) });
    arrived = true;
    this.adventure?.joined(this.you);
    if (this.adventure && __TRY__.includes('show=hog')) bringHog(this.adventure, this.you);
    if (__TRY__.includes('show=worn')) this.adventure?.give(this.you, { thorn_sword: 1, leather_boots: 1, builders_wand: 1, branch: 12, gem_seed: 3 });
    window.setInterval(() => this.step(), STEP_MS);
  }

  private step() {
    this.helpers?.step();
    const now = performance.now(), moved = this.world.step(now - this.last);
    this.last = now;
    this.adventure?.step();
    if (moved.length) this.tell({ t: 'tick', tick: this.world.tick, moved: moved.map(p => [p.id, p.x, p.z, p.facing]), ack: this.you.ack });
  }

  /** Changes how many helpers fight beside you, and starts the fight again if there is one. */
  private bring(count: number) {
    if (!this.adventure || !this.helpers) return;
    this.helpers.set(Math.min(5, Math.max(0, Math.floor(count))));
    const called = !toadOf(this.adventure)?.home;
    // At home it comes back by itself.
    if (endToad(this.adventure) && called) wakeToad(this.adventure, this.you);
  }

  send(m: ClientMessage): boolean {
    const { world, you } = this;
    switch (m.t) {
      case 'walk': world.receive(you, m.seq, m.moves, m.face); break;
      case 'face': world.look(you, m.face); break;
      case 'place': { const o = world.place(you, m.kind, m.x, m.z); this.tell(typeof o === 'string' ? { t: 'refused', why: o } : { t: 'placed', object: o }); break; }
      case 'remove': { const o = world.remove(you, m.id); this.tell(typeof o === 'string' ? { t: 'refused', why: o } : { t: 'removed', id: o.id }); break; }
      case 'fell': { const why = world.fell(you, m.id); this.tell(why ? { t: 'refused', why } : { t: 'felled', id: m.id }); break; }
      case 'clear': { const c = world.clear(you, m.x, m.z); this.tell(typeof c === 'string' ? { t: 'refused', why: c } : { t: 'cleared', chunks: c }); break; }
      case 'use': case 'useItem': case 'ask':
        // Both only here, because on a server they would happen in everyone's world.
        if (m.t === 'ask' && m.feature === 'testing' && typeof m.ask.helpers === 'number') this.bring(m.ask.helpers);
        else if (m.t === 'ask' && m.feature === 'testing' && m.ask.raid === true) { if (this.adventure) tryRaid(this.adventure, you); }
        else this.adventure?.receive(you, m);
        break;
      case 'hello': case 'here': break;
    }
    return true;
  }
}
