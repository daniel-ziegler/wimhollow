// Plant drawings, made with code when the page loads. They come from the cottage world that set the art style.
// In each drawing red is light and dark, green is where the petal color goes, blue is outline, and alpha is the shape.
// The last three are what grows around a plant's foot. There, green is where bare soil goes instead of grass.
import { seeded } from '../../../rules/map';

export const STAMPS = ['leaves', 'grass', 'fern', 'lupin', 'foxglove', 'daisy', 'broad', 'wild', 'reed', 'solid', 'poppy', 'iris', 'dots', 'pad', 'lily', 'platter', 'rose', 'foot', 'widefoot', 'mound', 'withy', 'withytip', 'lance', 'ribbon'] as const;
export type Stamp = (typeof STAMPS)[number];
export const ACROSS = 4, DOWN = 6; // stamps along the sheet's sides
const CELL = 512, S = 512; // each is drawn on a 512 grid
/** How wide every line is, times the width that each drawing gives it, and in softly shaded drawings. */
const LINES = 0.7, SOFT_LINES = 0.5;
/** Drawings that are shaded softly, and how much of that their petals get, from 0 to 1. Tall flowers stand in crowds, where all of it is too much. The rest keep flat steps of color. */
const SOFT: Partial<Record<Stamp, number>> = { grass: 1, fern: 1, broad: 1, reed: 1, daisy: 1, poppy: 1, iris: 1, lily: 1, dots: 1, withy: 1, withytip: 1, lance: 1, ribbon: 1, wild: 0.5, lupin: 0.5, foxglove: 0.5 };
/** Tall flowers get lighter from their lowest blossoms to their tips. */
const SPIKES: readonly Stamp[] = ['lupin', 'foxglove'];
type Point = readonly [x: number, y: number];

/** Where a stem leaves the ground. A clump is round, so its stems start further up at the sides, and no two at the same height. */
const root = (x: number, i: number) => 494 - 46 * ((x - 256) / 160) ** 2 - 30 * ((i * 0.618) % 1);

/** often: its pixels are read back, which is slow for one that the graphics chip keeps. */
const canvas = (size: number, tall = size, often = false) => {
  const c = document.createElement('canvas');
  c.width = size; c.height = tall;
  return [c, c.getContext('2d', { willReadFrequently: often })!] as const;
};

/** only: leaves the others out, which take a while. */
export function drawStamps(only?: ReadonlySet<Stamp>): HTMLCanvasElement {
  const [sheet, page] = canvas(CELL * ACROSS, CELL * DOWN, true), [layer, onLayer] = canvas(S, S, true), [shadow, onShadow] = canvas(S, S, true);
  const random = seeded(77), between = (a: number, b: number) => a + (b - a) * random();
  /** What each part of a soft drawing throws on the parts behind it. White is no shade. */
  const [, dim] = canvas(S, S, true);
  let g = page, lineWidth = 0, lineDark = 0, soft = 0, cellX = 0, cellY = 0;

  const pen = (width: number, dark: number) => { lineWidth = width; lineDark = dark; };
  const fill = (light: number, petal = 0) => {
    const step = petal > 0.5 ? (light < 0.9 ? 0.86 : 1.08) : light < 0.7 ? 0.7 : light < 0.84 ? 0.84 : 1.02;
    g.fillStyle = `rgb(${step * 128},${petal * 255},0)`;
  };
  const outline = (petal: number) => {
    if (!lineWidth) return;
    g.strokeStyle = `rgb(120,${petal * 255},${lineDark * 255})`; g.lineWidth = lineWidth * 2 * LINES; g.lineJoin = 'round'; g.stroke();
  };

  const tone = (light: number, petal: number) => `rgb(${Math.min(1.98, light) * 128},${petal * 255},0)`;
  const shades = (gradient: CanvasGradient, petal: number, ...stops: readonly (readonly [at: number, light: number])[]) => { for (const [at, light] of stops) gradient.addColorStop(at, tone(light, petal)); return gradient; };
  /** One shape of a soft drawing: its shade on what is behind it, its fine line, and its colors. */
  const shaded = (shape: Path2D, colors: CanvasGradient, petal: number, dark: number, blur: number, down: number) => {
    if (g === page) {
      const at = page.getTransform(); at.e -= cellX; at.f -= cellY; dim.save(); dim.setTransform(at);
      dim.shadowColor = `rgba(0,0,0,${dark})`; dim.shadowBlur = blur; dim.shadowOffsetX = down / 2; dim.shadowOffsetY = down; dim.fill(shape); dim.restore();
    }
    // Lines around single petals are finer and fainter than those around leaves.
    if (lineWidth) { g.strokeStyle = `rgb(${petal ? 112 : 120},${petal * 255},${lineDark * (petal ? 153 : 255)})`; g.lineWidth = lineWidth * 2 * SOFT_LINES * (petal ? 0.75 : 1); g.lineJoin = 'round'; g.stroke(shape); }
    g.fillStyle = colors; g.fill(shape);
  };
  const softLeaf = (x: number, y: number, turn: number, long: number, wide: number, light: number, petal: number) => {
    const isPetal = petal > 0.5, eased = (k: number) => (isPetal ? 1 + (k - 1) * soft : k), shape = new Path2D(), far = new Path2D();
    shape.moveTo(0, 0); shape.bezierCurveTo(long * 0.25, -wide * 0.75, long * 0.7, -wide * 0.55, long, 0); shape.bezierCurveTo(long * 0.7, wide * 0.55, long * 0.25, wide * 0.75, 0, 0);
    far.moveTo(0, 0); far.bezierCurveTo(long * 0.25, wide * 0.75, long * 0.7, wide * 0.55, long, 0); far.quadraticCurveTo(long * 0.5, wide * 0.12, 0, 0);
    // The sun comes from the upper left, so what points there is lighter. Every leaf is darkest where it begins, and on its far half.
    const own = (isPetal ? 0.5 + light * 0.5 : light) * (1 + (isPetal ? 0.09 : 0.12) * Math.cos(turn + 2.2)), low = own * eased(isPetal ? 0.62 : 0.6), high = own * eased(isPetal ? 1.13 : 1.2);
    g.save(); g.translate(x, y); g.rotate(turn);
    const along = () => g.createLinearGradient(0, 0, long, 0);
    shaded(shape, shades(along(), petal, [0, low], [0.45, own * 0.96], [1, high]), petal, isPetal ? 0.42 * soft : 0.5, 13, 6);
    g.fillStyle = shades(along(), petal, [0, low * eased(0.84)], [0.45, own * eased(0.78)], [1, high * 0.9]); g.fill(far); g.restore();
  };
  const dot = (x: number, y: number, rx: number, ry = rx, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); };
  const leaf = (x: number, y: number, turn: number, long: number, wide: number, light: number, petal = 0) => {
    if (soft) return softLeaf(x, y, turn, long, wide, light, petal);
    g.save(); g.translate(x, y); g.rotate(turn);
    fill(light, petal); g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(long * 0.25, -wide * 0.75, long * 0.7, -wide * 0.55, long, 0); g.bezierCurveTo(long * 0.7, wide * 0.55, long * 0.25, wide * 0.75, 0, 0);
    outline(petal); g.fill();
    fill(light * 0.82, petal); g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(long * 0.25, wide * 0.75, long * 0.7, wide * 0.55, long, 0); g.quadraticCurveTo(long * 0.5, wide * 0.12, 0, 0);
    g.fill(); g.restore();
  };
  const blade = (x: number, y: number, lean: number, tall: number, wide: number, light: number) => {
    const shape = new Path2D(), up = g.createLinearGradient(x, y, x + lean, y - tall);
    shape.moveTo(x - wide / 2, y); shape.quadraticCurveTo(x - wide / 2 + lean * 0.2, y - tall * 0.6, x + lean, y - tall); shape.quadraticCurveTo(x + wide / 2 + lean * 0.35, y - tall * 0.55, x + wide / 2, y);
    shaded(shape, shades(up, 0, [0, light * 0.62], [0.55, light], [1, light * 1.25]), 0, 0.38, 9, 4);
  };
  /** A small round blossom. */
  const ball = (x: number, y: number, rx: number, ry: number, turn: number, light: number) => {
    const shape = new Path2D(), own = 0.5 + light * 0.5, eased = (k: number) => own * (1 + (k - 1) * soft); shape.ellipse(x, y, rx, ry, turn, 0, 7);
    shaded(shape, shades(g.createRadialGradient(x - rx * 0.35, y - ry * 0.6, 0, x, y, Math.max(rx, ry) * 1.12), 1, [0, eased(1.2)], [0.45, own], [1, eased(0.62)]), 1, 0.45 * soft, 9, 5);
  };
  /** One outline around a whole flower, instead of around each petal. */
  const grouped = (wide: number, dark: number, draw: () => void) => {
    const width = wide * SOFT_LINES * 0.85;
    const before = g;
    onLayer.clearRect(0, 0, S, S); g = onLayer; draw(); g = before;
    onShadow.globalCompositeOperation = 'copy'; onShadow.drawImage(layer, 0, 0);
    onShadow.globalCompositeOperation = 'source-in'; onShadow.fillStyle = `rgb(106,255,${dark * 191})`; onShadow.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) g.drawImage(shadow, Math.cos(i * 0.3927) * width, Math.sin(i * 0.3927) * width);
    g.drawImage(layer, 0, 0);
    if (g !== page) return;
    onShadow.fillStyle = '#fff'; onShadow.fillRect(0, 0, S, S);
    dim.save(); dim.shadowColor = 'rgba(0,0,0,.62)'; dim.shadowBlur = 20; dim.shadowOffsetX = 6; dim.shadowOffsetY = 12; dim.drawImage(shadow, 0, 0); dim.restore();
  };
  const flower = (x: number, y: number, size: number, petals: number, wide: number) => {
    for (let i = 0; i < petals; i++) leaf(x, y, (i / petals) * 6.283 + x, size, size * wide, between(0.95, 1.2), 1);
    g.fillStyle = shades(g.createRadialGradient(x - size * 0.07, y - size * 0.09, 0, x, y, size * 0.24), 0.5, [0, 1.3], [1, 0.74]); dot(x, y, size * 0.22); g.fill();
  };

  /** Short blades that hide where stems meet the ground, over the darker ground right under them. They have the ground's own color, so their lower ends can't be seen. */
  const foot = (count: number, wide: number) => {
    const own = seeded(91), any = (a: number, b: number) => a + (b - a) * own(), tone = (light: number, soil = 0) => { g.fillStyle = `rgb(${light * 128},${soil * 255},0)`; };
    tone(0.74, 1); g.beginPath();
    for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.283, far = 1 + 0.13 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 11); g.lineTo(256 + Math.cos(a) * 205 * far, 412 + Math.sin(a) * 66 * far); }
    g.fill();
    const blades = Array.from({ length: count }, (_, i) => { const x = 30 + (452 * (i + own())) / count, side = (x - 256) / 226; return { x, side, y: 500 - 120 * side * side - own() * 85 }; });
    for (const { x, side, y } of blades.sort((p, q) => p.y - q.y)) {
      const tall = (130 + 270 * own() ** 1.6) * (1 - 0.4 * side * side), w = any(0.75, 1.25) * wide, lean = side * any(20, 90) + any(-44, 44);
      tone(own() < 0.22 ? 1.13 : own() < 0.3 ? 0.87 : 1); g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(x - w / 2 + lean * 0.2, y - tall * 0.6, x + lean, y - tall); g.quadraticCurveTo(x + w / 2 + lean * 0.35, y - tall * 0.55, x + w / 2, y); g.quadraticCurveTo(x, y + 14, x - w / 2, y); g.fill();
    }
  };

  const withy = (ends: boolean) => {
    pen(5, 0.62); const own = seeded(ends ? 31 : 29), last = ends ? 400 : 512;
    g.strokeStyle = 'rgb(84,0,0)'; g.lineWidth = 9; g.beginPath(); g.moveTo(256, 0); g.lineTo(256, last); g.stroke();
    for (let i = 0; i < (ends ? 9 : 10); i++) for (const side of i % 2 ? [-1, 1] : [1, -1]) {
      const y = -6 + i * 42 + (side > 0 ? 20 : 0), small = ends ? 1 - 0.45 * (i / 9) : 1; if (y > 380 && !ends) continue;
      leaf(256, y, Math.PI / 2 - side * (0.5 + own() * 0.24) * (ends ? 1 - 0.3 * (i / 9) : 1), (158 + own() * 26) * small, 62 * small, (side < 0 ? 1.04 : 0.8) + own() * 0.14);
    }
    if (ends) leaf(256, 372, Math.PI / 2, 130, 46, 1.12);
  };

  /** One whole hanging leaf, from its stalk at the top to its tip, as wide as the sheet allows. belly: how far down it is widest. */
  const hanging = (belly: number, wide: number) => {
    pen(17, 0.8); const half = (side: number, p: Path2D) => { p.bezierCurveTo(256 + side * wide * 0.7, 60, 256 + side * wide * 1.25, 512 * belly - 60, 256 + side * wide * 0.92, 512 * belly + 40); p.bezierCurveTo(256 + side * wide * 0.66, 512 * belly + 170, 256 + side * 26, 440, 256, 502); };
    const shape = new Path2D(), far = new Path2D(), down = () => g.createLinearGradient(0, 10, 0, 500);
    shape.moveTo(256, 8); half(-1, shape); shape.moveTo(256, 8); half(1, shape); far.moveTo(256, 8); half(1, far); far.closePath();
    shaded(shape, shades(down(), 0, [0, 0.74], [0.4, 1], [1, 1.2]), 0, 0, 0, 0);
    g.fillStyle = shades(down(), 0, [0, 0.58], [0.4, 0.78], [1, 0.95]); g.fill(far);
    g.strokeStyle = shades(down(), 0, [0, 0.95], [0.5, 1.25], [1, 1.25]); g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(256, 24); g.lineTo(256, 440); g.stroke();
  };

  const draw: Record<Stamp, () => void> = {
    leaves() {
      pen(8, 0.9);
      for (let i = 0; i < 13; i++) { const a = i * 2.4, d = i < 8 ? 105 : 35; leaf(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, a + between(-0.5, 0.5), between(112, 135), between(74, 90), 1); }
    },
    grass() { pen(5, 0.6); for (let i = 0; i < 17; i++) { const x = between(150, 362); blade(x, 508, (x - 256) * between(0.5, 1.2) + between(-60, 60), between(220, 470), between(18, 30), 0.82 + (i / 17) * 0.35); } },
    fern() {
      pen(2.9, 0.9);
      for (const [tipX, tipY, big] of [[110, 120, 0.95], [405, 105, 0.95], [18, 330, 0.9], [494, 320, 0.9], [250, 40, 1.05]] as const) {
        const bendX = 256 + (tipX - 256) * 0.42, bendY = tipY - (Math.abs(tipX - 256) > 200 ? 190 : 60);
        let lastX = 256, lastY = 506;
        for (let i = 1; i <= 15; i++) {
          const t = i / 15, x = (1 - t) ** 2 * 256 + 2 * t * (1 - t) * bendX + t * t * tipX, y = (1 - t) ** 2 * 506 + 2 * t * (1 - t) * bendY + t * t * tipY;
          const a = Math.atan2(y - lastY, x - lastX);
          g.strokeStyle = 'rgb(90,0,0)'; g.lineWidth = 7 * (1 - t) + 2; g.beginPath(); g.moveTo(lastX, lastY); g.lineTo(x, y); g.stroke();
          if (i > 3) { const long = 88 * Math.sin(Math.PI * (t * 0.86 + 0.1)) * big + 8, wide = long * 0.25 + 4; leaf(x, y, a + 1, long, wide, 0.69); leaf(x, y, a - 1, long, wide, 1 + t * 0.3); }
          lastX = x; lastY = y;
        }
      }
    },
    lupin() {
      pen(3, 0.9);
      for (const [x, tall, lean] of [[95, 330, -22], [185, 470, -8], [300, 420, 10], [405, 350, 26]] as const) {
        const y = root(x, x); blade(x, y, lean, tall * 0.97 - 508 + y, 9, 0.8);
        for (let i = 0; i < 8; i++) leaf(x, y - 5 - i * 11, i % 2 ? -0.45 : -2.7, 92 - i * 4, 19, 0.72 + 0.05 * i);
        grouped(3.8, 0.85, () => {
          for (let i = 0; i < 12; i++) {
            const t = i / 12, y = 508 - tall * 0.3 - t * tall * 0.68, size = 1 - t * 0.72, at = x + lean * (0.3 + t * 0.68) ** 2;
            for (const side of [-1.25, 1.25, -0.5, 0.5]) ball(at + side * 21 * size + between(-3, 3), y + (Math.abs(side) < 1 ? 0 : 7) + between(-3, 3), 13 * size + 2, 8.5 * size + 2.5, side * 0.45, side < -1 ? 1.35 : side < 0 ? 1.28 : side > 1 ? 0.66 : 0.8);
          }
        });
      }
    },
    foxglove() {
      for (const [x, tall, lean] of [[110, 360, -30], [250, 480, 8], [395, 400, 30]] as const) {
        pen(3.2, 0.9); const y = root(x, x); blade(x, y, lean, tall - 508 + y, 10, 0.85);
        for (let i = 0; i < 6; i++) leaf(x, y - 5 - i * 15, i % 2 ? -0.6 : -2.5, 125 - i * 9, 42, 0.7 + 0.06 * i);
        pen(2.4, 0.6);
        grouped(3.8, 0.85, () => {
          for (let i = 0; i < 9; i++) {
            const t = i / 9, y = 508 - tall * 0.32 - t * tall * 0.62, at = x + lean * (0.32 + t * 0.62) ** 2, size = (1 - t * 0.72) * 50;
            for (const side of i % 2 ? [-1, 1] : [1, -1]) leaf(at, y + (side > 0 ? size * 0.35 : 0), side > 0 ? 0.75 : 2.4, size, size * 0.7, side < 0 ? 1.2 : 0.85, 1);
          }
        });
      }
    },
    daisy() {
      pen(3, 0.6);
      for (let i = 0; i < 14; i++) { const x = 256 + between(-60, 60); blade(x, root(x, i), between(-150, 150), between(160, 330), 9, 0.85); }
      for (let i = 0; i < 16; i++) leaf(256 + between(-120, 120), between(380, 490), between(-2.6, -0.5), 80, 28, between(0.75, 1.05));
      const heads: Point[] = [[90, 240], [180, 150], [270, 230], [350, 130], [430, 230], [240, 330], [140, 340], [360, 330]];
      for (const [x, y] of heads) grouped(5.5, 1, () => { pen(0, 0); flower(x, y, between(42, 52), 9, 0.42); });
    },
    broad() {
      pen(5, 1);
      for (const [i, [a, long]] of ([[-1.2, 400], [-1.95, 400], [-0.35, 250], [-2.8, 250], [-0.8, 330], [-2.35, 330], [-1.57, 440]] as const).entries()) {
        leaf(256, 500, a, long, long * 0.5, 0.74 + i * 0.07);
        g.strokeStyle = 'rgb(165,0,0)'; g.lineWidth = 5; g.beginPath(); g.moveTo(256, 500); g.lineTo(256 + Math.cos(a) * long * 0.93, 500 + Math.sin(a) * long * 0.93); g.stroke();
        g.save(); g.translate(256, 500); g.rotate(a); g.lineWidth = 2.5;
        for (let j = 1; j < 8; j++) for (const side of [-1, 1]) { g.beginPath(); g.moveTo((long * j) / 9, 0); g.lineTo(long * (j / 9 + 0.12), side * long * 0.16 * Math.sin(Math.PI * ((j / 9) * 0.8 + 0.15))); g.stroke(); }
        g.restore();
      }
    },
    wild() {
      pen(3, 0.55);
      for (let i = 0; i < 20; i++) {
        const x = 256 + between(-70, 70), lean = between(-190, 190), tall = between(230, 450);
        { const y = root(x, i); blade(x, y, lean, tall - 508 + y, 7, between(0.8, 1.1)); }
        if (i % 2) for (let j = 0; j < 7; j++) { const light = between(0.95, 1.15), bx = x + lean * (1 - j * 0.03) + between(-20, 20), by = 508 - tall + j * 11 + between(-14, 8), r = between(9, 15); ball(bx, by, r, r, 0, light); }
      }
    },
    reed() {
      pen(3.8, 0.9);
      for (let i = 0; i < 15; i++) { const x = between(170, 342); blade(x, root(x, i), (x - 256) * 0.8 + between(-40, 40), between(280, 490) - 24, between(14, 22), 0.75 + (i / 15) * 0.4); }
      for (const [x, tall] of [[190, 400], [270, 470], [335, 380]] as const) { const y = root(x, x); blade(x, y, 4, tall - 508 + y, 8, 0.9); fill(0.95, 1); g.beginPath(); g.roundRect(x - 9, 502 - tall, 22, 82, 11); outline(1); g.fill(); }
    },
    poppy() {
      pen(4.8, 0.95);
      for (let i = 0; i < 7; i++) leaf(256 + between(-50, 50), 505, between(-2.6, -0.5), 150, 30, between(0.75, 1.05));
      for (const [x, y, size] of [[140, 190, 62], [290, 90, 72], [390, 240, 60]] as const) {
        blade(256, 508, x - 256, 508 - y, 8, 0.85);
        leaf(x, y + size * 0.5, -2.25, size * 1.15, size * 0.8, 0.9, 1); leaf(x, y + size * 0.5, -0.9, size * 1.15, size * 0.8, 0.84, 1); leaf(x, y + size * 0.55, -1.57, size * 1.2, size, 1.14, 1);
      }
    },
    iris() {
      pen(4.6, 1);
      for (let i = 0; i < 11; i++) { const x = between(200, 312); blade(x, root(x, i), (x - 256) * 1.6 + between(-30, 30), between(260, 400), 24, 0.75 + (i / 11) * 0.35); }
      for (const [x, y] of [[165, 170], [285, 85], [375, 190]] as const) {
        blade(256 + (x - 256) * 0.3, 508, (x - 256) * 0.7, 508 - y, 9, 0.85);
        for (const [up, turn, long, wide, light] of [[20, -1.57, 75, 46, 1.15], [16, -2.5, 70, 44, 1.05], [16, -0.64, 70, 44, 0.92], [14, 2.3, 66, 40, 0.96], [14, 0.84, 66, 40, 0.82]] as const) leaf(x, y + up, turn, long, wide, light, 1);
        leaf(x, y + 14, 1.57, 34, 16, 1.1, 0.5);
      }
    },
    dots() { for (let i = 0; i < 26; i++) { const a = between(0, 6.28), d = Math.sqrt(random()) * 200; grouped(6, 0.95, () => flower(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, between(20, 32), 5, 0.9)); } },
    // It dips toward the middle, and every part between two veins is a shallow fold. All of it is faint, and the same from every side, because each pad is turned its own way.
    pad() {
      const veins = 9, from = 0.3, to = 6, part = (to - from) / veins, dip = g.createRadialGradient(256, 256, 0, 256, 256, 228);
      const wedge = (a: number, b: number) => { g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 224, a, b); g.closePath(); g.fill(); };
      pen(7, 1); g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 228, from, to); g.closePath(); outline(0);
      g.fillStyle = shades(dip, 0, [0, 0.74], [0.3, 0.86], [0.7, 0.99], [0.92, 1.07], [1, 1.14]); g.fill();
      for (let i = 0; i < veins; i++) for (const k of [0.5, 0.34, 0.18]) { const a = from + i * part; g.fillStyle = 'rgba(84,0,0,.11)'; wedge(a, a + part * k); g.fillStyle = 'rgba(160,0,0,.1)'; wedge(a + part * (1 - k), a + part); }
      g.strokeStyle = 'rgba(92,0,0,.6)'; g.lineWidth = 4; g.lineCap = 'round';
      for (let i = 1; i < veins; i++) { const a = from + i * part; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * 200, 256 + Math.sin(a) * 200); g.stroke(); }
    },
    lily() {
      grouped(9, 0.9, () => {
        for (const [count, long, wide, light, y] of [[7, 190, 110, 0.86, 330], [6, 160, 100, 1.1, 320], [4, 110, 76, 1.2, 310]] as const) for (let i = 0; i < count; i++) leaf(256, y + 60, -0.15 - (i / (count - 1)) * 2.84, long, wide, light, 1);
      });
      fill(1.15, 0.5); dot(256, 345, 34, 26); g.fill();
    },
    /** One broad, pointed leaf, growing down from the middle of the top. The Hollow's trees are made of these. */
    platter() {
      const long = 484, wide = 330, shape = () => {
        g.beginPath(); g.moveTo(0, 0);
        for (const [a, b, c, d, e, f] of [[0.08, -0.4, 0.3, -0.56, 0.5, -0.48], [0.72, -0.4, 0.82, -0.14, 1, 0], [0.82, 0.14, 0.72, 0.4, 0.5, 0.48], [0.3, 0.56, 0.08, 0.4, 0, 0]] as const) g.bezierCurveTo(a * long, b * wide, c * long, d * wide, e * long, f * wide);
      };
      g.translate(256, 14); g.rotate(Math.PI / 2);
      // Soft light instead of veins: dark where it leaves the middle, one shaded half, and folds so faint that they only show as light and dark.
      g.strokeStyle = `rgb(112,0,${0.8 * 255})`; g.lineWidth = 4.2; g.lineJoin = 'round'; shape(); g.stroke();
      const up = g.createLinearGradient(0, 0, long, 0);
      g.fillStyle = shades(up, 0, [0, 0.46], [0.3, 0.74], [0.6, 1.04], [0.88, 1.28], [1, 1.36]); shape(); g.fill();
      g.save(); shape(); g.clip();
      const across = g.createLinearGradient(0, -wide * 0.5, 0, wide * 0.5);
      for (const [at, c] of [[0, 'rgba(56,0,0,.34)'], [0.2, 'rgba(70,0,0,.04)'], [0.4, 'rgba(160,0,0,.16)'], [0.5, 'rgba(110,0,0,.05)'], [0.56, 'rgba(52,0,0,.4)'], [0.78, 'rgba(60,0,0,.2)'], [1, 'rgba(46,0,0,.46)']] as const) across.addColorStop(at, c);
      g.fillStyle = across; g.fillRect(0, -wide, long, wide * 2);
      g.filter = 'blur(20px)';
      for (const t of [0.16, 0.36, 0.56]) for (const side of [-1, 1]) for (const [slip, c] of [[0, 'rgba(48,0,0,.2)'], [0.1, 'rgba(176,0,0,.14)']] as const) {
        const w = 0.44; g.strokeStyle = c; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo((t + slip) * long, side * 20); g.quadraticCurveTo((t + slip + 0.06) * long, side * w * wide * 0.5, (t + slip + 0.2) * long, side * w * wide); g.stroke(); }
      g.filter = 'none'; g.restore();
    },
    /** An open wild rose of five notched petals. What is drawn on top makes its middle. */
    rose() {
      grouped(8, 0.8, () => {
        for (let i = 0; i < 5; i++) {
          const turn = i * 1.2566 - 1.57 + (i % 2) * 0.09, light = Math.cos(turn) * -0.5 + Math.sin(turn) * -0.6 > 0 ? 1.1 : 0.9, wide = 1 - (i % 3) * 0.06;
          g.save(); g.translate(256, 256); g.rotate(turn); g.scale(1, wide);
          g.fillStyle = shades(g.createLinearGradient(20, 0, 226, 0), 1, [0, light * 0.8], [0.55, light], [1, light * 1.07]);
          g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(70, -130, 190, -150, 226, -62); g.quadraticCurveTo(228, -14, 200, 0); g.quadraticCurveTo(228, 14, 226, 62); g.bezierCurveTo(190, 150, 70, 130, 0, 0); g.fill();
          g.restore();
        }
      });
    },
    foot() { foot(24, 40); },
    widefoot() { foot(40, 25); },
    // Loose soil heaped up around the stems, with a few blades of grass.
    mound() {
      const own = seeded(17), clods = Array.from({ length: 22 }, (_, i) => { const x = 50 + (412 * (i + own())) / 22, side = (x - 256) / 206; return { x, y: 470 - 95 * side * side - own() * 100, r: (24 + own() * 30) * (1 - 0.4 * side * side) }; });
      g.fillStyle = `rgb(${0.76 * 128},255,0)`; dot(256, 400, 185, 72); g.fill();
      for (const { x, y, r } of clods.sort((p, q) => p.y - q.y)) {
        g.fillStyle = `rgb(${0.84 * 128},255,0)`; dot(x + 5, y + 8, r, r * 1.05); g.fill(); g.fillStyle = 'rgb(128,255,0)'; dot(x, y, r, r); g.fill();
        if (own() < 0.45) for (const lean of [-26, 8, 34]) { const tall = 110 + own() * 130; g.fillStyle = `rgb(${lean > 0 ? 128 : 115},0,0)`; g.beginPath(); g.moveTo(x - 10, y + r * 0.6); g.quadraticCurveTo(x - 8, y - tall * 0.5, x + lean, y - tall); g.quadraticCurveTo(x + 14, y - tall * 0.4, x + 10, y + r * 0.6); g.fill(); }
      }
    },
    /** A piece of a hanging willow strand, from the top down, and its end. */
    withy() { withy(false); }, withytip() { withy(true); },
    lance() { hanging(0.42, 205); }, ribbon() { hanging(0.6, 200); },
    solid() { g.fillStyle = 'rgb(128,0,0)'; g.fillRect(-9, -9, S + 18, S + 18); },
  };
  /** Puts the shade into the finished drawing, which also gets darker toward the ground. */
  const deepen = (name: Stamp) => {
    const drawn = page.getImageData(cellX, cellY, CELL, CELL), { data } = drawn, under = dim.getImageData(0, 0, S, S).data, tall = SPIKES.includes(name), lying = name === 'lily' || name === 'dots' || name.startsWith('withy') || name === 'lance' || name === 'ribbon';
    for (let row = 0, n = 0; row < CELL; row++) {
      const up = 1 - row / CELL, low = Math.min(1, up / 0.55), dark = 1 - low * low * (3 - 2 * low), high = 0.83 + 0.27 * Math.min(1, Math.max(0, (up - 0.22) / 0.6)), less = tall ? 0.42 : 0.2;
      for (const end = n + CELL * 4; n < end; n += 4) {
        if (!data[n + 3]) continue;
        const petal = data[n + 1]! / 255, spike = tall ? 1 - petal + petal * high : 1;
        data[n]! *= (1 - (1 - under[n]! / 255) * (0.75 - less * petal)) * (lying ? 1 : 1 - dark * (0.34 - 0.12 * petal)) * spike;
      }
    }
    page.putImageData(drawn, cellX, cellY);
  };

  STAMPS.forEach((name, i) => {
    if (only && !only.has(name)) return;
    cellX = (i % ACROSS) * CELL; cellY = Math.floor(i / ACROSS) * CELL; soft = SOFT[name] ?? 0;
    if (soft) { dim.fillStyle = '#fff'; dim.fillRect(0, 0, S, S); }
    page.save();
    page.beginPath(); page.rect(cellX + 2, cellY + 2, CELL - 4, CELL - 4); page.clip();
    page.translate(cellX, cellY); page.scale(CELL / S, CELL / S);
    pen(0, 0); draw[name]();
    page.restore();
    if (soft) deepen(name);
  });
  return sheet;
}

/** Grass strokes that repeat without a seam, painted onto the ground: brightness around the middle gray. */
export function drawBlades(): HTMLCanvasElement {
  const size = 512, [sheet, g] = canvas(size), random = seeded(5);
  g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, size, size);
  // From the top down, so that nearer blades cover the ones behind.
  for (let i = 0; i < 5200; i++) {
    const y = (i / 5200) * size, x = random() * size, tall = 16 + random() * 26, lean = (random() - 0.4) * 16, tone = Math.round(70 + random() * 125);
    g.strokeStyle = `rgba(${tone},${tone},${tone},.55)`; g.lineWidth = 1.4 + random() * 2;
    for (const dx of [-size, 0, size]) for (const dy of [0, size]) {
      if (x + dx < -40 || x + dx > size + 40 || y + dy - tall > size) continue;
      g.beginPath(); g.moveTo(x + dx, y + dy); g.quadraticCurveTo(x + dx, y + dy - tall * 0.6, x + dx + lean, y + dy - tall); g.stroke();
    }
  }
  return sheet;
}
