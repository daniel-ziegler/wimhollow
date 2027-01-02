// Energy that someone let go with Shift. It comes out of the pendant and goes into them: a glint on the chest, light that runs out from there over their whole body while they gather and straighten up, and then a rim that stays for as long as it lasts, with a thin wisp off the shoulders now and then. Nothing is drawn around them or on the ground.
// Yellow is a Rush and stays on the body. A pendant with an element from the board lights up in the colors of that. White is a Flit and stays on the body too, and what its dashes look like is in dash.ts. Blue is a Surge, which goes on into the weapon and waits there for the next strike, also while that is on their back. In its last seconds the light on the weapon beats and runs back from the tip to the hand, so everyone sees that it is about to end. docs/guide/effects.md has the principles behind it, and the light itself is `inkBody` in ink.ts.
import type { Tint } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';
import { heightAt } from '../mountain/ground';
import { POWERS as TRIAL, RUSHING } from '../../../rules/powers';
import * as THREE from 'three';
import type { ReleaseNews } from '../../../rules/features/release';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { tonesOf } from '../../makings/mix';
import type { Energy } from '../../../rules/spirit';
import { fightOf } from '../../fight';
import type { Game, Pose } from '../../game';
import { Ribbon } from '../../pack/vine';
import { forgetLight, lightUp, POWERS } from '../body-light';
import { carriedOn, SIZE } from '../people';
import { FACING } from './combat';
import { NONE } from './energy';
import type { FeatureView, Scene } from './scene';
import { fades } from '../../others';

/** In milliseconds from the press: when the light leaves the pendant, how long it takes to cover them, and when it has settled. */
const LEAVES = 70, CROSSES = 330, SETTLED = 700;
/** How strong the light is at its peak, while a Rush goes on, and while a Surge waits in the weapon. */
const PEAK = 1.15, STAYS: Record<Energy, number> = { yellow: 0.6, blue: 0.34, white: 0.5 };
/** How long it takes to go at the end, and how long a Surge flares as it is used. */
const FADES = 350, FLARES = 460;
/** each: one comes every so many milliseconds. lasts: how long it is there. tall: how far it climbs, in tiles. wide: half its width. */
const WISP = { many: 3, each: 520, lasts: 900, tall: 0.75, wide: 0.034 };
/** How large the glint on the pendant gets, in tiles. */
const GLINT = 0.13;
/** How far a Surge stands out around the weapon, in tiles, and when it gets there. */
const RIM = 0.05, REACHES = 260;
/** For how long before its end a Surge runs back to the hand, in milliseconds, and how far it still reaches just before it is gone. */
const EBBS = { ms: 3000, to: 0.12 };

/** The body, in milliseconds from the press: it gathers around the pendant, opens up, and settles. Lengths are in the figure's own units. */
const KEYS = [{ at: 0, lean: 0, drop: 0, head: 0, open: 0, give: 0 }, { at: 90, lean: 0.13, drop: 2, head: 0.2, open: 0, give: 0.05 }, { at: 240, lean: -0.13, drop: -0.9, head: -0.24, open: 1, give: -0.06 }, { at: 330, lean: -0.1, drop: -0.5, head: -0.18, open: 0.8, give: -0.03 }, { at: 560, lean: 0, drop: 0, head: 0, open: 0, give: 0 }] as const;
type Key = { [K in keyof (typeof KEYS)[number]]: number };
/** The same pose with this on top, `much` of it. */
function braced(pose: Pose | null, ms: number, much: number): Pose | null {
  const i = KEYS.findIndex(k => k.at > ms); if (i < 1) return pose;
  const a: Key = KEYS[i - 1]!, b: Key = KEYS[i]!, t = smooth((ms - a.at) / (b.at - a.at)), k = (name: keyof Key) => mix(a[name], b[name], t) * much, m = pose?.more ?? NONE;
  return { ...pose, lean: (pose?.lean ?? 0) + k('lean'), drop: (pose?.drop ?? 0) + k('drop'), more: { ...m, open: Math.max(m.open ?? 0, k('open')), give: m.give + k('give'), head: [m.head[0], m.head[1] + k('head'), m.head[2]] } };
}

/** The weapon's own shape once more: from behind, and larger, it is the rim, and from the front the light that runs along it from the hand to the tip. `aOut` is where its ink line goes, which has no gaps at hard edges. */
const shine = (back: boolean, tones: readonly string[]) => fades(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide, polygonOffset: !back, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  uniforms: { uTones: { value: tones.map(c => new THREE.Color(c).convertLinearToSRGB()) }, uGrow: { value: back ? RIM / SIZE : 0 }, uShown: { value: 0 }, uFar: { value: 0 }, uTime: { value: 0 }, uEnds: { value: new THREE.Vector2(0, 1) }, uBack: { value: back } },
  vertexShader: `attribute vec3 aOut; uniform float uGrow; uniform vec2 uEnds; varying float vAt;
    void main() { vAt = (position.y - uEnds.x) / max(.001, uEnds.y - uEnds.x); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position + aOut / max(length(aOut), 1e-4) * uGrow, 1.); }`,
  fragmentShader: `uniform vec3 uTones[3]; uniform float uShown, uFar, uTime; uniform bool uBack; varying float vAt;
    void main() { if (vAt > uFar) discard; float runs = fract(vAt * .7 - uTime * .55); bool front = uFar < 1.2 && vAt > uFar - .14, streak = runs > .86;
      gl_FragColor = uBack ? vec4(front ? uTones[2] : uTones[1], .95 * uShown) : front || streak ? vec4(uTones[2], .8 * uShown) : vec4(uTones[1], .3 * uShown); }`,
}));
/** strands: how far to the side each is, how high, and how long against the longest. */
const RUNS: { ms: number; strands: [side: number, high: number, long: number][]; tint: Tint } = { ms: 520, strands: [[-0.3, 0.45, 1], [0.3, 0.62, 0.8], [0.05, 1.02, 0.65]], tint: [new THREE.Color(0xfff9dc), new THREE.Color(0xf6c85a)] };
interface Aura { kind: Energy; at: number; ends: number; /** When it was used up, for a Surge. */ used: number; /** When Shift was pressed again while it waited. */ again: number; /** The Kettle Drum has a move of its own. */ drums: boolean; /** Where they ran in the last moment. */ way: { x: number; z: number; at: number; gone: number }[]; group: THREE.Group; glint: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; wisps: Ribbon[]; /** What sticks to the weapon. */ on: THREE.Group; shells: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), auras = new Map<number, Aura>(), disc = new THREE.CircleGeometry(1, 24), none = new THREE.BufferGeometry();
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), eye = new THREE.Vector3(0, 0, -1).applyQuaternion(FACING), aside = new THREE.Vector3(1, 0, 0).applyQuaternion(FACING), spot = new THREE.Vector3();
  const drop = (who: number) => { const a = auras.get(who); if (!a) return; group.remove(a.group); for (const m of [...a.glint, ...a.shells]) m.material.dispose(); for (const w of a.wisps) w.dispose(); const own = lightUp(who); own.power = own.draw = 0; if (own.guard < 0.01) forgetLight(who); auras.delete(who); };
  /** The light on their weapon. */
  function charged(a: Aura, who: number, age: number, shown: number, /** How much of its last seconds is left, from 1 to 0. */ left: number) {
    const has = carriedOn.get(who); a.on.visible = !!has && shown > 0.01; if (!has) return;
    const { shape } = has; if (!shape.boundingBox) shape.computeBoundingBox();
    const { min, max } = shape.boundingBox!, far = smooth(clamp((age - REACHES) / 260)) * (left < 1 ? mix(EBBS.to, 1.05, left) : 1.25);
    for (const m of a.shells) { m.geometry = shape; const u = m.material.uniforms; u.uShown!.value = shown; u.uFar!.value = far; u.uTime!.value = age / 1000; (u.uEnds!.value as THREE.Vector2).set(min.y, max.y); }
  }
  /** Goes where the weapon is, which is worked out after everyone is posed. */
  function stuck(who: number) {
    const on = new THREE.Group(); on.matrixAutoUpdate = false;
    on.updateMatrixWorld = () => { const has = carriedOn.get(who); if (!has) return; has.joint.updateWorldMatrix(true, false); on.matrixWorld.copy(has.joint.matrixWorld); for (const c of on.children) { c.updateMatrix(); c.matrixWorld.multiplyMatrices(on.matrixWorld, c.matrix); } };
    return on;
  }
  /** A thin wisp that leaves the shoulders, curls once and thins out. */
  function wisp(ribbon: Ribbon, i: number, turn: number, ms: number, { x, z }: { x: number; z: number }, much: number) {
    const q = ms / WISP.lasts; if (q < 0 || q >= 1 || much < 0.02) { ribbon.mesh.visible = false; return; }
    const side = ((i + turn) % 2 ? -1 : 1) * (0.2 + 0.05 * (turn % 3)), low = 0.62 + 0.1 * (i % 2);
    ribbon.show(t => { const curl = side * (1 + 0.55 * t) + 0.09 * Math.sin(t * 6 + turn * 2.1 + q * 2.5) * (0.3 + t); return spot.clone().set(x, low + WISP.tall * t, z).addScaledVector(aside, curl); },
      clamp(q * 1.5 - 0.5), 1 - (1 - q) ** 2.2, t => WISP.wide * much * Math.sin(Math.PI * clamp(t * 0.9 + 0.1)) * (1 - q * 0.6), eye);
  }
  /** Long torn strands of air stay behind somebody who runs faster than they could. */
  function runs(a: Aura, { x, z }: { x: number; z: number }, now: number, much: number) {
    const last = a.way.at(-1), far = last ? Math.hypot(x - last.x, z - last.z) : 1;
    if (far > 3) a.way = []; if (far > 0.03) a.way.push({ x, z, at: now, gone: (last?.gone ?? 0) + far });
    while (a.way[0] && now - a.way[0].at > RUNS.ms) a.way.shift();
    const n = a.way.length, head = a.way.at(-1), tail = a.way[0]; if (n < 4 || head!.gone - tail!.gone < 0.5) return;
    const dx = head!.x - tail!.x, dz = head!.z - tail!.z, d = Math.hypot(dx, dz) || 1;
    RUNS.strands.forEach(([side, high, long], i) => airOf(game).ribbon(a.way.filter(f => now - f.at < RUNS.ms * long).map((f): RibbonPoint => {
      const old = (now - f.at) / (RUNS.ms * long), out = side * (1 + 0.5 * old);
      return { p: new THREE.Vector3(f.x - dz / d * out - dx / d * 0.25, heightAt(f.x, f.z) + high + 0.08 * Math.sin(f.gone * 2.2 + i * 2), f.z + dx / d * out - dz / d * 0.25), gone: f.gone, age: 0.1 + 0.75 * old, wide: 0.3 * Math.sin(Math.PI * (0.12 + 0.88 * (1 - old))) ** 0.7 * (1 - old * 0.5) };
    }), 1.3 * much, 0.3 + i * 0.21, RUNS.tint));
  }
  return {
    group,
    welcome() { for (const who of [...auras.keys()]) drop(who); },
    news(news) {
      const { by, kind, ms, more, drums, again, element, gone, brief } = news as unknown as ReleaseNews, now = performance.now(), had = auras.get(by);
      // One that is used in the same moment still shows as it goes.
      if (ms === 0) { if (had) { const uses = kind === 'blue' && !gone; had.ends = Math.min(had.ends, now + (uses ? FLARES : FADES)); if (uses) had.used = now; } return; }
      // Pressed again while it waits: it flares once more.
      if (again) { if (had) had.again = now; fight.note({ t: 'release', who: by, kind, again }); return; }
      if (more && had) { had.ends = now + ms; /* Each hit that keeps it going shows on them. */ if (TRIAL.on && now - had.again > 180) had.again = now; return; }
      // Your own is shown as you press Shift. What the server says a moment later only corrects it.
      if (had && by === game.you && had.kind === kind && now - had.at < FORETOLD && had.ends > now && had.used < 0) { had.ends = now + ms; if (drums) had.drums = true; return; }
      drop(by); fight.note({ t: 'release', who: by, kind, again: false });
      const all = new THREE.Group(), on = stuck(by), tones = element ? tonesOf(element) : POWERS[kind], [edge, middle, core] = tones as readonly [string, string, string];
      const glint = [edge, middle, core].map((color, i) => { const m = new THREE.Mesh(disc, fades(new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false }))); m.renderOrder = 4 + i * 0.01; m.quaternion.copy(FACING); m.visible = false; all.add(m); return m; });
      const wisps = Array.from({ length: WISP.many }, () => { const w = new Ribbon([edge, middle, core], 4); w.mesh.visible = false; all.add(w.mesh); return w; });
      const shells = kind === 'blue' && !brief ? [true, false].map(back => { const m = new THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>(none, shine(back, tones)); m.frustumCulled = false; on.add(m); return m; }) : [];
      on.visible = false; all.add(on); group.add(all); lightUp(by).seen = false; lightUp(by).tones = tones;
      auras.set(by, { kind, at: now, ends: now + ms, used: -1, again: -1e9, drums: !!drums, way: [], group: all, glint, wisps, on, shells });
    },
    frame(now) {
      for (const [who, a] of auras) {
        const person = game.people.get(who);
        if (!person || now >= a.ends) { drop(who); continue; }
        const age = now - a.at, own = lightUp(who), goes = clamp((a.ends - now) / (a.used < 0 ? FADES : FLARES)), flare = 1 - clamp((now - (a.used < 0 ? a.again : a.used)) / FLARES);
        const front = clamp((age - LEAVES) / CROSSES), settled = smooth(clamp((age - 380) / (SETTLED - 380))), beat = 1 + 0.07 * Math.sin(age / 210);
        own.kind = a.kind; own.front = 1.7 * (1 - (1 - front) ** 2); own.draw = 1 - settled; own.flow = age / 1000;
        // On trial, a Rush burns down as its time runs out, and the air tears behind whoever runs in it.
        const left = TRIAL.on && a.kind === 'yellow' ? 0.45 + 0.75 * clamp((a.ends - now) / RUSHING.lasts) : 1;
        own.power = Math.max(mix(PEAK, STAYS[a.kind] * beat * left, settled) * smooth(goes), PEAK * flare);
        if (TRIAL.on && a.kind === 'yellow') runs(a, person.shown, now, smooth(goes) * left);
        // The pendant lights up first.
        const g = age / 320, big = g < 1 && own.seen ? GLINT * (g < 0.3 ? smooth(g / 0.3) : 1 - smooth((g - 0.3) / 0.7)) : 0;
        a.glint.forEach((m, i) => { m.visible = big > 0.004; m.position.copy(own.at).addScaledVector(eye, -0.35); m.scale.setScalar(big * [1, 0.72, 0.4][i]!); });
        // A Surge only gives off wisps while it runs into the weapon. Later it is there to be ready, and not to be looked at.
        const { shown } = person;
        a.wisps.forEach((w, i) => { const ms = age - 230 - i * WISP.each, turn = Math.floor(ms / (WISP.each * WISP.many)), once = a.kind === 'blue'; wisp(w, i, Math.max(0, turn), once ? ms + i * (WISP.each - 90) : ms < 0 ? -1 : ms % (WISP.each * WISP.many), shown, goes * (once || turn <= 0 ? 1 : 0.8)); });
        if (a.kind === 'blue') {
          // In its last seconds the light on them and on the weapon beats faster and faster.
          const left = a.used < 0 ? clamp((a.ends - now) / EBBS.ms) : 1, ebbs = EBBS.ms * (1 - left) / 1000, beats = left < 1 ? 0.6 + 0.4 * Math.cos(ebbs * (6 + 3 * ebbs)) : 1;
          own.power *= beats; charged(a, who, age, a.used < 0 ? beats : flare, left);
        }
        if (!a.drums && !calm.matches && !fight.down.has(who)) person.pose = braced(person.pose, age, fight.busy(who, now) ? 0.35 : 1);
      }
    },
  };
}
/** So many milliseconds later the server's own news may come. No cooldown is shorter. */
const FORETOLD = 1500;
export const release = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
