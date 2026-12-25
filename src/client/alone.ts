// A world that runs in this page only: no server, no family code, nothing saved. For trying wild land and its speed.
import { STEP_MS } from '../rules/config';
import { LANDS, WORLDS, type WorldName } from '../rules/lands';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { World } from '../rules/world';

export class Alone {
  private readonly world: World;
  private readonly you;
  private last = performance.now();

  constructor(name: WorldName, private readonly tell: (message: ServerMessage) => void, at?: { x: number; z: number }) {
    this.world = new World(LANDS[WORLDS[name]]());
    this.you = this.world.join('You', 0, at && { ...at, facing: 0 });
    const { id, look, x, z, facing } = this.you;
    tell({ t: 'welcome', you: id, tick: 0, players: [{ id, name: 'You', look, x, z, facing }], objects: [], wild: { land: WORLDS[name], felled: [], cleared: [] } });
    window.setInterval(() => this.step(), STEP_MS);
  }

  private step() {
    const now = performance.now(), moved = this.world.step(now - this.last);
    this.last = now;
    if (moved.length) this.tell({ t: 'tick', tick: this.world.tick, moved: moved.map(p => [p.id, p.x, p.z, p.facing]), ack: this.you.ack });
  }

  send(m: ClientMessage): boolean {
    const { world, you } = this;
    switch (m.t) {
      case 'walk': world.receive(you, m.seq, m.moves); break;
      case 'place': { const o = world.place(you, m.kind, m.x, m.z); this.tell(typeof o === 'string' ? { t: 'refused', why: o } : { t: 'placed', object: o }); break; }
      case 'remove': { const o = world.remove(you, m.id); this.tell(typeof o === 'string' ? { t: 'refused', why: o } : { t: 'removed', id: o.id }); break; }
      case 'fell': { const why = world.fell(you, m.id); this.tell(why ? { t: 'refused', why } : { t: 'felled', id: m.id }); break; }
      case 'clear': { const c = world.clear(you, m.x, m.z); this.tell(typeof c === 'string' ? { t: 'refused', why: c } : { t: 'cleared', chunks: c }); break; }
      case 'hello': case 'here': break;
    }
    return true;
  }
}
