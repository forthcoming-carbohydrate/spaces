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
