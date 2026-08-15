import type { Oklab, Rgb } from "./oklab"
import { oklabToRgb } from "./oklab"
import { INVADERS, SHOOTER, SHOT_GLYPH } from "./sprites"
import type { Box, Layout } from "./layout"
import { compose, drift, pulse, frameOf, hash01, noise2, shotState, type Ctx } from "./effects"

export interface CellSink {
  setCell(x: number, y: number, char: string, fg: Rgb, bold: boolean): void
  blendBg(x: number, y: number, rgb: Rgb, alpha01: number): void
}

const inBox = (x: number, y: number, b: Box) =>
  x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h

export function renderScene(sink: CellSink, layout: Layout, slots: Oklab[], t: number, seed: number): void {
  if (!layout.fits) {
    if (layout.rows < 1 || layout.cols < 1) return
    const msg = "terminal too small (need 79x20)"
    const fg = oklabToRgb(slots[7])
    ;[...msg].slice(0, layout.cols).forEach((ch, i) => sink.setCell(i, 0, ch, fg, false))
    return
  }

  const solid = [...layout.invaders.map((invader) => invader.box), layout.shooter]
  for (let y = 0; y < layout.rows; y++) {
    for (let x = 0; x < layout.cols; x++) {
      if (hash01(seed, x, y, 55) >= 1 / 80 || solid.some((box) => inBox(x, y, box))) continue
      const L = 0.1 + 0.25 * noise2(x, y, t / 4, seed)
      sink.setCell(x, y, "·", oklabToRgb({ ...slots[8], L }), false)
    }
  }

  layout.invaders.forEach((invader, idx) => {
    const ctx: Ctx = { t, seed, idx }
    const colorIdx = invader.bright ? 8 + invader.colorSlot : invader.colorSlot
    const base = slots[colorIdx]
    const baseRgb = oklabToRgb(base)
    const pulseLevel = (pulse(ctx)(base).L - base.L) / 0.03
    const { halo } = invader
    const cx = halo.x + (halo.w - 1) / 2
    const cy = halo.y + (halo.h - 1) / 2
    const sx = halo.w / 4
    const sy = halo.h / 4
    for (let y = halo.y; y < halo.y + halo.h; y++) {
      for (let x = halo.x; x < halo.x + halo.w; x++) {
        const gauss = Math.exp(-(((x - cx) ** 2) / (2 * sx * sx) + ((y - cy) ** 2) / (2 * sy * sy)))
        sink.blendBg(x, y, baseRgb, 0.1 * gauss * pulseLevel)
      }
    }
  })

  layout.invaders.forEach((invader, idx) => {
    const ctx: Ctx = { t, seed, idx }
    const colorIdx = invader.bright ? 8 + invader.colorSlot : invader.colorSlot
    const base = slots[colorIdx]
    const { frame, ease } = frameOf(t, idx)
    const colored = compose(drift, pulse)(ctx)(base)
    const eased: Oklab = { ...colored, L: base.L + (colored.L - base.L) * (0.7 + 0.3 * ease) }
    const fg = oklabToRgb(eased)
    INVADERS[invader.spriteIndex].frames[frame].forEach((row, dy) => {
      ;[...row].forEach((ch, dx) => {
        if (ch !== " ") sink.setCell(invader.box.x + dx, invader.box.y + dy, ch, fg, invader.bright)
      })
    })
  })

  const shot = shotState(t, seed)
  if (shot) {
    const y = Math.round(layout.shotBottom - shot.y01 * (layout.shotBottom - layout.shotTop))
    sink.setCell(layout.shotX, y, SHOT_GLYPH, oklabToRgb({ ...slots[7], L: slots[7].L * shot.alpha }), false)
  }

  const shooterFg = oklabToRgb(slots[7])
  SHOOTER.forEach((row, dy) => {
    ;[...row].forEach((ch, dx) => {
      if (ch !== " ") sink.setCell(layout.shooter.x + dx, layout.shooter.y + dy, ch, shooterFg, false)
    })
  })
}
