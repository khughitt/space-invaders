import { describe, expect, test } from "bun:test"
import { inflateSync } from "node:zlib"
import { haloPixels, transmitEscapes, placeEscape, deleteEscape, IMAGE_ID_BASE } from "../src/glow"

describe("haloPixels", () => {
  test("dimensions, tint, gaussian alpha profile", () => {
    const w = 33, h = 17
    const px = haloPixels(w, h, { r: 200, g: 40, b: 40 })
    expect(px.length).toBe(w * h * 4)
    const at = (x: number, y: number) => px[(y * w + x) * 4 + 3]
    const center = at(16, 8)
    expect(center).toBeGreaterThanOrEqual(Math.floor(255 * 0.17))
    expect(center).toBeLessThanOrEqual(Math.ceil(255 * 0.18))
    expect(at(0, 0)).toBeLessThan(center / 10)
    expect(at(0, Math.floor(h / 2))).toBeLessThanOrEqual(1)
    expect(px[(8 * w + 16) * 4]).toBe(200)
    expect(px[(8 * w + 16) * 4 + 1]).toBe(40)
  })
})

describe("escapes", () => {
  test("transmit: first chunk carries metadata, continuation flags correct", () => {
    // Halos deflate into one chunk; noise does not, so it exercises the chunking.
    const px = crypto.getRandomValues(new Uint8Array(100 * 40 * 4))
    const esc = transmitEscapes(7, 100, 40, px)
    expect(esc.length).toBeGreaterThan(1)
    expect(esc[0]).toContain("a=t")
    expect(esc[0]).toContain("f=32")
    expect(esc[0]).toContain("o=z")
    expect(esc[0]).toContain("i=7")
    expect(esc[0]).toContain("s=100")
    expect(esc[0]).toContain("v=40")
    expect(esc[0]).toContain("q=2")
    expect(esc[0]).toContain("m=1")
    expect(esc[esc.length - 1]).toContain("m=0")
    for (const e of esc) {
      expect(e.startsWith("\x1b_G")).toBe(true)
      expect(e.endsWith("\x1b\\")).toBe(true)
    }
    const payload = esc.map((e) => e.slice(e.indexOf(";") + 1, -2)).join("")
    expect(new Uint8Array(inflateSync(Buffer.from(payload, "base64")))).toEqual(px)
  })

  test("placement: stable ids, no cursor move, behind text", () => {
    const e = placeEscape(IMAGE_ID_BASE + 3, { x: 10, y: 5, w: 16, h: 6 })
    expect(e).toContain("a=p")
    expect(e).toContain(`i=${IMAGE_ID_BASE + 3}`)
    expect(e).toContain("p=1")
    expect(e).toContain("C=1")
    expect(e).toContain("z=-1")
    expect(e).toContain("c=16")
    expect(e).toContain("r=6")
    expect(e).toContain("\x1b[6;11H")
    expect(e.startsWith("\x1b7")).toBe(true)
    expect(e.endsWith("\x1b8")).toBe(true)
  })

  test("delete targets only the owned id", () => {
    const e = deleteEscape(IMAGE_ID_BASE)
    expect(e).toContain("a=d")
    expect(e).toContain("d=I")
    expect(e).toContain(`i=${IMAGE_ID_BASE}`)
  })
})
