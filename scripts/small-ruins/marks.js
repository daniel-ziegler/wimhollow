// The six marks of Alodine's followers, as closed outlines in a square from -1 to 1 (y goes up). Everything that shows a mark uses these.
const T = Math.PI * 2, arc = (x, y, rx, ry, a = 0, b = T, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; });
const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const turn = (p, a) => p.map(([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]);
const smooth = (p, n = 8) => p.flatMap((q, i) => { const a = p.at(i - 1), b = p[(i + 1) % p.length], c = p[(i + 2) % p.length]; return Array.from({ length: n }, (_, k) => { const t = k / n; return [0, 1].map(d => .5 * (2 * q[d] + (b[d] - a[d]) * t + (2 * a[d] - 5 * q[d] + 4 * b[d] - c[d]) * t * t + (3 * q[d] - a[d] - 3 * b[d] + c[d]) * t ** 3)); }); });
// a round loaf, parted by one straight cut, its halves a little out of line
const loaf = s => arc(s * .15, s * .15, .8, .8, s > 0 ? -T / 4 : T / 4, s > 0 ? T / 4 : T * .75, 40);
export const MARKS = {
  loaf: [loaf(-1), loaf(1)],
  table: [rect(-.96, .96, -.14, .14), ...[-.62, 0, .62].flatMap(x => [arc(x, .56, .22, .22), arc(x, -.56, .22, .22)])],
  candles: [-.62, 0, .62].flatMap(x => [rect(x - .15, x + .15, -.9, .14), smooth([[x, .26], [x + .16, .44], [x + .09, .68], [x, .92], [x - .09, .68], [x - .16, .44]])]),
  spoon: [[...arc(0, .5, .38, .46, -T / 4 + .3, T * .75 - .3, 40), [-.085, 0], [-.12, -.88], [-.06, -.95], [.06, -.95], [.12, -.88], [.085, 0]]],
  goose: [[[-.86, .66], ...smooth([[-.86, .66], [-.56, .82], [-.34, .95], [-.1, .9], [0, .68], [-.06, .4], [-.06, .1], [.12, -.1], [.56, -.2], [1.0, -.02], [.9, -.5], [.46, -.86], [-.06, -.9], [-.42, -.66], [-.46, -.3], [-.36, .1], [-.32, .42], [-.36, .6], [-.52, .6]]).slice(1)]],
  count: [-.8, -.4, 0, .4, .8].map((x, i) => turn(rect(-.105, .105, -.84, .84), [.03, -.04, .02, .05, -.03][i]).map(([a, b]) => [a + x, b + [.02, -.05, .04, -.02, .03][i]])),
};
export const path = (name, k = 1) => MARKS[name].map(p => 'M' + p.map(([x, y]) => (x * k).toFixed(3) + ' ' + (-y * k).toFixed(3)).join('L') + 'Z').join('');
