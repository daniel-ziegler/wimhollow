// The menu of stages: every stage of the game, to begin at any of them. The list is in rules/features/stages.ts.
// It is in the stages and wherever the team looks things over (client/played.ts). A press leaves that world as it is and opens the stage for one person alone (?stage=canoe).
import { FIRST_STAGE, isStage, STAGES, stagesOn } from '../../rules/features/stages';
import type { WorldMap } from '../../rules/map';
import { query, STAGE } from '../address';
import { DEV, side } from './features/screen';
import './stages.css';

const KEPT = 'stages-menu';
interface Kept { open: boolean; down: number; /** The address of the world they came from. */ back?: string }

/** With the land of the stage that this page is at, or null in any other world. */
export function stagesMenu(map: WorldMap | null) {
  const now = !map ? null : isStage(STAGE) ? STAGE : FIRST_STAGE, wide = matchMedia('(min-width: 741px) and (min-height: 501px)').matches;
  let kept: Kept = { open: wide, down: 0 };
  try { kept = { ...kept, ...(JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as Partial<Kept>) }; } catch { /* Nothing kept, or nothing may be. */ }
  if (!map) kept = { open: false, down: 0, back: location.pathname + location.search };
  const box = document.createElement('section'), fold = document.createElement('button'), list = document.createElement('ol');
  box.id = 'stages'; box.className = 'jumps'; fold.type = 'button'; fold.className = 'fold';
  fold.innerHTML = '<span></span><i></i>'; fold.setAttribute('aria-controls', 'stage-list'); list.id = 'stage-list';
  const keep = () => { try { sessionStorage.setItem(KEPT, JSON.stringify({ ...kept, open: !list.hidden, down: list.scrollTop })); } catch { /* It opens as usual next time. */ } };
  const show = (open: boolean) => { list.hidden = !open; fold.firstElementChild!.textContent = open || !now ? 'Skip to a stage' : `Stage: ${STAGES.find(s => s.id === now)!.name}`; fold.ariaExpanded = String(open); };
  const entry = (name: string, about: string, act: () => void) => {
    const item = document.createElement('li'), go = document.createElement('button'), title = document.createElement('strong'), says = document.createElement('small');
    go.type = 'button'; title.textContent = name; says.textContent = about; go.append(title, says);
    go.addEventListener('click', () => { act(); go.classList.add('goes'); });
    item.append(go); list.append(item);
    return go;
  };
  const top = document.createElement('div');
  top.className = 'top'; top.append(fold);
  if (map) {
    // Beside the menu and not in its list, so that the way back is always in sight.
    const leave = document.createElement('button');
    leave.type = 'button'; leave.className = 'leave'; leave.textContent = 'Leave'; leave.title = kept.back ? 'Back to the world you came from' : 'Back to the world that everyone shares';
    leave.addEventListener('click', () => location.assign(kept.back ?? '/'));
    top.append(leave);
  } else {
    const note = document.createElement('li');
    note.className = 'note'; note.textContent = `You play a stage alone, and nothing in it is saved.${query.has('alone') ? '' : ' This world stays as it is.'}`;
    list.append(note);
  }
  (map ? stagesOn(map) : STAGES).forEach(({ id, name, about, part }) => {
    if (part) { const heading = document.createElement('li'); heading.className = 'part'; heading.textContent = part; list.append(heading); }
    // The page is loaded again, so that nothing of the stage before stays behind.
    const go = entry(name, id === now ? `${about}. Press to start it again.` : about, () => { if (!wide) list.hidden = true; keep(); location.assign(`/?stage=${id}${DEV ? '&dev' : ''}`); });
    if (id === now) go.setAttribute('aria-current', 'step');
  });
  fold.addEventListener('click', () => { show(list.hidden !== false); if (map) keep(); fold.blur(); });
  box.append(top, list);
  // Scrolling the list doesn't zoom the world.
  box.addEventListener('wheel', e => e.stopPropagation());
  side().append(box);
  // The panel for trying gathering stands below it.
  show(kept.open && !query.has('gather'));
  // Its place is known once it shows, which is after the loading screen. The stage they are at is always in sight.
  const placed = new ResizeObserver(() => {
    if (!list.clientHeight) return;
    placed.disconnect();
    const here = list.querySelector<HTMLElement>('[aria-current]');
    if (!here) return;
    const down = here.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop = kept.down >= down + here.offsetHeight - list.clientHeight && kept.down <= down ? kept.down : down - list.clientHeight / 3;
  });
  placed.observe(list);
}
