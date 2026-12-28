// The page for the order of the patches (/?test=patches) shows the game's own patches. These fail if the two could ever differ, or if somebody's own order got lost when the game changes.
import { readdirSync, readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { isPatch } from '../src/rules/patchwork';
import { ITEMS, type ItemId } from '../src/rules/items';
import { PATCHES, planText, readPlan, readRenewed, suggestion, type Plan } from '../src/rules/patch-plan';

const all = (plan: Plan) => [...plan.steps.flatMap(s => s.patches), ...plan.aside].sort(), stepOf = (plan: Plan, patch: ItemId) => plan.steps.find(s => s.patches.includes(patch))?.id;

it('the page has every patch of the game, each once and in a step, and nothing else', () => {
  const patches = (Object.keys(ITEMS) as ItemId[]).filter(isPatch).sort();
  expect(all(suggestion())).toEqual(patches);
  expect(suggestion().aside).toEqual([]);
});

it('nothing puts another version of a patch in the place of the game’s own, which only that page would show', () => {
  // A test page once did, and every other page went on with the old patch.
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.ts'));
  for (const file of files) expect(/\(PIECES as (?!readonly)|\bPIECES(\.\w+|\[[^\]]+\])!? = |Object\.assign\(PIECES/.test(readFileSync(`src/${file}`, 'utf8')), file).toBe(false);
  // The page for the order never writes a patch's name itself, and takes the whole tooltip of the game.
  const page = readFileSync('src/client/ui/patch-plan.ts', 'utf8') + readFileSync('src/client/ui/patch-kept.ts', 'utf8');
  for (const patch of PATCHES) expect(page.includes(ITEMS[patch].name), patch).toBe(false);
  expect(page).toContain('tipText(patch)'); expect(page).toContain('data-tip="${item}"');
  expect(readFileSync('src/client/ui/tip.css', 'utf8')).not.toMatch(/#hud(?!, #patch-plan)/);
});

it('an order that somebody made keeps what they moved when the game gets, loses or moves patches', () => {
  const then = suggestion(), text = (change: (plan: Plan) => void, plan = suggestion()) => { change(plan); return planText(plan); };
  // What the page suggested before two patches came and two others moved.
  const older = (plan: Plan) => {
    for (const s of plan.steps) s.patches = s.patches.filter(p => !['hourglass', 'cuckoo_clock', 'shadow_patch', 'radiance_patch'].includes(p));
    plan.steps.find(s => s.id === 'benders')!.patches.push('shadow_patch', 'radiance_patch');
  };
  const mine = (plan: Plan) => {
    older(plan);
    const chains = plan.steps.find(s => s.id === 'chains')!; chains.patches = chains.patches.filter(p => p !== 'domino');
    plan.steps[1]!.patches.push('domino'); plan.steps[1]!.trigger = 'shrine';
    plan.steps.push(...plan.steps.splice(3, 1));
  };
  for (const base of [undefined, text(older)]) {
    expect(planText(readRenewed(text(older), base)!.plan)).toBe(planText(then));
    const { plan, joined, touched } = readRenewed(text(mine), base)!;
    expect(all(plan)).toEqual(all(then)); expect(joined).toEqual(['hourglass', 'cuckoo_clock']);
    expect(stepOf(plan, 'domino')).toBe('tricks'); expect(plan.steps[1]!.trigger).toBe('shrine'); expect(plan.steps.at(-1)!.id).toBe('price');
    expect(stepOf(plan, 'hourglass')).toBe('energy'); expect(stepOf(plan, 'shadow_patch')).toBe('elements');
    expect([...touched].sort()).toEqual(['benders', 'elements', 'energy']);
  }
  // One that the game no longer has, and one that lies where its owner put it.
  const gone = readPlan(planText(then).replace('ladybird', 'helping_hand.ladybird'))!;
  expect(planText(gone)).toBe(planText(then));
  const kept = text(plan => { const e = plan.steps.find(s => s.id === 'elements')!; e.patches = e.patches.filter(p => p !== 'shadow_patch'); plan.steps.find(s => s.id === 'chains')!.patches.push('shadow_patch'); });
  expect(planText(readRenewed(kept, planText(then))!.plan)).toBe(kept);
});
