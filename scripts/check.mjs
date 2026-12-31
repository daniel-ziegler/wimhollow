// "npm run check": the types and the build, in a few seconds. The save tests run too when your branch
// touches how worlds are saved, because undoing a merge can't undo that. "npm test" runs every test, and so does
// "npm run check -- --all", which GitHub does after each merge. Before a release, "npm run check -- --release <the prototype's address>" also warns if a place looks quite different from what is online (places.mjs, about two minutes more).
import { execSync, spawnSync } from 'node:child_process';

const SAVES = /^src\/(server\/|rules\/lands\.ts)/;

function touchesSaves() {
  try {
    const base = execSync('git merge-base HEAD origin/prototype', { encoding: 'utf8' }).trim();
    return execSync(`git diff --name-only ${base}`, { encoding: 'utf8' }).split('\n').some(file => SAVES.test(file));
  } catch {
    return true; // Without a prototype branch to compare with, better to test them.
  }
}

const steps = ['types', 'build'];
// "--part 2/4" runs only that part of the tests, because GitHub runs all four beside each other.
const part = process.argv.indexOf('--part');
if (process.argv.includes('--all')) steps.push(part > 0 ? ['test', '--', `--shard=${process.argv[part + 1]}`] : 'test');
else if (process.argv.includes('--saves') || touchesSaves()) steps.push('test:saves');
const release = process.argv.indexOf('--release');
if (release > 0) steps.push(['places', '--', '--with', process.argv[release + 1] ?? '']);
for (const step of steps) {
  const { status } = spawnSync('npm', ['run', ...[step].flat()], { stdio: 'inherit', shell: process.platform === 'win32' });
  if (status !== 0) process.exit(status ?? 1);
}
