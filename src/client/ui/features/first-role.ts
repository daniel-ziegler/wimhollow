// The moment of your first level: three ways to fight, each on your own character, with what you begin with and the patch that comes along. The rules are in rules/features/first-role.ts, its words in rules/first-role.ts.
// It stands in for the cards of the shield's and the staff's recipes. Whatever you pick, both are yours, and the recipe of the one you picked comes up as its card right after.
import { ROLE_IDS, ROLES, type Role } from '../../../rules/first-role';
import type { RoleNews } from '../../../rules/features/first-role';
import { ITEMS, type ItemId } from '../../../rules/items';
import { choosesRole, hearRoles, offerOf, roleOf, rolesNow } from '../../first-role';
import { fightOf } from '../../fight';
import { newPocket } from '../../new-pocket';
import { studio, type Posed } from '../../view/studio';
import { Leaves, star } from '../leaves';
import { moments } from '../moments';
import { picture } from '../pictures';
import { RIBBON } from './reward';
import type { StartScreen } from './screen';
import './first-role.css';

/** Seconds: how long nothing can be pressed, so that a last blow doesn't press anything, how long a character takes to turn around once, and how long the cards take to go. */
const STAYS = 0.9, TURN = 1.5, GOES = 0.4;
/** How far they look to each side, in radians, and which way they stand, so that what they hold shows. */
const LOOKS = 0.16, STANDS: Record<Role, number> = { protector: 0.6, supporter: -0.75, fighter: 0.3 }, ASIDE: Record<Role, number> = { protector: 0, supporter: 0.4, fighter: 0 };
/** How many tiles of height each picture shows: a staff needs more. */
const TALL: Record<Role, number> = { protector: 1.92, supporter: 2.15, fighter: 1.92 };
const GLOW: Record<Role, string> = { protector: '#e9b872', supporter: '#a9d77c', fighter: '#f0a08c' };
const posed = (role: Role): Posed => `as-${role}`;

export const firstRole: StartScreen = app => {
  const { game } = app, hud = document.getElementById('hud')!, all = document.createElement('div'), leaves = new Leaves();
  all.id = 'roles'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'roles-title');
  leaves.front.id = 'roles-leaves'; hud.append(all, leaves.front);
  let picked: Role | null = null, age = 0, left: number | null = null, spun: Partial<Record<Role, number>> = {}, heard: Record<number, Role> | null = null, friends = '';
  /** What a fighter goes on with: whatever they fight with now, unless that is the staff. */
  const itemOf = (role: Role): ItemId => (role === 'fighter' && game.worn.weapon && game.worn.weapon !== 'bloom_staff' ? game.worn.weapon : ROLES[role].item);
  const sounds = (sound: 'pick' | 'wear') => fightOf(game).note({ t: 'scene', sound, by: game.you, ...game.position });

  const button = (role: Role) => `<button type="button" role="radio" aria-checked="false" data-role="${role}" style="--glow:${GLOW[role]}"><span class="stage"><svg class="halo" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(16, 98, 82)}"/></svg><i></i><canvas></canvas><span class="friends"></span></span><strong>${ROLES[role].name}</strong><p>${ROLES[role][game.people.size > 1 ? 'does' : 'alone']}</p><span class="with">${part(ROLES[role].recipe ? 'Craft it' : 'You have it', itemOf(role))}${patchLine(role)}</span></button>`;
  const patchLine = (role: Role) => { const patch = offerOf(game)?.[role]; return patch ? part('First patch', patch) : ''; };
  const part = (what: string, item: ItemId) => `<span>${picture(item)}<span><small>${what}</small><b>${ITEMS[item].name.replace(/ Patch$/, '')}</b></span></span>`;
  /** Who of your friends picked what, by name. */
  function showFriends() {
    const roles = rolesNow(game), now = JSON.stringify(roles);
    if (now === friends) return;
    friends = now;
    for (const role of ROLE_IDS) {
      const names = Object.entries(roles).filter(([id, r]) => r === role && Number(id) !== game.you).flatMap(([id]) => game.people.get(Number(id))?.name ?? []), at = all.querySelector(`[data-role=${role}] .friends`)!;
      at.replaceChildren(...names.slice(0, 3).map(name => { const e = document.createElement('span'); e.textContent = name; return e; }));
    }
  }
  function mark() {
    for (const card of all.querySelectorAll<HTMLElement>('[data-role]')) card.setAttribute('aria-checked', String(card.dataset.role === picked));
    all.querySelector('.cards')!.classList.toggle('some', picked !== null);
    const go = all.querySelector<HTMLButtonElement>('.go')!;
    go.disabled = !picked; go.textContent = picked ? `Start as a ${ROLES[picked].name}` : 'Pick one';
  }
  function pick(role: Role, focus = false) {
    if (left !== null || age < STAYS) return;
    if (picked !== role) { spun[role] = age; sounds('pick'); }
    picked = role; mark();
    if (focus) all.querySelector<HTMLElement>(`[data-role=${role}]`)!.focus({ preventScroll: true });
  }
  function take() {
    if (!picked || left !== null || age < STAYS) return;
    left = age; sounds('wear');
    all.classList.add('going');
    app.ask('firstRole', { choose: picked });
    (document.activeElement as HTMLElement | null)?.blur();
    leaves.burst(innerWidth / 2, innerHeight / 2, { count: 60, speed: 900, from: 20, front: 1, unit: Math.min(1, innerWidth / 900 + 0.3), seconds: 2 });
    const { recipe } = ROLES[picked];
    if (recipe) moments.recipe(recipe);
  }
  function open() {
    all.innerHTML = `<div class="dim"></div><div class="middle"><h2 id="roles-title">${RIBBON}<b>How will you fight?</b></h2><div class="cards" role="radiogroup" aria-labelledby="roles-title">${ROLE_IDS.map(button).join('')}</div><button type="button" class="go" disabled>Pick one</button><p class="later">You can switch any time.</p></div>`;
    picked = null; age = 0; left = null; spun = {}; friends = '';
    all.classList.remove('going'); all.hidden = false; mark(); showFriends();
    hud.classList.add('at-roles'); document.body.classList.add('at-roles');
    window.dispatchEvent(new Event('blur')); // lets go of every key and press
    (document.activeElement as HTMLElement | null)?.blur();
  }
  function hide() { all.hidden = true; hud.classList.remove('at-roles'); document.body.classList.remove('at-roles'); }
  all.addEventListener('click', e => { const at = e.target as Element, card = at.closest<HTMLElement>('[data-role]'); if (card) pick(card.dataset.role as Role); else if (at.closest('.go')) take(); });
  // No key reaches the world behind it.
  addEventListener('keydown', e => {
    if (all.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopImmediatePropagation();
    const way = { ArrowRight: 1, ArrowDown: 1, KeyD: 1, ArrowLeft: -1, ArrowUp: -1, KeyA: -1 }[e.code], digit = /^Digit([1-3])$/.exec(e.code)?.[1], enter = /^(Enter|NumpadEnter|Space)$/.test(e.code), count = ROLE_IDS.length;
    if (enter && !picked && document.activeElement?.closest('#roles [data-role]')) return; // picks that one
    e.preventDefault();
    if (e.repeat) return;
    if (way) pick(ROLE_IDS[picked ? (ROLE_IDS.indexOf(picked) + way + count) % count : way > 0 ? 0 : count - 1]!, true);
    else if (digit) pick(ROLE_IDS[Number(digit) - 1]!, true);
    else if (enter) take();
  }, true);

  /** Whether something else fills the screen, or a fight or the pocket of the new level comes first. */
  const busy = (now: number) => now < newPocket.busyUntil || moments.inTheWay(game, now) || document.body.matches('.at-garden, .picking, .in-new-outfit') || document.getElementById('loading') !== null || document.querySelector('#bag:not([hidden]), #bench:not([hidden]), #unlocked:not([hidden]), #reward:not([hidden])') !== null;
  return {
    welcome() { hide(); heard = null; },
    news(news) {
      hearRoles(game, news as RoleNews);
      if (!('roles' in (news as RoleNews))) return;
      const roles = rolesNow(game);
      // What a friend picks while you are here is one quiet line.
      if (heard) for (const [id, role] of Object.entries(roles)) { const name = game.people.get(Number(id))?.name; if (Number(id) !== game.you && !heard[Number(id)] && name) moments.tell({ quiet: true, title: `${name} is a ${ROLES[role].name} now`, rows: [{ picture: picture(ROLES[role].item) }] }); }
      heard = { ...roles };
    },
    still: () => !all.hidden,
    frame(now, elapsed) {
      const seconds = elapsed / 1000;
      leaves.frame(Math.min(0.05, seconds));
      if (all.hidden) { if (choosesRole(game) && game.me && !busy(now)) open(); return; }
      age += Math.min(0.25, seconds);
      if (left !== null) { if (age - left > GOES && (roleOf(game) || age - left > 3)) hide(); return; }
      // Nobody is held here while something hits them. It comes again after the fight.
      if (moments.inFight(game, now)) { hide(); return; }
      showFriends();
      const { me } = game, s = studio();
      if (!me) return;
      s.arm(me, me.wears, new Map(ROLE_IDS.map((role, i) => {
        const t = Math.min(1, (age - (spun[role] ?? -9)) / TURN), round = t < 1 ? t * t * (3 - 2 * t) * Math.PI * 2 : 0;
        return [posed(role), { turn: STANDS[role] + Math.sin(age * 0.7 + i * 1.4) * LOOKS + round, holds: itemOf(role), aside: ASIDE[role] }];
      })), seconds);
      for (const role of ROLE_IDS) { const canvas = all.querySelector<HTMLCanvasElement>(`[data-role=${role}] canvas`)!; s.draw(posed(role), canvas, canvas.clientWidth, canvas.clientHeight, TALL[role]); }
    },
  };
};
