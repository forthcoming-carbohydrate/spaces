# CLAUDE.md

## Comments

Code should be self-documenting: say what it does through names and structure,
not comments. Don't write comments that restate what the code does.

Comment only when the code looks wrong, odd or arbitrary but is correct, and the
reason isn't visible from the code. For example:

- using an unusual API, or a usual one in an unusual way
- pinning or importing a specific version for a reason
- working around a bug or quirk in a library
- a magic number or ordering that matters
- a deliberate shortcut, such as in-memory state in a prototype

Generated code (`src/components/ui/`, `src/routeTree.gen.ts`) is left as is.

## Live testing costs money

Anything that reaches the Anthropic API (chats in the app, Managed Agents
sessions, `bun run setup:agent`) is billed to the owner's account. Unit tests
use a fake assistant and are free; prefer them.

Before a live call, state the specific hypothesis it tests (for example, "the
second turn reuses the session"), and make the fewest calls that settle it.
Don't click around the app or send messages just to see what happens. If the
hypothesis can't be named, don't make the call.

## Worktrees

Several sessions work in this repo at once. Do each task in its own git
worktree, never by switching branches in an existing checkout, so parallel work
doesn't overwrite or commit someone else's files.

- Create one per task as a sibling directory, branched from `origin/main`:
  `git worktree add -b <branch> ../claude-spaces-<branch> origin/main`
- Don't `git checkout`, `git switch`, stash, or rebase in a worktree you didn't
  create. Leave other sessions' uncommitted changes alone.
- Remove the worktree with `git worktree remove` once its branch is merged.

## Setup

To run the server, you must symlink `.env` into each new worktree when you create it.
