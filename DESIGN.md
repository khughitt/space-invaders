# Space Invaders in OpenTUI — Design

**Status:** implemented (v1)
**Date:** 2026-08-14 (revised same day after design review)

## Purpose

Recreate `bin/space-invaders` — the classic ANSI colorscheme showcase
(two rows of invader sprites in colors 1–6, normal + bold, plus a
color-7 shooter) — as a *living poster*: a fullscreen OpenTUI app whose
scene is visually faithful to the original at a glance, but subtly
alive under sustained watching. It remains a colorscheme showcase: every
color on screen derives from the terminal's actual ANSI palette.

The original script is kept untouched; this is a companion, not a
replacement (a launcher shim decision is deferred to the end of
implementation).

## Decisions (from brainstorming + review)

- **Runtime:** fullscreen alt-screen app, animates until `q`/`Esc`/`Ctrl-C`.
- **Palette:** queried live from the terminal; all effects are derived
  tints. Changing the kitty theme changes the piece.
- **Motion:** "living poster" — original composition, invaders stay
  put; two-frame sprite breathing, lighting drift, glyph-color pulses,
  an occasional rising shot. Not a game, not an attract mode.
- **Background:** untouched outside the composition. The proposed sparse
  starfield was removed after visual acceptance because its fixed dim
  glyphs read as random black pixels on transparent/textured terminals.
- **Terminals:** kitty-first with cell-only fallback (feature-detected).
- **Approach:** cell-native glyph core (`@opentui/core`) + kitty
  RGBA halo layer (static alpha in v1), plus a separate bounded
  `@opentui/three` feasibility spike whose output is an answer, not
  kept code.
  The pinned API and lifecycle succeeded, but no visible cube was
  observed, so it is viable with caveats and requires manual visual
  confirmation before adoption.
- **Style:** functional/compositional where it fits the data flow —
  effects are pure combinators, IO only at the edges.
- **Terminal plumbing:** use OpenTUI's own APIs — `renderer.getPalette()`
  and `renderer.capabilities` — never hand-rolled OSC queries that would
  race OpenTUI's stdin parser (verified present in `@opentui/core` 0.5.3).

## Architecture

Project home: `projects/space-invaders/` (bun + TypeScript, own
`package.json`; runtime dep: `@opentui/core` only).

```
                    ┌─► effects ──► cell buffer     (every frame)
palette ── layout ──┤
                    └─► glow ──► kitty RGBA images  (init + throttled
                                                     hue refresh; placement
                                                     re-asserted per frame)
```

The two render layers share `(palette, time, layout)` — layout is one
pure result (sprite bounding boxes for the current terminal size)
consumed by both, so cell drawing and halo placement can never disagree
about geometry.

### Components

1. **`src/palette.ts`** — wraps `renderer.getPalette({size: 16,
   timeout: 300})`. `getPalette` does **not** throw on timeout: it
   resolves with `TerminalColors` whose entries are `string | null`,
   partially or fully null when replies don't arrive. Fallback rule:
   any required entry (colors 1–7 + brights) null → substitute that
   entry from the stock classic 16-color palette; note on exit if any
   substitution happened. Maps the result to OKLab for perceptual
   interpolation. The mapping is a pure function; test all-null and
   partial-reply inputs.

2. **`src/sprites.ts`** — data only: the three invader glyph matrices
   (the original script's normal and bold rows are literally the two
   classic animation frames), plus the shooter, as `{glyph, row, col}`
   grids.

3. **`src/layout.ts`** — pure `(cols, rows) → Layout`: cell-coordinate
   rectangles for every sprite, the shooter, and each halo. Cell coords
   only — no pixel metrics (not derivable from `cols, rows`). `glow.ts`
   picks its own raster resolution per halo; kitty scales the image to
   the placement's `c=,r=` cell extent. Recomputed on resize; both
   render layers consume only this.

4. **`src/effects.ts`** — the color engine, a combinator pipeline. A
   modulator is `(ctx: {t, seed, cell, sprite}) => (c: OKLab) => OKLab`;
   a layer's look is `compose(drift, pulse, breatheEase)` applied to the
   palette base color. Deterministic given `(seed, t)`.

5. **`src/glow.ts`** — kitty graphics layer, gated on
   `renderer.capabilities.kitty_graphics`. Generates gaussian halo RGBA
   buffers at runtime, tinted per-invader from the palette (pure
   `palette → pixels`). Protocol discipline:
   - Transmit each halo once via `a=t` with a fixed per-invader image
     id from a reserved range.
   - Each frame, re-assert a **stable placement**: cursor save
     (`DECSC`) → move to the halo's cell origin → `a=p,i=<id>,p=1,
     q=2,C=1` with negative `z` so halos sit behind glyphs → cursor
     restore (`DECRC`). Same image id + same `p=1` ⇒ kitty replaces the
     placement instead of accumulating new ones. (This is the float
     mechanism proven in the familiar spike, which used exactly
     `p=1,C=1`; virtual placements/placeholders are avoided.)
   - Halo alpha is **static** in v1 (peak ~0.18): kitty placements have
     no opacity control, so pulsing would require retransmit or
     animation frames. The visible pulse lives in the cell layer.
     Stretch path (out of scope): pre-transmit N alpha-level frames per
     halo and cycle them with kitty's animation-frame controls.
   - Regenerate + retransmit (same ids) throttled (≥ every few seconds)
     only when lighting drift has shifted hue noticeably.
   - Cleanup deletes only owned images: `a=d,d=I,i=<id>` per reserved
     id — never a bare `a=d`, whose default (`d=a`) clears *all* visible
     placements including anything else on screen.

6. **`src/main.ts`** — `createCliRenderer` app: alt-screen, ~30 fps,
   awaits `getPalette` during init, draws sprites through `effects`
   using `layout`, wires `glow`, key handling, single registered
   `cleanup()`.

7. **`spikes/three-probe/`** — throwaway probe: can `@opentui/three`
   (0.5.3, WebGPU) init and render a lit cube to cells on this machine
   under bun? Output: a written answer in the spike README. If yes, a
   *future* option is sourcing the lighting field from a three scene;
   explicitly out of scope for v1. Decoupled from v1 — it can run at
   any point and blocks nothing.

## Effects (concrete "subtle")

- **Lighting drift** (cells): each invader's base is its original ANSI
  slot; over a ~45 s cycle its rendered color drifts within a small
  OKLab neighborhood (±0.04 L, ±3° hue), biased toward its bright
  variant at the cycle top.
- **Glow** (kitty): gaussian halo ~1.5× sprite bounds, static peak
  alpha ~0.18, tinted from the palette; kitty alpha-blends it against
  the real terminal background. Both glow layers use a tight
  `σ = width/6, height/6` falloff so the existing halo bounds remain
  generous while their rectangular edges become effectively transparent.
  Hue follows lighting drift via throttled regeneration.
- **Glow pulse** (cells): glyph colors pulse on a ~7 s sine with
  per-invader phase offsets. Background-cell tint extends that pulse
  around each sprite only in the non-kitty fallback. In kitty mode it
  is disabled: OpenTUI composites translucent backgrounds against an
  opaque black cell buffer, which creates dark cell blocks over
  transparent or textured terminal backgrounds.
- **Sprite breathing:** two-frame alternation every ~2.5 s, per-invader
  phase offsets, 150 ms color ease (no strobing).
- **The shot:** every 20–40 s one `▌` projectile rises from the shooter
  and fades. Nothing explodes; nothing dies.
- **Bold row:** the second row's base colors are the bright palette
  variants, as in the original.

Stretch ideas deliberately excluded from v1: CRT vignette, blur/
scanline post-processing, mouse interaction, animated halo alpha via
kitty animation frames.

## Fallback ladder (explicit; no degradation beyond it)

1. Null `getPalette` entries (partial or total) → per-entry
   substitution from the stock classic 16-color palette; notice on exit.
2. `capabilities.kitty_graphics` false → kitty halo layer skipped;
   cell-background tint enabled as the glow fallback; stated on exit.
   Kitty mode leaves cell backgrounds transparent and uses its smooth
   image halos plus glyph-color pulsing.
3. Not a TTY → **interactive mode** refuses to start with a clear
   error (the original bash script remains the pipe-friendly version).
   Dump mode (below) is exempt: it never initializes the renderer.

## Error handling

The app owns the exit lifecycle — OpenTUI's defaults would tear down
around us: configure `exitOnCtrlC: false` and `exitSignals: []`, and
register one **idempotent** `cleanup()` that deletes owned halos
(`a=d,d=I,i=…` per reserved id) *before* calling `renderer.destroy()`
(alt-screen exit, cursor restore). Wire it to `SIGINT`/`SIGTERM`, the
key handler's quit path, `uncaughtException`/`unhandledRejection`, and
the renderer's `render:error` event — OpenTUI otherwise logs render
failures and keeps running, which would violate fail-early. No
per-frame try/catch swallowing.

## Testing (`bun test`)

- **palette:** `TerminalColors → OKLab` mapping; substitution on
  all-null and partial-null replies.
- **layout:** property tests across terminal sizes (boxes in bounds,
  sprite/shooter boxes non-overlapping — halo rects at 1.5× may
  intentionally overlap — stable under identical input).
- **effects:** property tests on combinators (drift bounds, periods);
  snapshot of one frame's full color grid at fixed `(seed, t)`.
- **sprites:** grids match the original bash art dimensions exactly.
- **glow:** pure image-generation tests (dimensions, peak alpha, tint);
  escape-sequence builder tests (placement includes `p=1,C=1` and
  negative `z`; deletion includes `d=I` and an owned id). Transmit path
  via a manual `probe.ts` run in kitty (human-eye check — automated
  kitty-graphics verification is impractical per prior findings;
  replayed captures do not render).
- **Acceptance:** `--frame N --dump` renders one deterministic frame's
  cell buffer as text for eyeballing/diffing without the TUI. Dump mode
  bypasses interactive-mode preconditions entirely: no renderer init,
  no TTY requirement, fixed dimensions, stock palette, fixed seed.
