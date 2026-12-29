// "npm ci" and "npm install" run this. Whoever pushes to the lab by hand gets the same check as scripts/lab/join.mjs, because Cloudflare puts every push to that branch online by itself.
// It adds one file to this copy's own git hooks, and only where there is none yet. It also tells git how to join the lists of what is new.
import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const LAB = /LAB = '([^']+)'/.exec(readFileSync('src/rules/lab.ts', 'utf8'))[1].replace(/^claude-/, 'claude/');
const run = (...args) => spawnSync('npm', ['run', '--silent', ...args], { stdio: 'inherit' }).status === 0;

if (process.argv[2] === 'pre-push') {
  // Git says on each line what goes where. Joining in join.mjs has checked already.
  const lines = process.env.LAB_CHECKED ? [] : readFileSync(0, 'utf8').split('\n').map(l => l.split(' '));
  const goes = lines.find(([, commit, to]) => to === `refs/heads/${LAB}` && !/^0+$/.test(commit));
  if (!goes) process.exit(0);
  const git = (...args) => spawnSync('git', args, { encoding: 'utf8' }).stdout.trim();
  if (goes[1] !== git('rev-parse', 'HEAD') || git('status', '--porcelain', '--untracked-files=no')) { console.log('To push to the lab, check out exactly what you push, with nothing uncommitted. It is tried in a browser first.'); process.exit(1); }
  // The prototype's address answers for these names itself (src/server/lab.ts), so the test pages would get its older file.
  const older = git('diff', '--name-only', '--diff-filter=AM', 'origin/prototype...HEAD', '--', 'public', ':!public/_headers', ':!public/*.txt');
  if (older) console.log(`WRONG IN THE LAB: the test pages don't get these files from the lab. Move them to src/client and import them there: ${older.replaceAll('\n', ', ')}`);
  console.log('This goes online in the lab, so it is tried in a browser first. That takes about a minute.');
  if (!run('build') || !run('lab:opens', '--', '--quick')) { console.log('Not pushed: the lab would not put people in what it asks them to try. See docs/guide/test-links.md.'); process.exit(1); }
} else if (!process.env.CI && !process.env.WORKERS_CI) try {
  const at = spawnSync('git', ['rev-parse', '--git-path', 'hooks/pre-push'], { encoding: 'utf8' }), file = at.stdout?.trim();
  if (at.status === 0 && file && !existsSync(file)) { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, '#!/bin/sh\n# From scripts/lab/hook.mjs. Branches without it push as always.\n[ -f scripts/lab/hook.mjs ] || exit 0\nexec node scripts/lab/hook.mjs pre-push "$@"\n'); chmodSync(file, 0o755); }
  // The lists of what is new are joined entry by entry in every clone (.gitattributes), not only by join.mjs. Beside the hooks, because other branches may not have the file.
  const git = spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout?.trim();
  if (git) { const joiner = resolve(git, 'join-list.mjs'); copyFileSync('scripts/lab/join-list.mjs', joiner); spawnSync('git', ['config', 'merge.join-list.driver', `node "${joiner}" %O %A %B`]); }
} catch { /* An installation never fails because of this. */ }
