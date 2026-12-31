// The light of the Moonwood Lantern: it flies from one to the next with a tail behind it, and the light around a friend who can't go down for a while. When that saves them, it bursts for everyone to see.
// How it is thrown is in combat.ts, and the rules are in rules/features/lantern.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import type { LanternNews } from '../../../rules/features/lantern';
import { clamp, smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { fourOf } from '../../makings/mix';
import { fades, hush, share } from '../../others';
import { Ribbon } from '../../pack/vine';
import { tuned } from '../../tune';
import { onBlade } from '../people';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';

const LOOKS = tuned('moonwood_lantern', 'Light that hops', { size: 0.62, tail: 210, wide: 0.13, high: 0.55, bends: 0.45 }, { size: ['Size of the light, tiles', 0.1, 1.5], tail: ['How long its tail is, ms', 40, 500], wide: ['Width of its tail', 0.02, 0.4], high: ['How high it flies between two', 0, 2], bends: ['How far it swings to the side', 0, 1.5] });
/** Moonlight, from the edge in, without an element. */
const MOON = ['#7466dc', '#b9c6ff', '#fffbe6'] as const;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const colorsOf = (e: Element | null): readonly [string, string, string] => { if (!e) return MOON; const [deep, middle, , core] = fourOf(e); return [hex(deep), hex(middle), hex(core)]; };
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
/** A round light with a firm middle, so that it shows on bright grass too. */
const orb = ([deep, middle, core]: readonly [string, string, string]) => {
  const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = c.height = 96;
  const around = pen.createRadialGradient(48, 48, 12, 48, 48, 48); around.addColorStop(0, middle); around.addColorStop(0.35, `${middle}99`); around.addColorStop(1, `${deep}00`); pen.fillStyle = around; pen.fillRect(0, 0, 96, 96);
  for (const [color, r] of [[deep, 21], [middle, 18.5], [core, 14]] as const) { pen.fillStyle = color; pen.beginPath(); pen.arc(48, 48, r, 0, 7); pen.fill(); }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
};
const words = () => {
  const c = document.createElement('canvas'), pen = c.getContext('2d')!; c.width = 320; c.height = 110; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.lineJoin = 'round';
  pen.font = `800 68px ${getComputedStyle(document.body).fontFamily || 'sans-serif'}`; pen.lineWidth = 15; pen.strokeStyle = '#3a2f6b'; pen.strokeText('Saved!', 160, 56); pen.fillStyle = '#fff6cf'; pen.fillText('Saved!', 160, 56);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; return map;
};
/** The light around somebody: clear in the middle and bright at its rim, with a gleam that wanders. left: how much of its time is left, which its rim shows from the top down. */
const shell = () => fades(new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { rim: { value: new THREE.Color(MOON[1]) }, core: { value: new THREE.Color(MOON[2]) }, strong: { value: 1 }, time: { value: 0 } },
  vertexShader: /* glsl */`out vec3 vN, vE, vAt; void main() { vec4 at = modelViewMatrix*vec4(position, 1.); vN = normalize(normalMatrix*normal); vE = normalize(-at.xyz); vAt = position; gl_Position = projectionMatrix*at; }`,
  fragmentShader: /* glsl */`in vec3 vN, vE, vAt; uniform vec3 rim, core; uniform float strong, time;
    void main() { float edge = 1. - abs(dot(normalize(vN), normalize(vE))), line = smoothstep(.62, .8, edge), gleam = smoothstep(.93, 1., sin(vAt.y*2.4 + atan(vAt.x, vAt.z) + time*2.6));
      vec3 tone = mix(rim, core, max(smoothstep(.72, .84, edge), gleam)); tone = mix(tone, rim*.5, smoothstep(.9, .95, edge)); // A dark line outside, so that it shows on bright grass.
      gl_FragColor = vec4(tone, strong*clamp(.17 + .8*line + .3*gleam, 0., .95)); 
      #include <colorspace_fragment>
    }`,
}));

type V = THREE.Vector3;
interface Fly { by: number; colors: readonly [string, string, string]; ribbon: Ribbon; sprite: THREE.Sprite; from: V; to: V; who: number | null; foe: number | null; at: number; ms: number; side: number; was: { at: number; p: V }[]; ended: number; sizes: number }
interface Worn { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; at: number; ends: number; by: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), flies = new Map<number, Fly>(), worn = new Map<number, Worn>(), maps = new Map<string, THREE.Texture>(), ball = new THREE.SphereGeometry(1, 28, 20);
  let signs: { sprite: THREE.Sprite; at: number; who: number }[] = [], flashes: { mesh: Worn['mesh']; at: number; far: number }[] = [], said: THREE.Texture | null = null;
  const mapOf = (colors: Fly['colors']) => maps.get(colors[0]) ?? maps.set(colors[0], orb(colors)).get(colors[0])!;
  const drop = (id: number, f: Fly) => { group.remove(f.ribbon.mesh, f.sprite); f.ribbon.dispose(); f.sprite.material.dispose(); flies.delete(id); };
  const bare = (who: number) => { const w = worn.get(who); if (w) { group.remove(w.mesh); w.mesh.material.dispose(); worn.delete(who); } };
  /** Where the lantern itself is. */
  const lampOf = (who: number, x: number, z: number): V => { const p = game.people.get(who); return p?.pose && p.holds === 'moonwood_lantern' ? onBlade(p.shown, p.pose, 0.72, new THREE.Vector3()).clone() : new THREE.Vector3(p?.shown.x ?? x, 1.1, p?.shown.z ?? z); };
  const goal = (f: Fly) => { const at = f.who !== null ? game.people.get(f.who)?.shown : f.foe === 0 ? fight.boss : f.foe !== null ? fight.imps.get(f.foe) : null; if (at) f.to.set(at.x, f.foe === 0 ? 1 : 0.65, at.z); return f.to; };
  const place = (f: Fly, now: number) => {
    const q = clamp((now - f.at) / f.ms), to = goal(f), arch = Math.sin(Math.PI * q), across = new THREE.Vector3(to.z - f.from.z, 0, f.from.x - to.x).normalize();
    return f.from.clone().lerp(to, q).addScaledVector(across, arch * f.side * LOOKS.bends).setY(f.from.y + (to.y - f.from.y) * q + arch * LOOKS.high);
  };
  const shellFor = (e: Element | null) => { const mesh = new THREE.Mesh(ball, shell()), [, rim, core] = colorsOf(e); mesh.material.uniforms.rim!.value.set(rim); mesh.material.uniforms.core!.value.set(core); mesh.renderOrder = 6; group.add(mesh); return mesh; };
  return {
    group,
    welcome() { for (const [id, f] of [...flies]) drop(id, f); for (const who of [...worn.keys()]) bare(who); for (const s of signs) group.remove(s.sprite); for (const f of flashes) group.remove(f.mesh); signs = []; flashes = []; },
    news(news) {
      const m = news as LanternNews, now = performance.now(), air = airOf(game);
      if (m.t === 'hops') {
        let f = flies.get(m.id);
        if (!f) {
          const colors = colorsOf(m.element), ribbon = new Ribbon(colors), sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: mapOf(colors), transparent: true, depthWrite: false })), from = lampOf(m.by, m.x, m.z);
          ribbon.mesh.visible = false; sprite.renderOrder = 10; group.add(ribbon.mesh, sprite);
          flies.set(m.id, f = { by: m.by, colors, ribbon, sprite, from, to: new THREE.Vector3(m.x, 0.65, m.z), who: null, foe: null, at: now, ms: m.ms, side: 1, was: [], ended: 0, sizes: m.nth === 2 ? 1.3 : 1 });
        } else {
          f.from = place(f, now);
          air.ring({ x: f.from.x, z: f.from.z, far: 0.75 * f.sizes, from: 0.15, at: now, ends: now + 170, tint: tintOf('cloud_staff', m.element), early: 2, strong: 0.8 });
        }
        Object.assign(f, { who: m.who, foe: m.foe, at: now, ms: m.ms, side: m.hop % 2 ? -1 : 1 }); f.to.set(m.x, 0.65, m.z);
        fight.note({ t: 'hop', by: m.by, x: f.from.x, z: f.from.z, dir: 0, n: m.hop });
        // Nobody was there, so it goes out at the end of its way.
        if (m.who === null && m.foe === null) f.ended = now + m.ms;
      } else if (m.t === 'ends') { const f = flies.get(m.id); if (f && !f.ended) f.ended = now; }
      else if (m.t === 'ward') {
        const had = worn.get(m.who);
        if (!m.ms) { if (had) had.ends = Math.min(had.ends, now); return; }
        if (had) { had.at = now; had.ends = now + m.ms; } else worn.set(m.who, { mesh: shellFor(m.element), at: now, ends: now + m.ms, by: m.by });
        const at = game.people.get(m.who)?.shown;
        if (at) { air.ring({ x: at.x, z: at.z, far: 1.2, from: 0.3, at: now, ends: now + 260, tint: tintOf('cloud_staff', m.element), early: 2 }); fight.note({ t: 'warded', by: m.by, x: at.x, z: at.z, dir: 0, n: 0 }); }
      } else {
        bare(m.who);
        flashes.push({ mesh: shellFor(m.element), at: now, far: m.far }); flashes.at(-1)!.mesh.position.set(m.x, 0.7, m.z);
        air.burst({ x: m.x, z: m.z, far: m.far * 1.1, from: 0.4, at: now, ends: now + 280, element: m.element ?? 'radiance', high: 0.7 });
        for (const [i, part] of [1.1, 0.8, 0.5].entries()) air.ring({ x: m.x, z: m.z, far: m.far * part, from: 0.3, at: now + i * 60, ends: now + 280 + i * 100, tint: tintOf('cloud_staff', m.element), early: 2.2 });
        const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: said ??= words(), transparent: true, depthTest: false, depthWrite: false })); sprite.renderOrder = 12; group.add(sprite); signs.push({ sprite, at: now, who: m.who });
        fight.note({ t: 'saved', by: m.by, x: m.x, z: m.z, dir: 0, n: 0 });
      }
    },
    frame(now) {
      for (const [id, f] of [...flies]) {
        const gone = f.ended ? clamp((now - f.ended) / LOOKS.tail) : 0;
        if (gone >= 1) { drop(id, f); continue; }
        hush(f.by !== game.you && f.who !== game.you);
        const p = place(f, now); f.was.push({ at: now, p }); while (f.was.length > 2 && now - f.was[1]!.at > LOOKS.tail) f.was.shift();
        const { was } = f, last = was.length - 1;
        if (last > 0) f.ribbon.show(t => { const k = t * last, i = Math.min(last - 1, Math.floor(k)); return was[i]!.p.clone().lerp(was[i + 1]!.p, k - i); }, 0, 1, t => LOOKS.wide * f.sizes * t ** 0.8 * (1 - gone), EYE); else f.ribbon.mesh.visible = false;
        f.sprite.position.copy(p); f.sprite.scale.setScalar(LOOKS.size * f.sizes * (1 - gone) * (1 + 0.08 * Math.sin(now / 40))); f.sprite.material.opacity = share();
      }
      hush(false);
      for (const [who, w] of [...worn]) {
        const at = game.people.get(who)?.shown, out = clamp((now - w.ends) / 220);
        if (!at || out >= 1) { bare(who); continue; }
        // It pops up around them, breathes, and blinks as it is about to end.
        const pops = clamp((now - w.at) / 160), left = w.ends - now, blinks = left < 800 && left > 0 ? 0.65 + 0.35 * Math.cos(left / 800 * Math.PI * 6) : 1, size = (0.4 + 0.6 * smooth(pops) + 0.15 * Math.sin(Math.PI * pops)) * (1 + 0.02 * Math.sin(now / 160)) * (1 + out * 0.2);
        w.mesh.position.set(at.x, 0.72, at.z); w.mesh.scale.set(0.86 * size, 1.04 * size, 0.86 * size); w.mesh.material.uniforms.strong!.value = blinks * (1 - out); w.mesh.material.uniforms.time!.value = now / 1000;
      }
      flashes = flashes.filter(f => { const q = (now - f.at) / 340; if (q >= 1) { group.remove(f.mesh); f.mesh.material.dispose(); return false; } const size = 0.9 + (f.far - 0.9) * (1 - (1 - q) ** 2.5); f.mesh.scale.set(size, size * 0.75, size); f.mesh.material.uniforms.strong!.value = (1 - q) ** 1.3; return true; });
      signs = signs.filter(s => {
        const ms = now - s.at, at = game.people.get(s.who)?.shown; if (ms > 1500 || !at) { group.remove(s.sprite); s.sprite.material.dispose(); return false; }
        const pops = clamp(ms / 130), size = 0.95 * (0.5 + 0.5 * pops + 0.35 * Math.sin(Math.PI * clamp(ms / 260)));
        s.sprite.position.set(at.x, 2.75 + 0.3 * smooth(clamp(ms / 1500)), at.z); s.sprite.scale.set(size * 2.9, size, 1); s.sprite.material.opacity = 1 - clamp((ms - 1150) / 350); return true;
      });
    },
  };
}
export const lantern = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
