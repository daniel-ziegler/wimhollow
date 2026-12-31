// How an oak's bark is painted: long grain in tones that run softly into each other, and lines in the bark's own color.

/** Needs hash, uToSun and uTrunk, which goes from the deepest shade to the sunniest side, and then the color of a crack. */
export const BARK = /* glsl */`uniform vec3 uToSun, uTrunk[6], uDusk[6], uBrown[6], uBark[5]; vec3 T[6]; float dusky = 0.;
float edge(float d) { float e = fwidth(d)*.75 + 1e-5; return smoothstep(-e, e, d); }
float tone(float d) { return smoothstep(-.075, .075, d); }
float pick(vec2 i, float n) { return hash(vec2(mod(i.x, n), i.y)); }
/** Smooth noise that meets itself around the trunk, n times around. */
float pn(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(pick(i, n), pick(i + vec2(1, 0), n), f.x), mix(pick(i + vec2(0, 1), n), pick(i + 1., n), f.x), f.y); }
/** What single trees multiply their colors by. */
vec3 tintOf(float tree) { return uBark[int(tree*4.999)]; }
/** way is where the bark faces, around a point on a circle, or further out for a branch, with how far along it. tree is a number of its own for each tree, which moves its grain and the edges between its tones. calm is 1 where a branch leaves the trunk, so that only the light shows there and no grain ends. */
vec3 bark(vec3 way, vec2 around, float high, float tree, float calm) {
  for (int i = 0; i < 6; i++) T[i] = dusky > 1.5 ? uBrown[i] : dusky > .5 ? uDusk[i] : uTrunk[i];
  float a = fract(tree*7.31), b = fract(tree*17.7), c = fract(tree*41.3); bool limb = length(around) > 1.5;
  // On a branch the grain runs along it, with fewer lines around it.
  float u = atan(around.y, around.x)/6.28318, y = (limb ? length(around)*1.4 : high) + floor(tree*61.)*3.7;
  float n1 = limb ? 7. : 16. + floor(b*8.), n2 = limb ? 14. : 46., n4 = limb ? 11. : 34.;
  float wide = pn(vec2(u*7., y*1.3), 7.) - .5, g = pn(vec2(u*n1 + wide*2.2, y*.95), n1) - .5, fine = pn(vec2(u*n2 + wide*3., y*2.3 + 7.), n2) - .5;
  // The edges between light and shade break up along the grain, and it is darker under the leaves.
  float busy = 1. - calm, rough = (.46 + .24*a)*(g*.62 + fine*.42)*busy, l = dot(way, uToSun) + rough + (c - .5)*.24 - .2*smoothstep(-.32, .32, high - 2.3 - .5*b + rough*.9);
  vec3 o = mix(T[0], mix(T[1], mix(T[2], T[3], tone(l - .46)), tone(l - .02)), tone(l + .42));
  o = mix(o, T[4], tone(l - .74 + .1*smoothstep(1.2, 2.2, high)));
  float broken = pn(vec2(u*9., y*1.7 + 3.), 9.), crack = edge(.05*busy - .01*calm - abs(g + .06))*edge(broken - .36);
  float thin = pn(vec2(u*n4 + wide*2.6, y*1.25 + 21.), n4) - .5, gone = pn(vec2(u*17. + 5., y*2.1 + 13.), 17.);
  crack = max(crack, edge(.05*busy - .01*calm - abs(thin - .04))*edge(gone - .5)*.62);
  o = mix(o, l > -.1 ? T[4] : T[2], edge(.04*busy - .01*calm - abs(thin + .16))*edge(.46 - gone)*edge(l + .3)*.25);
  return mix(o, mix(T[5], o, .18), crack*(dusky > .5 ? .27 : .4))*(dusky > .5 ? mix(vec3(1.), tintOf(tree), .35) : tintOf(tree)); }`;
