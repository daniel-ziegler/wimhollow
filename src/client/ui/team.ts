// Says that everyone plays on one team, and who gets what, in as few words as possible. At a puzzle that is your own it says nothing, because Becca found that unneeded. In a playtest somebody rushed to every puzzle because they thought that others would take the rewards.
// It only shows with other people in the world: one small card when you first meet, another once you share everything, and one line for each puzzle or chest that you come to.
import { isOnOwn } from '../goals';
import { risesOn } from '../../rules/cave';
import type { Thing } from '../../rules/things';
import { isCovered } from './features/companion';
import { moments } from './moments';
import { kept } from './pane';
import type { App } from './features/screen';
import './team.css';

/** Two people, side by side. */
const PAIR = '<svg viewBox="0 0 32 24" aria-hidden="true"><g stroke="#1d1830" stroke-width="2" stroke-linejoin="round"><path d="M12 22Q12 11 20.5 11T29 22Z" fill="#7fd4ff"/><circle cx="20.5" cy="7" r="4.6" fill="#ffe2c2"/><path d="M2 22Q2 12 10.5 12T19 22Z" fill="#e2574c"/><circle cx="10.5" cy="8" r="4.8" fill="#ffe2c2"/></g></svg>';
/** How near a puzzle or chest you have to be, in tiles, how long its line stays, and how often it looks, in milliseconds. */
const NEAR = { garden: 5.5, cairns: 6.5, camp_chest: 4.5, chest: 4 } as const, STAYS = 6500, LOOKS = 300;
/** Which of the cards this browser has shown. */
const KEPT = 'team-told';

/** Who gets what it holds. The rules for that are in rules/features/own-puzzles.ts, teaching.ts, chest.ts and regions.ts. */
function whoGets({ kind, state }: Thing, own: boolean, puzzles: boolean): string | null {
  if (kind === 'camp_chest') return state.open ? null : state.camp ? 'Everyone here gets what is in it, and more for each friend who came' : 'Everyone close by gets the same from this chest';
  if (puzzles && (kind === 'garden' || kind === 'cairns')) return null;
  if (kind === 'garden' || kind === 'cairns') return 'One team: solve it, and everyone gets the reward';
  // On the first trail the chest opens with each person's own puzzle, which says so already.
  return kind === 'chest' && !state.open && !own ? 'One team: open it, and everyone gets something' : null;
}

export function team(app: App) {
  const { game } = app, line = document.createElement('p'), told = new Set<number>();
  line.id = 'team'; line.hidden = true; line.setAttribute('role', 'status');
  document.getElementById('hud')!.append(line);
  let looked = -Infinity, until = 0, about: Thing | null = null, met = false;
  const far = (t: { x: number; z: number }) => Math.hypot(t.x - game.position.x, t.z - game.position.z);
  /** Whether puzzles stay everyone's own for the whole game. */
  const isEach = () => risesOn(game.land.map);
  const hide = () => { about = null; line.hidden = true; };
  /** The card for how it is now. On the first puzzle a new game has begun, so it comes again. */
  function meet(own: boolean, isNew: boolean) {
    const seen = kept.read<string[]>(KEPT) ?? [], card = own ? 'own' : 'shared';
    if (seen.includes(card) && !(isNew && !met)) return;
    met = true;
    kept.write(KEPT, own ? ['own'] : [...seen, card]);
    moments.tell(own
      ? { title: 'You’re all one team!', rows: [{ picture: PAIR, name: 'No need to race', text: `Everyone has their own puzzles and rewards${isEach() ? '' : ' for now'}.` }] }
      : { title: 'Now you share!', rows: [{ picture: PAIR, name: 'One for all', text: 'Whoever solves a puzzle wins its reward for everyone.' }] });
  }
  return {
    welcome() { told.clear(); hide(); },
    /** step: where you are on the first trail, if you are still on it. */
    frame(now: number, step: string | undefined) {
      if (now - looked < LOOKS) return;
      looked = now;
      // Not at each welcome, because that also comes after a lost connection.
      if (step && step !== 'puzzle') met = false;
      const alone = game.people.size < 2;
      if (about && (alone || now > until || moments.inFight(game, now) || far(about) > NEAR[about.kind as keyof typeof NEAR] + 2)) hide();
      if (!game.gear || alone || !game.me || isCovered() || document.body.classList.contains('picking') || moments.inFight(game, now)) return;
      const own = isOnOwn(game), each = isEach();
      meet(own || each, step === 'puzzle');
      if (about) return;
      for (const thing of game.land.things.values()) {
        const reach = NEAR[thing.kind as keyof typeof NEAR];
        if (!reach || told.has(thing.id) || far(thing) > reach || thing.state.solved === true) continue;
        const words = whoGets(thing, own, own || each);
        if (!words) continue;
        told.add(thing.id); about = thing; until = now + STAYS;
        line.innerHTML = PAIR; line.append(words); line.hidden = false;
        return;
      }
    },
  };
}
