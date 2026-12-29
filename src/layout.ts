import { INVADERS, ROW_PATTERN, SHOOTER } from "./sprites"

export interface Box { x: number; y: number; w: number; h: number }

export interface InvaderSlot {
  box: Box
  halo: Box
  spriteIndex: number
  colorSlot: number
  bright: boolean
}

/** Slot in the 16-color palette: the second row uses the bright variants. */
export const paletteIndex = (invader: InvaderSlot): number =>
  invader.bright ? 8 + invader.colorSlot : invader.colorSlot

export interface Layout {
  fits: boolean
  cols: number
  rows: number
  invaders: InvaderSlot[]
  shooter: Box
  shotX: number
  shotTop: number
  shotBottom: number
}

const GAP = 3
const SPRITE_H = 4
const CORRIDOR_H = 6
const SHOOTER_H = SHOOTER.length
const SHOOTER_W = [...SHOOTER[0]].length

const widths = ROW_PATTERN.map((s) => [...INVADERS[s].frames[0][0]].length)
const CONTENT_W = widths.reduce((a, b) => a + b, 0) + GAP * (widths.length - 1)
const CONTENT_H = SPRITE_H + 1 + SPRITE_H + CORRIDOR_H + SHOOTER_H

const ZERO: Box = { x: 0, y: 0, w: 0, h: 0 }

function haloOf(box: Box, cols: number, rows: number): Box {
  const w = Math.round(box.w * 1.5)
  const h = Math.round(box.h * 1.5)
  const x = Math.max(0, Math.min(cols - w, box.x - Math.round((w - box.w) / 2)))
  const y = Math.max(0, Math.min(rows - h, box.y - Math.round((h - box.h) / 2)))
  return { x, y, w, h }
}

export function computeLayout(cols: number, rows: number): Layout {
  if (cols < 79 || rows < 20) {
    return { fits: false, cols, rows, invaders: [], shooter: { ...ZERO }, shotX: 0, shotTop: 0, shotBottom: 0 }
  }
  const x0 = Math.floor((cols - CONTENT_W) / 2)
  const y0 = Math.floor((rows - CONTENT_H) / 2)
  const invaders: InvaderSlot[] = []
  for (let row = 0; row < 2; row++) {
    const y = y0 + row * (SPRITE_H + 1)
    let x = x0
    ROW_PATTERN.forEach((spriteIndex, pos) => {
      const box = { x, y, w: widths[pos], h: SPRITE_H }
      invaders.push({ box, halo: haloOf(box, cols, rows), spriteIndex, colorSlot: 1 + pos, bright: row === 1 })
      x += widths[pos] + GAP
    })
  }
  const shooter = {
    x: x0 + Math.floor((CONTENT_W - SHOOTER_W) / 2),
    y: y0 + CONTENT_H - SHOOTER_H,
    w: SHOOTER_W,
    h: SHOOTER_H,
  }
  return {
    fits: true,
    cols,
    rows,
    invaders,
    shooter,
    shotX: shooter.x + Math.floor(SHOOTER_W / 2),
    shotTop: y0 + 2 * SPRITE_H + 1,
    shotBottom: shooter.y - 1,
  }
}
