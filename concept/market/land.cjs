// src/rules/ahead.ts
var grids = null;
function filled(into, fill) {
  if (!grids?.reading) fill();
  for (const grid of grids ? into : []) {
    const bytes = new Uint8Array(grid.buffer, grid.byteOffset, grid.byteLength);
    if (!grids.reading) {
      grids.all.push(bytes);
      continue;
    }
    const kept = grids.all[grids.next++];
    if (kept?.length !== bytes.length) throw new Error("This file is of another land");
    bytes.set(kept);
  }
}

// src/rules/config.ts
var WADE = 0.7;
var GROWS_BACK_MS = 8 * 6e4;

// src/rules/forest.ts
function chance(x, z, salt) {
  let a2 = Math.imul(x, 374761393) ^ Math.imul(z, 668265263) ^ Math.imul(salt, 1274126177);
  a2 = Math.imul(a2 ^ a2 >>> 13, 1103515245);
  a2 = Math.imul(a2 ^ a2 >>> 16, 2246822519);
  return ((a2 ^ a2 >>> 13) >>> 0) / 4294967296;
}
function noise(x, z, salt) {
  const i = Math.floor(x), j = Math.floor(z);
  let u = x - i, v = z - j;
  u *= u * (3 - 2 * u);
  v *= v * (3 - 2 * v);
  return (chance(i, j, salt) * (1 - u) + chance(i + 1, j, salt) * u) * (1 - v) + (chance(i, j + 1, salt) * (1 - u) + chance(i + 1, j + 1, salt) * u) * v;
}

// src/rules/coast.ts
var length = (x, z) => Math.sqrt(x * x + z * z);
var held = (n) => Math.min(1, Math.max(0, n));
var smooth = (n) => {
  const t = held(n);
  return t * t * (3 - 2 * t);
};
var BEACHES = [{ x: 6, z: 206, wide: 13 }, { x: 281, z: 711, wide: 15 }, { x: 712, z: 252, wide: 12 }];
var RAGGED = {
  corners: [
    // Under the mist beside the mountain, and past the edge of the map there.
    [-60, 96],
    [-60, -60],
    [120, -60],
    // Up the screen and to the right: a narrow inlet before Honeywood, a point, a wide bay, and the long cape of the birches.
    [154, 4],
    [172, 20],
    [196, 26],
    [222, 44],
    [238, 70],
    [248, 86],
    [257, 70],
    [256, 46],
    [270, 26],
    [296, 16],
    [318, 24],
    [334, 40],
    [336, 62],
    [352, 84],
    [376, 94],
    [398, 80],
    [404, 58],
    [418, 48],
    [424, 26],
    [442, 6],
    [458, 12],
    [466, 34],
    [482, 48],
    [504, 46],
    [516, 60],
    [536, 62],
    [548, 44],
    [572, 38],
    [590, 52],
    [596, 72],
    [618, 86],
    [640, 92],
    [652, 112],
    [648, 132],
    [664, 150],
    // Down along the flowers, a gulf with a spit in it, and the puffballs.
    [688, 158],
    [698, 176],
    [688, 196],
    [700, 224],
    [712, 240],
    [706, 253],
    [711, 268],
    [698, 284],
    [680, 290],
    [668, 312],
    [640, 318],
    [626, 338],
    [632, 362],
    [656, 372],
    [694, 378],
    [700, 392],
    [676, 400],
    [650, 402],
    [634, 420],
    [642, 444],
    [668, 458],
    [690, 456],
    [708, 482],
    [706, 520],
    [690, 540],
    [694, 566],
    [688, 588],
    [672, 602],
    [650, 606],
    [646, 620],
    [662, 636],
    [650, 652],
    // Under the Hollow and the mouth of the brook.
    [622, 668],
    [592, 678],
    [572, 666],
    [560, 680],
    [554, 704],
    [536, 711],
    [518, 694],
    [494, 690],
    [482, 672],
    [456, 664],
    [436, 672],
    [420, 694],
    [400, 690],
    [388, 668],
    [364, 648],
    [342, 646],
    [330, 664],
    [326, 690],
    [306, 706],
    [281, 712],
    [254, 702],
    [246, 676],
    [232, 646],
    [222, 612],
    [212, 604],
    [208, 622],
    [212, 654],
    [204, 690],
    [186, 706],
    [164, 700],
    [152, 676],
    [128, 668],
    [112, 648],
    [90, 640],
    // Back up along the giant trees.
    [72, 616],
    [70, 586],
    [52, 570],
    [34, 574],
    [20, 558],
    [22, 530],
    [40, 508],
    [34, 486],
    [44, 466],
    [42, 446],
    [20, 432],
    [6, 408],
    [12, 386],
    [30, 374],
    [26, 356],
    [44, 340],
    [46, 322],
    [30, 312],
    [24, 290],
    [34, 270],
    [30, 248],
    [14, 232],
    [6, 218],
    [9, 206],
    [6, 194],
    [8, 182],
    [6, 164],
    [18, 150],
    [38, 140],
    [36, 120],
    [10, 106]
  ],
  beaches: [{ x: 9, z: 206, wide: 15 }, { x: 281, z: 711, wide: 15 }, { x: 706, z: 253, wide: 14 }]
};
var RIVER_WEST = { ...RAGGED, mouth: { x: 6, z: 199 }, wood: 11 };
var SEA = { low: -4.6, beach: -0.09 };
var RIM = 0;
var ROUND = 46;
var INLAND = 40;
var misty = (x, z) => held(Math.min((170 - x) / 60, (100 - z) / 60));
var NET = 3;
var PAST = 72;
function insideOf({ corners }, size) {
  const wide = (size + 2 * PAST) / NET + 2, far = new Float64Array(wide * wide);
  const sides = corners.map(([ax, az], k) => {
    const [bx, bz] = corners[(k + 1) % corners.length], dx = bx - ax, dz = bz - az;
    return { ax, az, bz, dx, dz, long: dx * dx + dz * dz, west: Math.min(ax, bx), east: Math.max(ax, bx), north: Math.min(az, bz), south: Math.max(az, bz) };
  });
  filled([far], () => {
    for (let j = 0; j < wide; j++) for (let i = 0; i < wide; i++) {
      const x = i * NET - PAST, z = j * NET - PAST;
      let near = 1e9, inside = false;
      for (const { ax, az, bz, dx, dz, long, west, east, north, south } of sides) {
        if (az > z !== bz > z && x < ax + (z - az) / dz * dx) inside = !inside;
        const offX = x < west ? west - x : x > east ? x - east : 0, offZ = z < north ? north - z : z > south ? z - south : 0;
        if (offX * offX + offZ * offZ > near + 1e-3) continue;
        const on = held(((x - ax) * dx + (z - az) * dz) / long), ox = ax + dx * on - x, oz = az + dz * on - z;
        near = Math.min(near, ox * ox + oz * oz);
      }
      far[j * wide + i] = Math.sqrt(near) * (inside ? 1 : -1);
    }
  });
  return (x, z) => {
    const u = Math.min(wide - 1.001, Math.max(0, (x + PAST) / NET)), v = Math.min(wide - 1.001, Math.max(0, (z + PAST) / NET)), i = Math.floor(u), j = Math.floor(v), a2 = u - i, b = v - j, n = j * wide + i;
    const past = length(Math.max(-PAST - x, x - size - PAST, 0), Math.max(-PAST - z, z - size - PAST, 0));
    return (far[n] * (1 - a2) + far[n + 1] * a2) * (1 - b) + (far[n + wide] * (1 - a2) + far[n + wide + 1] * a2) * b - past;
  };
}
function coastOf(size, outline) {
  const beaches = outline?.beaches ?? BEACHES, drawn = outline && insideOf(outline, size);
  const half = size / 2;
  const nearBeach = (x, z) => {
    let near = 99;
    for (const b of beaches) near = Math.min(near, length(x - b.x, z - b.z) - b.wide);
    return near;
  };
  const land = (x, z) => {
    if (drawn) {
      const rough = drawn(x, z);
      if (rough > INLAND + 14) return 99;
      if (rough < -INLAND && misty(x, z) <= 0.4) return rough;
      const cove2 = smooth(1 - (nearBeach(x, z) + 9) / 12), much = 1 - cove2;
      const by = (seed) => (24 * (noise(x / 44 + 60, z / 44 + 60, seed) - 0.5) + 11 * (noise(x / 17 + 60, z / 17 + 60, seed + 1) - 0.5)) * much;
      const near = drawn(x + by(874), z + by(876)) - 2 * noise(x / 7 + 60, z / 7 + 60, 878) * much - cove2 * 2.5 + Math.max(0, misty(x, z) - 0.4) * 150;
      return near > INLAND ? 99 : near;
    }
    const qx = Math.abs(x - half) - half + ROUND, qz = Math.abs(z - half) - half + ROUND, a2 = Math.max(0, qx), b = Math.max(0, qz);
    const inside = ROUND - length(a2, b) - Math.min(0, Math.max(qx, qz));
    if (inside > INLAND) return 99;
    const cove = smooth(1 - (nearBeach(x, z) + 9) / 12);
    return inside - 3 - (9 * noise(x / 50 + 60, z / 50 + 60, 870) + 6 * noise(x / 21 + 60, z / 21 + 60, 871)) * (1 - cove * 0.7) - 2 * noise(x / 9 + 60, z / 9 + 60, 872) - cove * 2.5 + Math.max(0, misty(x, z) - 0.4) * 150;
  };
  const sand = (x, z) => {
    const out = -nearBeach(x, z);
    return out < -4 ? -9 : Math.min(out * 0.8, 8.5 - land(x, z)) + (noise(x / 3.2 + 60, z / 3.2 + 60, 873) - 0.5) * 2.6;
  };
  const wet = (x, z, near, rim) => {
    const k = held(-nearBeach(x, z) / 3);
    return held((rim * (1 - k) - near) / (0.05 + (WADE - 0.05) * k));
  };
  return {
    beaches,
    land,
    misty,
    sand,
    ...outline?.wood !== void 0 && { wood: outline.wood },
    wading: (x, z) => {
      const deep = land(x, z);
      if (deep > 1) return 0;
      const ax = land(x + 0.2, z) - land(x - 0.2, z), az = land(x, z + 0.2) - land(x, z - 0.2);
      return wet(x, z, deep * 0.4 / Math.max(0.1, length(ax, az)), RIM);
    },
    laid: (x, z) => {
      const deep = land(x, z);
      return deep > 1 ? 0 : wet(x, z, deep, 0.6);
    },
    level: (x, z) => SEA.low + (SEA.beach - SEA.low) * smooth(1 - (nearBeach(x, z) - 2) / 13)
    // as far as any sand reaches it is that of the beach
  };
}

// ../../../tmp/land.ts
var import_fs = require("fs");
var c = coastOf(720, RIVER_WEST);
var E = 0.25;
var NX = 540;
var NZ = 640;
var a = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
  const r = -67 + i * E, u = -62 + j * E, x = -8 + r * 0.7431 + u * 0.6691, z = 283 - r * 0.6691 + u * 0.7431;
  a[j * NX + i] = c.land(x, z);
}
(0, import_fs.writeFileSync)("/tmp/market/land.bin", a);
