// Runs the whole game on this computer: rebuilds the page when it changes, and runs the server like Cloudflare does.
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';

if (!existsSync('.dev.vars')) copyFileSync('.dev.vars.example', '.dev.vars');
const run = (...args) => spawn(process.execPath, args, { stdio: 'inherit' });
await new Promise(done => run('node_modules/vite/bin/vite.js', 'build').on('exit', done));
const running = [
  run('node_modules/vite/bin/vite.js', 'build', '--watch', '--logLevel', 'warn'),
  // 0.0.0.0 lets a phone on the same Wi-Fi join at http://<this computer's address>:8787
  run('node_modules/wrangler/bin/wrangler.js', 'dev', '--ip', '0.0.0.0', '--port', '8787'),
];
const stop = () => { for (const child of running) child.kill(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const child of running) child.on('exit', stop);
