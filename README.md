# Space Invaders

A fullscreen OpenTUI living-poster remake of [`bin/space-invaders`](../../bin/space-invaders). It preserves the original ANSI-palette invaders while adding subtle animation, a rising shot, and optional Kitty graphics halos.

## Requirements

- [Bun](https://bun.sh/) 1.3.x
- A TTY for interactive mode
- [Kitty](https://sw.kovidgoyal.net/kitty/) for the smooth halo layer; other terminals use the cell-only fallback

Run `bun install` in this directory, then use:

```sh
bun run start
bun run src/main.ts --dump --frame N
bun run probe.ts
bun test
```

- `bun run start` launches the interactive poster; quit with `q`, `Esc`, or `Ctrl-C`.
- `bun run src/main.ts --dump --frame N` writes deterministic frame `N` without requiring a TTY.
- `bun run probe.ts` performs the three-second manual Kitty halo check.
- `bun test` runs the automated test suite.

## Fallbacks

- Missing terminal-palette entries use the matching stock classic 16-color entries.
- Without Kitty graphics, image halos are skipped and cell-background tint supplies the glow.
- Without a TTY, interactive mode refuses to start; use dump mode or the original script instead.

See [DESIGN.md](DESIGN.md) for the behavior and architecture.
