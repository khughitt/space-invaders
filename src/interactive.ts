import { createCliRenderer, RGBA, TextAttributes, type CliRendererErrorEvent } from "@opentui/core"
import { drift } from "./effects"
import {
  deleteEscape,
  HALO_COUNT,
  haloPixels,
  IMAGE_ID_BASE,
  placeEscape,
  transmitEscapes,
} from "./glow"
import { computeLayout, paletteIndex } from "./layout"
import { oklabToRgb } from "./oklab"
import { resolvePalette } from "./palette"
import { renderScene, type CellSink } from "./scene"
import { writeAll } from "./tty"

const SEED = 1
const CELL_PX_W = 12
const CELL_PX_H = 24
const HALO_REFRESH_S = 5

const WHITE = RGBA.fromInts(255, 255, 255)
const TRANSPARENT = RGBA.fromInts(0, 0, 0, 0)

function deleteHalos(): void {
  let out = ""
  for (let i = 0; i < HALO_COUNT; i++) out += deleteEscape(IMAGE_ID_BASE + i)
  writeAll(out)
}

export async function runInteractive(): Promise<void> {
  const renderer = await createCliRenderer({
    exitOnCtrlC: false,
    exitSignals: [],
    targetFps: 30,
    screenMode: "alternate-screen",
    useMouse: false,
  })

  let kitty = false
  let substituted: number[] = []
  let closing = false

  async function shutdown(code: number, message?: string): Promise<void> {
    if (closing) return
    closing = true
    const notices: string[] = []
    if (substituted.length > 0)
      notices.push(`${substituted.length}/16 palette entries unavailable; used stock colors`)
    if (!kitty) notices.push("kitty halo unavailable; used cell glow fallback")
    if (message) notices.push(message)

    if (kitty) {
      try {
        deleteHalos()
      } catch (err) {
        notices.push(`halo cleanup write failed: ${err}`)
        code ||= 1
      }
    }
    // The terminal is restored asynchronously: anything printed before `closed`
    // settles lands in the alternate screen and is lost with it.
    renderer.destroy()
    try {
      await renderer.closed
    } catch (err) {
      notices.push(`terminal restore failed: ${err}`)
      code ||= 1
    }
    for (const notice of notices) console.error(`space-invaders: ${notice}`)
    process.exit(code)
  }

  process.on("SIGINT", () => shutdown(0))
  process.on("SIGTERM", () => shutdown(0))
  process.on("uncaughtException", (err) => shutdown(1, err.stack ?? String(err)))
  process.on("unhandledRejection", (err) => shutdown(1, String(err)))
  renderer.on("render:error", (event: CliRendererErrorEvent) =>
    shutdown(1, `render error: ${event.error.stack ?? event.error.message}`))
  renderer.keyInput.on("keypress", (key) => {
    if (key.name === "q" || key.name === "escape" || (key.ctrl && key.name === "c")) shutdown(0)
  })

  const colors = await renderer.getPalette({ size: 16, timeout: 300 }).catch((err) => {
    if (closing) return null // quitting cancels the query
    throw err
  })
  if (closing || !colors) return
  const palette = resolvePalette(colors.palette)
  const slots = palette.slots
  substituted = palette.substituted

  const t0 = performance.now()
  const now = () => (performance.now() - t0) / 1000
  let layout = computeLayout(renderer.terminalWidth, renderer.terminalHeight)
  let halosStale = true

  renderer.on("resize", (cols: number, rows: number) => {
    layout = computeLayout(cols, rows)
    halosStale = true
  })

  function transmitHalos(t: number): void {
    layout.invaders.forEach((inv, idx) => {
      const tint = oklabToRgb(drift({ t, seed: SEED, idx })(slots[paletteIndex(inv)]))
      const w = inv.halo.w * CELL_PX_W
      const h = inv.halo.h * CELL_PX_H
      writeAll(transmitEscapes(IMAGE_ID_BASE + idx, w, h, haloPixels(w, h, tint)).join(""))
    })
  }

  // Draw in post-process functions: their errors reach render:error, while
  // OpenTUI only logs errors from frame callbacks.
  renderer.addPostProcessFn((buffer) => {
    if (closing) return
    const sink: CellSink = {
      setCell(x, y, char, fg, bold) {
        buffer.setCell(
          x,
          y,
          char,
          RGBA.fromInts(fg.r, fg.g, fg.b),
          TRANSPARENT,
          bold ? TextAttributes.BOLD : 0,
        )
      },
      blendBg(x, y, rgb, alpha01) {
        if (alpha01 < 1 / 255) return
        buffer.setCellWithAlphaBlending(
          x,
          y,
          " ",
          WHITE,
          RGBA.fromInts(rgb.r, rgb.g, rgb.b, Math.round(alpha01 * 255)),
        )
      },
    }
    renderScene(sink, layout, slots, now(), SEED, !kitty)
  })

  // Halo escapes bypass OpenTUI's output, so write them only here, between
  // frames. Kitty support is re-read each frame because the terminal may
  // confirm it after the first ones.
  let lastBucket = -1
  renderer.addPostProcessFn(() => {
    if (closing) return
    kitty ||= renderer.capabilities?.kitty_graphics === true
    if (!kitty) return
    if (halosStale) deleteHalos()
    if (layout.fits) {
      const t = now()
      const bucket = Math.floor(t / HALO_REFRESH_S)
      if (halosStale || bucket !== lastBucket) transmitHalos(t)
      lastBucket = bucket
      writeAll(layout.invaders.map((inv, idx) => placeEscape(IMAGE_ID_BASE + idx, inv.halo)).join(""))
    }
    halosStale = false
  })

  renderer.start()
}
