// Plant drawings, made with code when the page loads. They come from the cottage world that set the art style.
// In each drawing red is light and dark, green is where the petal color goes, blue is outline, and alpha is the shape.
import { seeded } from '../../../rules/map';

export const STAMPS = ['leaves', 'grass', 'fern', 'lupin', 'foxglove', 'daisy', 'broad', 'wild', 'reed', 'solid', 'poppy', 'iris', 'dots', 'pad', 'lily', 'boulder', 'platter', 'rose', 'trefoil', 'berries'] as const;
export type Stamp = (typeof STAMPS)[number];
export const ACROSS = 4, DOWN = 5; // stamps along the sheet's sides
const CELL = 512, S = 512; // each is drawn on a 512 grid
type Point = readonly [x: number, y: number];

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
    g.strokeStyle = `rgb(120,${petal * 255},${lineDark * 255})`; g.lineWidth = lineWidth * 2; g.lineJoin = 'round'; g.stroke();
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
  const grouped = (width: number, dark: number, draw: () => void) => {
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
        blade(x, 508, lean, tall * 0.97, 9, 0.8);
        for (let i = 0; i < 8; i++) leaf(x, 503 - i * 11, i % 2 ? -0.45 : -2.7, 92 - i * 4, 19, 0.72 + 0.05 * i);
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
        pen(3.2, 0.9); blade(x, 508, lean, tall, 10, 0.85);
        for (let i = 0; i < 6; i++) leaf(x, 503 - i * 15, i % 2 ? -0.6 : -2.5, 125 - i * 9, 42, 0.7 + 0.06 * i);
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
      for (let i = 0; i < 14; i++) blade(256 + between(-60, 60), 508, between(-150, 150), between(160, 330), 9, 0.85);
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
        blade(x, 508, lean, tall, 7, between(0.8, 1.1));
        if (i % 2) for (let j = 0; j < 7; j++) { fill(between(0.95, 1.15), 1); dot(x + lean * (1 - j * 0.03) + between(-20, 20), 508 - tall + j * 11 + between(-14, 8), between(9, 15)); outline(1); g.fill(); }
      }
    },
    reed() {
      pen(3.8, 0.9);
      for (let i = 0; i < 15; i++) { const x = between(170, 342); blade(x, 508, (x - 256) * 0.8 + between(-40, 40), between(280, 490), between(14, 22), 0.75 + (i / 15) * 0.4); }
      for (const [x, tall] of [[190, 400], [270, 470], [335, 380]] as const) { blade(x, 508, 4, tall, 8, 0.9); fill(0.95, 1); g.beginPath(); g.roundRect(x - 9, 502 - tall, 22, 82, 11); outline(1); g.fill(); }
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
      for (let i = 0; i < 11; i++) { const x = between(200, 312); blade(x, 508, (x - 256) * 1.6 + between(-30, 30), between(260, 400), 24, 0.75 + (i / 11) * 0.35); }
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
      g.strokeStyle = `rgb(120,0,${0.95 * 255})`; g.lineCap = 'round'; g.lineWidth = 4;
      const vein = (a: number, b: number, c: number, d: number) => { g.beginPath(); g.moveTo(a * long, b * wide); g.lineTo(c * long, d * wide); g.stroke(); };
      vein(0.06, 0, 0.86, 0);
      for (let i = 1; i <= 6; i++) { const t = (i / 7) * 0.72 + 0.04; for (const side of [-1, 1]) vein(t, 0, t + 0.17, side * 0.33 * Math.sin(Math.PI * (t * 0.9 + 0.12))); }
      g.restore();
    },
    /** An open wild rose of five notched petals. */
    rose() {
      grouped(11, 0.9, () => {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.2566 - 1.57, c = Math.cos(a), s = Math.sin(a), light = c * -0.5 + s * -0.6;
          g.save(); g.translate(256, 256); g.rotate(a); fill(light > 0 ? 1.2 : 0.85, 1);
          g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(70, -130, 190, -150, 226, -62); g.quadraticCurveTo(228, -14, 200, 0); g.quadraticCurveTo(228, 14, 226, 62); g.bezierCurveTo(190, 150, 70, 130, 0, 0); g.fill();
          g.fillStyle = 'rgb(96,255,0)'; g.beginPath(); g.moveTo(40, -5); g.lineTo(140, 0); g.lineTo(40, 5); g.fill(); g.restore();
        }
      });
    },
    /** Three toothed leaves on one stalk, as a blackberry has. */
    trefoil() {
      const one = (turn: number, long: number, light: number) => {
        const wide = long * 0.36, rim = (side: number) => Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 8, w = wide * Math.sin(Math.PI * t ** 0.8) * side; return [[long * t, w], [long * (t + 0.035), w * 0.84]] as const; }).flat();
        g.save(); g.translate(256, 330); g.rotate(turn);
        const half = (points: readonly (readonly [number, number])[]) => { g.beginPath(); g.moveTo(0, 0); for (const [x, y] of points) g.lineTo(x, y); g.lineTo(long, 0); };
        half(rim(-1)); for (const [x, y] of rim(1).reverse()) g.lineTo(x, y); g.closePath(); pen(6, 1); fill(light); outline(0); g.fill();
        fill(light * 0.78); half(rim(1)); g.closePath(); g.fill();
        g.strokeStyle = 'rgb(80,0,140)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(long * 0.9, 0); g.stroke(); g.restore();
      };
      one(0.12, 225, 0.86); one(Math.PI - 0.12, 225, 0.9); one(-1.57, 300, 1.05);
    },
    /** Three berries of round beads, each bead with a light side. */
    berries() {
      for (const [x, y, r] of [[150, 200, 1], [345, 165, 0.92], [265, 335, 1.12]] as const) grouped(9, 0.95, () => {
        for (let row = 0; row < 4; row++) for (let i = 0; i < [3, 4, 3, 2][row]!; i++) {
          const bx = x + (i - ([3, 4, 3, 2][row]! - 1) / 2) * 44 * r, by = y + (row - 1.5) * 40 * r;
          g.fillStyle = 'rgb(96,255,0)'; dot(bx, by, 30 * r); g.fill(); g.fillStyle = 'rgb(140,255,0)'; dot(bx - 5 * r, by - 6 * r, 21 * r); g.fill(); g.fillStyle = 'rgb(235,255,0)'; dot(bx - 10 * r, by - 11 * r, 7 * r); g.fill();
        }
      });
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
