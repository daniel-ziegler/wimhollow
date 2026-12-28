import { defineConfig } from 'vite';
/** The page to walk in, as a few files for an artifact: npx vite build --config village/play.config.ts, then rename index-play.html to index.html. */
export default defineConfig({ root: import.meta.dirname, base: './', define: { __TRY__: '""', __BUILD__: '"village"' }, build: { outDir: '/tmp/walk', emptyOutDir: true, target: 'esnext', assetsInlineLimit: 0, modulePreload: false, rollupOptions: { input: import.meta.dirname + (process.env.FILM ? '/index-film.html' : process.env.RUIN ? '/index-ruins.html' : '/index-play.html') } } });
