// Manual check: run inside kitty with `bun run probe.ts`.
// Expect: a red glow blob behind the word HALO for 3 seconds, then a clean exit
// with nothing left on screen.
import { deleteEscape, haloPixels, IMAGE_ID_BASE, placeEscape, transmitEscapes } from "./src/glow"
import { writeAll } from "./src/tty"

const w = 24 * 12, h = 8 * 24
for (const esc of transmitEscapes(IMAGE_ID_BASE, w, h, haloPixels(w, h, { r: 220, g: 60, b: 60 })))
  writeAll(esc)
writeAll(placeEscape(IMAGE_ID_BASE, { x: 4, y: 2, w: 24, h: 8 }))
writeAll("\x1b[6;14HHALO\n")
await new Promise((r) => setTimeout(r, 3000))
writeAll(deleteEscape(IMAGE_ID_BASE))
console.log("probe done — screen should be clean")
