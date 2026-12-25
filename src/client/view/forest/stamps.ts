// Plant drawings, made with code when the page loads. They come from the cottage world that set the art style.
// In each drawing red is light and dark, green is where the petal color goes, blue is outline, and alpha is the shape.
// The last three are what grows around a plant's foot. There, green is where bare soil goes instead of grass.
import { seeded } from '../../../rules/map';

export const STAMPS = ['leaves', 'grass', 'fern', 'lupin', 'foxglove', 'daisy', 'broad', 'wild', 'reed', 'solid', 'poppy', 'iris', 'dots', 'pad', 'lily', 'boulder', 'platter', 'foot', 'widefoot', 'mound'] as const;
export type Stamp = (typeof STAMPS)[number];
export const ACROSS = 4, DOWN = 5; // stamps along the sheet's sides
const CELL = 512, S = 512; // each is drawn on a 512 grid
/** How wide every line is, times the width that each drawing gives it. */
const LINES = 0.7;
type Point = readonly [x: number, y: number];

/** Where a stem leaves the ground. A clump is round, so its stems start further up at the sides, and no two at the same height. */
const root = (x: number, i: number) => 494 - 46 * ((x - 256) / 160) ** 2 - 30 * ((i * 0.618) % 1);

const canvas = (size: number, tall = size) => {
  const c = document.createElement('canvas');
  c.width = size; c.height = tall;
  return [c, c.getContext('2d')!] as const;
};

export function drawStamps(): HTMLCanvasElement {
  const [sheet, page] = canvas(CELL * ACROSS, CELL * DOWN), [layer, onLayer] = canvas(S), [shadow, onShadow] = canvas(S);
  const random = seeded(77), between = (a: number, b: number) => a + (b - a) * random();
  let g = page, lineWidth = 0, lineDark = 0;

  const pen = (width: number, dark: number) => { lineWidth = width; lineDark = dark; };
  const fill = (light: number, petal = 0) => {
    const step = petal > 0.5 ? (light < 0.9 ? 0.86 : 1.08) : light < 0.7 ? 0.7 : light < 0.84 ? 0.84 : 1.02;
    g.fillStyle = `rgb(${step * 128},${petal * 255},0)`;
  };
  const outline = (petal: number) => {
    if (!lineWidth) return;
    g.strokeStyle = `rgb(120,${petal * 255},${lineDark * 255})`; g.lineWidth = lineWidth * 2 * LINES; g.lineJoin = 'round'; g.stroke();
  };
  const dot = (x: number, y: number, rx: number, ry = rx, turn = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, turn, 0, 7); };
  const leaf = (x: number, y: number, turn: number, long: number, wide: number, light: number, petal = 0) => {
    g.save(); g.translate(x, y); g.rotate(turn);
    fill(light, petal); g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(long * 0.25, -wide * 0.75, long * 0.7, -wide * 0.55, long, 0); g.bezierCurveTo(long * 0.7, wide * 0.55, long * 0.25, wide * 0.75, 0, 0);
    outline(petal); g.fill();
    fill(light * 0.82, petal); g.beginPath(); g.moveTo(0, 0);
    g.bezierCurveTo(long * 0.25, wide * 0.75, long * 0.7, wide * 0.55, long, 0); g.quadraticCurveTo(long * 0.5, wide * 0.12, 0, 0);
    g.fill(); g.restore();
  };
  const blade = (x: number, y: number, lean: number, tall: number, wide: number, light: number) => {
    fill(light); g.beginPath(); g.moveTo(x - wide / 2, y);
    g.quadraticCurveTo(x - wide / 2 + lean * 0.2, y - tall * 0.6, x + lean, y - tall); g.quadraticCurveTo(x + wide / 2 + lean * 0.35, y - tall * 0.55, x + wide / 2, y);
    outline(0); g.fill();
  };
  /** One outline around a whole flower, instead of around each petal. */
  const grouped = (wide: number, dark: number, draw: () => void) => {
    const width = wide * LINES;
    const before = g;
    onLayer.clearRect(0, 0, S, S); g = onLayer; draw(); g = before;
    onShadow.globalCompositeOperation = 'copy'; onShadow.drawImage(layer, 0, 0);
    onShadow.globalCompositeOperation = 'source-in'; onShadow.fillStyle = `rgb(120,255,${dark * 255})`; onShadow.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) g.drawImage(shadow, Math.cos(i * 0.3927) * width, Math.sin(i * 0.3927) * width);
    g.drawImage(layer, 0, 0);
  };
  const flower = (x: number, y: number, size: number, petals: number, wide: number) => {
    for (let i = 0; i < petals; i++) leaf(x, y, (i / petals) * 6.283 + x, size, size * wide, between(0.95, 1.2), 1);
    fill(1.15, 0.5); dot(x, y, size * 0.22); g.fill();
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
            for (const side of [-1.25, 1.25, -0.5, 0.5]) { fill(side < 0 ? 1.25 : 0.78, 1); dot(at + side * 21 * size + between(-3, 3), y + (Math.abs(side) < 1 ? 0 : 7) + between(-3, 3), 13 * size + 2, 8.5 * size + 2.5, side * 0.45); g.fill(); }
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
        if (i % 2) for (let j = 0; j < 7; j++) { fill(between(0.95, 1.15), 1); dot(x + lean * (1 - j * 0.03) + between(-20, 20), 508 - tall + j * 11 + between(-14, 8), between(9, 15)); outline(1); g.fill(); }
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
    pad() {
      pen(9, 1); fill(1); g.beginPath(); g.moveTo(256, 256); g.arc(256, 256, 228, 0.3, 6); g.closePath(); outline(0); g.fill();
      g.strokeStyle = 'rgb(105,0,0)'; g.lineWidth = 7;
      for (let i = 0; i < 9; i++) { const a = 0.6 + i * 0.64; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * 215, 256 + Math.sin(a) * 215); g.stroke(); }
    },
    lily() {
      grouped(9, 0.9, () => {
        for (const [count, long, wide, light, y] of [[7, 190, 110, 0.86, 330], [6, 160, 100, 1.1, 320], [4, 110, 76, 1.2, 310]] as const) for (let i = 0; i < count; i++) leaf(256, y + 60, -0.15 - (i / (count - 1)) * 2.84, long, wide, light, 1);
      });
      fill(1.15, 0.5); dot(256, 345, 34, 26); g.fill();
    },
    // Three clear facets of stone, with moss on top.
    boulder() {
      const shape = (points: readonly Point[], light: number, petal: number) => { g.fillStyle = `rgb(${light * 128},${petal * 255},0)`; g.beginPath(); for (const [x, y] of points) g.lineTo(x, y); g.closePath(); g.fill(); };
      grouped(7, 0.75, () => {
        shape([[40, 380], [85, 210], [220, 110], [370, 135], [460, 260], [475, 400], [390, 480], [130, 485]], 1, 1);
        shape([[330, 290], [460, 260], [475, 400], [390, 480], [300, 484]], 0.62, 1); shape([[130, 485], [180, 390], [330, 290], [300, 484]], 0.82, 1);
        shape([[60, 310], [85, 210], [220, 110], [370, 135], [460, 260], [330, 290], [265, 250], [215, 335], [150, 280], [110, 345]], 1.05, 0); shape([[370, 135], [460, 260], [330, 290], [265, 250]], 0.78, 0);
      });
    },
    /** One broad, pointed leaf with veins, growing down from the middle of the top. The Hollow's trees are made of these. */
    platter() {
      const long = 484, wide = 330, shape = () => {
        g.beginPath(); g.moveTo(0, 0);
        for (const [a, b, c, d, e, f] of [[0.08, -0.4, 0.3, -0.56, 0.5, -0.48], [0.72, -0.4, 0.82, -0.14, 1, 0], [0.82, 0.14, 0.72, 0.4, 0.5, 0.48], [0.3, 0.56, 0.08, 0.4, 0, 0]] as const) g.bezierCurveTo(a * long, b * wide, c * long, d * wide, e * long, f * wide);
      };
      g.translate(256, 14); g.rotate(Math.PI / 2); pen(5.5, 0.95);
      fill(1); shape(); outline(0); g.fill();
      g.save(); shape(); g.clip(); fill(0.8); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(long * 0.5, wide * 0.07, long, 0); g.lineTo(long, wide); g.lineTo(0, wide); g.fill();
      g.strokeStyle = `rgb(120,0,${0.95 * 255})`; g.lineCap = 'round'; g.lineWidth = 4 * LINES;
      const vein = (a: number, b: number, c: number, d: number) => { g.beginPath(); g.moveTo(a * long, b * wide); g.lineTo(c * long, d * wide); g.stroke(); };
      vein(0.06, 0, 0.86, 0);
      for (let i = 1; i <= 6; i++) { const t = (i / 7) * 0.72 + 0.04; for (const side of [-1, 1]) vein(t, 0, t + 0.17, side * 0.33 * Math.sin(Math.PI * (t * 0.9 + 0.12))); }
      g.restore();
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
    solid() { g.fillStyle = 'rgb(128,0,0)'; g.fillRect(-9, -9, S + 18, S + 18); },
  };
  STAMPS.forEach((name, i) => {
    page.save();
    page.beginPath(); page.rect((i % ACROSS) * CELL + 2, Math.floor(i / ACROSS) * CELL + 2, CELL - 4, CELL - 4); page.clip();
    page.translate((i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL); page.scale(CELL / S, CELL / S);
    pen(0, 0); draw[name]();
    page.restore();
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
