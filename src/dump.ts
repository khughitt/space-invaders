import { computeLayout } from "./layout"
import type { Rgb } from "./oklab"
import { resolvePalette } from "./palette"
import { renderScene, type CellSink } from "./scene"

const COLS = 100
const ROWS = 30
const SEED = 1
const FPS = 30

interface Cell {
  char: string
  fg: Rgb
  bg: Rgb | null
  bold: boolean
}

export function dumpFrame(frameNo: number): string {
  const grid: Cell[][] = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => ({ char: " ", fg: { r: 0, g: 0, b: 0 }, bg: null, bold: false })),
  )
  const sink: CellSink = {
    setCell(x, y, char, fg, bold) {
      const cell = grid[y][x]
      cell.char = char
      cell.fg = fg
      cell.bold = bold
    },
    blendBg(x, y, rgb, alpha01) {
      const cell = grid[y][x]
      const previous = cell.bg ?? { r: 0, g: 0, b: 0 }
      cell.bg = {
        r: Math.round(previous.r + (rgb.r - previous.r) * alpha01),
        g: Math.round(previous.g + (rgb.g - previous.g) * alpha01),
        b: Math.round(previous.b + (rgb.b - previous.b) * alpha01),
      }
    },
  }
  const palette = resolvePalette(new Array(16).fill(null))
  renderScene(sink, computeLayout(COLS, ROWS), palette.slots, frameNo / FPS, SEED, true)

  let output = ""
  for (const row of grid) {
    for (const cell of row) {
      const background = cell.bg ? `\x1b[48;2;${cell.bg.r};${cell.bg.g};${cell.bg.b}m` : ""
      const bold = cell.bold ? "\x1b[1m" : ""
      output += `${bold}${background}\x1b[38;2;${cell.fg.r};${cell.fg.g};${cell.fg.b}m${cell.char}\x1b[0m`
    }
    output = output.replace(/(\x1b\[0m)+$/, "") + "\x1b[0m\n"
  }
  return output
}
