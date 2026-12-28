// The menu of ?stages: every stage of the game, to begin at any of them. The list is in rules/features/stages.ts. Nobody else sees it.
import { FIRST_STAGE, isStage, STAGES, stagesOn } from '../../rules/features/stages';
import type { WorldMap } from '../../rules/map';
import { STAGE } from '../address';
import { DEV, side } from './features/screen';
import './stages.css';

const KEPT = 'stages-menu';
interface Kept { open: boolean; down: number }

export function stagesMenu(map: WorldMap) {
  const now = isStage(STAGE) ? STAGE : FIRST_STAGE, wide = matchMedia('(min-width: 741px) and (min-height: 501px)').matches;
  let kept: Kept = { open: wide, down: 0 };
  try { kept = { ...kept, ...(JSON.parse(sessionStorage.getItem(KEPT) ?? '{}') as Partial<Kept>) }; } catch { /* Nothing kept, or nothing may be. */ }
  const box = document.createElement('section'), fold = document.createElement('button'), list = document.createElement('ol');
  box.id = 'stages'; fold.type = 'button'; fold.className = 'fold';
  fold.innerHTML = '<span></span><i></i>'; fold.setAttribute('aria-controls', 'stage-list'); list.id = 'stage-list';
  const keep = () => { try { sessionStorage.setItem(KEPT, JSON.stringify({ open: !list.hidden, down: list.scrollTop })); } catch { /* It opens as usual next time. */ } };
  const show = (open: boolean) => { list.hidden = !open; fold.firstElementChild!.textContent = open ? 'Skip to a stage' : `Stage: ${STAGES.find(s => s.id === now)!.name}`; fold.ariaExpanded = String(open); };
  stagesOn(map).forEach(({ id, name, about, part }) => {
    if (part) { const heading = document.createElement('li'); heading.className = 'part'; heading.textContent = part; list.append(heading); }
    const item = document.createElement('li'), go = document.createElement('button'), title = document.createElement('strong'), says = document.createElement('small');
    go.type = 'button'; title.textContent = name; says.textContent = id === now ? `${about}. Press to start it again.` : about; go.append(title, says);
    if (id === now) go.setAttribute('aria-current', 'step');
    // The page is loaded again, so that nothing of the stage before stays behind.
    go.addEventListener('click', () => { if (!wide) list.hidden = true; keep(); go.classList.add('goes'); location.assign(`/?stage=${id}${DEV ? '&dev' : ''}`); });
    item.append(go); list.append(item);
  });
  fold.addEventListener('click', () => { show(list.hidden !== false); keep(); fold.blur(); });
  box.append(fold, list);
  // Scrolling the list doesn't zoom the world.
  box.addEventListener('wheel', e => e.stopPropagation());
  side().append(box);
  show(kept.open);
  // Its place is known once it shows, which is after the loading screen. The stage they are at is always in sight.
  const placed = new ResizeObserver(() => {
    if (!list.clientHeight) return;
    placed.disconnect();
    const here = list.querySelector<HTMLElement>('[aria-current]')!, top = here.getBoundingClientRect().top - list.getBoundingClientRect().top;
    list.scrollTop = kept.down >= top + here.offsetHeight - list.clientHeight && kept.down <= top ? kept.down : top - list.clientHeight / 3;
  });
  placed.observe(list);
}
