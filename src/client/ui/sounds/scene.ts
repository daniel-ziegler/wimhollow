// Brings a sound about in the real fight, by pressing the same keys as a person would.
import type { App } from '../features/screen';
import { fightOf } from '../../fight';
import { dreadAnew, FIERCE, NICKS, useDread } from '../../../rules/features/kinds/dread';
import type { Scene } from './list';

const KEY = { combo: 'Period', right: 'Comma', shift: 'ShiftLeft', dash: 'Space' } as const;
/** An enemy has to be this close before a scene begins, in tiles. */
const CLOSE = 2.6, GIVES_UP = 14_000, FOUGHT = 22_000, BOSS_GIVES_UP = 26_000, AFTER = 900, TRIES = 1600;
/** Set on keys that the lab presses itself, so that it doesn't take them for a person's. */
export const pressedByLab = new WeakSet<Event>();

export class Stage {
  private walking = false; private set = ''; private feel = '';
  private now: { scene: Scene; key: string; from: number; pressed: boolean; /** When it was pressed last. */ at: number; heardAt: number | null; since: number; ends: (heard: boolean) => void } | null = null;
  constructor(private readonly app: App) {}
  get busy() { return this.now !== null; }
  /** Whether the hit it is about has begun, for muting those before it. */
  get there() { const n = this.now; if (!n || n.scene.does !== 'combo' || n.scene.move === undefined) return true; return fightOf(this.app.game).swings.get(this.app.game.you)?.move === n.scene.move; }

  play(scene: Scene, key: string, ends: (heard: boolean) => void) {
    this.stop();
    useDread(!!scene.dread);
    // They nearly kill whoever is alone, and here somebody has to live long enough to hear them.
    if (scene.dread) { for (const tier of Object.keys(FIERCE) as (keyof typeof FIERCE)[]) FIERCE[tier] = 0.12; NICKS.much = 0.1; dreadAnew(); }
    const { app } = this, meet = `${scene.meet}${scene.dread ? ' dread' : ''}`, feel = JSON.stringify(scene.feel), me = app.game.position, fight = fightOf(app.game);
    let wait = 60;
    // Shift and the right click are ready again with every change of gear.
    if (feel !== this.feel || scene.does === 'shift' || scene.does === 'right') { this.feel = feel; app.ask('testing', { feel: scene.feel, bare: [] }); wait = 450; }
    const far = scene.meet !== 'none' && ![...fight.imps.values()].some(i => Math.hypot(i.x - me.x, i.z - me.z) < CLOSE);
    // Whoever only waits for an attack waits for its next one: a boss takes seconds to come.
    const stays = scene.meet.endsWith('still') || (scene.does === 'wait' && !scene.fresh && (fight.boss !== null || [...fight.imps.values()].some(i => fight.standing(i))));
    if (stays && scene.walks && fight.boss) scene = { ...scene, walks: 0 };
    if (meet !== this.set || (far && scene.meet.endsWith('still')) || !stays) { this.set = meet; app.ask('testing', { meet: scene.meet }); wait = scene.meet === 'none' ? 100 : 1300; }
    const now = performance.now();
    this.now = { scene, key, from: now + wait + (scene.walks ?? 0), pressed: false, at: 0, heardAt: null, since: now, ends };
  }
  heard(key: string) { if (this.now && this.now.key === key && this.now.heardAt === null && (this.now.pressed || this.now.scene.fresh) && this.there) this.now.heardAt = performance.now(); }
  stop() { const n = this.now; this.now = null; if (this.walking) { this.walking = false; this.walk(false); } if (n?.pressed) this.key(n.scene, false); }
  /** Up the screen, where the bosses come. */
  private walk(down: boolean) { const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { code: 'KeyW', bubbles: true }); pressedByLab.add(e); document.body.dispatchEvent(e); }
  private key({ does }: Scene, down: boolean) {
    if (does === 'wait') return;
    const e = new KeyboardEvent(down ? 'keydown' : 'keyup', { code: KEY[does], bubbles: true }); pressedByLab.add(e); document.body.dispatchEvent(e);
  }
  frame(now: number) {
    const n = this.now; if (!n) return;
    const { walks } = n.scene; if (walks && !this.walking && now > n.from - walks && now < n.from) { this.walking = true; this.walk(true); }
    if (now < n.from) return;
    if (this.walking) { this.walking = false; this.walk(false); }
    // What didn't come is pressed again: it may have been resting, or it missed.
    if (!n.pressed || (n.scene.does !== 'combo' && n.heardAt === null && now - n.at > TRIES)) { n.pressed = true; n.at = now; this.key(n.scene, true); if (n.scene.does !== 'combo') this.key(n.scene, false); }
    // Let go as soon as the hit it is about has begun, so that nothing follows it.
    if (n.scene.does === 'combo' && n.scene.move !== undefined && this.there && (!n.scene.holds || n.heardAt !== null)) this.key(n.scene, false);
    if (n.heardAt !== null && now - n.heardAt > AFTER || now - n.since > (n.scene.boss ? BOSS_GIVES_UP : n.scene.does === 'combo' && n.scene.move === undefined ? FOUGHT : GIVES_UP)) { const { ends, heardAt } = n; this.stop(); ends(heardAt !== null); }
  }
}
