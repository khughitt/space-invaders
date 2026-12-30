# Space Invaders

A living poster for your terminal: the classic ANSI Space Invaders color-scheme
script, redrawn with [OpenTUI](https://opentui.com) and gently animated. Every
color comes from your terminal's own 16-color palette, so it doubles as a
showcase for your color scheme.

<picture>
  <source media="(prefers-reduced-motion: reduce)" srcset="assets/screenshot.png">
  <img alt="Two rows of pixel-art invaders in pastel colors, breathing gently in a pane of dark glass floating over a starry night sky, while the shooter below fires a single shot" src="assets/demo.webp">
</picture>

The invaders breathe, their colors slowly drift and pulse, and every so often
the shooter fires. In terminals with Kitty graphics, each invader also gets a
smooth halo.

## Run it

You need [Bun](https://bun.sh) 1.3.14 or newer and a terminal of at least
79x20 cells. From a clone of this repository:

```sh
bun install
bun run start
```

Quit with `q`, `Esc`, or `Ctrl-C`.

To print a single frame as ANSI text, which needs no TTY:

```sh
bun run src/main.ts --dump --frame 370
```

Dumped frames use a stock palette, so the same frame number always gives the
same output.

## Terminal support

| Your terminal | What you get |
| --- | --- |
| supports Kitty graphics, such as [kitty](https://sw.kovidgoyal.net/kitty/) | smooth image halos behind the invaders |
| has no Kitty graphics | a simpler glow drawn with cell backgrounds |
| does not report its palette | stock colors for the missing entries |

When a fallback was used, a note says so after you quit.

## Development

```sh
bun test            # unit tests, plus end-to-end tests in a pseudo-terminal
bun run typecheck
bun run probe.ts    # manual check of Kitty halos, for three seconds
```

[DESIGN.md](DESIGN.md) describes the behavior and architecture.

## Credits

Based on the ANSI color-scheme script featuring Space Invaders, originally posted on
the CrunchBang Linux forums and modified by lolilolicon. Space Invaders is a
trademark of Taito; this is an unaffiliated fan project.

## License

[MIT](LICENSE)
