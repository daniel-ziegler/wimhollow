import { cloth } from './swap.mjs';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
const here = fileURLToPath(new URL('.', import.meta.url));
const onePage = { name: 'one-page', enforce: 'post', generateBundle(_, bundle) {
  const page = bundle['index.html']; let html = String(page.source);
  for (const [name, f] of Object.entries(bundle)) { if (f === page) continue; const tag = new RegExp(`<(?:script|link)[^>]*${name.replaceAll('.', '\\.')}"[^>]*>(?:</script>)?`);
    if (f.type === 'chunk') { html = html.replace(tag, ''); html = html.replace('</body>', () => `<script type="module">${f.code.replaceAll('</script', '<\\/script')}</script></body>`); } else if (name.endsWith('.css')) html = html.replace(tag, () => `<style>${f.source}</style>`); delete bundle[name]; }
  page.source = html; } };
export default defineConfig({ root: here, base: './', build: { target: 'es2022', assetsInlineLimit: 1e7, outDir: here + 'dist', emptyOutDir: true }, plugins: [cloth, onePage], logLevel: 'warn' });
