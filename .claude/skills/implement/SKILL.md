---
name: implement
description: Implement a change in a new worktree, test it, review it, push the branch, and print a local test URL and compare link.
disable-model-invocation: true
---

Implement the request below, end to end:

$ARGUMENTS

1. **Worktree.** Branch from `origin/main` (run `git fetch origin` first) into a new sibling worktree:
   `git worktree add ../claude-spaces-<slug> -b <slug> origin/main`, with a short kebab-case `<slug>`
   describing the change. Symlink `.env` into it (`ln -s /Users/goconnor/claude-spaces/.env .env`), run
   `bun install`, and do all further work inside that worktree.
2. **Implement** the change. Follow CLAUDE.md.
3. **Checks.** Run `bun run lint`, `bun test` and `bunx --bun tsc --noEmit`. Fix anything that fails.
4. **Dev server.** Start a new dev server for this worktree in the background on free ports, so it
   doesn't collide with servers for other worktrees: pick an unused `PORT` (API, from 3001 up) and
   `VITE_PORT` (from 5174 up), checking with `lsof -i :<port>`, then run
   `PORT=<api> VITE_PORT=<vite> bun run dev`. Leave it running when you finish.
5. **Chrome.** If the change affects anything visible in the UI, load the Chrome tools, open the
   affected page on that server in a new tab, and verify the change works. Check the console for
   errors. Fix and recheck as needed. Skip this for changes with no UI effect.
6. **Review.** Run the `code-review` skill on the diff and fix the real problems it finds. Rerun the
   checks after fixing.
7. **Push.** Commit with a message describing the change, then `git push -u origin <slug>`.
8. **Report.** End with only these two lines:

   ```
   Test: http://localhost:<vite>/<affected path>
   Compare: https://github.com/forthcoming-carbohydrate/spaces/compare/main...<slug>
   ```
