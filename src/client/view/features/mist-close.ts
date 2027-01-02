// What closes around you once you are deep in the mist. It has a canvas of its own in front of the hearts, buttons and names,
// so that the billows roll over those too, from the edges of the screen to the middle, until all is white.
import * as THREE from 'three';
import { STRONG } from '../../speed';
import { COLORS } from '../palette';
import { SKY } from '../sky';

/** Shared with the sheets in mist.ts. */
export const MIST_GLSL = /* glsl */`precision highp float; uniform float uTime; uniform vec3 uPale[3], uTint;
/** The mist takes on the color of the time of day, but stays paler than the land around it. */
vec3 dim(vec3 c) { return c*mix(uTint, vec3(1.), .16); }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
/** Round billows from 0 to 1 that drift slowly. */
float billow(vec2 p) { float a = ns(p*.33 + vec2(uTime*.05, -uTime*.03)), b = abs(ns(p*.8 - vec2(uTime*.06, uTime*.02))*2. - 1.), c = abs(ns(p*1.9 + uTime*.05)*2. - 1.); return a*.6 + (1. - b)*.28 + (1. - c)*.12; }
vec3 screen(vec3 c) { return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }`;

const CORNERS = /* glsl */`#version 300 es
out vec2 vAt; void main() { vAt = vec2(gl_VertexID & 1, gl_VertexID >> 1)*4. - 1.; gl_Position = vec4(vAt, 0., 1.); }`;
const PAINT = /* glsl */`#version 300 es
${MIST_GLSL}
uniform float uCover, uWide; in vec2 vAt; out vec4 o;
void main() {
  float near = 1. - min(1., length(vAt)*.8), c = uCover*2.1 - near*.95 - billow(vAt*vec2(uWide, 1.)*5.)*.75, e = fwidth(c) + 1e-4, a = 0.;
  // Four thin banks, one behind the other, each a flat step.
  for (int i = 0; i < 4; i++) a = mix(a, 1., smoothstep(-e, e, c - float(i)*.17)*.42);
  a = mix(a, 1., smoothstep(.58, 1., uCover));
  // All white is white at night too.
  vec3 color = mix(uPale[1], uPale[2], smoothstep(.34 - e, .34 + e, c)*.6);
  o = vec4(screen(mix(dim(color), color, smoothstep(.55, 1., uCover)))*a, a); }`;

export class ClosingMist {
  private readonly canvas = document.createElement('canvas');
  private readonly gl: WebGL2RenderingContext | null;
  private readonly at: Record<'uTime' | 'uPale' | 'uTint' | 'uCover' | 'uWide', WebGLUniformLocation | null> | null = null;

  constructor() {
    const { canvas } = this, gl = this.gl = canvas.getContext('webgl2', { depth: false, antialias: false, ...STRONG });
    canvas.id = 'closing-mist'; canvas.hidden = true;
    canvas.style.cssText = 'position: fixed; inset: 0; z-index: 9; width: 100%; height: 100%; pointer-events: none;';
    document.body.append(canvas);
    if (!gl) return;
    const program = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, CORNERS], [gl.FRAGMENT_SHADER, PAINT]] as const) {
      const shader = gl.createShader(kind)!;
      gl.shaderSource(shader, text); gl.compileShader(shader); gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const find = (name: string) => gl.getUniformLocation(program, name);
    this.at = { uTime: find('uTime'), uPale: find('uPale'), uTint: find('uTint'), uCover: find('uCover'), uWide: find('uWide') };
    gl.uniform3fv(this.at.uPale, COLORS.mist.flatMap(c => new THREE.Color(c).toArray()));
  }

  /** cover is how far it has closed, from 0 to 1. */
  frame(seconds: number, cover: number) {
    const { canvas, gl, at } = this;
    canvas.hidden = cover <= 0;
    if (cover <= 0) return;
    // Nothing under the white can be pressed.
    canvas.style.pointerEvents = cover >= 1 ? 'auto' : 'none';
    // Without its own drawing it is a plain sheet that fades in.
    if (!gl || !at || gl.isContextLost()) { canvas.style.background = `#${new THREE.Color(COLORS.mist[1]).getHexString()}`; canvas.style.opacity = `${cover}`; return; }
    const sharp = Math.min(devicePixelRatio, 1.5), wide = Math.round(innerWidth * sharp), high = Math.round(innerHeight * sharp);
    if (canvas.width !== wide || canvas.height !== high) { canvas.width = wide; canvas.height = high; gl.viewport(0, 0, wide, high); }
    gl.uniform1f(at.uTime, seconds); gl.uniform1f(at.uCover, cover); gl.uniform1f(at.uWide, wide / high);
    gl.uniform3fv(at.uTint, SKY.uTint.value.toArray());
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
