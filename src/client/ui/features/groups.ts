// Your group: a short list under the small map with everyone's face, name and health, what asks you into a group, and the small menu over a friend you right-click or tap.
// Nobody sees any of it while they are alone in the world. With others around and no group yet, there is only one small button.
// A right click is also a weapon's special attack, so it opens the menu only outside a fight, right on a friend, with no enemy near. In every other case it goes to the weapon as always.
import { GROUP, type GroupsNews } from '../../../rules/features/groups';
import { kinOf } from '../../../rules/features/combat';
import { rightOf } from '../../../rules/clicks';
import { allyBars } from '../../ally-bars';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Person } from '../../game';
import { hearGroups, isMate, matesOf } from '../../groups';
import { hurtSign } from '../../others';
import { studio, type Clothes } from '../../view/studio';
import { isReady } from '../../view/wear';
import { side, type StartScreen } from './screen';
import './groups.css';

/** In tiles: with an enemy this near, a right click is always for the weapon. In points of the screen: how near a tap has to be to a friend, and how far the menu stays from the edge. In milliseconds: how long the menu over a friend stays, and how often faces are looked at. */
const CALM = 11, TAP = 38, EDGE = 8, STAYS = 7000, FACES = 400;
/** What heals with its left click. */
const HEALERS: ReadonlySet<string> = new Set(['bloom_staff', 'cloud_staff', 'harvest_sickle']);
const SHOT = { tall: 0.9, middle: 1.02, turn: -0.6, down: 0.3 } as const;

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => { const e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; };
interface Row { element: HTMLElement; face: HTMLCanvasElement; name: HTMLElement; note: HTMLElement; drawn: string; said: string }

export const groups: StartScreen = app => {
  const { game } = app, fight = fightOf(game), mates = matesOf(game), box = make('section'), list = make('div', 'mates'), opener = make('button', 'opens'), panel = make('div', 'manage'), invited = make('div', 'invited'), card = make('div'), rows = new Map<string, Row>();
  box.id = 'group'; box.setAttribute('aria-label', 'Your group'); box.hidden = true; card.id = 'group-card'; card.hidden = true;
  opener.type = 'button'; panel.hidden = true; invited.hidden = true; invited.setAttribute('role', 'status');
  box.append(list, opener, panel, invited);
  side().append(box); document.getElementById('hud')!.append(card);
  const button = (text: string, label: string, go: () => void) => { const b = make('button', '', text); b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => { go(); b.blur(); }); return b; };
  /** Whom the small menu is about, and until when it stays. */
  let about: { id: number; until: number } | null = null, lookedAt = 0, shownAsk = '', half = 0;
  /** Made anew only when what it says changes, so that nothing goes away under a finger. */
  const drawnAs = (root: HTMLElement) => { let had = ''; return (says: string, parts: () => HTMLElement[]) => { if (says === had) return; had = says; root.replaceChildren(...parts()); }; };
  const drawPanel = drawnAs(panel), drawCard = drawnAs(card);

  const others = () => [...game.people.values()].filter(p => p.id !== game.you && !isMate(game, p.id));
  const invite = (id: number) => { app.ask('groups', { invite: id }); about = null; };
  const line = (name: string, ...buttons: HTMLElement[]) => { const row = make('div', 'line'); row.append(make('b', '', name), ...buttons); return row; };

  opener.addEventListener('click', () => { panel.hidden = !panel.hidden; opener.blur(); });
  window.addEventListener('pointerdown', e => {
    const at = e.target as Node;
    if (about && !card.contains(at)) about = null;
    if (!panel.hidden && !box.contains(at)) panel.hidden = true;
  }, true);

  function manage() {
    const me = game.me, mine = mates.members.filter(m => m.id !== game.you), near = others().sort((a, b) => (me ? Math.hypot(a.shown.x - me.shown.x, a.shown.z - me.shown.z) - Math.hypot(b.shown.x - me.shown.x, b.shown.z - me.shown.z) : 0)), full = mates.members.length >= GROUP.most;
    drawPanel(JSON.stringify([mine, near.map(p => p.id).sort(), full]), () => [
      ...(mine.length ? [make('h3', '', 'Your group'), ...mine.map(m => line(m.name, button('Remove', `Take ${m.name} out of your group`, () => app.ask('groups', { remove: m.name }))))] : []),
      ...(full ? [make('p', '', `A group has room for ${GROUP.most}.`)] : near.length ? [make('h3', '', mine.length ? 'Also here' : 'Who is here'), ...near.map(p => line(p.name, button('Invite', `Invite ${p.name} into your group`, () => invite(p.id))))] : []),
      ...(mine.length ? [button('Leave group', 'Leave the group', () => { app.ask('groups', { leave: true }); panel.hidden = true; })] : []),
    ]);
  }

  /** A menu over a friend may come up now, and nothing that the click does otherwise is lost. */
  function isCalm(): boolean {
    if (fight.inCombat || fight.isDown || fight.boss) return false;
    const me = game.position;
    return ![...fight.imps.values()].some(imp => fight.standing(imp) && Math.hypot(imp.x - me.x, imp.z - me.z) < CALM);
  }
  function open(person: Person | undefined): boolean {
    if (!person || person.id === game.you || !isCalm()) return false;
    about = { id: person.id, until: performance.now() + STAYS };
    return true;
  }

  const rowOf = (name: string): Row => {
    const old = rows.get(name); if (old) return old;
    const element = make('div', 'mate'), face = make('canvas'), body = make('div', 'body'), title = make('b', '', name), note = make('small'), tube = make('span', 'tube');
    tube.append(make('u'), make('i')); body.append(title, tube, note); element.append(face, body);
    const row = { element, face, name: title, note, drawn: '', said: '' }; rows.set(name, row); return row;
  };
  function showRows() {
    const mine = mates.members.filter(m => m.id !== game.you), names = new Set(mine.map(m => m.name));
    for (const [name, row] of rows) if (!names.has(name)) { row.element.remove(); rows.delete(name); }
    mine.forEach((m, i) => {
      const row = rowOf(m.name), person = m.id === null ? undefined : game.people.get(m.id), down = !!person && (fight.down.has(person.id) || person.well <= 0), well = down ? 0 : person?.well ?? 0;
      if (list.children[i] !== row.element) list.insertBefore(row.element, list.children[i] ?? null);
      const low = !!person && !down && well < hurtSign.below, meant = !!person && allyBars.meant === person.id, note = !person ? 'Away' : down ? 'Knocked out' : '', says = `${!person} ${down} ${low} ${meant} ${note} ${well.toFixed(3)}`;
      if (says === row.said) return;
      row.said = says; row.note.textContent = note;
      const { classList, style } = row.element;
      classList.toggle('gone', !person); classList.toggle('down', down); classList.toggle('low', low); classList.toggle('meant', meant); style.setProperty('--well', well.toFixed(3));
      row.element.setAttribute('aria-label', `${m.name}, ${note || `${Math.round(well * 100)}% health`}`);
    });
  }
  /** One face at a time and only when somebody looks different, because drawing one takes a moment. Never in a fight, except for somebody who has none yet. */
  function paintFaces() {
    for (const m of mates.members) {
      const row = rows.get(m.name), person = m.id === null ? undefined : game.people.get(m.id);
      if (!row || !person || (fight.inCombat && row.drawn)) continue;
      const wears = (person.wears ?? null) as Clothes, { look, outfit } = person, key = `${look} ${JSON.stringify(outfit)} ${wears} ${devicePixelRatio}`;
      if (row.drawn === key || !row.face.clientWidth || (wears && !isReady(wears))) continue;
      row.drawn = key; studio().portrait({ look, outfit }, wears, row.face, SHOT);
      return;
    }
  }

  function showAsk(now: number) {
    const { asked } = mates, from = asked && now < asked.until ? game.people.get(asked.from) : undefined, says = from ? String(from.id) : '';
    if (says === shownAsk) return;
    shownAsk = says; invited.hidden = !from;
    if (!from) { invited.replaceChildren(); return; }
    const answer = (yes: boolean) => { app.ask('groups', { answer: yes }); mates.asked = null; }, row = make('div', 'row'), text = make('p');
    text.append(make('b', '', from.name), mates.members.length ? ' asks you into another group. You would leave yours.' : ' asks you into a group.');
    row.append(button('Join', `Join the group of ${from.name}`, () => answer(true)), button('No', 'Don’t join', () => answer(false)));
    invited.replaceChildren(text, row);
  }

  return {
    welcome() { mates.members = []; mates.asked = null; about = null; panel.hidden = true; },
    news(news) { hearGroups(game, news as GroupsNews); },
    second() {
      const id = app.pointedAt, person = id === null ? undefined : game.people.get(id), right = rightOf(fight.weapon === 'fists' ? null : fight.weapon);
      // Whoever holds something that heals with this click means to heal a friend who is hurt.
      if (person && person.well < 0.985 && right && right.at !== 'enemies') return false;
      return open(person);
    },
    tap(x, z) {
      const at = app.onScreen({ x, y: 0, z }); let best: Person | undefined, least = TAP;
      for (const person of game.people.values()) {
        if (person.id === game.you) continue;
        const p = app.onScreen({ x: person.shown.x, y: 0.7, z: person.shown.z }), far = Math.hypot(p.x - at.x, p.y - at.y);
        if (far < least) { least = far; best = person; }
      }
      return open(best);
    },
    key(code) {
      if (code !== 'Escape' || (!about && panel.hidden)) return false;
      about = null; panel.hidden = true; return true;
    },
    frame(now) {
      const { weapon } = fight, life = elementsOf(game).edges.get(game.you) === 'life';
      allyBars.heals = life || HEALERS.has(kinOf(weapon)) || HEALERS.has(weapon) || game.worn.pendant === 'life_pendant';
      const { beam } = fight, onto = beam ? beam.to : app.pointedAt;
      allyBars.meant = allyBars.heals && onto !== null && onto !== game.you ? onto : null;

      const inGroup = mates.members.length > 0, alone = game.people.size < 2;
      box.hidden = !game.gear || (!inGroup && alone); box.classList.toggle('heals', allyBars.heals); box.classList.toggle('none', !inGroup);
      if (box.hidden) { about = null; card.hidden = true; return; }
      const word = inGroup ? '+' : 'Form a group'; if (opener.textContent !== word) { opener.textContent = word; opener.setAttribute('aria-label', inGroup ? 'Change your group' : word); }
      opener.setAttribute('aria-expanded', String(!panel.hidden));
      showRows(); showAsk(now); if (!panel.hidden) manage();
      if (now - lookedAt > FACES) { lookedAt = now; paintFaces(); }

      const person = about && game.people.get(about.id);
      if (!person || now > about!.until || !isCalm()) { about = null; card.hidden = true; app.pin(card, null); return; }
      const mate = isMate(game, person.id), full = mates.members.length >= GROUP.most;
      const shownCard = `${person.id} ${person.name} ${mate} ${full}`;
      drawCard(shownCard, () => [make('b', '', person.name), mate ? button('Remove from group', `Take ${person.name} out of your group`, () => { app.ask('groups', { remove: person.name }); about = null; }) : full ? make('small', '', 'Your group is full') : button('Invite to group', `Invite ${person.name} into your group`, () => invite(person.id))]);
      const over = { x: person.shown.x, y: 1.75, z: person.shown.z }, { x } = app.onScreen(over);
      card.hidden = false; app.pin(card, over);
      // A friend at the edge of a phone: the menu stays on the screen.
      if (card.dataset.for !== shownCard) { card.dataset.for = shownCard; half = card.offsetWidth / 2 + EDGE; }
      card.style.marginLeft = `${Math.round(Math.max(half, Math.min(innerWidth - half, x)) - x)}px`;
    },
  };
};
