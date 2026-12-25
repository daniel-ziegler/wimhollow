// The browser's side of the prototype's features: passes news to each feature's own files, and holds the Use button.
// Features live in view/features/ (drawing) and ui/features/ (screens). This file only connects them.
import { USE_REACH } from '../rules/config';
import type { FeatureName } from '../rules/features';
import { ITEMS, itemInfo, type ItemId } from '../rules/items';
import type { ClientMessage, ServerMessage } from '../rules/protocol';
import { useWord, type Thing } from '../rules/things';
import type { Game } from './game';
import { FEATURE_SCREENS } from './ui/features';
import type { App, Screen } from './ui/features/screen';
import { UseButton } from './ui/use';
import { FEATURE_VIEWS } from './view/features';
import type { Scene } from './view/features/scene';
import type { Look, View } from './view/view';

interface Links { send(message: ClientMessage): void; say(text: string): void; dropTool(): void }

export class Adventuring implements App {
  private readonly screens: [FeatureName | 'bag', Screen][] = [];
  private readonly scenes: [FeatureName, Scene][] = [];
  private readonly button = new UseButton(() => this.use());
  private target: Thing | null = null;
  /** An item from the bag that the next tap on the ground uses. */
  aimed: ItemId | null = null;

  constructor(readonly game: Game, private readonly view: View, private readonly links: Links) {
    for (const [name, { live }] of Object.entries(FEATURE_VIEWS)) {
      const scene = live?.(game);
      if (!scene) continue;
      this.scenes.push([name as FeatureName, scene]);
      view.things.group.add(scene.group);
    }
    for (const [name, start] of Object.entries(FEATURE_SCREENS)) {
      const screen = start?.(this);
      if (screen) this.screens.push([name as FeatureName | 'bag', screen]);
    }
  }

  // ---- what screens may do ----
  ask(feature: FeatureName, ask: Record<string, unknown>) { this.links.send({ t: 'ask', feature, ask }); }
  say(text: string) { this.links.say(text); }
  ground(clientX: number, clientY: number) { return this.view.ground(clientX, clientY); }
  look(at: Look | null) { this.view.look = at; }
  dropTool() { this.links.dropTool(); }
  aim(item: ItemId | null) {
    if (item && !itemInfo(item).use) return;
    this.aimed = item;
    if (item) { this.links.dropTool(); this.say(`Tap the ground nearby: ${itemInfo(item).use} ${ITEMS[item].name}`); }
    this.changed();
  }

  // ---- called by main.ts ----
  receive(message: ServerMessage) {
    switch (message.t) {
      case 'welcome':
        this.view.things.stale = true;
        for (const [, part] of [...this.scenes, ...this.screens]) part.welcome?.();
        this.changed();
        break;
      case 'thing': case 'thingGone': this.view.things.stale = true; this.changed(); break;
      case 'bag': case 'learned': this.changed(); break;
      case 'news':
        for (const [name, part] of [...this.scenes, ...this.screens]) if (name === message.feature) part.news?.(message.news);
        break;
    }
  }
  private changed() {
    if (this.aimed && !this.game.bag[this.aimed]) this.aimed = null;
    for (const [, screen] of this.screens) screen.changed?.();
  }

  frame(now: number, elapsed: number, online: boolean) {
    this.target = online ? this.nearest(this.game.position, USE_REACH) : null;
    this.button.show(this.target);
    this.view.things.point(this.target);
    for (const [, part] of [...this.scenes, ...this.screens]) part.frame?.(now, elapsed);
  }
  /** The closest thing that can be used right now. */
  private nearest(from: { x: number; z: number }, reach: number): Thing | null {
    let best: Thing | null = null;
    for (const thing of this.game.land.things.values()) {
      const far = Math.hypot(thing.x - from.x, thing.z - from.z);
      if (far < reach && useWord(thing)) { best = thing; reach = far; }
    }
    return best;
  }
  private use() { if (this.target) this.links.send({ t: 'use', id: this.target.id }); }

  /** Returns true if a key did something here. */
  key(code: string): boolean {
    if (code === 'KeyE') { this.use(); return true; }
    if (code === 'Escape' && this.aimed) { this.aim(null); return true; }
    return this.screens.some(([, screen]) => screen.key?.(code) ?? false);
  }
  /** A tap on the ground with no tool in hand. Returns true if it did something here, and false to walk there. */
  tap(x: number, z: number): boolean {
    if (this.aimed) { this.links.send({ t: 'useItem', item: this.aimed, x, z }); return true; }
    if (this.screens.some(([, screen]) => screen.tap?.(x, z) ?? false)) return true;
    // A tap on the top of something points at the ground behind it, so look a little nearer to the camera too.
    const { down } = this.view.axes, thing = this.nearest({ x, z }, 0.7) ?? this.nearest({ x: x + down.x * 0.8, z: z + down.z * 0.8 }, 0.7), from = this.game.position;
    if (!thing || Math.hypot(thing.x - from.x, thing.z - from.z) > USE_REACH) return false;
    this.links.send({ t: 'use', id: thing.id });
    return true;
  }
}
