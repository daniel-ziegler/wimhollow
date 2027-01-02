// The playground for gathering and crafting (?test=craft): any tool, material and recipe with one click, and nothing takes long. What stands there comes from rules/features/yard-try.ts.
// "Copy this setup" makes a link that opens the same again. For a new kind of thing to try, such as cooking, add a section at the end.
import { RARITIES } from '../../../rules/chopping';
import { RARITY_WORDS } from '../../../rules/rare';
import { CRAFT_IDS, CRAFTS, FROM, levelAt, type Craft } from '../../../rules/professions';
import { learned } from '../../skills';
import { DISH_IDS, DISHES, FINE_SALAD, versionOf } from '../../../rules/dishes';
import { SPICE_IDS } from '../../../rules/spices';
import { MADE } from '../../../rules/station';
import { SPEEDS, type YardAsk } from '../../../rules/features/yard-try';
import { hasTool } from '../../../rules/features/crafting';
import { isLoose, isRecipeId, itemInfo, wearOf, itemsOf, ITEMS, listItems, recipesOf, RECIPES, TOOLS, WEAR, WEAR_SLOTS, type ItemId, type Items, type RecipeId } from '../../../rules/items';
import { isPatch } from '../../../rules/patchwork';
import { REST, query, TEST } from '../../address';
import { FRESH_CRAFT, onTryCraft, type FreshCraft, type Stage } from '../../fresh-craft';
import { FROM_MANTIS } from '../../../rules/teaches';
import { gardenSounds } from '../../garden-sounds';
import { pullsOf } from '../../pulls';
import { TIGHT } from '../../../rules/mining';
import { newPocket } from '../../new-pocket';
import { askAbout, onAnswered } from '../answered';
import { findTry } from '../find-rank';
import { toolRow } from '../tool-row';
import { picture } from '../pictures';
import { inOrder, stageOf } from '../recipe-order';
import { describeSetup } from '../setup';
import { clearView, foot, hideSection, section, unfold, unfoldNamed } from '../sides';
import { craftKnobs } from './craft-knobs';
import { feelKnobs, movedKnobs, movedText, movedWords, readMoved } from './feel-knobs';
import { handOver } from './hand-over';
import { slowButtons } from './slow';
import { afterFreeze, button, inside, marking, pick as pictured, row } from './try-parts';
import type { App } from './screen';
import './feel-try.css';
import './craft-try.css';

const STAGES: Record<Stage, string> = { 0: 'The start', 1: 'First tools', 2: 'First bosses', 3: 'All' };
const FINDS: Record<string, string> = { '': 'As usual', ...RARITY_WORDS };
/** How many of a material one click gives. */
const SOME = 5;
const GARDEN_SOUNDS = 'Garden sounds';

const textOf = (bag: Items) => listItems(bag).map(([item, n]) => (n > 1 ? `${item}*${n}` : item)).join(',');
const readBag = (text: string): Items => Object.fromEntries(text.split(',').filter(Boolean).map(part => { const [item, n] = part.split('*'); return [item, Number(n) || 1]; }));
const isStage = (n: number): n is Stage => Object.hasOwn(STAGES, n);

export function craftPage(app: App) {
  const { game } = app, asks = (yard: YardAsk) => app.ask('testing', { yard });
  let about: FreshCraft | null = FRESH_CRAFT.find(f => f.id === query.get('about')) ?? null;
  const askedStage = query.has('stage') ? Number(query.get('stage')) : about?.stage ?? 3, askedRecipe = query.get('recipe') ?? about?.recipe, askedSpeed = Number(query.get('speed')), askedFind = query.get('find') ?? '';
  let stage: Stage = isStage(askedStage) ? askedStage : 3, chosen: RecipeId | null = isRecipeId(askedRecipe) ? askedRecipe : null;
  let speed: number = SPEEDS.find(s => s === askedSpeed) ?? 1, find = Object.hasOwn(FINDS, askedFind) ? askedFind : '', started = false;
  craftKnobs(); const { froze, back, says: frozeSays } = afterFreeze(['tune']); if (!froze) readMoved(query.get('tune'));
  document.body.classList.add('trying-feel');

  const { marks, mark, pressed, more } = marking();
  /** With how many are in the bag. */
  const pick = (item: ItemId, act: () => void) => {
    const b = pictured(item, act), has = document.createElement('b'); has.className = 'has'; b.append(has);
    marks.push(() => { const n = game.bag[item] ?? 0; has.textContent = n && isLoose(item) ? `${n}` : ''; });
    return b;
  };
  /** Below the tooltip of something that people make: what goes into it. */
  const takes = (b: HTMLElement, what: Items, from = 'Takes') => { b.dataset.note = `${from}: ${listItems(what).map(([item, n]) => `${n} ${ITEMS[item].name}`).join(', ')}`; return b; };
  /** The group that an entry is about: what its line names, or else the recipe it is about. */
  const opens = (f: FreshCraft) => { if (!unfoldNamed(f.line) && f.recipe) unfold('recipes'); };
  const give = (item: ItemId, n: number) => { asks({ give: { [item]: n } }); };

  // ---- a level-up at a shrine ----
  const shrine = (level: number) => { newPocket.mark(false); if (level === 1) for (const id of FROM_MANTIS.recipes) game.recipes.delete(id); asks({ shrine: level }); mark(); };
  const shrineFor = (f: FreshCraft) => { if (f.levels) shrine(1); for (const craft of CRAFT_IDS) if (f.at?.[craft]) asks({ craft, level: f.at[craft]! }); if (f.ready) asks({ ready: f.ready }); if (f.book) asks({ book: true }); asks({ pulls: true }); setTimeout(mark, 200); };

  // ---- what is new, which the line at the top offers (ui/newer.ts) ----
  onTryCraft(f => {
    gardenSounds.on = !!f.sounds;
    about = f; chosen = isRecipeId(f.recipe) ? f.recipe : null;
    asks({ empty: true }); asks({ give: readBag(f.bag) }); know(f.stage ?? 3); shrineFor(f); app.say(f.line); clearView(); mark(); opens(f);
  });
  marks.push(() => askAbout(about && { id: about.id, says: about.name })); onAnswered(mark);

  // ---- recipes ----
  const every = inOrder(recipesOf(game.gear)), upTo = (s: Stage) => every.filter(id => stageOf(id) <= s);
  const know = (to: Stage) => {
    stage = to;
    const ids = upTo(to);
    // The page forgets them itself, and hears of those that stay as if they were new.
    game.recipes.clear(); asks({ knows: ids });
    if (chosen && !ids.includes(chosen)) chosen = null;
    mark();
  };
  const missing = (id: RecipeId): Items => ({ ...(!hasTool(game.bag, id) && { axe_stone: 1 }), ...Object.fromEntries(listItems(RECIPES[id].needs).map(([item, n]) => [item, n - (game.bag[item] ?? 0)] as const).filter(([, n]) => n > 0)) });
  const stages = row('You know the recipes of', ...([0, 1, 2, 3] as const).map(s => pressed(button(STAGES[s], () => know(s)), () => stage === s)));
  const pockets = row('Click one to get what it takes', ...every.map(id => {
    const { makes } = RECIPES[id], b = pictured(makes, () => { chosen = id; asks({ give: missing(id) }); mark(); }, `What ${ITEMS[makes].name} takes`);
    marks.push(() => { takes(b, RECIPES[id].needs); b.hidden = stageOf(id) > stage; });
    return pressed(b, () => chosen === id);
  }));
  const needs = document.createElement('div'), lots = button('Five times as much', () => { if (chosen) asks({ give: Object.fromEntries(listItems(RECIPES[chosen].needs).map(([item, n]) => [item, n * 5])) }); });
  needs.className = 'needs';
  marks.push(() => {
    needs.parentElement!.hidden = !chosen;
    if (!chosen) return;
    needs.innerHTML = `<strong>${ITEMS[RECIPES[chosen].makes].name}</strong><ul>${listItems(RECIPES[chosen].needs).map(([item, n]) => `<li>${picture(item, false, true)}<span>${ITEMS[item].name}</span><b>${game.bag[item] ?? 0} / ${n}</b></li>`).join('')}${toolRow(chosen, game.bag, '')}</ul>`;
  });

  // ---- tools, materials and equipment ----
  const tool = (item: ItemId) => pressed(pick(item, () => asks({ tool: item })), () => (game.bag[item] ?? 0) > 0);
  const tools = inside(row('Axe', ...TOOLS.axe.map(tool)).part, row('Pickaxe', ...TOOLS.pick.map(tool)).part, row('Pail and wand', ...[...TOOLS.pail, ...TOOLS.wand].map(tool)).part);
  const all = itemsOf(game.gear), used = new Set(every.flatMap(id => listItems(RECIPES[id].needs).map(([item]) => item)));
  const loose = (title: string, some: readonly ItemId[], n = SOME) => row(title, ...some.map(item => pick(item, () => give(item, n)))).part;
  const ready: readonly ItemId[] = [...DISH_IDS, FINE_SALAD], things = all.filter(id => isLoose(id) && versionOf(id) === 'plain' && !isPatch(id) && !ready.includes(id));
  const empty = button('Empty the bag', () => asks({ empty: true }));
  const materials = inside(
    inside(empty),
    loose(`Materials, ${SOME} for each click`, things.filter(id => itemInfo(id).group === 'materials')), loose('Plants and seeds', things.filter(id => itemInfo(id).group === 'plants')), loose('Gems', things.filter(id => itemInfo(id).group === 'gems')),
    loose('From bosses', all.filter(id => used.has(id) && itemInfo(id).group === 'tools' && !isRecipeId(id)), 1), loose('To place', all.filter(id => itemInfo(id).use && itemInfo(id).group === 'tools'), 1));
  const equipment = inside(...WEAR_SLOTS.map(slot => [slot, all.filter(id => wearOf(id) === slot)] as const).filter(([, some]) => some.length).map(([slot, some]) => loose(WEAR[slot], some, 1)), more('Patches', loose('', all.filter(isPatch), 1)));

  // ---- the levels of the professions ----
  const levelsOf = (craft: Craft) => row(`Your ${CRAFTS[craft].name} level`, ...FROM[craft].map((_, i) => pressed(button(`${i + 1}`, () => { asks({ craft, level: i + 1 }); setTimeout(mark, 200); }), () => levelAt(craft, learned[craft]) === i + 1))).part;

  // ---- cooking ----
  const cooking = inside(
    row('Click a dish to get what goes in', ...DISH_IDS.map(id => {
      const needs: Items = {}, where = `Made ${MADE[DISHES[id].how]}`;
      for (const one of DISHES[id].mix) needs[one] = (needs[one] ?? 0) + 1;
      const b = pictured(id, () => { asks({ give: needs }); app.say(`${b.dataset.note}.`); }, `What goes into ${ITEMS[id].name}`);
      takes(b, needs, where);
      return b;
    })).part,
    loose(`Ingredients and spices, ${SOME} for each click`, SPICE_IDS), loose('Ready to eat', ready, 1),
    row('Recipe book', button('Show every dish', () => asks({ dishes: 'all' })), button('All but one', () => asks({ dishes: 'almost' })), button('Empty it', () => asks({ dishes: 'none' }))).part,
    levelsOf('cooking'),
    row('What a dish does in a fight', button('Call an enemy', () => asks({ foe: true }))).part);

  // ---- the place ----
  const place = inside(
    row('', button('Everything grows back now', () => asks({ back: true })), button('Start the place over', () => asks({ again: true }))).part,
    ...CRAFT_IDS.filter(craft => craft !== 'cooking').map(levelsOf),
    row('Wild plants', ...([[true, 'Pull them out'], [false, 'Take them at once, as before']] as const).map(([on, name]) => pressed(button(name, () => { asks({ pulls: on }); setTimeout(mark, 200); }), () => pullsOf(game).on === on))).part,
    row('How fast things grow', ...SPEEDS.map(s => pressed(button(s === 1 ? 'As usual' : `${s} times`, () => { speed = s; asks({ speed }); mark(); }), () => speed === s))).part,
    row('What falls out of trees and rocks', ...['', ...RARITIES].map(r => pressed(button(FINDS[r]!, () => { find = r; asks({ find: find || null }); mark(); }), () => find === r))).part,
    row('Special finds', button('Show all four', () => findTry.showAll())).part,
    row('Level up at a shrine', button('Your first level', () => shrine(1)), button('A later level', () => shrine(4))).part,
    row('Slow motion', slowButtons()).part);

  /** The link that opens all of this again. It also stands in the address, so that nothing is lost when the page changes to a newer version, and a note with N has it too. */
  const linkOf = () => { const moved = movedText(); return `/?test=craft&bag=${textOf(game.bag)}${stage === (about?.stage ?? 3) ? '' : `&stage=${stage}`}${speed === 1 ? '' : `&speed=${speed}`}${find && `&find=${find}`}${chosen === (about?.recipe ?? null) ? '' : `&recipe=${chosen ?? '-'}`}${about ? `&about=${about.id}` : ''}${moved ? `&tune=${encodeURIComponent(moved)}` : ''}`; };
  describeSetup(() => ({ link: linkOf(), entry: about?.id ?? null, recipes: STAGES[stage], recipe: chosen, bag: textOf(game.bag), speed, finds: FINDS[find], sliders: movedText() || 'as in the game' }));
  let later = 0, told: (() => void) | null = null;
  const remember = () => { told?.(); clearTimeout(later); later = window.setTimeout(() => { if (started && REST === null) history.replaceState(null, '', linkOf()); }, 300); };
  const knobs = feelKnobs(remember), best = (kind: 'axe' | 'pick') => [...TOOLS[kind]].reverse().find(item => game.bag[item]) ?? TOOLS[kind][0];
  marks.push(() => { knobs.wears([best('axe'), best('pick')]); remember(); });
  const sends = handOver({ linkOf, moved: movedKnobs, words: movedWords, changed: () => remember() });

  section({ id: 'sounds', name: GARDEN_SOUNDS, side: 'left', element: inside(row('Harvesting, sowing and watering', ...([[true, 'Sound on'], [false, 'Sound off, as in the game']] as const).map(([on, name]) => pressed(button(name, () => { gardenSounds.on = on; mark(); }), () => gardenSounds.on === on))).part) });
  // Mining as it was and as it is. The page runs the rules too, so both change at once.
  section({ id: 'mining', name: 'Mining', side: 'left', element: inside(row('How close a blow has to be', ...([[false, 'Easier, as it is now'], [true, 'As before']] as const).map(([on, name]) => pressed(button(name, () => { TIGHT.on = on; mark(); }), () => TIGHT.on === on))).part, inside(button('Rocks grow back now', () => asks({ back: true })))) });
  const quiet = () => { hideSection('sounds', !about?.sounds); const mines = about?.id === 'easier-mining'; hideSection('mining', !mines); if (!mines) TIGHT.on = false; };
  marks.push(quiet); gardenSounds.on = !!about?.sounds;
  section({ id: 'place', name: 'Time and finds', side: 'left', element: place });
  section({ id: 'sliders', name: 'Sliders', side: 'left', element: inside(...back, knobs.element) });
  foot(sends.element); told = sends.again;
  section({ id: 'recipes', name: 'Recipes', side: 'right', element: inside(stages.part, pockets.part, inside(needs, lots)) });
  section({ id: 'cooking', name: 'Cooking', side: 'right', element: cooking });
  section({ id: 'tools', name: 'Tools', side: 'right', element: tools });
  section({ id: 'materials', name: 'Materials', side: 'right', element: materials });
  section({ id: 'equipment', name: 'Equipment', side: 'right', element: equipment });
  if (about && TEST === about.id) opens(about);
  mark();

  return {
    welcome() {
      if (started) return;
      setTimeout(() => {
        started = true;
        if (stage !== 3) know(stage);
        // A test link fills the bag before anyone arrives. A page made with `npm run try` does it here.
        if (__TRY__ && about) asks({ give: readBag(about.bag) });
        if (about) shrineFor(about);
        if (speed !== 1) asks({ speed });
        if (find) asks({ find });
        if (about?.id === 'finds') setTimeout(() => findTry.showAll(), 600);
        if (froze) app.say(frozeSays); else if (about) app.say(about.line);
        mark();
      }, 300);
    },
    changed: mark,
    frame() { document.body.classList.toggle('in-bag', !!document.querySelector('#bag:not([hidden]), #bench:not([hidden]), #wares:not([hidden])')); },
  };
}
