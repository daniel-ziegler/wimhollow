import { defineConfig } from 'vite';
export default defineConfig({ root: import.meta.dirname, server: { port: 5199, hmr: false, fs: { strict: false } }, define: { __TRY__: '""', __BUILD__: '"x"' } });
