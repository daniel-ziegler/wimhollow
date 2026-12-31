// What the three lamps of a camp do for its leader (rules/features/camp-grounds/lamps.ts), so that nobody misses it: a stream of light from each lamp to the leader, thin strands in a torn veil that light the ground they pass,
// and on the leader itself flames for red, a shell for gold, and for green a wave that comes along the beam and rises around it as it heals.
import * as THREE from 'three';
import { heightAt } from '../mountain/ground';
import { COLORS } from '../palette';
import { Batch } from '../ink';
import { bare, join, part } from '../shapes';

const { golds, corals, teals, violets } = COLORS;
export type BeamLook = 'lampred' | 'lampgold' | 'lampteal';
const TONES: Record<BeamLook, number> = { lampred: corals[2], lampgold: golds[1], lampteal: teals[2] };
/** In tiles: how high a stream begins and ends, and how far it rises in between. HEALS: seconds that a wave takes. */
const FROM = 1.75, TO = 0.95, RISES = 2.2, PARTS = 72, HEALS = 0.9;
/** From the ground to the camera, which never turns. */
const TO_CAMERA = new THREE.Vector3(0.5, 0.75, 0.55).normalize();
/** Light lies over the land and lets it shine through: `solid` is how much of what is behind it goes. */
const LIGHT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
const NOISE = `float hash(vec2 p) { p = fract(p*vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x*p.y); }
float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
float mist(vec2 p) { return .6*cloud(p) + .28*cloud(p*2.1 + 7.) + .12*cloud(p*4.3 + 3.); }
`;

/** What a stream is made of, all in one mesh: its light on the ground below, a torn veil of mist, and three thin strands that wind around each other through the air. */
const GROUND = 0, VEIL = 1, STRANDS = [2, 3, 4];
function stream(color: number, nth: number) {
  const g = new THREE.BufferGeometry(), uv: number[] = [], kind: number[] = [], index: number[] = [];
  for (const k of [GROUND, VEIL, ...STRANDS]) { const first = kind.length; for (let i = 0; i <= PARTS; i++) { uv.push(i / PARTS, -1, i / PARTS, 1); kind.push(k, k); if (i < PARTS) { const a = first + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(kind.length * 3), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1)); g.setIndex(index);
  const material = new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uTone: { value: new THREE.Color(color) }, uAge: { value: 0 }, uMuch: { value: 1 }, uLong: { value: 1 }, uWave: { value: -1 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uLow: { value: new THREE.Vector2() }, uCam: { value: TO_CAMERA }, uSeed: { value: nth * 3.7 } },
    vertexShader: `attribute float kind; varying vec2 vP; varying float vKind, vNear; uniform vec3 uA, uB, uCam; uniform vec2 uLow; uniform float uAge, uLong, uSeed;
vec3 path(float t) { vec3 p = mix(uA, uB, t); p.y += ${RISES.toFixed(1)}*4.*t*(1. - t) + .16*sin(t*uLong*.7 - uAge*.8 + uSeed)*sin(3.1416*t); return p; }
vec3 winds(float t, float k) {
  vec3 d = normalize(path(t + .01) - path(t - .01)), a = normalize(cross(d, vec3(0., 1., 0.))), b = cross(a, d);
  float s = t*uLong, turn = s*.85 - uAge*1.05 + k*2.094 + uSeed, out_ = .4*sin(3.1416*min(1., t*1.04))*(.72 + .28*sin(s*.6 + k*1.9 - uAge*.5));
  return path(t) + (a*cos(turn) + b*sin(turn))*out_;
}
void main() {
  float t = uv.x, side = uv.y; vP = uv; vKind = kind; vNear = 0.; vec3 p;
  if (kind < .5) { p = path(t); vec3 d = normalize(uB - uA); p.y = mix(uLow.x, uLow.y, t) + .05; p += normalize(cross(d, vec3(0., 1., 0.)))*side*1.25; }
  else if (kind < 1.5) { p = path(t); p += normalize(cross(path(t + .01) - path(t - .01), uCam))*side*(.5 + .3*sin(3.1416*t)); }
  else { float k = kind - 2.; p = winds(t, k); vNear = dot(p - path(t), uCam)*2.; p += normalize(cross(winds(t + .008, k) - winds(t - .008, k), uCam))*side*(.05 + .035*sin(t*uLong*1.3 - uAge*1.7 + k*2.)); }
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p, 1.);
}`,
    fragmentShader: `varying vec2 vP; varying float vKind, vNear; uniform vec3 uTone; uniform float uAge, uLong, uWave, uSeed, uMuch;
${NOISE}
void main() {
  float s = vP.x*uLong, v = abs(vP.y), ends = smoothstep(0., .07, vP.x)*(1. - smoothstep(.93, 1., vP.x));
  // Something wanders along inside of it toward the leader, and the wave of the green one with it.
  float swell = .5 + .5*sin(s*.55 - uAge*1.9 + uSeed), wave = uWave < 0. ? 0. : exp(-pow((s - uWave*uLong)/1.3, 2.));
  vec3 pale = mix(uTone, vec3(1., .98, .9), .6), tone; float a, solid;
  if (vKind < .5) { float n = mist(vec2(s*.5 - uAge*.35, vP.y*1.1 + uSeed)); a = (1. - smoothstep(.1, 1., v + .5*(n - .4)))*(.27 + .13*swell + .3*wave); tone = uTone; solid = .7; }
  else if (vKind < 1.5) { float n = mist(vec2(s*.62 - uAge*.6, vP.y*1.5 + uSeed + uAge*.08)), e = (1. - v)*.95 + (n - .5)*1.15; a = .24*smoothstep(.3, .52, e) + .18*smoothstep(.62, .8, e) + .1*swell*smoothstep(.5, .8, e) + .35*wave*smoothstep(.2, .6, e); tone = mix(uTone, pale, .35*smoothstep(.6, .9, e) + .4*wave); solid = .85; }
  else { a = (1. - smoothstep(.45, 1., v))*(.42 + .34*swell + .22*vNear + .5*wave); tone = mix(uTone, pale, .1 + .6*swell*swell + .3*wave); solid = .95; }
  a = clamp(a, 0., 1.)*ends*uMuch;
  gl_FragColor = vec4(tone, 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb*a, a*solid);
}` });
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6;
  return mesh;
}

/** Light that lies on the ground around a lamp or stands in the air around its flame: uneven, slowly turning, and never the same twice. */
export function lampLight(color: number, upright = false) {
  const material = new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uTone: { value: new THREE.Color(color) }, uAge: { value: 0 }, uMuch: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main() { vP = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uTone; uniform float uAge, uMuch;
${NOISE}
void main() {
  float r = length(vP); vec2 way = r > .001 ? vP/r : vec2(1., 0.);
  // Rays that come and go, by the way they point, so that nothing shows a seam.
  float rays = mist(way*1.9 + vec2(uAge*.13, -uAge*.1)), drift = mist(vP*2.2 + vec2(-uAge*.12, uAge*.2)), e = 1. - r*(1.18 - .5*rays) - .22*drift;
  float a = ${upright ? '.2*smoothstep(0., .5, e) + .3*smoothstep(.45, .95, e)' : '.2*smoothstep(0., .22, e) + .2*smoothstep(.2, .5, e) + .24*smoothstep(.5, .85, e)'};
  a *= uMuch*(1. - smoothstep(.85, 1., r));
  gl_FragColor = vec4(mix(uTone, vec3(1., .98, .9), .3*smoothstep(.6, .95, e)), 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb*a, a*.85);
}` });
  const shape = new THREE.PlaneGeometry(2, 2); if (!upright) shape.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(shape, material); mesh.renderOrder = upright ? 6 : -3; mesh.visible = false; mesh.frustumCulled = false;
  if (upright) mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), TO_CAMERA);
  return mesh;
}

/** What shines out of a gate once it is open, so that everyone sees from afar where it goes on: a tall light that stands in the opening, and its shine on the ground before it. */
export function gateLight() {
  const group = new THREE.Group(), tone = violets[2], ground = lampLight(tone), material = new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uTone: { value: new THREE.Color(tone) }, uAge: { value: 0 }, uMuch: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main() { vP = vec2(uv.x*2. - 1., uv.y); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform vec3 uTone; uniform float uAge, uMuch;
${NOISE}
void main() {
  // Wide below and thinner above, with veils that rise in it. It runs out before each edge of its card.
  float side = abs(vP.x)/(.92 - .22*vP.y), veil = mist(vec2(vP.x*2.6, vP.y*2.2 - uAge*.35)), e = 1. - side + .35*(veil - .5);
  float a = (.34*smoothstep(0., .4, e) + .3*smoothstep(.4, .95, e))*smoothstep(0., .08, vP.y)*(1. - smoothstep(.35, 1., vP.y + .25*(veil - .5)))*(1. - smoothstep(.88, 1., abs(vP.x)));
  a *= uMuch;
  gl_FragColor = vec4(mix(uTone, vec3(1., .98, .9), .15 + .5*smoothstep(.5, 1., e)), 1.);
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb*a, a*.75);
}` });
  const stands = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 8.5).translate(0, 4.25, 0), material); stands.renderOrder = 6; stands.frustumCulled = false; stands.rotation.y = Math.atan2(TO_CAMERA.x, TO_CAMERA.z);
  group.add(stands, ground); group.visible = false;
  return {
    group,
    /** since: when it opened, for whoever saw that. */
    frame(at: { x: number; z: number } | null, now: number, since: number) {
      group.visible = !!at;
      if (!at) return;
      const much = Math.min(1, Math.max(0, (now - since - 500) / 900)), y = heightAt(at.x, at.z), breath = 1 + 0.06 * Math.sin(now / 800);
      stands.position.set(at.x, y, at.z); material.uniforms.uMuch!.value = much; material.uniforms.uAge!.value = now / 1000 % 1000;
      ground.visible = true; ground.position.set(at.x, y + 0.06, at.z); ground.scale.setScalar(5.4 * breath); ground.material.uniforms.uMuch!.value = much; ground.material.uniforms.uAge!.value = now / 1000 % 1000;
    },
  };
}

export function lampBeams() {
  const group = new THREE.Group(), beams = Object.fromEntries((Object.keys(TONES) as BeamLook[]).map((look, n) => [look, stream(TONES[look], n)])) as Record<BeamLook, ReturnType<typeof stream>>;
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1.25, 30, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTone: { value: new THREE.Color(golds[1]) }, uAge: { value: 0 } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main() { vN = normalize(normalMatrix*normal); vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: `varying vec3 vN; varying vec3 vP; uniform vec3 uTone; uniform float uAge;
void main() { float edge = 1. - abs(vN.z), rim = smoothstep(.55, .8, edge), band = smoothstep(.9, .96, sin(vP.y*4.2 - uAge*2.4)); gl_FragColor = vec4(mix(uTone, vec3(1., .97, .8), .45*band), .3 + .65*rim + .3*band);
  #include <colorspace_fragment>
}` }));
  shell.visible = false; shell.renderOrder = 5;
  const flame = (color: number) => { const shape = new THREE.ConeGeometry(0.23, 0.95, 9).translate(0, 0.47, 0); return new Batch(join([bare(part(shape, color))]), true); };
  const flames = [flame(corals[2]), flame(golds[2])], rings = new Batch(join([bare(part(new THREE.TorusGeometry(1, 0.055, 8, 40).rotateX(Math.PI / 2), teals[2]))]), true);
  group.add(shell, rings.group, ...flames.map(f => f.group), ...Object.values(beams));
  const one = new THREE.Matrix4();
  let healed = -1e9, seen = 0;
  return {
    group,
    /** The leader got some of its health back. */
    heals() { healed = seen; },
    /** The lamps that burn, and where their leader is, or null once nobody is left to help. */
    frame(now: number, links: readonly (readonly [x: number, z: number, look: BeamLook, to: number, ...rest: unknown[]])[], leader: { x: number; z: number } | null, /** How brightly each burns. */ bright: (look: BeamLook) => number = () => 1) {
      seen = now;
      const has = new Set(leader ? links.map(l => l[2]) : []), age = now / 1000 % 1000, heal = (now - healed) / 1000 / HEALS, y = leader ? heightAt(leader.x, leader.z) : 0;
      for (const look of Object.keys(beams) as BeamLook[]) {
        const mesh = beams[look], link = links.find(l => l[2] === look);
        mesh.visible = !!link && !!leader;
        if (!link || !leader) continue;
        const u = mesh.material.uniforms, low = heightAt(link[0], link[1]);
        (u.uA!.value as THREE.Vector3).set(link[0], low + FROM, link[1]); (u.uB!.value as THREE.Vector3).set(leader.x, y + TO, leader.z); (u.uLow!.value as THREE.Vector2).set(low, y);
        u.uAge!.value = age; u.uMuch!.value = bright(look); u.uLong!.value = Math.hypot(leader.x - link[0], leader.z - link[1]); u.uWave!.value = look === 'lampteal' && heal < 1 ? heal : -1;
      }
      shell.visible = has.has('lampgold') && !!leader;
      if (leader) { shell.position.set(leader.x, y + 0.75, leader.z); (shell.material as THREE.ShaderMaterial).uniforms.uAge!.value = age; }
      flames.forEach((batch, k) => batch.place(!leader || !has.has('lampred') ? [] : Array.from({ length: 9 }, (_, i) => { const way = i / 9 * Math.PI * 2 + k * 0.3, tall = (k ? 0.65 : 1.15) * (0.8 + 0.3 * Math.sin(now / 90 + i * 2.3)), out = 0.98 - k * 0.08; return one.clone().makeScale(1 - k * 0.3, tall, 1 - k * 0.3).setPosition(leader.x + Math.sin(way) * out, y, leader.z + Math.cos(way) * out); })));
      rings.place(!leader || !has.has('lampteal') ? [] : [0, 0.33, 0.66].map(from => { const t = (now / 1500 + from) % 1, size = (heal < 1.4 ? 1.35 : 0.95) * Math.min(1, t * 5, (1 - t) * 5); return one.clone().makeScale(size, 1, size).setPosition(leader.x, y + 0.1 + 1.7 * t, leader.z); }));
    },
  };
}
