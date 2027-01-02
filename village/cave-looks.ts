// @ts-nocheck
// The light of each cave, and where it ends in the dark: spots [r, u, wide, deep] that are seen, and from which height on it gets dark.
const MID = 48, CAM = 42 * Math.PI / 180, f = v => v.toFixed(5), RX = Math.cos(CAM), RZ = -Math.sin(CAM), DX = Math.sin(CAM), DZ = Math.cos(CAM);
export const Y0 = 4, VOID = [.0062, .0048, .0125];
const look = ({ spots, top = [5, 7.5], tint, sun = [2.5, 2.5, 2.2], shade = [.62, .66, .95], moss = 0, from = [-.35, 1, -.3] }) => ({ moss, sun: from,
  light: { sun, shade, tint, top: [1, 1, 1], dark: 1, mist: 0, moon: 0, late: 1 },
  fade: `const vec3 VOID = vec3(${VOID.map(f)}); float seen(vec3 p) { vec2 q = p.xz - ${f(MID)}; q = vec2(q.x*${f(RX)} + q.y*(${f(RZ)}), q.x*${f(DX)} + q.y*${f(DZ)}); float s = 0.; ${spots.map(([r, u, w, d, e = .3]) => `s = max(s, 1. - smoothstep(${f(1 - e)}, 1., length((q - vec2(${f(r)}, ${f(u)}))/vec2(${f(w)}, ${f(d)}))));`).join(' ')} return s*(1. - smoothstep(${f(Y0 + top[0])}, ${f(Y0 + top[1])}, p.y)); }` });
export const LOOKS = {
  room1: look({ spots: [[0, -.6, 10.6, 10.4, .3], [8.2, -3.9, 2.5, 2.5, .5]], top: [4.6, 7.4], tint: [.3, .32, .46], moss: -.1, sun: [1.25, 1.15, .95] }),
  rootsb: look({ spots: [[0, -1.5, 9.2, 9.2, .36]], top: [4.6, 7.4], tint: [.3, .32, .46], moss: -.1, sun: [1.25, 1.15, .95] }),
  roots: look({ spots: [[0, -1.5, 8.5, 9, .36]], top: [4.6, 7.4], tint: [.3, .32, .46], moss: -.05 }),
  vault: look({ spots: [[0, -1.5, 8.3, 9.2, .3]], top: [5, 7.6], tint: [.27, .27, .44], moss: -.1 }),
  crystal: look({ spots: [[0, -1.5, 8.7, 9, .36]], top: [4.6, 7.4], tint: [.27, .3, .52], moss: -1 }),
  guardian: look({ spots: [[0, -1.5, 10.4, 10.5, .32]], top: [7, 9.6], tint: [.25, .31, .43], moss: -.13, from: [.1, 1, -.12] }),
};
