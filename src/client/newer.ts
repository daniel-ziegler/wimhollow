// After an update the world runs newer rules than a page that is still open, for the seconds until the page loads the new version. It leaves out what it doesn't know yet, as older code does with a save.
import { isItemId, isRecipeId, type Items } from '../rules/items';
import type { ServerMessage } from '../rules/protocol';
import { isThingKind } from '../rules/things';

const known = (bag: Items): Items => Object.fromEntries(Object.entries(bag).filter(([item]) => isItemId(item)));

/** The message without things, items and recipes that this page doesn't know, or null if nothing is left of it. */
export function understood(m: ServerMessage): ServerMessage | null {
  switch (m.t) {
    case 'welcome': return m.adventure ? { ...m, adventure: { ...m.adventure, things: m.adventure.things.filter(t => isThingKind(t.kind)), bag: known(m.adventure.bag), recipes: m.adventure.recipes.filter(isRecipeId) } } : m;
    case 'thing': return isThingKind(m.thing.kind) ? m : null;
    case 'bag': return { ...m, bag: known(m.bag) };
    case 'learned': return isRecipeId(m.recipe) ? m : null;
    default: return m;
  }
}
