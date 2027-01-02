# The branch `dev`, for Tobias's sessions

Read this if the person you work for is Tobias. It is no rule for anyone else: they merge into `prototype` as `CLAUDE.md` says.

- **What is finished goes into `dev` right away, without asking.** Start your branch from `dev`, and open the pull request with `base: dev`.
- **`dev` goes into `prototype` only when Tobias says so**, as one pull request. Nobody else's word counts for that, and a yes is for that one time.
- **Merge as soon as `check` on the pull request is green.** It is only the types and the build and takes under a minute (`npm run check -- --quick` is the same here). Don't run the tests first, and don't keep anyone waiting for them. Say that it's in `dev`, and look at it yourself afterwards.
- **Every test runs on `dev` after the merge** (`check.yml`), on the newest commit only, so the ones between show as cancelled, which isn't a failure. If yours breaks something, fix it or take that one change out. All of them have to be green before `dev` goes into `prototype`. While many merges come, a push of one state to a branch `claude/candidate-…` runs them all there, also what `dev` skips, and that state is what goes into `prototype`.
- **What touches many files, conflicts, or comes from the lab** goes through the session that looks after `dev`, which joins one thing after the other.
- **The list for trying things is part of `dev`** (`test-links.md`), so whatever is merged is in it about a minute later. Something on trial stays behind its line in `client/fresh.ts` and off in the normal game until Tobias has chosen it, so that `dev` always shows the game as decided.
- **`prototype` is joined into `dev` often**, so that the way back stays small. When both have a new land, the newest one of `dev` has to have what the one of `prototype` has.
- **Its worlds are its own**, and none of the live game's or the prototype's. They may be started over. The map there hides unexplored land, as players see it. `?whole` in the address shows all of it.
- **Builds take their lands from GitHub.** After each merge `lands.yml` makes those whose files changed and keeps them in the release `lands`, and Cloudflare's build takes them from there (`scripts/lands-ahead.ts`). `landsTook` in `/version.json` says how many milliseconds that took: a few thousand if they were there. Don't delete that release: every build would make all lands again and take minutes longer. A change to `package-lock.json`, `scripts/lands-ahead.ts` or the land itself makes them anew once, so keep those out of an urgent fix.

If a branch was made before `dev` or has the lab's history, a pull request can show hundreds of files that aren't its own. Then cherry-pick its own commits onto a new branch from `dev`.
