// Joins branches into the lab, checks the result and puts it online. "npm run lab -- claude/my-branch" does it for one, and without a name it brings only the newest prototype.
// .github/workflows/lab.yml runs the same after every push, so nobody has to remember it. A branch that conflicts is left out and named, and everything else still goes online.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const LAB = /LAB = '([^']+)'/.exec(readFileSync('src/rules/lab.ts', 'utf8'))[1].replace(/^claude-/, 'claude/');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim(), tries = (...args) => spawnSync('git', args, { encoding: 'utf8' });
const wanted = ['prototype', ...process.argv.slice(2)], left = [];
if (git('status', '--porcelain')) { console.log('Commit or put away your changes first.'); process.exit(2); }
const back = tries('symbolic-ref', '--short', 'HEAD').stdout.trim() || git('rev-parse', 'HEAD');
// The joiner itself may be newer than the one in the branch that is checked out next.
const driver = `${git('rev-parse', '--git-dir')}/join-list.mjs`;
execFileSync('cp', ['scripts/lab/join-list.mjs', driver]);
git('config', 'merge.join-list.driver', `node "${driver}" %O %A %B`);
let done = false;
for (let round = 0; round < 4 && !done; round++) {
  left.length = 0;
  git('fetch', '-q', 'origin');
  const was = git('rev-parse', `origin/${LAB}`);
  git('checkout', '-q', '--detach', was);
  for (const branch of wanted) {
    if (tries('merge-base', '--is-ancestor', `origin/${branch}`, 'HEAD').status === 0) continue;
    const before = git('rev-parse', 'HEAD'), made = tries('merge', '--no-edit', '-m', `Lab copy: ${branch}`, `origin/${branch}`);
    if (made.status) { left.push({ branch, why: `it conflicts in ${git('diff', '--name-only', '--diff-filter=U').split('\n').join(', ') || made.stderr.trim()}` }); tries('merge', '--abort'); continue; }
    if (spawnSync('npm', ['run', '--silent', 'check'], { stdio: ['ignore', 'ignore', 'inherit'] }).status) { left.push({ branch, why: '`npm run check` fails once it is joined' }); git('reset', '-q', '--hard', before); }
  }
  if (git('rev-parse', 'HEAD') === was) { console.log('The lab has everything that joins.'); done = true; break; }
  // Someone else may have been quicker. Then it begins again with theirs.
  if (tries('push', '-q', 'origin', `HEAD:refs/heads/${LAB}`).status === 0) { console.log(`The lab is at ${git('rev-parse', '--short', 'HEAD')}, and online in about a minute.`); done = true; }
}
git('checkout', '-q', back);
for (const { branch, why } of left) console.log(`LEFT OUT ${branch}: ${why}`);
if (!done) console.log('LEFT OUT everything: others kept pushing to the lab meanwhile.');
process.exit(left.length || !done ? 1 : 0);
