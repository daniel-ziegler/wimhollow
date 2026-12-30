// The mountain's dirt paths, drawn as the game draws its own (`EARTH` in src/client/view/forest/earth.ts): soft washes, crumbled spots, half-buried stones, and an edge where the grass comes back little by little. Whoever changes the one changes the other.
const rgb = n => `vec3(${[n >> 16, n >> 8 & 255, n & 255].map(v => (v / 255).toFixed(4)).join(', ')})`;
/** How far from the middle of a path the ground still knows of it, in tiles. `massif` writes it into the ground's third number, from 0 in the middle to -1 this far away. Beside a pool it counts from the shore. */
export const REACH = 3.1;
/** Most of the earth, paler where feet go, crumbled spots, where green comes through, warmer drifts, half-buried stones: in the order of `earth` in forest/style.ts, a little cooler and grayer up here. */
export const DIRT = [0xa58b6c, 0xbda284, 0x6d5142, 0x8b8a5e, 0xac8763, 0x9c9ba4], /** Between the hot springs' pale stone. */ PALE = [0xb79f7c, 0xd0b994, 0x80644c, 0x93945f, 0xc09b72, 0xb5ada4], /** In the Crystal Ravine. */ DUSKY = [0x8483a0, 0xa09fbb, 0x565272, 0x7a86a0, 0x8d7f9f, 0xa9abc0];
const CALM = .42;
/** For `more` of a place, and then PATH in its `floor`. */
export const earth = (tones = DIRT) => `
float cloud(vec2 p) { return ns(p)*.5 + ns(p*2. + 17.)*.25 + ns(p*4. + 31.)*.15 + ns(p*8. + 47.)*.1; }
vec2 clouds(vec2 p) { return vec2(cloud(p), cloud(p + 90.)); }
float crumbled(vec2 q, float group) { return smoothstep(.55, .72, cloud(q*vec2(5.2, 9.) + 3.) + (group - 1.)*.34); }
vec3 earthy(vec2 s, vec3 under, float far) {
  if (far >= ${(REACH - .05).toFixed(2)}) return under; vec3 soil[6] = vec3[6](${tones.map(rgb).join(', ')}), grass = pow(max(under, 0.), vec3(1./2.2));
  vec2 q = vec2(s.x, -s.y*.643), w = q + (clouds(q*.9) - .5)*.9; float dabs = cloud(w*vec2(1., 2.4) + 13.), fine = cloud(q*vec2(3.5, 9.) + 8.), worn = smoothstep(1.2, .2, far + (dabs - .5)*.8);
  vec3 c = mix(soil[0], soil[1], smoothstep(.42, .62, cloud(w*vec2(.36, .62) + 3.)*.55 + dabs*.25 + worn*.2)); vec2 washes = clouds(w*vec2(.45, .85) + 19.);
  c = mix(c, soil[4], smoothstep(.55, .72, washes.r)*.55); c = mix(c, soil[3], smoothstep(.5, .72, washes.g + (1. - worn)*.16)*.5);
  c *= 1. + (dabs - .5)*.22 + (fine - .5)*.13; c = mix(c, soil[2], smoothstep(.55, .75, cloud(q*vec2(1.7, 2.8) + 5.))*.32);
  // Flat stones, mostly under the earth, and all of them under it toward the edge.
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 cell = floor(q/1.25) + vec2(i, j); if (hash(cell + 19.) > .3) continue;
    vec2 e = q - (cell + .2 + .6*vec2(hash(cell), hash(cell + 41.)))*1.25; if (dot(e, e) > .3) continue;
    float own = hash(cell + 7.), t = own*.63 - .3; e.y *= 1.75; e = mat2(cos(t), sin(t), -sin(t), cos(t))*e;
    float a = atan(e.y, e.x), l = length(e) - (.13 + .17*own*own)*(1. + .13*sin(a*2. + own*6.3) + .09*sin(a*3. + own*12.6)) + .4*smoothstep(.7, 1.3, far), buried = max(0., cloud(q*2.6 + own*30.) - .5 + e.y*1.1);
    c *= 1. - .2*smoothstep(.07, 0., abs(l + .01))*step(e.y, .06); c = mix(c, mix(soil[5]*(.93 + .22*smoothstep(-.03, .06, e.y + (dabs - .5)*.12)), c, .22 + .25*own), smoothstep(.02, -.025, l + buried*.45)); }
  float group = smoothstep(.5, .72, cloud(q*vec2(.8, 1.3) + 21.)), low = crumbled(q, group), lip = crumbled(q + vec2(-.035, .04), group), show = smoothstep(1.5, .7, far)*.8;
  c = mix(c, soil[2], low*.62*show); c = mix(c, soil[1]*1.1, clamp(lip - low, 0., 1.)*.6*show);
  // Becca wanted the browns up here closer together than in the forest: everything goes this much of the way to one middle tone.
  c = mix(c, mix(soil[0], soil[1], .5), ${CALM});
  // Grass comes back little by little: a green breath over the earth, then thin strokes of it, then all of it.
  float rim = far + (cloud(w*.75 + 9.) - .5)*1.1 + (cloud(w*vec2(1., 2.4) + 13.) - .5)*.35, patches = smoothstep(.5, .74, cloud(w*vec2(.62, .95) + 24.) + (far - 1.)*.12), green = max(smoothstep(.27, 1.9, rim), patches*.6);
  float column = ns(vec2(q.x*24., q.y*2.4))*.6 + ns(vec2(q.x*47. + 5., q.y*4.))*.4 - .5, stroke = ns(q*vec2(16., 5.) + 60.)*2. - 1.;
  c = mix(c, mix(soil[3], grass, .45 + .4*green), smoothstep(0., .8, green + (dabs - .5)*.25)*.78);
  c = mix(c, grass, max(smoothstep(.5, .57, green + stroke*.32 + column*.55 - .06)*smoothstep(.1, .8, green + .15), smoothstep(.86, 1., green)));
  return pow(max(c, 0.), vec3(2.2)); }`;
export const PATH = `if (a.z <= 0.) c = earthy(q, c, -a.z*${REACH.toFixed(2)});`;
