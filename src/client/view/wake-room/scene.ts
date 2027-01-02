// The room that people might wake up in (rules/wake-room.ts). Like the market it is painted ahead as the camera sees it: its color, and how near each spot is, so that people walk in front of things and behind them.
// It is painted three times: with the device asleep, with the light on, and with both doors open. The stone doors sink into the ground. In shut-near.webp the third number says which spots are theirs.
// The code that painted it is on no branch of the game. Ask whoever made the room for it.
import * as THREE from 'three';
import { AT, inRoom } from '../../../rules/wake-room';
import type { Game } from '../../game';
import { ROOM } from '../../wake-room';
import { companionOf } from '../../companion';
import type { Scene } from '../features/scene';
import { custom } from '../ink';
import { LOOK_FROM, UP } from '../ruin/picture';
import type { Lamp } from '../sky';
import shut from './pictures/shut.webp?url';
import shutNear from './pictures/shut-near.webp?url';
import open from './pictures/open.webp?url';
import openNear from './pictures/open-near.webp?url';
import asleep from './pictures/asleep.webp?url';

/** What the pictures show, in tiles of the screen around the middle of the room. */
const LEFT = -13, TOP = 11, WIDE = 26, HIGH = 18, SIN = LOOK_FROM.y;
/** Where light comes from in the pictures: r, u, how high, how wide, and its color. It falls on people too. */
const LIGHTS: readonly (readonly number[])[] = [[1.8, -5.1, 1.2, 3, 0.4, 0.5, 0.8], [6.48, -2.5, 1.3, 3.2, 0.4, 0.55, 0.85], [-4.9, 1.5, 1.92, 4.4, 0.4, 0.82, 1.2], [-2.35, 3.75, 1.3, 2.2, 0.3, 0.62, 0.9], [-2.64, -0.94, 0.39, 1.5, 0.14, 0.4, 0.62], [-5.56, 4.92, 0.38, 1.5, 0.14, 0.4, 0.62], [-4.7, 1.1, 3.2, 4.8, 0.28, 0.6, 0.9], [5.6, 3.9, 0.6, 2.6, 0.16, 0.5, 0.62], [-4.3, 2.3, 2.8, 5.5, 0.42, 0.4, 0.32], [1.8, -1.6, 2.6, 6, 0.16, 0.16, 0.24], [-6.6, -3.9, 0.62, 2.51, 0.2, 0.75, 0.85], [-8, 5.2, 0.54, 2.43, 0.5, 0.34, 0.95], [7.6, 1.9, 0.69, 2.51, 0.2, 0.75, 0.85], [1.6, 6.6, 0.54, 2.28, 0.5, 0.34, 0.95], [8.3, 4.6, 0.49, 2.28, 0.5, 0.34, 0.95], [3.5, -5.9, 0.41, 2.2, 0.2, 0.75, 0.85], [-2, 6.6, 0.49, 2.2, 0.2, 0.75, 0.85], [-1.3, -5.6, 0.42, 2.2, 0.5, 0.34, 0.95]];
/** So far both doors sink. */
const SINKS = { niche: 2.05, side: 2.75 };
const ease = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

function picture(url: string, near: boolean) {
  const texture = new THREE.Texture();
  Object.assign(texture, { flipY: false, colorSpace: THREE.NoColorSpace, unpackAlignment: 1, generateMipmaps: !near, minFilter: near ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter, magFilter: near ? THREE.NearestFilter : THREE.LinearFilter });
  const ready = fetch(url).then(a => a.blob()).then(b => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })).then(image => { texture.image = image; texture.needsUpdate = true; });
  return { texture, ready };
}
/** A soft round light. */
function glow() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 128;
  const a = g.createRadialGradient(64, 64, 0, 64, 64, 64); for (const [t, k] of [[0, 1], [0.25, 0.66], [0.5, 0.32], [0.75, 0.09], [1, 0]] as const) a.addColorStop(t, `rgba(255,255,255,${k})`);
  g.fillStyle = a; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
const light = (map: THREE.Texture, color: number) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false })); s.renderOrder = 7; return s; };
/** The thin beam of daylight that falls on the device. */
function beam() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 128; c.height = 256;
  const a = g.createLinearGradient(0, 0, 0, 256); for (const [t, k] of [[0, 0], [0.25, 0.8], [0.8, 0.6], [1, 0]] as const) a.addColorStop(t, `rgba(255,255,255,${k})`);
  g.fillStyle = a; g.fillRect(0, 0, 128, 256); g.globalCompositeOperation = 'destination-in';
  const b = g.createLinearGradient(0, 0, 128, 0); for (const [t, k] of [[0, 0], [0.22, 0.7], [0.34, 1], [0.44, 0.55], [0.6, 0.9], [0.8, 0.6], [1, 0]] as const) b.addColorStop(t, `rgba(0,0,0,${k})`);
  g.fillStyle = b; g.fillRect(0, 0, 128, 256);
  const shape = new THREE.BufferGeometry(), [r, u] = AT.bed, at = (a: number, b: number, y: number) => { const { x, z } = inRoom(a, b); return [x, y, z]; };
  shape.setAttribute('position', new THREE.Float32BufferAttribute([...at(r - 1.15, u, 0.1), ...at(r + 1.15, u, 0.1), ...at(r + 1.5, u - 2.2, 10), ...at(r - 0.1, u - 2.2, 10)], 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); shape.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: '#fff1d0', transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false }));
  mesh.renderOrder = 5; mesh.frustumCulled = false;
  return mesh;
}
/** The glass over the bed, made of large flat pieces. It swings back around its far edge. */
function glass() {
  const shape = new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(), p = shape.getAttribute('position'), shade: number[] = [], sun = new THREE.Vector3(-0.5, 0.7, 0.5), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); const k = 0.5 + 0.55 * Math.max(0, b.cross(c).normalize().dot(sun)) + 0.06 * (Math.floor(i / 6) % 2); for (let n = 0; n < 9; n++) shade.push(k); }
  shape.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); shape.scale(1.3, 1.6, 0.85); shape.translate(0, 0, 0.85);
  const group = new THREE.Group(), pane = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: 0x9fe4f8, vertexColors: true, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  pane.renderOrder = 3; group.add(pane);
  const { x, z } = inRoom(AT.bed[0] - 0.25, AT.bed[1] - 0.81); group.position.set(x, 0.95, z); group.rotation.order = 'YXZ'; group.rotation.y = 0.733 + 0.3;
  return { group, pane };
}

export function wakeScene(game: Game): Scene {
  const group = new THREE.Group(), lamps: Lamp[] = LIGHTS.map(([r, u, y, wide, a, b, c]) => ({ ...inRoom(r!, u!), y: y!, wide: wide!, color: [a!, b!, c!] as const })) as Lamp[];
  const all = { uShut: picture(shut, false), uShutNear: picture(shutNear, true), uOpen: picture(open, false), uOpenNear: picture(openNear, true), uAsleep: picture(asleep, false) };
  let there = false; void Promise.all(Object.values(all).map(t => t.ready)).then(() => { there = true; });
  const quad = new THREE.BufferGeometry();
  quad.setAttribute('position', new THREE.Float32BufferAttribute([[LEFT, TOP], [LEFT, TOP - HIGH], [LEFT + WIDE, TOP - HIGH], [LEFT + WIDE, TOP]].flatMap(([r, s]) => { const at = inRoom(r!, -s! / SIN); return [at.x, 0, at.z]; }), 3));
  quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 1, 0], 2)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = (at: readonly [number, number]) => { const { x, z } = inRoom(...at); return new THREE.Vector2(x, z); };
  const values = { ...Object.fromEntries(Object.entries(all).map(([name, { texture }]) => [name, { value: texture }])), uFrom: { value: LOOK_FROM }, uDoors: { value: new THREE.Vector2() }, uOn: { value: -1 }, uBed: { value: spot(AT.bed) }, uNiche: { value: spot(AT.niche) }, uSide: { value: spot(AT.side) }, uWim: { value: new THREE.Vector4() }, uMore: { value: new THREE.Vector4() } };
  const room = new THREE.Mesh(quad, custom(/* glsl */`out vec2 vUv, vDepth; out vec3 vWorld;
void main() { vUv = uv; vWorld = position; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vDepth = vec2(gl_Position.z, projectionMatrix[2][2]); }`, /* glsl */`in vec2 vUv, vDepth; in vec3 vWorld; uniform sampler2D uShut, uShutNear, uOpen, uOpenNear, uAsleep; uniform vec3 uFrom; uniform vec2 uDoors, uBed, uNiche, uSide; uniform vec4 uWim, uMore; uniform float uOn;
vec2 nearOf(sampler2D s, vec2 uv) { vec3 d = floor(texture(s, uv).rgb*255. + .5); return vec2((d.x*256. + d.y - 2000.)/100., d.z); }
void main() {
  vec2 here = nearOf(uShutNear, vUv); float near = here.x; vec3 c = texture(uShut, vUv).rgb, p = vWorld + uFrom*near;
  float on = uOn < 0. ? 0. : smoothstep(0., 1.6, uOn - length(p.xz - uBed) - max(p.y, 0.)*.3);
  c = mix(texture(uAsleep, vUv).rgb, c, on);
  // The light from behind each door, and the door itself on its way down.
  float lit = max(smoothstep(.1, .9, uDoors.x/${SINKS.niche.toFixed(2)})*smoothstep(6.5, 2., length(p.xz - uNiche)), smoothstep(.1, .9, uDoors.y/${SINKS.side.toFixed(2)})*smoothstep(5., 2., length(p.xz - uSide)));
  vec3 later = texture(uOpen, vUv).rgb;
  float down = here.y > 200. ? uDoors.y : here.y > 50. ? uDoors.x : 0.;
  if (down > 0.) {
    vec2 up = vUv - vec2(0., down*${(UP.y / HIGH).toFixed(6)}), from = nearOf(uShutNear, up);
    if (abs(from.y - here.y) < 20. && from.x*uFrom.y > down) { c = texture(uShut, up).rgb; near = from.x - down/uFrom.y; c = mix(c, c*vec3(.8, 1., 1.2), lit); } else { c = later; near = nearOf(uOpenNear, vUv).x; }
  } else c = mix(c, later, lit);
  p = vWorld + uFrom*near;
  float ring = uOn < 0. ? -1. : uOn - length(p.xz - uBed); c += vec3(.3, .6, .9)*step(0., ring)*exp(-ring*1.5)*.55*exp(-uOn*.12);
  vec3 w = p - uWim.xyz; c += c*vec3(.35, .75, 1.1)*uWim.w*pow(max(0., 1. - dot(w, w)/6.), 2.);
  w = p - uMore.xyz; c += c*vec3(.5, .9, 1.2)*uMore.w*pow(max(0., 1. - dot(w, w)/16.), 2.);
  o = vec4(c, 1.); gl_FragDepth = clamp((vDepth.x + near*vDepth.y)*.5 + .5, 0., 1.); }`, values, { stencilWrite: false }));
  room.renderOrder = -3; room.frustumCulled = false; room.visible = false;
  // All around it is only the dark.
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x110f1b, toneMapped: false })); dark.position.set(32, -3, 32); dark.renderOrder = -4; dark.frustumCulled = false;
  const ray = beam(), dome = glass(), soft = glow(), burst = light(soft, 0x9fe8ff), crystal = light(soft, 0x9fe8ff), desk = light(soft, 0x8fe0ff), puffs = Array.from({ length: 16 }, (_, i) => light(soft, i % 3 ? 0x8fc8ee : 0xa79cf0));
  const put = (s: THREE.Object3D, [r, u]: readonly [number, number], y: number) => { const { x, z } = inRoom(r, u); s.position.set(x, y, z); };
  put(burst, AT.bed, 1.7); put(crystal, [AT.niche[0], AT.niche[1] - 0.3], 1.1); put(desk, AT.desk, 1.35);
  group.add(dark, room, ray, dome.group, burst, crystal, desk, ...puffs);
  const mine: Lamp = { x: 0, y: 3, z: 0, wide: 9, color: [0.42, 0.38, 0.4] } as unknown as Lamp; lamps.push(mine);
  return {
    group, grounded: true, lamps, early: true,
    onLand(land) { land.show('ground', false); land.show('plants', false); land.show('trees', false); },
    frame(now) {
      room.visible = there;
      const on = ROOM.on, age = on === null ? -1 : on / 1000, me = game.me?.shown, wim = companionOf(game);
      values.uOn.value = age < 0 ? -1 : age * 5.5; values.uDoors.value.set(ease(ROOM.niche) * SINKS.niche, ease(ROOM.side) * SINKS.side);
      values.uWim.value.set(wim.at.x, wim.at.y, wim.at.z, wim.clear * 0.5);
      (ray.material as THREE.MeshBasicMaterial).opacity = 0.34 + 0.03 * Math.sin(now / 1700);
      dome.group.rotation.x = -1.75 * ease(ROOM.glass); dome.pane.material.opacity = 0.55 - 0.3 * ease(ROOM.glass);
      burst.material.opacity = age < 0 ? 0 : 0.75 * Math.min(1, age * 6) * Math.exp(-age * 1.9); burst.scale.setScalar(3 + Math.max(0, age) * 5);
      desk.material.opacity = ROOM.flash * 0.7; desk.scale.setScalar(1.2 + 2 * ROOM.flash);
      // Cold mist rolls out over the floor.
      puffs.forEach((p, i) => {
        const t = age < 0 ? 1 : (age - (i % 4) * 0.16) / 3.4, a = i * 2.4; p.visible = t > 0 && t < 1;
        if (!p.visible) return;
        const far = 0.8 + 3 * (1 - (1 - t) ** 2); put(p, [AT.bed[0] + Math.sin(a) * far, AT.bed[1] + Math.cos(a) * far * 0.9], 1.1 - 0.7 * t); p.scale.set(2 + 2.4 * t, 1.4 + 1.2 * t, 1); p.material.opacity = 0.42 * Math.min(1, t * 6) * (1 - t);
      });
      const w = ROOM.whirls === null ? 0 : ROOM.whirls / 1000, shines = ROOM.whirls === null ? 0 : w < 1.5 ? w / 1.5 : Math.exp(-(w - 1.5) * 1.6);
      crystal.material.opacity = Math.min(1, ease(ROOM.niche) * 0.25 + shines); crystal.scale.setScalar(2.2 + 4 * shines + (w > 1.5 ? (w - 1.5) * 2 : 0));
      const at = shines > 0 ? crystal.position : desk.position; values.uMore.value.set(at.x, at.y, at.z, Math.max(shines, ROOM.flash) * 0.8);
      if (me) { (mine as { x: number }).x = me.x; (mine as { z: number }).z = me.z; }
      // The device gives no light yet while it sleeps.
      [2, 3, 4, 5, 6].forEach(i => { const [, , , wide] = LIGHTS[i]!; (lamps[i] as { wide: number }).wide = age < 0 ? 0.01 : wide!; });
    },
  };
}
