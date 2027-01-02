// The moment after a level-up, only for the person whose level it is: a small picture of their patchwork opens above the shrine, the new pocket is sewn on, and it goes into the bag.
// ui/features/levels.ts starts it. A click or tap on it opens the patchwork. It takes no key, and a fight ends it at once: the pocket is on the patchwork and marked at the bag all the same.
import { fightOf } from '../fight';
import { LIGHT, newPocket } from '../new-pocket';
import { picksNow } from '../patch-picks';
import { handOver } from './features/bag';
import { boardPage } from './features/patchwork';
import type { App } from './features/screen';
import { moments } from './moments';
import './level-up.css';

/** Milliseconds after the level-up: it opens as the light arrives, the pocket is sewn on, and it goes into the bag. waits: this much longer, at most, for the server to say where the pocket is. */
const CLOTH = { opens: LIGHT.there - 100, sews: LIGHT.there + 650, goes: LIGHT.there + 5300, flies: 650, waits: 3000 } as const;
/** How high over the shrine the cloth hangs, in tiles. */
const OVER = 1.95;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Where a pocket belongs: the button that opens the patchwork, or the bag's where there is none. */
const boardSign = () => [...document.querySelectorAll<HTMLElement>('#hud [data-menus]')].find(e => e.checkVisibility()) ?? document.getElementById('satchel');
export class LevelUp {
  private readonly cloth = document.createElement('div');
  private now_: { level: number; at: { x: number; z: number }; since: number; opened: boolean; sewn: boolean; going: boolean } | null = null;

  constructor(private readonly app: App) {
    const { cloth } = this;
    cloth.id = 'level-cloth'; cloth.hidden = true; cloth.setAttribute('role', 'status');
    document.getElementById('hud')!.append(cloth);
    cloth.addEventListener('click', () => { if (!this.now_) return; this.lands(); handOver.openBoard(); });
  }
  /** Whether it is on, so that the words over the shrine stay away. */
  get on() { return this.now_ !== null; }

  begin(level: number, at: { x: number; z: number }) {
    this.stop();
    const now = performance.now();
    this.now_ = { level, at, since: now, opened: false, sewn: false, going: false };
    newPocket.flies = true;
    newPocket.busyUntil = now + CLOTH.goes + CLOTH.flies + 500;
  }
  stop() { newPocket.flies = false; this.now_ = null; this.app.pin(this.cloth, null); }

  /** The button has it. */
  private lands() {
    this.stop();
    newPocket.mark(true); newPocket.changed(); newPocket.busyUntil = performance.now() + 500;
    const bag = boardSign();
    if (bag && !calm.matches) bag.animate([{ scale: 1 }, { scale: 1.22, offset: 0.35 }, { scale: 0.96, offset: 0.7 }, { scale: 1 }], { duration: 480, easing: 'ease-out' });
  }

  frame(now: number, busy: boolean) {
    const up = this.now_;
    if (!up) return;
    const age = now - up.since;
    // Whoever is attacked needs to see that, and a window over all of it hides it.
    if (moments.inFight(this.app.game, now) || busy) { this.lands(); return; }
    this.draw(up, age);
  }

  private draw(up: NonNullable<typeof this.now_>, age: number) {
    const { cloth, app } = this, page = boardPage(), bag = boardSign();
    if (!page || age < CLOTH.opens) return;
    if (!up.opened) {
      const picture = page.small(up.level);
      if (!picture) { if (age > CLOTH.opens + CLOTH.waits) this.lands(); return; }
      up.opened = true; fightOf(app.game).note({ t: 'scene', sound: 'level', x: up.at.x, z: up.at.z }); up.since += age - CLOTH.opens; newPocket.busyUntil += age - CLOTH.opens; age = CLOTH.opens;
      cloth.innerHTML = `<button type="button" class="piece-of"><span class="level">Level ${up.level}!</span>${picture}<span class="says">+1 pocket<small>${picksNow(app.game)?.earned && !picksNow(app.game)?.waits ? 'Pick a patch' : 'Open your patchwork'}</small></span></button>`;
    }
    const over = { x: up.at.x, y: OVER, z: up.at.z };
    app.pin(cloth, over);
    // On a small screen it moves in from the edges.
    const { x, y } = app.onScreen(over), half = cloth.offsetWidth / 2;
    cloth.style.marginLeft = `${(Math.max(0, 8 + half - x) - Math.max(0, x + half + 8 - innerWidth)).toFixed(1)}px`;
    cloth.style.marginTop = `${Math.max(0, 8 + cloth.offsetHeight - y).toFixed(1)}px`;
    if (!up.sewn && age >= CLOTH.sews) { up.sewn = true; fightOf(app.game).note({ t: 'scene', sound: 'sewn', x: up.at.x, z: up.at.z }); cloth.firstElementChild!.classList.add('sewn'); }
    const inner = cloth.firstElementChild as HTMLElement;
    if (!up.going && age >= CLOTH.goes) {
      up.going = true;
      const a = inner.getBoundingClientRect(), b = bag?.getBoundingClientRect();
      if (b && a.width && !calm.matches) {
        const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
        inner.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx * 0.35}px, ${dy * 0.35 - 60}px) scale(.7)`, opacity: 1, offset: 0.45 }, { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: 0.6 }], { duration: CLOTH.flies, easing: 'ease-in', fill: 'forwards' });
      } else inner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CLOTH.flies, fill: 'forwards' });
    }
    if (age >= CLOTH.goes + CLOTH.flies) this.lands();
  }
}
