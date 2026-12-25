import { defineConfig } from 'vite';

// Builds the page into dist/. Wrangler, Cloudflare's tool, builds src/server/ by itself.
const build = process.env.WORKERS_CI_COMMIT_SHA ?? 'local';

export default defineConfig({
  define: { __BUILD__: JSON.stringify(build) },
  build: { target: 'es2022', chunkSizeWarningLimit: 900 },
  plugins: [{
    name: 'version-file',
    generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); },
  }],
});
