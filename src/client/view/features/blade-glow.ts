// Shadow power on the scissors of the Midnight Seamantis: a flame in her own dark red around both blades, which flares up when her own shadow is about to repeat what she does.
import * as THREE from 'three';
import { WINE } from './midnight';
import { PAINT, rgb } from './wim';

export class BladeGlow {
  private readonly own = { uTips: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uK: { value: 0 }, uWide: { value: 0.5 }, uTime: { value: 0 }, uHeart: rgb(0xffe6e4), uMain: rgb(0xe0506a), uDeep: rgb(WINE.deep) };
  readonly mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    ...PAINT, uniforms: this.own,
    // A flat piece of the screen around the pivot and both tips. All distances are in tiles, as they look from the camera.
    vertexShader: /* glsl */`uniform vec3 uTips[3]; uniform float uWide; out vec2 vP; flat out vec2 vA; flat out vec2 vB; flat out vec2 vC;
      void main() {
        vec2 low = vec2(1e6), high = vec2(-1e6), at[3]; float near = 1e6, tall = projectionMatrix[1][1], shape = projectionMatrix[1][1]/projectionMatrix[0][0], w = 1.;
        for (int i = 0; i < 3; i++) { vec4 c = projectionMatrix*viewMatrix*vec4(uTips[i], 1.); if (i == 0) w = c.w; at[i] = c.xy/c.w*vec2(shape, 1.)*w/tall; near = min(near, c.z/c.w); low = min(low, at[i]); high = max(high, at[i]); }
        vA = at[0]; vB = at[1]; vC = at[2]; vP = mix(low - uWide*1.6, high + uWide*1.6, position.xy*.5 + .5);
        gl_Position = vec4(vP*tall/w/vec2(shape, 1.), near - .0004, 1.);
      }`,
    fragmentShader: /* glsl */`in vec2 vP; flat in vec2 vA; flat in vec2 vB; flat in vec2 vC; uniform float uK, uWide, uTime; uniform vec3 uHeart, uMain, uDeep; out vec4 o;
      // How far it is to a blade, and how far along. Above the blade the flame reaches further.
      vec2 to(vec2 p, vec2 a, vec2 b) { vec2 w = b - a; float t = clamp(dot(p - a, w)/max(1e-4, dot(w, w)), 0., 1.); vec2 d = p - a - w*t; if (d.y > 0.) d.y *= .62; return vec2(length(d), t); }
      void main() {
        vec2 one = to(vP, vA, vB), two = to(vP, vA, vC), n = one.x < two.x ? one : two;
        float licks = .5 + .28*sin(vP.x*9. + sin(vP.y*5. - uTime*7.)*1.4) + .22*sin(vP.y*13. - uTime*11. + vP.x*4.), wide = uWide*(.45 + .55*licks)*(.35 + .65*uK)*smoothstep(-.1, .45, n.y)*(1.15 - .3*n.y);
        float f = n.x/max(1e-3, wide), body = 1. - smoothstep(.72, 1., f), heart = 1. - smoothstep(.12, .42, f);
        vec3 c = mix(mix(uDeep, uMain, 1. - smoothstep(.35, .95, f)), uHeart, heart*(.35 + .5*uK));
        // Right on the blade it is thinner, so that the metal shows through.
        float a = (body*.62 + heart*.25)*min(1., uK*1.6)*mix(.4, 1., smoothstep(.08, .36, f)), halo = exp(-n.x*n.x/(uWide*uWide)*2.2)*.3*uK*smoothstep(-.1, .4, n.y);
        o = vec4(c*a + uMain*halo*(1. - a), a + halo*.35*(1. - a));
      }`,
  }));
  private much = 0;
  constructor() { this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false; }
  /** much: how strongly it burns, 0 for not at all and 1 for a strike that comes back. */
  frame(pivot: THREE.Vector3, tips: readonly [THREE.Vector3, THREE.Vector3], much: number, now: number, seconds: number, size: number) {
    this.much += (much - this.much) * (1 - Math.exp(-seconds * (much > this.much ? 9 : 4)));
    const { uTips, uK, uWide, uTime } = this.own; this.mesh.visible = this.much > 0.02;
    uTips.value[0]!.copy(pivot); uTips.value[1]!.copy(tips[0]); uTips.value[2]!.copy(tips[1]);
    uK.value = this.much * (1 + 0.08 * Math.sin(now / 90)); uWide.value = 0.42 * size; uTime.value = now / 1000 % 1000;
  }
}
