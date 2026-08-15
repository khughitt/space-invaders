// OpenTUI 0.5.3 narrows InternalKeyHandler.emit incompatibly with current Node types;
// skipLibCheck bypasses that dependency declaration while this integration stays typed.
import {
  createCliRenderer,
  RGBA,
  TextAttributes,
  type CliRenderer,
  type CliRendererErrorEvent,
} from "@opentui/core"
import { dumpFrame } from "./dump"
import { drift } from "./effects"
import {
  deleteEscape,
  HALO_COUNT,
  haloPixels,
  IMAGE_ID_BASE,
  placeEscape,
  transmitEscapes,
} from "./glow"
import { computeLayout, type Layout } from "./layout"
import { oklabToRgb } from "./oklab"
import { resolvePalette } from "./palette"
import { deferExit, watchKittyActivation } from "./interactive"
import { renderScene, type CellSink } from "./scene"
import { writeAll } from "./tty"

const args = process.argv.slice(2)

if (args.includes("--dump")) {
  const fi = args.indexOf("--frame")
  const frameNo = fi >= 0 ? Number(args[fi + 1]) : 0
  if (!Number.isInteger(frameNo) || frameNo < 0) {
    console.error(`space-invaders: --frame must be a non-negative integer, got ${args[fi + 1]}`)
    process.exit(2)
  }
  process.stdout.write(dumpFrame(frameNo))
  process.exit(0)
}

if (!process.stdout.isTTY || !process.stdin.isTTY) {
  console.error("space-invaders: interactive mode requires a TTY (use --dump for non-TTY output)")
  process.exit(1)
}

const SEED = 1
const CELL_PX_W = 12
const CELL_PX_H = 24

const renderer: CliRenderer = await createCliRenderer({
  exitOnCtrlC: false,
  exitSignals: [],
  targetFps: 30,
  screenMode: "alternate-screen",
  useMouse: false,
})

let kitty = false
let substituted: number[] = []

function deleteHalos(): void {
  let out = ""
  for (let i = 0; i < HALO_COUNT; i++) out += deleteEscape(IMAGE_ID_BASE + i)
  writeAll(out)
}

let done = false
function cleanup(code: number, message?: string): void {
  if (done) return
  done = true
  let haloError: string | null = null
  if (kitty) {
    try {
      deleteHalos()
    } catch (err) {
      haloError = `space-invaders: halo cleanup write failed: ${err}`
    }
  }
  renderer.destroy()
  if (substituted.length > 0)
    console.error(`space-invaders: ${substituted.length}/16 palette entries unavailable; used stock colors`)
  if (!kitty) console.error("space-invaders: kitty halo unavailable; used cell glow fallback")
  if (haloError) console.error(haloError)
  if (message) console.error(message)
  deferExit(haloError && code === 0 ? 1 : code)
}

process.on("SIGINT", () => cleanup(0))
process.on("SIGTERM", () => cleanup(0))
process.on("uncaughtException", (err) => cleanup(1, `space-invaders: ${err.stack ?? err}`))
process.on("unhandledRejection", (err) => cleanup(1, `space-invaders: ${err}`))
renderer.on("render:error", (event: CliRendererErrorEvent) =>
  cleanup(1, `space-invaders: render error: ${event.error.stack ?? event.error.message}`))

renderer.keyInput.on("keypress", (key) => {
  if (key.name === "q" || key.name === "escape" || (key.ctrl && key.name === "c")) cleanup(0)
})

const colors = await renderer.getPalette({ size: 16, timeout: 300 })
const palette = resolvePalette(colors.palette ?? [])
const slots = palette.slots
substituted = palette.substituted

let layout: Layout = computeLayout(renderer.terminalWidth, renderer.terminalHeight)
const t0 = performance.now()
const now = () => (performance.now() - t0) / 1000

function transmitHalos(t: number): void {
  layout.invaders.forEach((inv, idx) => {
    const base = slots[inv.bright ? 8 + inv.colorSlot : inv.colorSlot]
    const tint = oklabToRgb(drift({ t, seed: SEED, idx })(base))
    const w = inv.halo.w * CELL_PX_W
    const h = inv.halo.h * CELL_PX_H
    for (const esc of transmitEscapes(IMAGE_ID_BASE + idx, w, h, haloPixels(w, h, tint))) {
      writeAll(esc)
    }
  })
}

renderer.on("resize", (cols: number, rows: number) => {
  layout = computeLayout(cols, rows)
  if (kitty) {
    deleteHalos()
    if (layout.fits) transmitHalos(now())
  }
})

const WHITE = RGBA.fromInts(255, 255, 255)
const TRANSPARENT = RGBA.fromInts(0, 0, 0, 0)

// Post-process errors reach render:error; OpenTUI only logs frame callback errors.
renderer.addPostProcessFn((buffer) => {
  if (done) return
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

let lastBucket = -1
const takeKittyActivation = watchKittyActivation(renderer)

renderer.addPostProcessFn(() => {
  if (done) return
  if (!kitty && takeKittyActivation()) {
    kitty = true
    deleteHalos()
    if (layout.fits) {
      const t = now()
      lastBucket = Math.floor(t / 5)
      transmitHalos(t)
    }
  }
  if (!kitty || !layout.fits) return
  const t = now()
  const bucket = Math.floor(t / 5)
  if (bucket !== lastBucket) {
    lastBucket = bucket
    transmitHalos(t)
  }
  let out = ""
  layout.invaders.forEach((inv, idx) => {
    out += placeEscape(IMAGE_ID_BASE + idx, inv.halo)
  })
  writeAll(out)
})

renderer.start()
