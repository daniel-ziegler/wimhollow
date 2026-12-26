import { defineConfig } from 'vite';
export default defineConfig({ root: __dirname, server: { port: 5199, fs: { strict: false } }, define: { __TRY__: '""', __BUILD__: '"x"' } });
