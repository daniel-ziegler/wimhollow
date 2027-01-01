// The wheel for choosing a seed is in seed-wheel.ts, and the menu for trinkets in trinkets.ts. The pail: E fills it at the water and waters a planter. And a sign over a plant that still grows, with how long it takes.
import { USE_REACH } from '../../../rules/config';
import { bedOf, cropInfo, cropOf, isRipe, isNightly, isWet, bestSickle, PAILS, pailOf, RAIN_CHAIN, ripeAt, soilOf, WATER, type PailId } from '../../../rules/crops';
import { byWater, isChoose, isReap, isSharp, isThirsty, type FarmingNews } from '../../../rules/features/farming';
import { rainAt } from '../../../rules/rain';
import { ITEMS } from '../../../rules/items';
import type { Thing } from '../../../rules/things';
import { moreWater } from '../../skills';
import { gathers } from '../../errand';
import { fightOf } from '../../fight';
import { placing } from '../../placing';
import { SCOOP } from '../../view/features/farming';
import { moment } from '../../view/sky';
import { daysLeft } from '../days';
import { NOW_LOOKS } from '../pictures';
import { NOW } from '../tip';
import type { Offer, StartScreen } from './screen';
import { filling } from './fill';
import { MOON, seedWheel } from './seed-wheel';
import { trinketMenu } from './trinkets';
import './farming.css';

/** How close you are for the sign, how near an angry enemy hides it all, and how high things float over a planter. */
const SIGN = 1.7, BESIDE = 2.6, ANGRY = 5, OVER = 0.95, SIGN_OVER = 1.75, CHAIN_SIGN = 3.1, CHAIN_OVER = 3.05;
/** A drop for each day that a plant was watered: the more there are, the faster it grows. They are pale while its soil is dry, because then they don't help. */
const streak = (days: number, wet: boolean) => (days ? `<b class="streak ${wet ? '' : 'dry'}" role="img" aria-label="Watered on ${days} of ${WATER.most} days${wet ? '' : ', dry now'}">${Array.from({ length: WATER.most }, (_, i) => `<svg viewBox="0 0 10 13" ${i < days ? 'class="on"' : ''}><path d="M5 0C6 3 10 5.5 10 8.5A5 4.5 0 0 1 0 8.5C0 5.5 4 3 5 0Z"/></svg>`).join('')}</b>` : '');

/** How much water is left in the pail, in words. */
const left = (water: number, pours: number) => (water ? `${water} of ${pours} waterings left` : 'Empty. Fill it at any water.');

export const farming: StartScreen = app => {
  // First what notices a press, because the wheel keeps every key to itself.
  const { game } = app, fight = fightOf(game), fill = filling(app, () => busy()), wheel = seedWheel(app, fill.about), sign = document.createElement('div');
  sign.id = 'crop-sign'; sign.hidden = true;
  document.getElementById('hud')!.prepend(sign);
  const chainSign = document.createElement('div');
  chainSign.id = 'chain-sign'; chainSign.hidden = true;
  sign.before(chainSign);
  /** water: as the rules say. fills: until when a scoop with the pail takes. */
  let water = 0, fills = 0;
  // The pail as you see it: it fills when the scoop comes out of the water.
  const seen = () => game.people.get(game.you)?.water ?? 0;
  if (game.gear) {
    // A sharper sickle has another blade.
    NOW_LOOKS.harvest_sickle = () => { const best = bestSickle(game.bag); return { file: best === 'whet_silver' ? 'harvest_sickle-silver' : best === 'whet_amber' ? 'harvest_sickle-amber' : 'harvest_sickle', over: '' }; };
    // The water is in the best pail. An older one beside it is empty.
    const inIt = (id: PailId) => (pailOf(game.bag) === id ? seen() : 0);
    for (const id of Object.keys(PAILS) as PailId[]) {
      NOW_LOOKS[id] = () => { const has = inIt(id), pours = PAILS[id] + moreWater(); return { file: has ? `${id}-full` : id, over: `<div class="pours ${pours > 5 ? 'many' : ''}" role="img" aria-label="${left(has, pours)}">${`<i class="on"></i>`.repeat(has)}${'<i></i>'.repeat(Math.max(0, pours - has))}</div>` }; };
      NOW.push(item => (item === id ? `<p class="water">${left(inIt(id), PAILS[id] + moreWater())}</p>` : null));
    }
  }
  function busy() { const { x, z } = game.position; return fight.isDown || fight.nearest(x, z, ANGRY, true) !== null; }
  const far = (t: { x: number; z: number }) => Math.hypot(t.x - game.position.x, t.z - game.position.z);
  function nearest(reach: number, fits: (planter: Thing) => boolean): Thing | null {
    let best: Thing | null = null;
    for (const thing of game.land.ofKind('planter')) { const f = far(thing); if (f < reach && fits(thing) && game.land.reaches(game.position, thing)) { best = thing; reach = f; } }
    return best;
  }
  const menu = trinketMenu(app, () => wheel.isOpen || busy() || placing.ghost !== null);
  /** Beside a rain chain: a drop for each morning that it still waters. */
  function showChain() {
    let chain: Thing | null = null, reach = CHAIN_SIGN;
    if (!busy() && !wheel.isOpen && !menu.isOpen) for (const t of game.land.ofKind('rain_chain')) { const f = far(t); if (f < reach) { chain = t; reach = f; } }
    app.pin(chainSign, chain && { x: chain.x, y: CHAIN_OVER, z: chain.z });
    if (!chain) return;
    const has = Number(chain.state.water), text = `<b role="img" aria-label="${has} of ${RAIN_CHAIN.mornings}">${Array.from({ length: RAIN_CHAIN.mornings }, (_, i) => `<i class="${i < has ? 'on' : ''}"></i>`).join('')}</b><span>${rainAt(moment()) > 0.5 ? 'Filling with rain' : has ? `Waters ${has === 1 ? 'one more morning' : `${has} more mornings`}` : 'Waiting for rain'}</span>`;
    if (chainSign.dataset.text !== text) { chainSign.dataset.text = text; chainSign.innerHTML = text; }
  }
  function offer(): Offer | null {
    const holds = fill.offer();
    if (holds) return holds;
    const pail = pailOf(game.bag);
    if (!game.gear || !pail || busy() || app.aimed || performance.now() < fills) return null;
    const now = Date.now();
    const dry = water > 0 ? nearest(USE_REACH, p => cropOf(p) !== null && !isRipe(p) && isThirsty(bedOf(game.land.ofKind('planter'), p), now)) : null;
    if (dry) return { word: `Water (${water} left)`, name: 'Planter', far: far(dry), at: { x: dry.x, y: OVER, z: dry.z }, thing: dry.id, use: () => app.ask('farming', { pour: dry.id }) };
    if (water < PAILS[pail] + moreWater() && byWater(game.land, game.position)) return { word: 'Fill pail', name: 'Water', far: USE_REACH, at: { x: game.drawnAt.x, y: 1.5, z: game.drawnAt.z }, use: () => app.ask('farming', { fill: true }) };
    return null;
  }
  return {
    news(news) { if (isChoose(news)) { wheel.open(news.choose); return; } if (isReap(news) || isSharp(news)) return; const { who, water: now, fills: scoops } = news as FarmingNews; if (who !== game.you) return; water = now; if (scoops) fills = performance.now() + SCOOP; },
    offer,
    welcome() { wheel.forget(); menu.shut(); fill.stop(); },
    changed() { fill.changed(); wheel.changed(); menu.changed(); },
    key(code) { if (code !== 'Escape' || !menu.isOpen) return false; menu.shut(); return true; },
    still: () => wheel.isOpen,
    frame() {
      if (!game.gear) return;
      fill.frame(performance.now());
      wheel.frame();
      menu.frame();
      showChain();
      const plant = fill.fills || wheel.isOpen || menu.isOpen || busy() ? null : nearest(SIGN, p => cropOf(p) !== null && !isRipe(p));
      // The button of a workbench or anything else close beside it would lie half over this sign.
      const { using } = app, on = using && ('at' in using ? { id: using.thing, ...using.at } : using), covered = plant && on && on.id !== plant.id && !(using && 'kind' in using && gathers(using)) && Math.hypot(on.x - plant.x, on.z - plant.z) < BESIDE;
      app.pin(sign, plant && !covered ? { x: plant.x, y: SIGN_OVER, z: plant.z } : null);
      if (!plant || covered) return;
      const now = Date.now(), text = `${streak(Math.min(WATER.most, Number(plant.state.days)), isWet(plant, now))}<span>${ITEMS[cropInfo(cropOf(plant)!).fruit].name}: ${daysLeft(ripeAt(plant) - now)}</span>${isNightly(soilOf(plant)) ? `<span class="dark">${MOON}At night or shaded</span>` : ''}${fill.hint(plant)}`;
      if (sign.dataset.text !== text) { sign.dataset.text = text; sign.innerHTML = text; }
    },
  };
};
