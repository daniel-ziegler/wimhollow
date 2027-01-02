// @ts-nocheck
// The water of the fountain: the bowl is full to its rim and spills over all around, more in some places than in others.
// It falls as a thin, uneven curtain, with a little foam and soft rings where it meets the pool, and hardly any drops.
import { at, THREE } from './kit';
import { SKY } from '../src/client/view/sky';
const blend = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const SAME = /* glsl */`uniform float uTime, uDark; const float FALL = .56;
float hash(vec2 p) { p = fract(p*vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x*p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
vec3 lit(vec3 c) { return c*mix(vec3(1.), vec3(.74, .87, 1.), uDark); }
float spill(float a) { return noise(vec2(a*2.6 + 20., uTime*.16))*.6 + noise(vec2(a*6.1 + 50., uTime*.3))*.4; } // how much water goes over the rim here
float reach(float a, float born) { return 1.5 + .10 + .13*spill(a) + .035*(noise(vec2(a*7. + 9., born*2.6)) - .5); }`;
export function flow(scene, r, u) {
  const [x, z] = at(r, u), uTime = { value: 0 }, uTile = { value: 60 }, uniforms = { uTime, uTile, uDark: SKY.uDark }, group = new THREE.Group(); group.position.set(x, 0, z); group.rotation.y = .733; scene.add(group);
  const add = (g, m, order) => { const q = new (g.index ? THREE.Mesh : THREE.Points)(g, m); q.frustumCulled = false; q.renderOrder = order; group.add(q); return q; };
  // the curtain, from inside the rim over its top and down; its seam is at the back
  const pos = [], id = [], n = 18, m = 200; for (let i = 0; i <= n; i++) for (let k = 0; k <= m; k++) pos.push(i / n, (k / m - .5) * 6.28318, 0); for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const q = i * (m + 1) + k; id.push(q, q + 1, q + m + 1, q + 1, q + m + 2, q + m + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(id);
  add(g, new THREE.ShaderMaterial({ ...blend, side: THREE.DoubleSide, uniforms, vertexShader: SAME + /* glsl */`varying float vAngle, vFall, vOver; void main() { float a = position.y, over = min(1., position.x/.25), f = max(0., (position.x - .25)/.75), born = uTime - f*FALL, out_ = mix(1.28, 1.51, over), y = 1.492 + .052*sin(over*1.5708);
  out_ += (reach(a, born) - 1.5)*f; y -= .745*f*f; vAngle = a; vFall = f; vOver = over; gl_Position = projectionMatrix*modelViewMatrix*vec4(sin(a)*out_, y, cos(a)*out_, 1.); }`,
    fragmentShader: SAME + /* glsl */`varying float vAngle, vFall, vOver; void main() { float born = uTime - vFall*FALL, a = vAngle + .025*sin(born*5. + vAngle*9.)*vFall, much = spill(vAngle);
  float strand = noise(vec2(a*13., born*2.4))*.55 + noise(vec2(a*31. + 7., born*4.4))*.45, there = strand*.62 + much*.62;
  if (vFall > 0. && there < mix(.34, .55, smoothstep(0., 1., vFall))) discard; // it thins out the farther it falls
  float shine = noise(vec2(a*19. + 60., born*3.1)); vec3 c = mix(vec3(.38, .72, .76), vec3(.58, .84, .87), smoothstep(.36, .56, shine)); c = mix(c, vec3(.80, .95, .97), smoothstep(.70, .80, shine)*(.35 + .65*vFall));
  gl_FragColor = vec4(lit(c), smoothstep(0., .8, vOver)*mix(.70, .86, smoothstep(.4, .7, strand))); }` }), 4);
  // very few drops, small and low
  const dp = []; for (let i = 0; i < 22; i++) dp.push(Math.random(), Math.random(), Math.random()); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3));
  add(e, new THREE.ShaderMaterial({ ...blend, depthWrite: false, uniforms, vertexShader: SAME + /* glsl */`uniform float uTile; void main() { float life = .34 + .16*position.y, at = uTime/life + position.x*7., k = mod(floor(at), 97.), t = fract(at), h1 = hash(vec2(position.x*91. + k, position.y*37.)), h2 = hash(vec2(position.y*53. + k, position.z*71.)), a = (h1 - .5)*6.28318, out_ = reach(a, uTime - t*life - FALL) + (.04 + .2*h2)*t;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(sin(a)*out_, .81 + (.05 + .13*h2)*4.*t*(1. - t), cos(a)*out_, 1.); gl_PointSize = spill(a) < .42 ? 0. : max(1.5, uTile*mix(.028, .05, h2)*(1. - .4*t)); }`,
    fragmentShader: SAME + 'void main() { if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(lit(vec3(.88, .97, .99)), .85); }' }), 5);
  // the pool and the water in the bowl
  const still = (rad, y, body) => add(new THREE.CircleGeometry(rad, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ ...blend, depthWrite: false, uniforms, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', fragmentShader: SAME + 'varying vec2 vAt; void main() { float d = length(vAt), a = atan(vAt.x, vAt.y), bent = noise(vAt*2.7 + vec2(uTime*.3, -uTime*.24)) - .5; ' + body + ' }' }), 3).position.y = y;
  still(3.24, .8, /* glsl */`float land = reach(a, uTime - FALL), off = d - land, much = spill(a), ring = 0.;
  for (int k = 0; k < 3; k++) { float at = uTime*.36 + float(k)*.3333, t = fract(at), e = abs(off + bent*.3 - t*1.35), broken = noise(vec2(a*2.2 + float(k)*9., floor(at)*5.)); ring = max(ring, (1. - smoothstep(.012, .036, e))*(1. - t)*smoothstep(.36, .56, broken)); }
  float boil = noise(vAt*9. + vec2(uTime*1.7, -uTime*1.2))*.55 + noise(vAt*19. - vec2(uTime*2.3, uTime*1.9))*.45, wide = .05 + .12*much, foam = smoothstep(.0, .10, boil - .30 - abs(off - .02)/wide*.30)*smoothstep(.28, .46, much);
  float w = max(ring*.5, foam*.8); gl_FragColor = vec4(lit(mix(vec3(.62, .87, .89), vec3(.90, .98, .99), foam)), w);`);
  still(1.42, 1.492, /* glsl */`float ring = 0.; for (int k = 0; k < 2; k++) { float at = uTime*.3 + float(k)*.5, t = fract(at), e = abs(d + bent*.22 - .3 - t*1.1), broken = noise(vec2(a*1.8 + float(k)*9., floor(at)*5.)); ring = max(ring, (1. - smoothstep(.010, .032, e))*sin(t*3.14)*smoothstep(.36, .56, broken)); } gl_FragColor = vec4(lit(mix(vec3(.33, .70, .72), vec3(.70, .91, .93), ring*.6)), 1.);`);
  return (now, tile) => { uTime.value = now / 1000 % 900; uTile.value = tile; };
}
