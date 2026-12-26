// The one fixed scene for every round of the main character's design. Only the character changes between pictures.
import * as THREE from 'three';
import { middleOf } from '../src/rules/daytime';
import { Land } from '../src/rules/land';
import { LANDS, WORLDS, HOME } from '../src/rules/lands';
import { View } from '../src/client/view/view';
import { COLORS } from '../src/client/view/palette';
import { DESIGNS, LINE } from './designs.js';
import { OUTFITS } from './outfits.js';
import { STYLES } from './styles.js';
import { LIBRARY } from './library.js';
import { PHASES } from './phases.js';
import { FORM, shaded } from './shade.js';
Object.assign(DESIGNS, OUTFITS, STYLES, LIBRARY, PHASES);

let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
THREE.MathUtils.generateUUID = () => `id-${seed = (seed * 16807) % 2147483647}`;
const noon = middleOf('day'); Date.now = () => noon;
const land = new Land(LANDS[WORLDS[HOME]]());
const view = new View(document.getElementById('view'), document.getElementById('labels'), land);
const { right, down } = view.axes, line = view.people.line.fragmentShader, light = view.people.fill.fragmentShader;
// An outfit can have parts that shine by themselves, such as a flame.
const create = view.people.create;
view.people.create = function (person) { const figure = create.call(this, person), { glow } = this.looks.get(person.look); for (const name in glow) this.paint(figure.parts[name], glow[name], true); return figure; };
window.__c = {
  view, land,
  /** at: where the character stands. off: the middle of the picture, in tiles right and down from there. tall: tiles of height in view. turn: away from the camera. */
  shoot({ look = 0, design = null, at, off = [0, -0.5], tall, turn = 0.35, holds = null, drawn = 0, pose = null, walk = 0, run = 0, rest = 0, pace = 4.5, spin = 0, time = 1000 }) {
    const shown = { x: at[0], z: at[1], facing: Math.atan2(down.x, down.z) + turn };
    const me = { id: 1, name: '', look, samples: [], shown, walking: walk > 0 || run > 0, pose, hand: null, holds, drawn, flash: 0 }, game = { me, you: 1, people: new Map([[1, me]]), land };
    view.people.update(new Map(), 1, 0, view.camera, 1, 1); // takes the figure of the picture before away
    view.people.looks.clear(); view.people.time = 0;
    const more = design && /^(lib|p1|p3)_/.test(design) && !location.hash.includes('flat'); // the library's outfits have a little more shading
    if (design) view.people.looks.set(look, more ? shaded(DESIGNS[design](COLORS.cloaks[look])) : DESIGNS[design](COLORS.cloaks[look]));
    view.people.fill.fragmentShader = more ? FORM(light) : light; view.people.fill.needsUpdate = true;
    // A new design's outline is closer to its own color. Today's character keeps the game's.
    view.people.line.fragmentShader = design ? line.replace('vColor*.42', `vColor*${LINE.dark}`) : line; view.people.line.needsUpdate = true;
    for (let k = 0; k < run + rest; k++) { const back = Math.max(0, run - 1 - k) / 60 * pace; me.walking = k < run; me.shown = { ...shown, facing: shown.facing - (k < run ? spin : 0), x: shown.x - Math.sin(shown.facing) * back, z: shown.z - Math.cos(shown.facing) * back }; view.people.update(game.people, 1, 1 / 60, view.camera, 1, 1); } // run: how many pictures of walking come before this one, at `pace` tiles a second, and rest: how many of standing after that. spin: how far they turn at once when they stop
    if (walk) { for (let k = 0; k < 40; k++) view.people.update(game.people, 1, 0.05, view.camera, 1, 1); view.people.figures.get(1).stride = walk; } // walk: how far into a step, in radians
    const p = { x: at[0] + right.x * off[0] + down.x * off[1], z: at[1] + right.z * off[0] + down.z * off[1] };
    for (let k = 0; k < 3; k++) { if (walk) view.people.figures.get(1).stride = walk; view.focus.set(p.x, 0, p.z); view.look = { ...p, wide: .1, deep: (tall - .6) / view.land.lookFrom.y }; view.easing = null; view.tall = tall; view.draw(game, time + k * 16, 16); }
  },
};
