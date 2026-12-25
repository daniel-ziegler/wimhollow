import { defineConfig, type Plugin } from 'vite';

// Builds the page into dist/. Wrangler, Cloudflare's tool, builds src/server/ by itself.
const build = process.env.WORKERS_CI_COMMIT_SHA ?? 'local';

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
    page.source = html.replace(/<link rel="icon"[^>]*>/, '<meta name="claude:search" content="A version of the Wimhollow forest to try before it goes into the game. Walk through isometric 3D woods, fell trees, clear brush, and move sliders that change how the forest looks.">');
  },
};
const versionFile: Plugin = {
  name: 'version-file',
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); },
};

// "npm run try" makes one page that needs no server, for showing a change before it has a pull request.
// WORLD picks which test world it opens.
export default defineConfig(({ mode }) => {
  const trying = mode === 'try';
  return {
    define: { __BUILD__: JSON.stringify(build), __TRY__: JSON.stringify(trying ? `?world=${process.env.WORLD ?? 'forest'}&alone` : '') },
    build: { target: 'es2022', chunkSizeWarningLimit: 900, outDir: trying ? 'dist-try' : 'dist', copyPublicDir: !trying },
    plugins: [trying ? onePage : versionFile],
  };
});
