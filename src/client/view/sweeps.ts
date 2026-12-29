// The light that runs over the soil of half a planter while someone holds E, before the seeds go in (client/filling.ts).
import * as THREE from 'three';
import { sweepsOf } from '../filling';
import type { Game } from '../game';
import { aboveYou } from './mountain/ground';
import { SOIL } from './planter';

/** In tiles: how far it stays from the wood around the soil, and how high it lies over it. */
const RIM = 0.11, OVER = 0.05;

export class Sweeps {
  readonly group = new THREE.Group();
  private readonly strips: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  constructor(private readonly game: Game) {}

  frame() {
    const sweeps = sweepsOf(this.game);
    while (this.strips.length < sweeps.length) { const strip = this.strip(); this.strips.push(strip); this.group.add(strip); }
    this.strips.forEach((strip, i) => {
      const s = sweeps[i];
      strip.visible = !!s;
      if (!s) return;
      const wide = s.wide - RIM * 2, deep = s.deep - RIM * 2, along = s.wide >= s.deep;
      strip.position.set(s.x, aboveYou(s.x, s.z) + SOIL + OVER, s.z); strip.scale.set(wide, 1, deep);
      const { uSize, uAlong, uK, uShows } = strip.material.uniforms;
      uSize!.value.set(wide, deep); uAlong!.value = (along ? 1 : 2) * (s.back ? -1 : 1); uK!.value = s.k; uShows!.value = s.shows;
    });
  }
  private strip() {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, uniforms: { uSize: { value: new THREE.Vector2(1, 1) }, uAlong: { value: 1 }, uK: { value: 0 }, uShows: { value: 0 } },
      vertexShader: /* glsl */`out vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`,
      // Round corners, and a brighter edge where it runs. The edge isn't quite straight, like a furrow.
      fragmentShader: /* glsl */`in vec2 vAt; uniform vec2 uSize; uniform float uAlong, uK, uShows; out vec4 o;
        void main() {
          vec2 at = vAt*uSize, d = abs(at) - uSize*.5 + .1; if (length(max(d, 0.)) > .1) discard;
          bool x = abs(uAlong) < 1.5; float way = sign(uAlong), run = x ? at.x : at.y, side = x ? at.y : at.x, far = x ? uSize.x : uSize.y;
          float gone = run*way + far*.5, to = uK*(far + .1) + .025*sin(side*14.), left = to - gone; if (left < 0.) discard;
          float edge = uK < 1. ? 1. - smoothstep(.05, .13, left) : 0.;
          o = vec4(mix(vec3(1., .9, .55), vec3(1., .99, .88), edge), mix(.72, 1., edge)*uShows);
        }` }));
    strip.renderOrder = 2;
    return strip;
  }
}
