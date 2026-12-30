import { describe, expect, test } from "bun:test"
import { hexToOklab, oklabToRgb } from "../src/oklab"

describe("oklab", () => {
  test("white and black anchors", () => {
    const w = hexToOklab("#ffffff")
    expect(w.L).toBeCloseTo(1.0, 3)
    expect(Math.hypot(w.a, w.b)).toBeLessThan(1e-3)
    const k = hexToOklab("#000000")
    expect(k.L).toBeCloseTo(0.0, 3)
  })
  test("round-trips within 1/255 per channel", () => {
    for (const hex of ["#cd0000", "#00cd00", "#5c5cff", "#e5e5e5", "#123456"]) {
      const { r, g, b } = oklabToRgb(hexToOklab(hex))
      const n = parseInt(hex.slice(1), 16)
      expect(Math.abs(r - ((n >> 16) & 0xff))).toBeLessThanOrEqual(1)
      expect(Math.abs(g - ((n >> 8) & 0xff))).toBeLessThanOrEqual(1)
      expect(Math.abs(b - (n & 0xff))).toBeLessThanOrEqual(1)
    }
  })
  test("out-of-gamut clamps instead of wrapping", () => {
    const { r, g, b } = oklabToRgb({ L: 1.2, a: 0, b: 0 })
    expect([r, g, b]).toEqual([255, 255, 255])
  })
  test("malformed hex throws", () => {
    expect(() => hexToOklab("nope")).toThrow()
  })
})
