// The whole game as one page to walk around in, with a design from designs.js in place of today's character. The game's own files stay as they are.
// DESIGN=bell AT=57.6,62.6 SHOW=walk npx vite build -c concept/walk.config.mjs --mode try   makes dist-try/index.html
// It begins closer to the character than the game does, and it always stays day, so that the design is easy to see.
import game from '../vite.config.ts';
import { cloth, here, swap } from './swap.mjs';
const name = process.env.DESIGN ?? 'bell';
const character = { name: 'new-character', enforce: 'pre', transform(code, id) {
  if (id.endsWith('src/client/view/view.ts')) return swap(code, 'innerWidth < innerHeight ? 14 : 16', 'innerWidth < innerHeight ? 8 : 9');
  if (id.endsWith('src/client/main.ts')) return swap(code, "DEV ? query.get('time') : null", "'day'");
  if (!id.endsWith('src/client/view/people.ts')) return;
  code = `import { DESIGNS, LINE as THIN, closedEyes } from '${here}designs.js';\n` + code;
  code = swap(code, 'explorer(COLORS.cloaks[look]!)', `(DESIGNS['${name}'](COLORS.cloaks[look]!) as ReturnType<typeof explorer>)`);
  code = swap(code, 'this.lids ??= closed()', 'this.lids ??= closedEyes()');
  return swap(code, 'constructor(private readonly labels: HTMLElement) {}', "constructor(private readonly labels: HTMLElement) { this.line.fragmentShader = this.line.fragmentShader.replace('vColor*.42', `vColor*${THIN.dark}`); }");
}, transformIndexHtml: html => html.replace(/<title>.*?<\/title>/, '<title>Walk with the new character</title>') };
export default env => { const base = game(env); return { ...base, root: `${here}..`, build: { ...base.build, outDir: `${here}../dist-try`, emptyOutDir: true }, plugins: [character, cloth, ...base.plugins] }; };
