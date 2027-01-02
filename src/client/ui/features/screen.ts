import type { Object3D } from 'three';
import type { FeatureName } from '../../../rules/features';
import type { ItemId } from '../../../rules/items';
import type { Move } from '../../../rules/land';
import type { Scenery } from '../../../rules/map';
import type { Thing } from '../../../rules/things';
import type { Game } from '../../game';
import type { Look, Pin } from '../../view/view';
import { startsInDev } from '../dev-mode';
import type { ToBench, WayToBench } from '../../to-bench';
import type { Use } from '../use';
import type { Still } from '../walks';

/** What a feature's screens can see and do. */
export interface App {
  /** What this browser knows: game.bag, game.recipes, game.land.things, game.position. Read it and never change it. */
  readonly game: Game;
  /** Sends your feature's own message to its rules on the server. */
  ask(feature: FeatureName, ask: Record<string, unknown>): void;
  /** Shows and plays news before the server says it, for what you do yourself and what has to be seen at once. The server's own comes a moment later. */
  foretell(feature: FeatureName, news: unknown): void;
  /** Shows a short message. */
  say(text: string): void;
  /** Takes that message away again once it is no longer true. Another one that came since stays. */
  unsay(text: string): void;
  /** Uses an item from the bag on the ground. */
  useItem(item: ItemId, at: { x: number; z: number }): void;
  /** Uses a thing out in the world, as E does. */
  useThing(thing: Thing): void;
  /** Takes an item in hand, so the next tap on the ground uses it. null puts it away. */
  aim(item: ItemId | null): void;
  readonly aimed: ItemId | null;
  /** The item from the bar that you have in hand. The bar sets it with hold. */
  readonly held: ItemId | null;
  hold(item: ItemId | null): void;
  /** Walks to places close by, one after the other and around what is in the way. Any key, click or touch ends it. */
  walkTo(...spots: { x: number; z: number }[]): void;
  /** Walks to a workbench and opens it there. Any key, click or touch ends it, and so does being hurt. finds: looks for another way if this one is blocked. arrives: runs right before it opens. */
  walkToBench(way: WayToBench, finds: ToBench, arrives: () => void): void;
  /** Puts away any tool from the bar at the bottom, so that taps reach your screen. */
  dropTool(): void;
  /** Where the mouse points on the ground right now. null on a touch screen, and when the mouse is elsewhere. */
  readonly pointer: { x: number; z: number } | null;
  /** The enemy that the mouse is on, with the line around it, and where it stands. 0 is a boss. */
  readonly foe: { readonly id: number; readonly x: number; readonly z: number } | null;
  /** The friend that the mouse or a tap is on, who has a line around them, or yourself. null for anything else. */
  readonly pointedAt: number | null;
  /** What the finger that taps right now is on, and null with a mouse. */
  readonly tapped: { readonly side: string; readonly key: string } | null;
  /** Lets go of the mouse, such as after a puzzle: people look where they walk until they use it again. */
  restMouse(): void;
  /** The point on the ground under a point on the screen. high: how high the ground is there, if not as high as where you stand. */
  ground(clientX: number, clientY: number, high?: number): { x: number; z: number };
  /** Moves the view to one place, close enough to fit it, until you call it with null. */
  look(at: Look | null): void;
  /** Shows more of the world while you fight something very tall, until you call it with null. You stay in view, and can walk and aim as usual. */
  room(at: { tall: number; up: number } | null): void;
  /** What `look` was last given. */
  readonly looking: Look | null;
  /** Keeps an element of yours over a point of the world, y tiles above the ground, and hides it when that is off the screen. null hides it. Its place is set with `transform`, so put it at 0, 0. */
  pin(element: HTMLElement, at: Pin | null): void;
  /** Whether you sleep or lie on the ground, or a window is open. With some windows open you can walk all the same. */
  readonly still: boolean;
  /** What E would do right now: a thing, an offer, or nothing. */
  readonly using: Thing | Offer | null;
  /** Where a point of the world is on the screen, in points from the top left. It may be outside it. `y` counts from the ground at that place, so never add how high the ground is. */
  onScreen(at: { x: number; y: number; z: number }): { x: number; y: number };
  /** Draws these oaks too, in place of the last ones. Nobody bumps into them. */
  shelter(trees: readonly Scenery[]): void;
}

/** Something that E can do and that isn't a thing, such as petting an animal. far: how many tiles away it is. at: where the button over it goes.
 * figure: how it is drawn, which gets the faint white line. Things get both by themselves.
 * thing: the number of a thing that it belongs to, which then gets the line.
 * hold: what a press on the button does at once, for something that people hold. Letting go of the button is then up to you, and `use` is only for E.
 * sign: a button of your own that shows instead of the usual one. It has the class `now` while E does this. */
export interface Offer extends Use { far: number; at: { x: number; y: number; z: number }; figure?: Object3D | null; thing?: number; use(): void; sign?: HTMLElement; hold?(): void; /** Works through a wall too. Without it nothing does, unless `far` is 0 because you are at it already. */ through?: true }

/** One feature's buttons and panels. Leave out what you don't need. */
export interface Screen {
  /** You arrived, or came back after losing the connection. Forget what you knew. */
  welcome?(): void;
  /** The bag, recipes or things changed. Also runs after welcome. */
  changed?(): void;
  /** Your rules file sent this with adventure.news(). */
  news?(news: unknown): void;
  /** Runs for every picture drawn. Keep it quick. */
  frame?(now: number, elapsedMs: number): void;
  /** A key was pressed. Return true if you used it. The letters W, A, S, D and E are taken. */
  key?(code: string): boolean;
  /** The scroll wheel turned over the world by one notch: 1 is down. Return true if you used it. */
  turn?(way: 1 | -1): boolean;
  /** E was pressed, and nothing here offers anything. */
  spare?(): void;
  /** You are about to use this thing, by a key, click or tap. Return false to keep that from being sent. */
  uses?(thing: Thing): boolean;
  /** What E would do here right now. The closest offer or thing wins. */
  offer?(): Offer | null;
  /** Return true to keep the person from walking, such as while they are knocked out. A window that they can walk with says 'roams' or 'near', see ui/walks.ts. */
  still?(): Still;
  /** How many tiles you are from the place of its open window, for 'near'. The window fades with it while you walk. */
  strays?(): number | null;
  /** How fast you may walk right now, from 0 to 1. Leave it out for full speed. */
  pace?(): number;
  /** Runs for every step you take or could take, unless something keeps you still. Return the step to take instead, or the same one. */
  steer?(move: Move | null): Move | null;
  /** The left mouse button went down on the ground, with no tool or item in hand and nothing usable there. Return true if you used it. A mouse click never walks here. */
  press?(x: number, z: number): boolean;
  /** The right mouse button went down on the ground, whatever is in hand. Return true if you used it. */
  second?(x: number, z: number): boolean;
  /** A tap on the ground, with no tool or item in hand. Return true if you used it, and it won't also mean "walk here". */
  tap?(x: number, z: number): boolean;
}
/** Builds your elements once and adds them to #hud or #side. Your styles go in a .css file next to yours, imported there. */
export type StartScreen = (app: App) => Screen;

/** For keys that do what a mouse button does: whether something is open that a click wouldn't get past, a puzzle or the big map. */
export const inPuzzle = (): boolean => document.body.classList.contains('at-garden');
export const clickless = (): boolean => inPuzzle() || document.querySelector('#map.big') !== null;
/** Where such a key aims: at the mouse while you look at it, and otherwise null, for whatever is near. */
export const keyAim = (app: App) => (app.game.face === null ? null : aimed(app));
/** Where an attack with the mouse goes: to the enemy with the line around it, also when the mouse is on its head, or else to that place on the ground. */
export const aimed = (app: App, at = app.pointer) => (at && app.foe ? { x: app.foe.x, z: app.foe.z } : at);

/** Dev mode, for the people who make the game: add ?dev to the address, or turn it on in the game (ui/dev-mode.ts). It only decides what is shown here, not what the rules allow. */
export const DEV = startsInDev();

/** The column on the left where buttons and small panels go. */
export function side(): HTMLElement {
  const old = document.getElementById('side');
  if (old) return old;
  const made = document.createElement('div');
  made.id = 'side';
  document.getElementById('hud')!.append(made);
  return made;
}
