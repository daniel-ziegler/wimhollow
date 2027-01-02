import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, runnerImport, type Plugin } from 'vite';
import { landsAhead } from './scripts/lands-ahead';
import { mergedLately } from './scripts/merged';
import { statesPlugin } from './scripts/states';

// Builds the page into dist/. Wrangler, Cloudflare's tool, builds src/server/ by itself.
const build = process.env.WORKERS_CI_COMMIT_SHA ?? 'local';

/** The newest pull request in this version, which people are told after an update. Commits pushed without one are passed over. Null if there is none, or no history to look in. */
function newestPull(): { number: number; title: string } | null {
  let log = '';
  try { log = execFileSync('git', ['log', '-50', '--first-parent', '--format=%s%x1f%b%x1e'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return null; }
  for (const commit of log.split('\x1e')) {
    const [subject = '', body = ''] = commit.split('\x1f').map(text => text.replace(/\[(skip ci|ci skip)\]/gi, '').trim());
    // "Its title (#12)" after a squash, and "Merge pull request #12 from …" with the title below it after a merge.
    const squashed = /^(.+?)\s*\(#(\d+)\)$/.exec(subject), merged = /^Merge pull request #(\d+) from /.exec(subject);
    if (squashed) return { number: Number(squashed[2]), title: squashed[1]! };
    if (merged) return { number: Number(merged[1]), title: body.split('\n')[0]!.trim() };
  }
  return null;
}
/** The branch that Cloudflare builds, or empty on this computer. */
const branch = process.env.WORKERS_CI_BRANCH ?? '';
/** The free alpha (src/rules/alpha.ts). It has none of the team's pages, and says nothing about what was merged. */
const alpha = !!process.env.ALPHA || branch === 'alpha';
const pull = alpha ? null : newestPull();
/** When this version was made. A page with a later one has everything that an earlier one had. */
const made = Date.now();
/** A test copy, such as `dev`: nobody's saved world is there. Cloudflare builds it, but it is neither the live game nor the prototype nor the alpha. */
const isCopy = !alpha && !['', 'main', 'prototype'].includes(branch);
/** What was merged lately, for the lists on the pages for trying things. */
const merged = alpha ? [] : mergedLately();

/** The game, the page where the team reads what players reported, the one that records playtests, the one that changes what Wim says, and the one that sends comments on from test copies. The alpha has reports and sounds of its own, so it has the pages for them too, and the one that shows how people play. */
const PAGES = ['index.html', 'reports.html', 'plays.html', 'sounds.html', ...(alpha ? [] : ['playtest.html', 'wim.html', 'pass-on.html'])];

/** Puts the script and styles inside the page, so that it is one file that works anywhere. */
const onePage: Plugin = {
  name: 'one-page', enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') throw new Error('The build made no page');
    let html = String(page.source);
    for (const [name, file] of Object.entries(bundle)) {
      const tag = new RegExp(`<(?:script|link)[^>]*${name.replaceAll('.', '\\.')}"[^>]*>(?:</script>)?`);
      if (file.type === 'chunk') html = html.replace(tag, () => `<script type="module">${file.code.replaceAll('</script', '<\\/script')}</script>`);
      else if (name.endsWith('.css')) html = html.replace(tag, () => `<style>${file.source}</style>`);
      if (file !== page) delete bundle[name];
    }
    page.source = html.replace('<script src="/still.js"></script>', '').replace(/<link rel="icon"[^>]*>/, '<meta name="claude:search" content="A version of the game Wimhollow to try before it goes online. Walk through isometric 3D woods and try what is new.">');
  },
};
/** Puts the styles inside the page. As a file of their own they could fail to load, and without them the picture grows forever and hides the buttons. */
const stylesInside: Plugin = {
  name: 'styles-inside', enforce: 'post',
  generateBundle(_, bundle) {
    const pages = PAGES.map(name => bundle[name]).filter(page => page?.type === 'asset');
    if (pages.length < PAGES.length) throw new Error('The build made no page');
    for (const [name, file] of Object.entries(bundle)) {
      if (file.type !== 'asset' || !name.endsWith('.css')) continue;
      const tag = new RegExp(`<link[^>]*${name.replaceAll('.', '\\.')}"[^>]*>`), users = pages.filter(page => tag.test(String(page.source)));
      if (!users.length) throw new Error(`No page uses ${name}`);
      for (const page of users) page.source = String(page.source).replace(tag, () => `<style>${file.source}</style>`);
      delete bundle[name];
    }
  },
};
/** The game's own cursors (client/cursor.ts) for whatever the styles say, so that they go on saying `cursor: pointer`. */
const CURSORS: Record<string, string> = { default: '--cursor', pointer: '--cursor-hand', grab: '--cursor-grab', grabbing: '--cursor-grabbing' };
const ownCursors = { postcssPlugin: 'own-cursors', Declaration: { cursor(line: { value: string }) { const name = CURSORS[line.value]; if (name) line.value = `var(${name}, ${line.value})`; } } };
const versionFile: Plugin = {
  name: 'version-file',
  async generateBundle() {
    // What is new on ?test=feel, so that a page from before can say it.
    const { module: { FRESH } } = await runnerImport<typeof import('./src/client/fresh')>('./src/client/fresh.ts'), { module: { FRESH_CRAFT } } = await runnerImport<typeof import('./src/client/fresh-craft')>('./src/client/fresh-craft.ts'), { module: { FRESH_REST } } = await runnerImport<typeof import('./src/client/fresh-rest')>('./src/client/fresh-rest.ts'), { module: { FRESH_SCREENS } } = await runnerImport<typeof import('./src/client/fresh-screens')>('./src/client/fresh-screens.ts'), { module: { FRESH_CAMPS } } = await runnerImport<typeof import('./src/client/fresh-camps')>('./src/client/fresh-camps.ts');
    const names = (list: readonly { id: string; name: string; old?: true; round?: number }[]) => list.filter(f => !f.old).map(({ id, name, round }) => ({ id, name, round }));
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build, pull, made, fresh: alpha ? [] : names([...FRESH_CAMPS, ...FRESH]), craft: alpha ? [] : names(FRESH_CRAFT), rest: alpha ? [] : names(FRESH_REST), screens: alpha ? [] : names(FRESH_SCREENS), merged }) });
  },
};

/** A test copy sends its comments to the prototype (client/ui/note-pass-on.ts). Everywhere else the page may only talk to its own address. */
const copyMayTell: Plugin = {
  name: 'copy-may-tell',
  writeBundle({ dir }) {
    if (!dir || !isCopy) return;
    const file = join(dir, '_headers'), had = readFileSync(file, 'utf8'), now = had.replace("connect-src 'self'", "connect-src 'self' https://*.workers.dev");
    if (now === had) throw new Error('public/_headers has no connect-src to widen');
    writeFileSync(file, now);
  },
};

/** The land everyone plays on, made ahead for the server. Not while `npm run dev` builds again and again, because it takes seconds. */
const landAhead: Plugin = {
  name: 'land-ahead', enforce: 'post',
  async generateBundle(_, bundle) {
    if (this.meta.watchMode || process.env.NO_LANDS) return;
    const { module: { landFile } } = await runnerImport<typeof import('./src/server/land-file')>('./src/server/land-file.ts'), { module: { newWorldFile } } = await runnerImport<typeof import('./src/server/new-world')>('./src/server/new-world.ts'), { module: { HOME, MOVING_FROM, STAYED, WORLDS } } = await runnerImport<typeof import('./src/rules/lands')>('./src/rules/lands.ts');
    // The worlds with the longer first trail and with the divided land too, because people try things there.
    // Also the land where worlds stay that began earlier. Without its file such a world makes its land by itself, and runs into the time limit of the hosting.
    // There is one more of those with every new land, and together they took a minute of each build. A test copy has no old worlds, so it makes only the newest one. FEW_LANDS=1 does the same for a test, which would otherwise run into its time limit.
    const lands = [...new Set<import('./src/rules/lands').LandName>([WORLDS[HOME], WORLDS.intro, WORLDS.divided, STAYED, ...(isCopy || process.env.FEW_LANDS ? MOVING_FROM.slice(-1) : MOVING_FROM)])].map(name => ({ kind: 'land', name, path: landFile(name) }) as const);
    // And what a new one of the world everyone plays in begins with, for whoever starts one for friends.
    const began = Date.now(), files = await landsAhead(import.meta.dirname, { __ALPHA__: String(alpha) }, [...lands, { kind: 'new', name: HOME, path: newWorldFile(HOME) } as const, ...[WORLDS[HOME], STAYED].map(name => ({ kind: 'maps', name, path: null }) as const)]), version = bundle['version.json'];
    // For seeing online whether a build found its lands finished (docs/guide/dev-branch.md): then it is a few seconds, and otherwise a minute or more.
    if (version?.type === 'asset' && !alpha) version.source = JSON.stringify({ ...JSON.parse(String(version.source)), landsTook: Date.now() - began });
    for (const [{ kind, name, path }, source] of files) {
      if (path) this.emitFile({ type: 'asset', fileName: path.slice(1), source });
      if (name !== HOME && name !== WORLDS[HOME] && name !== STAYED) continue;
      // The page takes these as well, and the land where worlds stay that are older than the newest one (client/land-ahead.ts). Named after what is in them, so that a browser keeps them, and beside the scripts, because the lab's files come from there.
      const file = `assets/${kind}-${name}-${createHash('sha256').update(source).digest('hex').slice(0, 10)}.gz`, page = bundle['index.html'];
      this.emitFile({ type: 'asset', fileName: file, source });
      if (page?.type === 'asset') page.source = String(page.source).replace('</head>', `<meta name="${kind}-${name}" content="${process.env.LINK ? './' : '/'}${file}"></head>`);
    }
  },
};

/** Tells the page which files the helper that grows the trees needs (client/land-ahead.ts). */
const helpersAhead: Plugin = {
  name: 'helpers-ahead', enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'], textOf = (name: string) => { const file = bundle[name]; return file?.type === 'asset' ? String(file.source) : file?.code ?? ''; }, named = (name: string) => Object.keys(bundle).filter(file => file.startsWith(`assets/${name}-`) && file.endsWith('.js'));
    const first = [...named('helper'), ...named('crop-worker')], needs = first.flatMap(file => [...textOf(file).matchAll(/(?:from|import)"\.\/([\w-]+\.js)"/g)].map(([, name]) => `assets/${name}`)), all = [...new Set([...first, ...needs, ...named('stamp-worker')])];
    if (first.length !== 2 || page?.type !== 'asset') throw new Error('The build made no helpers');
    page.source = String(page.source).replace('</head>', `<meta name="helpers" content="${all.map(file => `${process.env.LINK ? './' : '/'}${file}`).join(' ')}"></head>`);
  },
};

/** Small pictures go into the script, except the furniture's, which would make the script a tenth larger, the sounds and those of the mountain, the market and the small ruins: the game fetches them, and the page's rules (public/_headers) don't allow that for what is in the script. */
const asFiles = (path: string) => /\/((mountain|market)\/pictures(-divided)?|small-ruins|fight-clips|client\/sounds|ui\/furniture)\//.test(path) ? false : undefined;

// "npm run try" makes one page that needs no server, for showing a change before it has a pull request.
// It opens the smaller world `prototype`, or the one that WORLD names, such as WORLD=wide for the one everyone plays in. SHOW=raid begins with the raid instead of the Wartlock,
// and SHOW=wartlock leaves it at home in the Hollow. SHOW=pendant does too, and you begin with the Fire Pendant.
// WORLD=isles SHOW=camps begins on the first of the islands with an enemy camp each.
// SHOW=planting begins beside a seed, two plants and a workbench.
// SHOW=sounds,imp AT=66,51 begins between one of everything that has a sound file (docs/guide/music.md). The page itself has none of the files, so listen with `npm run dev` or online.
// SHOW=mountain begins in a clearing with the mountain's enemies to choose from.
// WORLD=gear SHOW=seamantis begins beside the Seamantis in her silk, with a sword, boots and the Golden Thimble. SHOW=bellwether does the same on the mountain. With -ends behind either, one blow beats it.
// WORLD=gear SHOW=rain AT=88.5,133 begins there on a dry day that turns rainy, with buttons for a rainy day, a rainy evening, a dry day and the next morning, when the rain chain waters. Leave out TIME, because a fixed time has no rain.
// WORLD=gear SHOW=farm AT=88.5,133 begins at a pond, beside a garden plot and a planter, with a pail and seeds. SHOW=crops begins below one of every crop, ripe.
// WORLD=gear SHOW=mining begins between a rock of each kind with a Stone Pickaxe. SHOW=mining-rare and SHOW=mining-epic put something rare in every rock.
// WORLD=wide SHOW=market begins at the moon door with the piece for it, and SHOW=market-in behind it, close to the ruins.
// WORLD=wide SHOW=chopping begins beside green trees with a Stone Axe, and SHOW=chopping-silver with the best one. SHOW=chopping-uncommon, -rare, -superb and -epic shake that loose with every blow. features/chopping-try.ts says where the other trees are.
// WORLD=wide SHOW=between begins in her glade in the world everyone plays in, with every patch in the bag, boards to load, levels, and fights to try them in.
// WORLD=gear SHOW=offhands begins in a meadow with every weapon and damage off-hand to try, with any pendant and patch.
// WORLD=gear SHOW=farm begins beside a garden plot and a planter, with a pail and seeds.
// WORLD=gear SHOW=station AT=53.2,67.6 begins beside a cooking station, with all that it takes to cook and to upgrade it.
// WORLD=gear SHOW=board DEV=1 begins at the patchwork board in the bag, with patches on it, and a free pocket.
// WORLD=gear SHOW=items begins beside a workbench with a full bar, a mixed bag and enough to craft with.
// SHOW=worn begins with a sword, boots and the wand.
// SHOW=uses begins with one of everything that E can use.
// SHOW=shrine with WORLD=gear begins next to a shrine, and DEV=1 adds a button for XP.
// WORLD=wide SHOW=revive takes your last heart after three seconds, and again every 17 seconds, so that Wim brings you back and says something else each time.
// WORLD=wide SHOW=canoe begins beside the river with a canoe in the bag.
// WORLD=wide SHOW=trader begins beside Ondalo at the end of the river, with enough to trade.
// WORLD=divided SHOW=maps begins beside the board with weapon maps, with enough for all of them.
// WORLD=wide SHOW=night AT=204,242 FROM=530 begins shortly before the first dangerous night, with what a lantern needs, and FROM=725 when it is dark. SHOW=night-yard is a later night, in a yard that only needs its lantern.
// WORLD=meadow SHOW=chests begins beside a full chest that fills again by itself, and an empty one.
// SHOW=house begins in front of a house with two rooms, to see its walls slide down, with the wand to change it.
// SHOW=turned has a house whose floors, walls and door are turned by 45 degrees.
// WORLD=wide SHOW=walls AT=232,258 has a round house and a yard with slanting and round corners, and plenty to build more.
// SHOW=hog begins next to a thistlehog, SHOW=hogs between several with carrots to give them, and SHOW=ending with a Wartlock that is almost beaten.
// WORLD=wide SHOW=acorn begins with your first golden acorn, so a crow comes by. With AT=66.6,131 you are at a fence garden instead, and with AT=177,198 at stacked stones.
// SHOW=hints begins at the last fence garden with plenty to feed the crow, and has buttons to the other puzzles.
// SHOW=gardens begins at the last fence garden, and has buttons to put any of the spare boards there. Best with TIME=day.
// SHOW=goals makes the list of goals pop up every time you have read the tablet. With AT=56.3,62.4 you begin next to it.
// SHOW=sparkles begins with the goals and a workbench. With AT=66,51 the first puzzle is close, and with AT=187,168 the Wartlock.
// SHOW=colors begins with the screen for your own look, which everyone else sees once, when they first come.
// SHOW=waking begins as the game does for someone new: Wim calls you, and then comes that screen.
// WORLD=wide SHOW=trail begins the first trail as someone new does, and SHOW=trail-seed at that step of it (GUIDE_STEPS in guide-steps.ts). SHOW=opened has all its gates open, with a sword and boots, for a look at any place with AT. SHOW=opened-lit adds the light for the mist on the mountain.
// SHOW=updated begins with the message that people get after an update.
// AT says where you begin, such as AT=156,132.
// DEV=1 also shows what ?dev shows in the game.
// SHOW=folk leaves the Wartlock at home, for the moth and the heron by the ponds (AT=59,71 begins by the heron, AT=75.5,91.5 by the moth).
// TIME=night keeps that time of day. FROM=560 begins that many seconds after dawn and goes on from there.
// With DEV=1, SHOW=cub, or any other kind of enemy, puts a button there that calls one.
export default defineConfig(({ mode }) => {
  const trying = mode === 'try';
  return {
    css: { postcss: { plugins: [ownCursors] } },
    // The free alpha (src/rules/alpha.ts): ALPHA=1 npm run build, or the branch `alpha`.
    // LINK='test=rising' npm run build makes a page that always opens as if that were in its address, for an artifact with files beside it.
    base: process.env.LINK ? './' : '/',
    define: { __LINK__: JSON.stringify(process.env.LINK ?? ''), __ALPHA__: String(alpha), __BUILD__: JSON.stringify(build), __PULL__: JSON.stringify(pull), __MADE__: String(made), __MERGED__: JSON.stringify(merged), __TRY__: JSON.stringify(trying ? `?alone${process.env.WORLD ? `&world=${process.env.WORLD}` : ''}${process.env.AT ? `&at=${process.env.AT}` : ''}${process.env.SHOW ? `&show=${process.env.SHOW}` : ''}${process.env.DEV ? '&dev' : ''}${process.env.FROM ? `&from=${process.env.FROM}` : ''}${process.env.TIME ? `&time=${process.env.TIME}` : ''}` : '') },
    build: { target: 'es2022', assetsInlineLimit: trying ? 1e7 : asFiles, chunkSizeWarningLimit: 900, reportCompressedSize: false, outDir: trying ? 'dist-try' : 'dist', copyPublicDir: !trying, rollupOptions: { input: trying ? ['index.html'] : PAGES } },
    // So that what works beside the game can share files (src/client/helper.ts).
    worker: { format: 'es' },
    plugins: trying ? [statesPlugin(), onePage] : [statesPlugin(), stylesInside, versionFile, helpersAhead, landAhead, copyMayTell],
  };
});
