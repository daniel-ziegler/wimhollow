// Serves the built game (dist/) to the scripts that open it.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
/** Answers with the built game's files. */
export function builtFiles() {
  if (!existsSync(`${root}dist/index.html`)) { console.log('Run "npm run build" first.'); process.exit(2); }
  const kinds = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  // Kept from the start, so that a build in between changes nothing.
  const files = new Map(), read = path => { if (!files.has(path)) files.set(path, readFileSync(path)); return files.get(path); };
  for (const name of readdirSync(`${root}dist`, { recursive: true })) if (/\.(html|js|css)$/.test(name)) read(`${root}dist/${name}`);
  return (ask, answer) => { let path = `${root}dist${decodeURIComponent(new URL(ask.url, 'http://x').pathname)}`; if (!files.has(path) && (!existsSync(path) || statSync(path).isDirectory())) path = `${root}dist/index.html`; answer.setHeader('content-type', kinds[extname(path)] ?? 'application/octet-stream'); answer.end(read(path)); };
}
export async function serveBuilt() {
  const server = createServer(builtFiles());
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() };
}
