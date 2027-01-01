// Runs in the page for "npm run stirs" (stirs.mjs): writes down where every part of every creature is in each picture, and finds parts that jump, shake, or come and go at once.
export function stirsPage() {
  const all = new Map(), named = new Map(), stirs = window.stirs = { on: false, at: 0, camera: null };
  const inverse = (m, V) => m.clone().invert();
  window.drawnFor = ({ scene, camera }) => {
    stirs.camera = camera; stirs.scene = scene;
    if (!stirs.on) return;
    const now = performance.now(), done = new Set(), imps = [...(window.feelWatch?.fight.imps.values() ?? [])];
    scene.traverse(o => {
      // Joined figures know their parts. Others say who they are in `userData.moves`, and a skin over bones has those in `userData.bones`.
      const { moves, bones } = o.userData; let { places } = o;
      if (moves && !named.has(o)) { let joined = false; o.traverse(n => { if (n.places?.nodes) joined = true; }); if (joined) named.set(o, null); }
      if (moves && named.get(o) !== null) { places = named.get(o); if (!places) { const nodes = bones ?? []; if (!bones) o.traverse(n => { if (n !== o && n.isMesh && !n.isInstancedMesh) nodes.push(n); }); named.set(o, places = { nodes }); } places.shows = places.nodes.map(n => { if (!bones) for (let p = n; p !== o; p = p.parent) if (!p || !p.visible) return 0; return 1; }); }
      if (!places?.nodes || done.has(places)) return;
      done.add(places);
      const figure = moves && named.get(o) ? o : o.parent; let shown = true; for (let p = figure; p; p = p.parent) if (!p.visible) shown = false;
      if (!shown) return;
      const root = figure.matrixWorld.elements; let of = all.get(places);
      if (!of) {
        const boss = window.feelWatch?.fight.boss, imp = imps.map(i => [Math.hypot(i.x - root[12], i.z - root[14]), i]).sort((a, b) => a[0] - b[0])[0];
        // Three corners of each part, in its own space.
        const corners = places.nodes.map(n => { const g = n.geometry; if (!g?.attributes?.position) return null; if (!g.boundingBox) g.computeBoundingBox(); const { min, max } = g.boundingBox; return [[min.x, min.y, min.z], [max.x, max.y, min.z], [min.x, max.y, max.z]]; });
        all.set(places, of = { figure, id: imp && imp[0] < 1.2 ? imp[1].id : null, kind: imp && imp[0] < 1.2 ? imp[1].kind : boss && Math.hypot(boss.x - root[12], boss.z - root[14]) < 1 ? boss.name : '', name: moves || figure.userData.moves || figure.parent?.userData.moves || figure.name || '', corners, names: places.nodes.map(n => { const way = []; for (let p = n; p && p !== figure; p = p.parent) way.unshift(p.name || (p.parent?.children.indexOf(p) ?? 0)); return way.join('/'); }), seen: [] });
      }
      const imp = of.id === null ? null : window.feelWatch.fight.imps.get(of.id), back = inverse(figure.matrixWorld);
      const parts = new Float32Array(places.nodes.length * 9), m = back.clone();
      places.nodes.forEach((n, i) => {
        if (bones) m.copy(n.matrixWorld); else m.multiplyMatrices(back, n.matrixWorld); const e = m.elements, c = of.corners[i] ?? [[0, 0, 0], [0.2 / (Math.hypot(e[0], e[1], e[2]) || 1), 0, 0], [0, 0.2 / (Math.hypot(e[4], e[5], e[6]) || 1), 0]];
        // In the figure's own space, but as large as in the world.
        const big = Math.hypot(root[0], root[1], root[2]);
        for (let k = 0; k < 3; k++) { const [x, y, z] = c[k]; for (let a = 0; a < 3; a++) parts[i * 9 + k * 3 + a] = (e[a] * x + e[4 + a] * y + e[8 + a] * z + e[12 + a]) * big; }
      });
      const wholes = []; for (const [x, y, z] of [[0, 0, 0], [0.7, 0, 0], [0, 1, 0]]) for (let a = 0; a < 3; a++) wholes.push(root[a] * x / (Math.hypot(root[0], root[1], root[2]) || 1) + root[4 + a] * y / (Math.hypot(root[4], root[5], root[6]) || 1) + root[8 + a] * z + root[12 + a]);
      const shows = places.shows.slice(); for (let i = 0; i < shows.length; i++) if (shows[i] && !of.corners[i]) { const e = places.nodes[i].matrixWorld.elements; if (Math.hypot(e[0], e[1], e[2]) < 0.1 * Math.hypot(root[0], root[1], root[2])) shows[i] = 0; } else if (shows[i]) { const p = parts.subarray(i * 9, i * 9 + 9); if (Math.max(Math.hypot(p[3] - p[0], p[4] - p[1], p[5] - p[2]), Math.hypot(p[6] - p[0], p[7] - p[1], p[8] - p[2])) < 0.03) shows[i] = 0; } // too small to see
      of.seen.push({ now, state: imp?.state ?? (of.kind && of.id === null ? window.feelWatch.fight.boss?.act ?? '' : ''), parts, wholes, shows, size: Math.hypot(root[0], root[1], root[2]) });
    });
  };
  /** Where something in the world is on the screen. */
  stirs.onScreen = (x, y, z) => { const e = stirs.camera.matrixWorldInverse.clone().premultiply(stirs.camera.projectionMatrix).elements, w = e[3] * x + e[7] * y + e[11] * z + e[15]; return { x: ((e[0] * x + e[4] * y + e[8] * z + e[12]) / w + 1) / 2 * innerWidth, y: (1 - (e[1] * x + e[5] * y + e[9] * z + e[13]) / w) / 2 * innerHeight }; };
  stirs.start = () => { all.clear(); stirs.on = true; };
  /** jump, shake, pop: from how many tiles on something counts. */
  stirs.end = ({ jump, shake, pop }) => {
    stirs.on = false; const found = [], looked = [];
    const sudden = (part, way, of) => {
      // way: for each picture three points. The most any of them does counts.
      for (let k = 0; k < 3; k++) {
        const step = [], long = [];
        for (let i = 1; i < way.length; i++) { const s = [0, 1, 2].map(a => way[i][k * 3 + a] - way[i - 1][k * 3 + a]); step.push(s); long.push(Math.hypot(...s)); }
        for (let i = 1; i < step.length - 1; i++) { const past = long[i] - 1.5 * Math.max(long[i - 1], long[i + 1]); if (past > jump) found.push({ ...of(i + 1), part, kind: long.slice(Math.max(0, i - 3), i).every(l => l < 0.0005) && !/whole/.test(part) && long[i + 1] < jump * 4 ? 'jolts' : 'jumps', much: past, steps: long.slice(Math.max(0, i - 4), i + 5).map(l => +l.toFixed(2)) }); }
        const turns = [], far = (a, b) => Math.hypot(...[0, 1, 2].map(c => way[a][k * 3 + c] - way[b][k * 3 + c])), soon = Math.ceil(stirs.soon / window.__film.step);
        for (let i = 1; i < step.length; i++) if (long[i] > 0.001 && long[i - 1] > 0.001 && step[i].reduce((sum, v, c) => sum + v * step[i - 1][c], 0) / (long[i] * long[i - 1]) < -0.3) turns.push(i);
        turns.forEach((i, n) => { const next = turns[n + 1]; if (next === undefined || next - i > soon) return; const much = Math.min(far(i, Math.max(turns[n - 1] ?? 0, i - soon)), far(i, next), far(next, Math.min(turns[n + 2] ?? way.length - 1, next + soon))); if (much > shake) found.push({ ...of(next), part, kind: 'shakes', much }); });
      }
    };
    for (const [places, { seen, names, name, id, kind }] of all) {
      if (seen.length < 4) continue;
      const who = name || kind || 'somebody', states = {}; for (const s of seen) states[s.state] = (states[s.state] ?? 0) + 1;
      looked.push({ who, id, parts: names.length, pictures: seen.length, states });
      const of = i => ({ who, id, from: seen[i - 1].state, state: seen[i].state, now: seen[i].now, x: seen[i].wholes[0], y: seen[i].wholes[1], z: seen[i].wholes[2] });
      // A gap in the pictures is no jump.
      sudden('whole', seen.map(s => s.wholes), of);
      names.forEach((part, n) => {
        // Only while it shows.
        let run = []; const end = () => { if (run.length > 3) { const from = run[0]; sudden(part, run.map(i => seen[i].parts.subarray(n * 9, n * 9 + 9)), i => of(from + i)); } run = []; };
        seen.forEach((s, i) => {
          if (s.shows[n]) run.push(i); else end();
          if (i && s.shows[n] !== seen[i - 1].shows[n]) { const p = (s.shows[n] ? s : seen[i - 1]).parts, c = [0, 1, 2].map(k => [0, 1, 2].map(a => p[n * 9 + k * 3 + a])), size = Math.max(Math.hypot(...c[0].map((v, a) => v - c[1][a])), Math.hypot(...c[0].map((v, a) => v - c[2][a]))); if (size > pop) found.push({ ...of(i), part, kind: s.shows[n] ? 'appears' : 'vanishes', much: size }); }
        });
        end();
      });
    }
    return { found, looked };
  };
  stirs.soon = 80;
}
