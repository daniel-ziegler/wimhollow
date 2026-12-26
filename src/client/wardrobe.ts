// Which outfits you have and which one you wear. A mockup: only this page knows it, and the health goes through the test tools.
import type { App } from './ui/features/screen';
import type { Clothes } from './view/studio';
import { WEAR, type WearId } from './view/wear';

export const wardrobe = {
  owned: [] as WearId[],
  worn: null as Clothes,
  /** Puts an outfit on, or your own clothes with null. */
  wear(app: App, next: Clothes) {
    if (next === this.worn) return;
    const hearts = (id: Clothes) => (id ? WEAR[id].health / 20 : 0), more = hearts(next) - hearts(this.worn);
    this.worn = next;
    if (more) app.ask('testing', { grow: more });
  },
  reset(app: App) { this.wear(app, null); this.owned = []; },
};
